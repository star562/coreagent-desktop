// Native-node driver: loads the vendored plugin bundle without vite's SSR
// transform and exercises OnboardingManager's cloud runtime auto-config with
// stubbed cloud/connector dependencies. Prints one JSON result line.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(fileURLToPath(import.meta.url), "..", "..", "..");
const { OnboardingManager } = await import(
  join(repoRoot, "plugins", "dsh-bridge-next", "lib", "index.js")
);

const scenario = process.argv[2];
const BASE = "https://cloud.test";
const stateRoot = mkdtempSync(join(tmpdir(), "aa-cloud-runtime-"));
const calls = [];
const events = [];

const record = (over = {}) => ({
  runtimeId: "dsh",
  runtimeType: "dsh",
  name: "DSH",
  configured: true,
  active: true,
  status: "running",
  ...over,
});
const unconfigured = () => record({ configured: false, active: false, status: "stopped" });
const present = [{ runtimeType: "dsh", present: true, displayName: "DSH" }];
const absent = [{ runtimeType: "dsh", present: false, displayName: "DSH" }];

const queues = { runtimes: [], types: [] };
let createFails = false;
let runtimesFails = false;
const shift = (queue, fallback) => (queue.length ? queue.shift() : fallback);

switch (scenario) {
  case "create":
    queues.runtimes = [[]];
    break;
  case "ready":
    queues.runtimes = [[record()]];
    break;
  case "unconfigured":
    queues.runtimes = [[unconfigured()]];
    break;
  case "stopped":
    queues.runtimes = [[record({ status: "stopped" })]];
    break;
  case "inactive":
    queues.runtimes = [[record({ active: false })]];
    break;
  case "clash":
    queues.runtimes = [[record({ runtimeId: "codex", runtimeType: "codex" })]];
    break;
  case "absent":
    queues.types = [absent];
    break;
  case "lag":
    queues.types = [absent, present];
    break;
  case "race":
    queues.runtimes = [[], [unconfigured()]];
    createFails = true;
    break;
  case "failure":
    runtimesFails = true;
    break;
  case "idempotent":
    queues.runtimes = [[], []];
    break;
  default:
    break;
}

const api = {
  device: async () => ({ id: "c1", userId: "u1", name: "Mac", status: "online" }),
  verifyConnector: async () => true,
  runtimes: async () => {
    calls.push(["runtimes"]);
    if (runtimesFails) throw new Error("network down");
    return shift(queues.runtimes, []);
  },
  runtimeTypes: async () => {
    calls.push(["runtimeTypes"]);
    return shift(queues.types, present);
  },
  createRuntime: async (_token, _id, body) => {
    calls.push(["createRuntime", body]);
    if (createFails) {
      createFails = false;
      throw new Error("409 conflict");
    }
    return record({ name: body.name, status: "starting" });
  },
  putRuntimeConfig: async (_token, _id, runtimeId, config) => {
    calls.push(["putRuntimeConfig", runtimeId, config]);
    return record({ runtimeId, configured: true, active: false, status: "stopped" });
  },
  setRuntimeActive: async (_token, _id, runtimeId, active) => {
    calls.push(["setRuntimeActive", runtimeId, active]);
    return record({ runtimeId, active, status: "starting" });
  },
};

const connector = {
  onState: () => () => {},
  start: async () => calls.push(["connector.start"]),
  prepare: async () => {},
  stop: async () => {},
  assertHealthy: async () => {},
  running: false,
  hasRuntimeLogs: () => false,
};

const manager = new OnboardingManager(
  { dshHome: stateRoot, apiBaseUrl: BASE, stateRoot, connectorSourceDir: stateRoot, uvPath: "uv" },
  {
    connector,
    detect: async () => ({ status: "absent", message: "" }),
    api: () => api,
    diagnostics: { log: (level, event) => events.push([level, event]) },
    cloudRuntimeRetryDelaysMs: scenario === "absent" ? [] : scenario === "lag" ? [0] : undefined,
  },
);
// Skip on-disk load/lock/uv probing; only the role check matters here.
manager.initialized = Promise.resolve();
manager.desktop = { status: "absent", message: "" };
manager.account = {
  userId: "u1",
  apiBaseUrl: BASE,
  accessToken: "tok",
  expiresAt: scenario === "expired" ? Date.now() - 1000 : Date.now() + 3_600_000,
};
manager.binding = { connectorId: "c1", connectorToken: "ct", name: "Mac", installationId: "i1" };

const result = { scenario, calls, events, ensured: false, startOk: false };
try {
  const controller = new AbortController();
  if (scenario === "expired") {
    await manager.startConnector();
  } else {
    await manager.startWithAccount(manager.account, controller.signal);
    const pending = manager.cloudRuntimeEnsure;
    if (pending) await pending;
    if (scenario === "idempotent") {
      const again = new AbortController();
      await manager.startWithAccount(manager.account, again.signal);
      const pendingAgain = manager.cloudRuntimeEnsure;
      if (pendingAgain) await pendingAgain;
    }
  }
  result.startOk = true;
} catch (error) {
  result.error = String(error && error.message ? error.message : error);
}
result.ensured = manager.cloudRuntimeEnsured;
console.log(JSON.stringify(result));
