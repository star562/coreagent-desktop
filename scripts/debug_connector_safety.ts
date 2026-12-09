import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ConnectorGateway,
  ConnectorRegistry,
  type ConnectorDefinition,
} from "../packages/connector-gateway/src/index.js";

const appRoot = join(import.meta.dirname, "..");
const tempRoot = mkdtempSync(join(tmpdir(), "coreagent-connector-"));
const connectorEntry = join(appRoot, "connectors", "system-info", "dist", "index.js");
const results: Array<{ name: string; ok: boolean; detail: string }> = [];

function record(name: string, ok: boolean, detail: string): void {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail}`);
}

async function waitFor(
  predicate: () => Promise<boolean> | boolean,
  timeoutMs: number,
  label: string,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

const baseEnv = Object.fromEntries(
  Object.entries({
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    TMPDIR: process.env.TMPDIR,
    LANG: process.env.LANG,
  }).filter((entry): entry is [string, string] => entry[1] !== undefined),
);

function definition(
  id: string,
  overrides: Partial<ConnectorDefinition> = {},
): ConnectorDefinition {
  return {
    id,
    name: id,
    command: process.execPath,
    args: [connectorEntry],
    cwd: tempRoot,
    env: baseEnv,
    permissions: ["system.read"],
    startupTimeoutMs: 3_000,
    requestTimeoutMs: 500,
    healthIntervalMs: 60_000,
    breakerCooldownMs: 1_000,
    ...overrides,
  };
}

const safetyRegistry = new ConnectorRegistry();
safetyRegistry.register(
  definition("connector-safety", {
    allowedTools: ["read_system_summary", "simulate_hang"],
  }),
);
const safety = new ConnectorGateway(safetyRegistry);
const failureRegistry = new ConnectorRegistry();
failureRegistry.register(
  definition("connector-failure", {
    env: { ...baseEnv, CORECONA_TEST_FAIL_START: "1" },
    startupTimeoutMs: 1_000,
    maxConsecutiveFailures: 3,
    breakerCooldownMs: 60_000,
    autoRestart: true,
  }),
);
const failure = new ConnectorGateway(failureRegistry);

try {
  const connected = await safety.start("connector-safety");
  record(
    "tool allowlist applied",
    connected.tools.length === 2 &&
      connected.tools.every((tool) =>
        ["read_system_summary", "simulate_hang"].includes(tool.name),
      ),
    connected.tools.map((tool) => tool.name).join(", "),
  );

  let denied = false;
  try {
    await safety.callTool("connector-safety", "simulate_crash", {});
  } catch (error) {
    denied = /outside its allowlist/.test(error instanceof Error ? error.message : "");
  }
  record(
    "unapproved tool denied",
    denied && safety.statuses()[0]?.state === "running",
    "connector process stayed alive",
  );

  const oldPid = connected.pid;
  let timedOut = false;
  try {
    await safety.callTool("connector-safety", "simulate_hang", {});
  } catch (error) {
    timedOut = /timed out after/.test(error instanceof Error ? error.message : "");
  }
  await waitFor(
    () => {
      const current = safety.statuses()[0];
      return (
        current !== undefined &&
        current.state === "running" &&
        current.pid !== null &&
        current.pid !== oldPid
      );
    },
    5_000,
    "timed-out connector restart",
  );
  const recovered = safety.statuses()[0];
  record(
    "request timeout terminates and restarts",
    timedOut && recovered.pid !== oldPid,
    `PID ${String(oldPid)} -> ${String(recovered.pid)}`,
  );

  await failure.start("connector-failure").catch(() => undefined);
  await waitFor(
    () => failure.statuses()[0]?.state === "cooldown",
    8_000,
    "connector circuit breaker",
  );
  const tripped = failure.statuses()[0];
  let blocked = false;
  try {
    await failure.start("connector-failure");
  } catch (error) {
    blocked = /circuit is open/.test(error instanceof Error ? error.message : "");
  }
  record(
    "three failures open circuit",
    tripped.circuitOpen &&
      tripped.consecutiveFailures >= 3 &&
      blocked,
    `${tripped.consecutiveFailures} failures, state ${tripped.state}`,
  );
} finally {
  await Promise.all([safety.shutdown(), failure.shutdown()]);
  rmSync(tempRoot, { recursive: true, force: true });
}

const failures = results.filter((result) => !result.ok);
console.log(
  `\nCONNECTOR SAFETY SUMMARY: ${results.length - failures.length}/${results.length} checks passed`,
);
if (failures.length > 0) process.exitCode = 1;
