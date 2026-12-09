import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DesktopController } from "../apps/desktop/electron/controller.js";
import { ConnectorRegistry } from "../packages/connector-gateway/src/index.js";

const appRoot = join(import.meta.dirname, "..");
const tempHome = mkdtempSync(join(tmpdir(), "coreagent-p0-"));
process.env.CORECONA_HOME = join(tempHome, "CoreAgent-Dev");

const results: Array<{ name: string; ok: boolean; detail: string }> = [];

function record(name: string, ok: boolean, detail: string): void {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail}`);
}

async function waitFor(
  predicate: () => Promise<boolean>,
  timeoutMs: number,
  label: string,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

const controller = new DesktopController(appRoot);

try {
  const before = await controller.snapshot();
  record(
    "isolated home",
    before.isolation.coreAgentHome !== null &&
      !before.isolation.existingDshHomes.some((home) =>
        before.isolation.coreAgentHome!.startsWith(home),
      ),
    before.isolation.coreAgentHome ?? "missing",
  );

  const runtimeResult = await controller.startRuntime();
  const running = runtimeResult.snapshot.runtime;
  record(
    "private runtime",
    runtimeResult.ok && running.state === "running" && running.port !== null,
    `PID ${running.pid ?? "-"} on ${running.url ?? "no endpoint"}`,
  );
  record(
    "private bundle heartbeat",
    running.bundleLoaded,
    running.heartbeatAt ?? "no heartbeat",
  );
  record(
    "existing DSH protected files",
    runtimeResult.snapshot.isolation.protectedFilesChanged.length === 0,
    `${runtimeResult.snapshot.isolation.protectedFilesChecked} files checked`,
  );
  record(
    "runtime logs redacted",
    running.logs.every((line) => !line.includes("?token=") && !/Bearer\s+(?!\[REDACTED\])/i.test(line)),
    `${running.logs.length} log lines`,
  );

  const connectorResult = await controller.startConnector("system-info");
  const connector = connectorResult.snapshot.connectors[0];
  record(
    "independent MCP connector",
    connectorResult.ok &&
      connector?.state === "running" &&
      connector.pid !== null &&
      connector.pid !== running.pid &&
      connector.tools.length >= 3,
    `PID ${connector?.pid ?? "-"}, ${connector?.tools.length ?? 0} tools`,
  );

  await controller.crashConnector("system-info");
  await waitFor(
    async () =>
      (await controller.snapshot()).connectors[0]?.state === "running" ||
      (await controller.snapshot()).connectors[0]?.state === "cooldown",
    8_000,
    "connector recovery",
  );
  const afterCrash = await controller.snapshot();
  record(
    "connector crash does not stop runtime",
    afterCrash.runtime.state === "running" && afterCrash.runtime.port !== null,
    `Runtime PID ${afterCrash.runtime.pid ?? "-"} survived`,
  );
  record(
    "connector auto-recovery",
    (afterCrash.connectors[0]?.restarts ?? 0) >= 1 ||
      afterCrash.connectors[0]?.state === "cooldown",
    `${afterCrash.connectors[0]?.restarts ?? 0} restart(s), ${afterCrash.connectors[0]?.state ?? "missing"}`,
  );

  const registry = new ConnectorRegistry();
  registry.register({
    id: "duplicate-check",
    name: "Duplicate Check",
    command: process.execPath,
    args: [],
    cwd: process.cwd(),
    env: {},
    permissions: [],
  });
  let duplicateRejected = false;
  try {
    registry.register({
      id: "duplicate-check",
      name: "Duplicate Check 2",
      command: process.execPath,
      args: [],
      cwd: process.cwd(),
      env: {},
      permissions: [],
    });
  } catch {
    duplicateRejected = true;
  }
  record("duplicate contribution rejected", duplicateRejected, "registry refused duplicate id");

  const isolationRefresh = await controller.refreshIsolation();
  record(
    "isolation recheck",
    isolationRefresh.ok &&
      isolationRefresh.snapshot.isolation.protectedFilesChanged.length === 0,
    "protected baseline still unchanged",
  );
} finally {
  await controller.shutdown();
  rmSync(tempHome, { recursive: true, force: true });
}

const failures = results.filter((result) => !result.ok);
console.log(
  `\nP0 SUMMARY: ${results.length - failures.length}/${results.length} checks passed`,
);
if (failures.length > 0) process.exitCode = 1;
