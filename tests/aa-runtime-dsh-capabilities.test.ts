import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const connectorRoot = join(
  repoRoot,
  "plugins",
  "dsh-bridge-next",
  "lib",
  "bundled-connector",
  "connector",
);

/**
 * Loads the vendored DSH discovery/provider_config/capabilities modules with
 * stdlib-only stubs for their heavy imports, so the real source is exercised
 * without uv, meshcall or a running CoreAgent.
 */
const harness = String.raw`
import asyncio, importlib.util, json, sys, types
from pathlib import Path

discovery_path, provider_config_path, capabilities_path = sys.argv[1:4]

def stub(name, **attrs):
    module = types.ModuleType(name)
    module.__path__ = []
    for key, value in attrs.items():
        setattr(module, key, value)
    sys.modules[name] = module
    return module

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    parent, _, leaf = name.rpartition(".")
    if parent in sys.modules:
        setattr(sys.modules[parent], leaf, module)
    return module

for name in ("connector", "connector.core", "connector.runtimes", "connector.runtimes.dsh", "connector.server"):
    stub(name)

stub("connector.core.runtime_owner", system_home=lambda: Path.home())

class RuntimeInvalidRequestError(ValueError):
    pass

stub("connector.runtime_protocol", RuntimeInvalidRequestError=RuntimeInvalidRequestError)
stub("connector.runtime_protocol.filesystem", canonical_path=lambda value: str(Path(value).expanduser().resolve()))

provider_config = load("connector.runtimes.dsh.provider_config", provider_config_path)
discovery = load("connector.runtimes.dsh.discovery", discovery_path)
capabilities = load("connector.server.capabilities", capabilities_path)

stub("connector.runtimes.dsh.bridge")

class BridgeRpcError(RuntimeError):
    pass

class BridgeUnavailableError(ConnectionError):
    pass

REPORT = {"capabilities": [
    {"capabilityId": cid, "supported": True, "available": True, "allowed": True}
    for cid in (
        "runtime.config", "session.send_message", "session.interrupt",
        "session.interaction.approval", "catalog.model", "catalog.effort",
        "catalog.permission", "session.commands", "runtime.attachment",
    )
]}
PRESETS = {"configField": {"type": "string"}, "uiField": {"component": "select", "options": []}, "presets": []}

MODE = "online"

class FakeBridgeClient:
    def __init__(self, host, **kwargs):
        self.host = host
    async def start(self):
        if MODE == "offline":
            raise BridgeUnavailableError("no bridge registered")
        if MODE == "boom":
            raise TypeError("unexpected bridge failure")
        return {"identity": {"runtime": "dsh", "protocolVersion": "2.0", "bridgeVersion": "2.2.0-test"}}
    async def request(self, method, *args, **kwargs):
        if method == "ping":
            return {}
        if method == "getRuntimeCapabilities":
            return REPORT
        if method == "listAgentPresets":
            return PRESETS
        raise BridgeRpcError("METHOD_NOT_FOUND", method)
    async def close(self):
        return None

async def bridge_host():
    return object()

stub("connector.runtimes.dsh.bridge.client", BridgeClient=FakeBridgeClient, BridgeRpcError=BridgeRpcError)
stub("connector.runtimes.dsh.bridge.host", bridge_host=bridge_host)

def published(caps, available):
    payload = capabilities.protocol_capabilities_from_runtime_types(
        {"runtimeTypes": [{"runtimeType": "dsh", "available": available, "capabilities": caps, "configSchema": {}}]},
        revision=1,
    )
    return {row["capabilityId"]: row for row in payload["capabilities"]}

def surface(mode):
    global MODE
    MODE = mode
    result = asyncio.run(discovery.discover({}))
    caps = provider_config.dsh_capabilities((result.metadata or {}).get("runtimeCapabilities"))
    return {
        "available": result.available,
        "configured": result.configured,
        "reason": result.reason,
        "metadataKeys": sorted((result.metadata or {}).keys()),
        "capabilities": caps,
        "published": published(caps, result.available),
    }

def probed(mode):
    global MODE
    MODE = mode
    result = asyncio.run(discovery.probe({}))
    return {"available": result.available, "configured": result.configured, "reason": result.reason}

print(json.dumps({
    "online": surface("online"),
    "offline": surface("offline"),
    "boom": surface("boom"),
    "probeOnline": probed("online"),
    "probeOffline": probed("offline"),
}))
`;

type Surface = {
  available: boolean;
  configured: boolean;
  reason: string | null;
  metadataKeys: string[];
  capabilities: Record<string, boolean>;
  published: Record<string, { supported: boolean; available: boolean }>;
};

function runHarness(): Record<string, Surface> {
  const python = process.env["AA_TEST_PYTHON"] ?? "python3";
  const result = spawnSync(
    python,
    [
      "-c",
      harness,
      join(connectorRoot, "runtimes", "dsh", "discovery.py"),
      join(connectorRoot, "runtimes", "dsh", "provider_config.py"),
      join(connectorRoot, "server", "capabilities.py"),
    ],
    { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } },
  );
  if (result.error) {
    throw new Error(`无法运行 DSH 发现回归测试（需要 python3）：${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`DSH 发现回归测试脚本失败：\n${result.stderr}`);
  }
  return JSON.parse(result.stdout) as Record<string, Surface>;
}

describe("Agents Anywhere DSH runtime discovery", () => {
  const surfaces = runHarness();

  it("advertises the Bridge capability surface while the plugin is registered", () => {
    const online = surfaces["online"]!;
    expect(online.available).toBe(true);
    expect(online.configured).toBe(true);
    expect(online.reason).toBeNull();
    expect(online.metadataKeys).toContain("runtimeCapabilities");
    expect(online.metadataKeys).toContain("agentPresetCatalog");
    expect(online.capabilities).toMatchObject({
      modelCatalog: true,
      permissionCatalog: true,
      createAndStartSession: true,
      startTurn: true,
      interruptTurn: true,
      commands: true,
      attachments: true,
    });
  });

  it("publishes usable DSH capabilities to the Server instead of an empty set", () => {
    const published = surfaces["online"]!.published;
    for (const capabilityId of [
      "session.send_message",
      "session.interrupt",
      "catalog.model",
      "catalog.permission",
      "session.commands",
      "runtime.attachment",
    ]) {
      expect(published[capabilityId], capabilityId).toMatchObject({
        supported: true,
        available: true,
      });
    }
  });

  it("keeps listing DSH when no Bridge is registered", () => {
    for (const mode of ["offline", "boom"] as const) {
      const surface = surfaces[mode]!;
      expect(surface.available, mode).toBe(true);
      expect(surface.configured, mode).toBe(true);
      expect(surface.reason, mode).toBeNull();
      expect(surface.metadataKeys, mode).not.toContain("runtimeCapabilities");
      expect(surface.capabilities["startTurn"], mode).toBe(false);
    }
  });

  it("leaves probe() as the reachability check used by configuration/start", () => {
    expect(surfaces["probeOnline"]).toMatchObject({ available: true, configured: true });
    expect(surfaces["probeOffline"]).toMatchObject({
      available: false,
      configured: false,
      reason: "请启动 DSH，并启用手机连接插件。",
    });
  });
});
