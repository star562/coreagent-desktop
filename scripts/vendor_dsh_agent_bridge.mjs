// Vendor the prebuilt Agents Anywhere agent bridge (DSH 0.3.x line) into
// plugins/dsh-agent-bridge so first launch never needs a registry round-trip
// for the remote-control bundle. Replaces vendor_dsh_bridge.mjs, which
// extracted the v2 bridge from a DSH NEXT asar.
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
const appRoot = join(import.meta.dirname, "..");
const BRIDGE_NAME = "@agents-anywhere/dsh-agent-bridge";
const BRIDGE_VERSION = "1.2.1";
const destination = join(appRoot, "plugins", "dsh-agent-bridge");
const tarballUrl =
  process.argv[2] ??
  `https://registry.npmjs.org/@agents-anywhere/dsh-agent-bridge/-/dsh-agent-bridge-${BRIDGE_VERSION}.tgz`;

const scratch = mkdtempSync(join(tmpdir(), "coreagent-agent-bridge-"));
const tarballPath = join(scratch, "bridge.tgz");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: appRoot,
    stdio: "inherit",
    ...options,
  });
  if (result.status !== 0) {
    throw new Error(`${command} exited with status ${result.status ?? "unknown"}`);
  }
}

if (/^https?:/u.test(tarballUrl)) {
  run("curl", ["-sSL", "--fail", "--max-time", "120", tarballUrl, "-o", tarballPath]);
} else {
  cpSync(tarballUrl, tarballPath);
}

// Extract the published package (prebuilt lib/, locale/, patch) to the plugin
// root. tar strips the leading "package/" component.
rmSync(destination, { recursive: true, force: true });
mkdirSync(destination, { recursive: true });
run("tar", ["-xzf", tarballPath, "-C", destination, "--strip-components=1"]);

const manifest = JSON.parse(
  readFileSync(join(destination, "package.json"), "utf8"),
);
if (manifest.name !== BRIDGE_NAME || manifest.version !== BRIDGE_VERSION) {
  throw new Error(
    `Unexpected bridge package: ${manifest.name}@${manifest.version}`,
  );
}

// CoreAgent keeps Agents Anywhere in the left sidebar only and removes the
// upstream conversation tab/entry. Re-apply the fork after every re-vendor so
// fetching the published package never silently restores the conversation UI.
function patchVendoredBridge(root) {
  const edits = [
    [
        "lib/log-ChSimiGI.js",
        "const STARTUP_DIAGNOSTICS_PATH = `${MANAGEMENT_PATH}/startup-diagnostics`;\nconst DEFAULT_PLACEMENT_SETTINGS = {\n\tsidebar: false,\n\tconversation: true\n};\nconst DEFAULT_ROUTER_SETTINGS = { port: 0 };",
        "const STARTUP_DIAGNOSTICS_PATH = `${MANAGEMENT_PATH}/startup-diagnostics`;\nconst DEFAULT_PLACEMENT_SETTINGS = {\n\tsidebar: true,\n\tconversation: false,\n\tversion: 3\n};\nconst DEFAULT_ROUTER_SETTINGS = { port: 0 };"
    ],
    [
        "lib/panel.js",
        "\t\t/**\n\t\t* Keep Agent Bridge's main-column page and Plugins detail section registered and toggle\n\t\t* its conversation-view tab according to placement preferences (left-sidebar entry is intentionally omitted).\n\t\t*/\n\t\tfunction registerBridgeEntrySlots(ctx, { label, placement, components }) {",
        "\t\t/**\n\t\t* Keep Agent Bridge's main-column page and Plugins detail section registered and toggle\n\t\t* its sidebar entry according to placement preferences. CoreAgent only surfaces Agent\n\t\t* Bridge in the left sidebar; conversation tabs are intentionally not registered.\n\t\t*/\n\t\tfunction registerBridgeEntrySlots(ctx, { label, placement, components }) {"
    ],
    [
        "lib/panel.js",
        "\t\t\t}, components.Page));\n\t\t\tlet configSection;\n\t\t\tlet view;\n\t\t\tconst disposeDynamic = () => {\n\t\t\t\tconfigSection?.();\n\t\t\t\tview?.();\n\t\t\t\tconfigSection = void 0;\n\t\t\t\tview = void 0;\n\t\t\t};\n\t\t\tconst sync = () => {",
        "\t\t\t}, components.Page));\n\t\t\tlet configSection;\n\t\t\tlet sidebar;\n\t\t\tconst disposeDynamic = () => {\n\t\t\t\tsidebar?.();\n\t\t\t\tconfigSection?.();\n\t\t\t\tsidebar = void 0;\n\t\t\t\tconfigSection = void 0;\n\t\t\t};\n\t\t\tconst sync = () => {"
    ],
    [
        "lib/panel.js",
        "\t\t\t\t\t}, Section));\n\t\t\t\t}\n\t\t\t\tif (current.conversation && view === void 0) view = slots.inject(\"conversation.view\", () => slots.register({\n\t\t\t\t\tname: \"conversation.view\",\n\t\t\t\t\tid: BRIDGE_VIEW_ID,\n\t\t\t\t\torder: 55,\n\t\t\t\t\tlocale: \"agent-bridge\",\n\t\t\t\t\tlabel,\n\t\t\t\t\tinject: () => face\n\t\t\t\t}, components.View));\n\t\t\t\telse if (!current.conversation && view !== void 0) {\n\t\t\t\t\tview();\n\t\t\t\t\tview = void 0;\n\t\t\t\t}\n\t\t\t};",
        "\t\t\t\t\t}, Section));\n\t\t\t\t}\n\t\t\t\tif (current.sidebar && components.Glyph !== void 0 && sidebar === void 0) {\n\t\t\t\t\tconst Glyph = components.Glyph;\n\t\t\t\t\tsidebar = slots.inject(\"sidebar.panellist\", () => slots.register({\n\t\t\t\t\t\tname: \"sidebar.panellist\",\n\t\t\t\t\t\tid: BRIDGE_PANEL_ID,\n\t\t\t\t\t\torder: 55,\n\t\t\t\t\t\tlocale: \"agent-bridge\",\n\t\t\t\t\t\tlabel,\n\t\t\t\t\t\tinject: () => face\n\t\t\t\t\t}, Glyph));\n\t\t\t\t} else if (!current.sidebar && sidebar !== void 0) {\n\t\t\t\t\tsidebar();\n\t\t\t\t\tsidebar = void 0;\n\t\t\t\t}\n\t\t\t};"
    ],
    [
        "lib/panel.js",
        "\t\t\t\"display.sidebarLabel\": \"在左侧边栏显示\",\n\t\t\t\"display.sidebarDesc\": \"左侧边栏加一个 Agent Bridge 入口，点开直接进入这个页面。\",\n\t\t\t\"display.conversationLabel\": \"在会话区显示\",\n\t\t\t\"display.conversationDesc\": \"会话的视图标签里加一个 Agent Bridge，不离开会话就能查看与管理连接。\",\n\t\t\t\"performance.title\": \"性能\",\n\t\t\t\"performance.streamOptimizeLabel\": \"流式输出优化\",",
        "\t\t\t\"display.sidebarLabel\": \"在左侧边栏显示\",\n\t\t\t\"display.sidebarDesc\": \"左侧边栏加一个 Agent Bridge 入口，点开直接进入这个页面。\",\n\t\t\t\"performance.title\": \"性能\",\n\t\t\t\"performance.streamOptimizeLabel\": \"流式输出优化\","
    ],
    [
        "lib/panel.js",
        "\t\t\t\"display.sidebarLabel\": \"Show in the left sidebar\",\n\t\t\t\"display.sidebarDesc\": \"Adds an Agent Bridge entry to the left sidebar that opens this page.\",\n\t\t\t\"display.conversationLabel\": \"Show in conversations\",\n\t\t\t\"display.conversationDesc\": \"Adds an Agent Bridge tab beside each conversation to manage connections without leaving it.\",\n\t\t\t\"performance.title\": \"Performance\",\n\t\t\t\"performance.streamOptimizeLabel\": \"Optimize streaming output\",",
        "\t\t\t\"display.sidebarLabel\": \"Show in the left sidebar\",\n\t\t\t\"display.sidebarDesc\": \"Adds an Agent Bridge entry to the left sidebar that opens this page.\",\n\t\t\t\"performance.title\": \"Performance\",\n\t\t\t\"performance.streamOptimizeLabel\": \"Optimize streaming output\","
    ],
    [
        "lib/panel.js",
        "\t\t\t\ttarget: \"_blank\",\n\t\t\t\trel: \"noreferrer\",\n\t\t\t\tchildren\n\t\t\t});",
        "\t\t\t\ttarget: \"_blank\",\n\t\t\t\trel: \"noreferrer\",\n\t\t\t\tonClick: (event) => {\n\t\t\t\t\tevent.preventDefault();\n\t\t\t\t\topenExternal(href);\n\t\t\t\t},\n\t\t\t\tchildren\n\t\t\t});"
    ],
    [
        "lib/panel.js",
        "\t\t}\n\t\tasync function callManagement(body, signal) {\n\t\t\tconst response = await fetch(MANAGEMENT_PATH, {\n\t\t\t\tmethod: body ? \"POST\" : \"GET\",\n\t\t\t\tcache: \"no-store\",\n\t\t\t\t...signal ? { signal } : {},\n\t\t\t\t...body ? {\n\t\t\t\t\theaders: { \"content-type\": \"application/json\" },\n\t\t\t\t\tbody: JSON.stringify(body)\n\t\t\t\t} : {}\n\t\t\t});\n\t\t\tif (response.status === 404 || response.status === 503) throw new ManagementError(\"unavailable\", response.status);\n\t\t\tconst value = await response.json().catch(() => void 0);",
        "\t\t}\n\t\tasync function callManagement(body, signal) {\n\t\t\tlet response;\n\t\t\ttry {\n\t\t\t\tresponse = await fetch(MANAGEMENT_PATH, {\n\t\t\t\t\tmethod: body ? \"POST\" : \"GET\",\n\t\t\t\t\tcache: \"no-store\",\n\t\t\t\t\tsignal: signal ?? AbortSignal.timeout(2e4),\n\t\t\t\t\t...body ? {\n\t\t\t\t\t\theaders: { \"content-type\": \"application/json\" },\n\t\t\t\t\t\tbody: JSON.stringify(body)\n\t\t\t\t\t} : {}\n\t\t\t\t});\n\t\t\t} catch (error) {\n\t\t\t\tconst cause = error?.cause;\n\t\t\t\tif (!signal && (cause?.name === \"TimeoutError\" || cause?.name === \"AbortError\" || error?.name === \"TimeoutError\" || error?.name === \"AbortError\")) {\n\t\t\t\t\tthrow new Error(\"管理请求超时，请稍后重试\");\n\t\t\t\t}\n\t\t\t\tthrow error;\n\t\t\t}\n\t\t\tif (response.status === 404 || response.status === 503) throw new ManagementError(\"unavailable\", response.status);\n\t\t\tconst value = await response.json().catch(() => void 0);"
    ],
    [
        "lib/panel.js",
        "\t\t}\n\t\tfunction openExternal(url) {\n\t\t\twindow.open(url, \"_blank\", \"noopener,noreferrer\");\n\t\t}\n\t\tfunction isLifecycleAction(label) {",
        "\t\t}\n\t\tfunction openExternal(url) {\n\t\t\tif (!url) {\n\t\t\t\tconsole.warn(\"[agent-bridge] openExternal called without a URL\");\n\t\t\t\treturn;\n\t\t\t}\n\t\t\tconst fallbackOpen = () => {\n\t\t\t\ttry {\n\t\t\t\t\twindow.open(url, \"_blank\");\n\t\t\t\t} catch (error) {\n\t\t\t\t\tconsole.warn(\"[agent-bridge] window.open failed\", error);\n\t\t\t\t}\n\t\t\t};\n\t\t\tconst api = window.coreagent;\n\t\t\tif (api && typeof api.openExternalUrl === \"function\") {\n\t\t\t\tPromise.resolve(api.openExternalUrl(url)).then((result) => {\n\t\t\t\t\tif (!result || result.ok === false) {\n\t\t\t\t\t\tconsole.warn(\"[agent-bridge] openExternalUrl rejected\", result && result.message);\n\t\t\t\t\t\tfallbackOpen();\n\t\t\t\t\t}\n\t\t\t\t}).catch((error) => {\n\t\t\t\t\tconsole.warn(\"[agent-bridge] openExternalUrl failed\", error);\n\t\t\t\t\tfallbackOpen();\n\t\t\t\t});\n\t\t\t\treturn;\n\t\t\t}\n\t\t\tfallbackOpen();\n\t\t}\n\t\tfunction isLifecycleAction(label) {"
    ],
    [
        "lib/panel.js",
        "\t\t\t\t\t\tsetLoginUrl(url);\n\t\t\t\t\t\topenExternal(url);\n\t\t\t\t\t}\n\t\t\t\t});",
        "\t\t\t\t\t\tsetLoginUrl(url);\n\t\t\t\t\t\topenExternal(url);\n\t\t\t\t\t} else if (pending) {\n\t\t\t\t\t\tsetError(`未能获取授权链接。请在浏览器打开 ${pending.verificationUri || \"https://v3.agents-anywhere.com/activate\"} 并输入代码 ${pending.userCode || \"\"}`);\n\t\t\t\t\t} else {\n\t\t\t\t\t\tsetError(\"登录请求已发送，但未返回授权信息，请重试或查看日志。\");\n\t\t\t\t\t}\n\t\t\t\t});"
    ],
    [
        "lib/panel.js",
        "\t\t\t\t\trole: \"status\",\n\t\t\t\t\tchildren: t(\"common.loading\")\n\t\t\t\t}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToggleRow, {\n\t\t\t\t\tlabel: t(\"display.conversationLabel\"),\n\t\t\t\t\tdescription: t(\"display.conversationDesc\"),\n\t\t\t\t\tchecked: pending.conversation ?? value.conversation,\n\t\t\t\t\tdisabled: pending.conversation !== void 0,\n\t\t\t\t\tonChange: (next) => {\n\t\t\t\t\t\tupdate(\"conversation\", next);\n\t\t\t\t\t}\n\t\t\t\t})\n\t\t\t});",
        "\t\t\t\t\trole: \"status\",\n\t\t\t\t\tchildren: t(\"common.loading\")\n\t\t\t\t}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, {\n\t\t\t\t\tchildren: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToggleRow, {\n\t\t\t\t\t\tlabel: t(\"display.sidebarLabel\"),\n\t\t\t\t\t\tdescription: t(\"display.sidebarDesc\"),\n\t\t\t\t\t\tchecked: pending.sidebar ?? value.sidebar,\n\t\t\t\t\t\tdisabled: pending.sidebar !== void 0,\n\t\t\t\t\t\tonChange: (next) => {\n\t\t\t\t\t\t\tupdate(\"sidebar\", next);\n\t\t\t\t\t\t}\n\t\t\t\t\t})]\n\t\t\t\t})\n\t\t\t});"
    ],
    [
        "lib/panel.js",
        "\t\t}\n\t\t// src/panel/placement.ts\n\t\t/** Browser store for toggling where Agent Bridge appears outside the Plugins page (sidebar & conversation view). */\n\t\tfunction isPlacementSettings(value) {\n\t\t\tif (!value || typeof value !== \"object\" || Array.isArray(value)) return false;\n\t\t\tconst record = value;\n\t\t\treturn typeof record.sidebar === \"boolean\" && typeof record.conversation === \"boolean\";\n\t\t}\n\t\tfunction createBridgePlacement() {",
        "\t\t}\n\t\t// src/panel/placement.ts\n\t\t/** Browser store for toggling where Agent Bridge appears outside the Plugins page (left sidebar only). */\n\t\tfunction isPlacementSettings(value) {\n\t\t\tif (!value || typeof value !== \"object\" || Array.isArray(value)) return false;\n\t\t\tconst record = value;\n\t\t\treturn typeof record.sidebar === \"boolean\" && record.conversation === false && record.version === 3;\n\t\t}\n\t\tfunction createBridgePlacement() {"
    ],
    [
        "lib/index.js",
        "\t\t\treturn bundled;\n\t\t}\n\t\tconst semverCmp = compareConnectorSemver(active.version, this.bundledMeta.version);\n\t\tif (!(semverCmp > 0 || semverCmp === 0 && active.commit !== this.bundledMeta.commit && active.baseBundledCommit === this.bundledMeta.commit)) {\n\t\t\tawait this.writeState({ failedShas: state.failedShas });",
        "\t\t\treturn bundled;\n\t\t}\n\t\t// CoreAgent pins the bundled connector (DSH Next desktop approach):\n\t\t// hot-update caches ship unpatched builds that bypass local fixes.\n\t\tconst semverCmp = -1;\n\t\tif (!(semverCmp > 0 || semverCmp === 0 && active.commit !== this.bundledMeta.commit && active.baseBundledCommit === this.bundledMeta.commit)) {\n\t\t\tawait this.writeState({ failedShas: state.failedShas });"
    ],
    [
        "lib/index.js",
        "\t\t\tlog: this.log\n\t\t});\n\t\tthis.enableAutoUpdate = options.enableAutoUpdate ?? (process.env.DSH_BRIDGE_CONNECTOR_AUTO_UPDATE !== \"0\" && process.env.NODE_ENV !== \"test\");\n\t\tthis.autoUpdateInitialDelayMs = options.autoUpdateInitialDelayMs ?? AUTO_UPDATE_INITIAL_DELAY_MS;\n\t\tthis.autoUpdateIntervalMs = options.autoUpdateIntervalMs ?? AUTO_UPDATE_INTERVAL_MS;",
        "\t\t\tlog: this.log\n\t\t});\n\t\tthis.enableAutoUpdate = false;\n\t\tthis.autoUpdateInitialDelayMs = options.autoUpdateInitialDelayMs ?? AUTO_UPDATE_INITIAL_DELAY_MS;\n\t\tthis.autoUpdateIntervalMs = options.autoUpdateIntervalMs ?? AUTO_UPDATE_INTERVAL_MS;"
    ],
    [
        "lib/index.js",
        "\t\t\tpairings: [...this.pairings.values()].map((item) => ({ ...item })),\n\t\t\t...this.agents.length > 0 ? { agents: this.agents.map((item) => ({ ...item })) } : {},\n\t\t\t...this.lastError ? { lastError: this.lastError } : {},\n\t\t\tupdate: this.updater.snapshot(this.settings.autoUpdate !== false)\n\t\t};\n\t}",
        "\t\t\tpairings: [...this.pairings.values()].map((item) => ({ ...item })),\n\t\t\t...this.agents.length > 0 ? { agents: this.agents.map((item) => ({ ...item })) } : {},\n\t\t\t...this.lastError ? { lastError: this.lastError } : {}\n\t\t};\n\t}"
    ],
    [
        "lib/index.js",
        "const writeOrchesSettings = orchesStore.write;\n// src/placement-settings.ts\n/** Machine-local UI entry visibility preferences (`placement.json`) for sidebar and conversation views. */\nfunction parsePlacementSettings(value, base = DEFAULT_PLACEMENT_SETTINGS) {\n\tif (!value || typeof value !== \"object\" || Array.isArray(value)) throw new Error(\"Invalid placement settings\");\n\tconst record = value;\n\tif (record.sidebar !== void 0 && typeof record.sidebar !== \"boolean\") throw new Error(\"Invalid placement settings: sidebar must be a boolean\");\n\tif (record.conversation !== void 0 && typeof record.conversation !== \"boolean\") throw new Error(\"Invalid placement settings: conversation must be a boolean\");\n\treturn {\n\t\tsidebar: record.sidebar ?? base.sidebar,\n\t\tconversation: record.conversation ?? base.conversation\n\t};\n}",
        "const writeOrchesSettings = orchesStore.write;\n// src/placement-settings.ts\n/** Machine-local UI entry visibility preferences (`placement.json`). CoreAgent keeps Agent Bridge in the left sidebar only. */\nfunction parsePlacementSettings(value, base = DEFAULT_PLACEMENT_SETTINGS) {\n\tif (!value || typeof value !== \"object\" || Array.isArray(value)) throw new Error(\"Invalid placement settings\");\n\tconst record = value;\n\tif (record.version !== void 0 && record.version !== 1 && record.version !== 2 && record.version !== 3) throw new Error(\"Invalid placement settings: version must be 1, 2, or 3\");\n\tif (record.sidebar !== void 0 && typeof record.sidebar !== \"boolean\") throw new Error(\"Invalid placement settings: sidebar must be a boolean\");\n\treturn {\n\t\tsidebar: true,\n\t\tconversation: false,\n\t\tversion: 3\n\t};\n}"
    ],
    [
        "lib/index.js",
        "\t\t\t\t\t\t\t\tbridge.aap.setStreamOptimizationEnabled(saved.optimizeLargeOutput);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorToggle\") {\n\t\t\t\t\t\t\t\tif (typeof body.enabled !== \"boolean\") throw new Error(\"Invalid connector enabled flag\");\n\t\t\t\t\t\t\t\tawait requireConnector().setEnabled(body.enabled);",
        "\t\t\t\t\t\t\t\tbridge.aap.setStreamOptimizationEnabled(saved.optimizeLargeOutput);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorToggle\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tif (typeof body.enabled !== \"boolean\") throw new Error(\"Invalid connector enabled flag\");\n\t\t\t\t\t\t\t\tawait requireConnector().setEnabled(body.enabled);"
    ],
    [
        "lib/index.js",
        "\t\t\t\t\t\t\t\tif (typeof body.enabled !== \"boolean\") throw new Error(\"Invalid connector autoUpdate flag\");\n\t\t\t\t\t\t\t\tawait requireConnector().setAutoUpdate(body.enabled);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorCheckUpdate\") await requireConnector().checkForUpdate();\n\t\t\t\t\t\t\telse if (body.action === \"connectorStart\") await requireConnector().start();\n\t\t\t\t\t\t\telse if (body.action === \"connectorOpenDesktop\") await requireConnector().openDesktop();\n\t\t\t\t\t\t\telse if (body.action === \"connectorRefresh\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().refresh({ forceProfile: true });\n\t\t\t\t\t\t\t} else if (body.action === \"connectorLoginStart\") {\n\t\t\t\t\t\t\t\tif (body.serverUrl !== void 0 && typeof body.serverUrl !== \"string\") throw new Error(\"Invalid server URL\");\n\t\t\t\t\t\t\t\tawait requireConnector().loginStart(body.serverUrl);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorLoginPoll\") await requireConnector().loginPoll();\n\t\t\t\t\t\t\telse if (body.action === \"connectorLoginCancel\") await requireConnector().loginCancel();\n\t\t\t\t\t\t\telse if (body.action === \"connectorOnline\") {\n\t\t\t\t\t\t\t\tconst mode = body.mode === void 0 ? void 0 : body.mode === \"encrypted\" || body.mode === \"normal\" ? body.mode : (() => {\n\t\t\t\t\t\t\t\t\tthrow new Error(\"Invalid device mode\");\n\t\t\t\t\t\t\t\t})();\n\t\t\t\t\t\t\t\tawait requireConnector().goOnline(mode);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorOffline\") await requireConnector().goOffline();\n\t\t\t\t\t\t\telse if (body.action === \"connectorLogout\") await requireConnector().logout(Boolean(body.unbind));\n\t\t\t\t\t\t\telse if (body.action === \"connectorResolvePairing\") {\n\t\t\t\t\t\t\t\tif (typeof body.pairingId !== \"string\" || !body.pairingId) throw new Error(\"Invalid pairing ID\");\n\t\t\t\t\t\t\t\tif (body.decision !== \"allow\" && body.decision !== \"approve\" && body.decision !== \"reject\") throw new Error(\"Invalid pairing decision\");\n\t\t\t\t\t\t\t\tif (body.sasCode !== void 0 && typeof body.sasCode !== \"string\") throw new Error(\"Invalid SAS code\");\n\t\t\t\t\t\t\t\tawait requireConnector().resolvePairing(body.pairingId, body.decision, body.sasCode);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorRefreshAgents\") await requireConnector().refreshAgents();\n\t\t\t\t\t\t\telse if (body.action === \"connectorToggleAgent\") {\n\t\t\t\t\t\t\t\tif (typeof body.agentId !== \"string\" || !body.agentId) throw new Error(\"Invalid agent ID\");\n\t\t\t\t\t\t\t\tif (typeof body.enabled !== \"boolean\") throw new Error(\"Invalid agent enabled flag\");",
        "\t\t\t\t\t\t\t\tif (typeof body.enabled !== \"boolean\") throw new Error(\"Invalid connector autoUpdate flag\");\n\t\t\t\t\t\t\t\tawait requireConnector().setAutoUpdate(body.enabled);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorCheckUpdate\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().checkForUpdate();\n\t\t\t\t\t\t\t} else if (body.action === \"connectorStart\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().start();\n\t\t\t\t\t\t\t} else if (body.action === \"connectorOpenDesktop\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().openDesktop();\n\t\t\t\t\t\t\t} else if (body.action === \"connectorRefresh\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().refresh({ forceProfile: true });\n\t\t\t\t\t\t\t} else if (body.action === \"connectorLoginStart\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tif (body.serverUrl !== void 0 && typeof body.serverUrl !== \"string\") throw new Error(\"Invalid server URL\");\n\t\t\t\t\t\t\t\tawait requireConnector().loginStart(body.serverUrl);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorLoginPoll\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().loginPoll();\n\t\t\t\t\t\t\t} else if (body.action === \"connectorLoginCancel\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().loginCancel();\n\t\t\t\t\t\t\t} else if (body.action === \"connectorOnline\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tconst mode = body.mode === void 0 ? void 0 : body.mode === \"encrypted\" || body.mode === \"normal\" ? body.mode : (() => {\n\t\t\t\t\t\t\t\t\tthrow new Error(\"Invalid device mode\");\n\t\t\t\t\t\t\t\t})();\n\t\t\t\t\t\t\t\tawait requireConnector().goOnline(mode);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorOffline\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().goOffline();\n\t\t\t\t\t\t\t} else if (body.action === \"connectorLogout\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().logout(Boolean(body.unbind));\n\t\t\t\t\t\t\t} else if (body.action === \"connectorResolvePairing\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tif (typeof body.pairingId !== \"string\" || !body.pairingId) throw new Error(\"Invalid pairing ID\");\n\t\t\t\t\t\t\t\tif (body.decision !== \"allow\" && body.decision !== \"approve\" && body.decision !== \"reject\") throw new Error(\"Invalid pairing decision\");\n\t\t\t\t\t\t\t\tif (body.sasCode !== void 0 && typeof body.sasCode !== \"string\") throw new Error(\"Invalid SAS code\");\n\t\t\t\t\t\t\t\tawait requireConnector().resolvePairing(body.pairingId, body.decision, body.sasCode);\n\t\t\t\t\t\t\t} else if (body.action === \"connectorRefreshAgents\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tawait requireConnector().refreshAgents();\n\t\t\t\t\t\t\t} else if (body.action === \"connectorToggleAgent\") {\n\t\t\t\t\t\t\t\trefreshConnector = false;\n\t\t\t\t\t\t\t\tif (typeof body.agentId !== \"string\" || !body.agentId) throw new Error(\"Invalid agent ID\");\n\t\t\t\t\t\t\t\tif (typeof body.enabled !== \"boolean\") throw new Error(\"Invalid agent enabled flag\");"
    ],
    [
        "lib/connector.js",
        "function expiryIso(body, nowMs) {\n\tconst rec = asRecord$3(body);\n\tif (typeof rec.expires_at === \"string\" && Number.isFinite(Date.parse(rec.expires_at))) return rec.expires_at;\n\tif (typeof rec.expires_in === \"number\" && Number.isFinite(rec.expires_in)) return new Date(nowMs + rec.expires_in * 1e3).toISOString();\n}\nfunction parseUser(raw) {",
        "function expiryIso(body, nowMs) {\n\tconst rec = asRecord$3(body);\n\tconst fromExpiresIn = typeof rec.expires_in === \"number\" && Number.isFinite(rec.expires_in) && rec.expires_in > 0 ? new Date(nowMs + rec.expires_in * 1e3).toISOString() : void 0;\n\tif (typeof rec.expires_at === \"string\" && Number.isFinite(Date.parse(rec.expires_at))) {\n\t\t// CoreAgent: some cloud deployments stamp expires_at from a skewed clock\n\t\t// (already in the past), which would kill the device flow before the\n\t\t// first poll. Only trust it when meaningfully in the future; otherwise\n\t\t// fall back to the relative expires_in budget.\n\t\tif (Date.parse(rec.expires_at) > nowMs + 3e4) return rec.expires_at;\n\t\treturn fromExpiresIn ?? new Date(nowMs + 6e5).toISOString();\n\t}\n\treturn fromExpiresIn;\n}\nfunction parseUser(raw) {"
    ]
  ];
  for (const [file, from, to] of edits) {
    const filePath = join(root, file);
    const before = readFileSync(filePath, "utf8");
    if (!before.includes(from)) {
      throw new Error(`Agents Anywhere placement patch no longer matches ${file}`);
    }
    writeFileSync(filePath, before.replace(from, to));
  }
}
patchVendoredBridge(destination);

// Install the bridge's runtime dependency closure flat (npm hoists, no
// workspace links). --ignore-scripts: the published lib is prebuilt and no
// dependency needs a postinstall for the packaged app.
const depsScratch = join(scratch, "deps");
mkdirSync(depsScratch, { recursive: true });
writeFileSync(
  join(depsScratch, "package.json"),
  `${JSON.stringify(
    {
      name: "coreagent-agent-bridge-deps",
      private: true,
      dependencies: manifest.dependencies ?? {},
    },
    null,
    2,
  )}\n`,
);
run("npm", [
  "install",
  "--ignore-scripts",
  "--no-audit",
  "--no-fund",
  "--omit=dev",
  "--registry=https://registry.npmjs.org",
], { cwd: depsScratch });

const depsModules = join(depsScratch, "node_modules");
const destinationModules = join(destination, "node_modules");
mkdirSync(destinationModules, { recursive: true });
const packages = [];
for (const entry of readdirSync(depsModules, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
  if (entry.name.startsWith("@")) {
    for (const sub of readdirSync(join(depsModules, entry.name), {
      withFileTypes: true,
    })) {
      if (!sub.isDirectory()) continue;
      const rel = `${entry.name}/${sub.name}`;
      cpSync(join(depsModules, rel), join(destinationModules, rel), {
        recursive: true,
        dereference: true,
      });
      packages.push(`node_modules/${rel}`);
    }
  } else {
    cpSync(join(depsModules, entry.name), join(destinationModules, entry.name), {
      recursive: true,
      dereference: true,
    });
    packages.push(`node_modules/${entry.name}`);
  }
}

// Native router/agent binaries must stay executable after copy.
function chmodExecutables(root) {
  if (!existsSync(root)) return;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "bin" || entry.name === "prebuilds") {
        for (const file of readdirSync(path)) {
          const filePath = join(path, file);
          if (statSync(filePath).isFile()) chmodSync(filePath, 0o755);
        }
      } else {
        chmodExecutables(path);
      }
    } else if (/\.(?:node|dylib|so)$/u.test(entry.name)) {
      chmodSync(path, 0o755);
    }
  }
}
chmodExecutables(destinationModules);

// DSH internals resolve from the workspace virtual store during development;
// packaging replaces these links with real hoisted copies.
const runtimePeers = [
  "@deepseek-ai/cordis",
  "@deepseek-ai/schemastery",
  "@deepseek-ai/dsh-client-connection",
  "@deepseek-ai/dsh-home-paths",
  "@deepseek-ai/dsh-jobs",
  "@deepseek-ai/dsh-mcp-client",
  "@deepseek-ai/dsh-permission-presets",
  "@deepseek-ai/dsh-scope",
  "@deepseek-ai/dsh-typert-protocol",
];
for (const name of runtimePeers) {
  const linkPath = join(destinationModules, ...name.split("/"));
  mkdirSync(dirname(linkPath), { recursive: true });
  rmSync(linkPath, { force: true });
  symlinkSync(
    join("..", "..", "..", "..", "node_modules", ".pnpm", "node_modules", ...name.split("/")),
    linkPath,
    "dir",
  );
}

writeFileSync(
  join(destination, ".vendor-source.json"),
  `${JSON.stringify(
    {
      source: `npm:${BRIDGE_NAME}@${BRIDGE_VERSION}`,
      tarball: tarballUrl,
      packages,
    },
    null,
    2,
  )}\n`,
);

rmSync(scratch, { recursive: true, force: true });
console.log(
  `Vendored ${BRIDGE_NAME}@${BRIDGE_VERSION} (${packages.length} dependency packages) into ${relative(appRoot, destination)}`,
);
