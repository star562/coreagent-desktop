import {
  execFileSync,
  spawn,
  spawnSync,
  type ChildProcessByStdio,
} from "node:child_process";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  readlinkSync,
  rmdirSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import type { BigIntStats } from "node:fs";
import { createRequire } from "node:module";
import { createConnection } from "node:net";
import { basename, dirname, join, relative, resolve } from "node:path";
import type { Readable } from "node:stream";
import {
  Document,
  isMap as isYamlMap,
  isSeq as isYamlSeq,
  parseDocument,
  type YAMLMap,
} from "yaml";
import {
  buildRuntimeChildSearchPath,
  createIsolatedRuntimeEnvironment,
  type CoreAgentPaths,
} from "@coreagent/path-policy";
import type {
  RuntimeCompatibility,
  RuntimeState,
  RuntimeStatus,
} from "@coreagent/contracts";
import {
  fetchOpenAiCompatibleModel,
  migrateLegacyCoreAgentModelConfig,
  normalizeOpenAiModel,
  parseOpenAiModelListing,
  upsertOpenAiCompatibleProviderConfig,
  writeCredentialRef,
} from "./local-model-config.js";
import { startupTrace, traceAsync, traceSync } from "./startup-trace.js";

export {
  fetchOpenAiCompatibleModel,
  migrateLegacyCoreAgentModelConfig,
  normalizeOpenAiModel,
  parseOpenAiModelListing,
  upsertOpenAiCompatibleProviderConfig,
  writeCredentialRef,
};
export type {
  FetchOpenAiCompatibleModelOptions,
  NormalizedOpenAiModel,
  OpenAiCompatibleModelProbe,
  UpsertOpenAiProviderConfigInput,
  UpsertOpenAiProviderConfigResult,
} from "./local-model-config.js";

export const CORE_AGENT_PROFILE_NAME = "coreagent-p0";

/**
 * pnpm auto-installs every missing peer of a community plugin. Wide peer
 * ranges (`>=0.1.7-rc.1 <0.3.0-0`) then resolve to the oldest release, which
 * predates the DSH internals this build pins and crashes the Runtime at import
 * time. Deriving the override set from the bundled DSH manifest keeps every
 * Profile on the exact copies this CoreAgent build was tested against.
 */
export const PROFILE_PEER_OVERRIDES = {
  "@deepseek-ai/cordis": "4.2.1",
  "@deepseek-ai/dsh-hmr": "0.3.0-rc.4",
  "@deepseek-ai/cordis-plugin-include": "1.2.1",
  "@deepseek-ai/cordis-plugin-loader": "1.2.1",
  "@deepseek-ai/cordis-plugin-timer": "1.3.1",
  "@deepseek-ai/dsh-acp-app": "0.3.0-rc.4",
  // WorkBuddy imports these through wide peer ranges. They are not listed as
  // dependencies of the bundled DSH package, so the manifest-derived guard
  // below cannot discover them on its own.
  "@deepseek-ai/dsh-agent": "0.3.0-rc.4",
  "@deepseek-ai/dsh-agent-loop": "0.3.0-rc.4",
  "@deepseek-ai/dsh-agent-instructions": "0.3.0-rc.4",
  "@deepseek-ai/dsh-agent-tool-presentation": "0.3.0-rc.4",
  "@deepseek-ai/dsh-app-boot": "0.3.0-rc.4",
  "@deepseek-ai/dsh-attachment": "0.3.0-rc.4",
  // The Agents Anywhere agent bridge imports these at runtime; pin them so
  // wide community peer ranges cannot drift the profile onto older copies.
  "@deepseek-ai/dsh-client-connection": "0.3.0-rc.4",
  "@deepseek-ai/dsh-jobs": "0.3.0-rc.4",
  "@deepseek-ai/dsh-permission-presets": "0.3.0-rc.4",
  // New 0.3.0 internals on the bundled DSH manifest.
  "@deepseek-ai/dsh-sdk-preset": "0.3.0-rc.4",
  "@deepseek-ai/dsh-latest-reminder": "0.3.0-rc.4",
  "@deepseek-ai/dsh-read-aloud-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-client-ui-exec-host": "0.3.0-rc.4",
  "@deepseek-ai/dsh-session-auto-resume": "0.3.0-rc.4",
  "@deepseek-ai/dsh-client-ui-connectors": "0.3.0-rc.4",
  "@deepseek-ai/dsh-office-frame-forwarding-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-base": "0.3.0-rc.4",
  "@deepseek-ai/dsh-brand": "0.3.0-rc.4",
  "@deepseek-ai/dsh-client-ui-agent-preset": "0.3.0-rc.4",
  "@deepseek-ai/dsh-client-ui-cordis": "0.3.0-rc.4",
  "@deepseek-ai/dsh-cmdline": "0.3.0-rc.4",
  "@deepseek-ai/dsh-command-compact": "0.3.0-rc.4",
  "@deepseek-ai/dsh-command-goal": "0.3.0-rc.4",
  "@deepseek-ai/dsh-commands": "0.3.0-rc.4",
  "@deepseek-ai/dsh-compaction-basic": "0.3.0-rc.4",
  "@deepseek-ai/dsh-compaction-tool-result-pruner": "0.3.0-rc.4",
  "@deepseek-ai/dsh-cordis-client-runner": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-inspector-profile": "0.3.0-rc.4",
  "@deepseek-ai/dsh-fs-local": "0.3.0-rc.4",
  "@deepseek-ai/dsh-goal": "0.3.0-rc.4",
  "@deepseek-ai/dsh-goal-round-driver": "0.3.0-rc.4",
  "@deepseek-ai/dsh-headless": "0.3.0-rc.4",
  "@deepseek-ai/dsh-home-paths": "0.3.0-rc.4",
  "@deepseek-ai/dsh-jobs-local": "0.3.0-rc.4",
  "@deepseek-ai/dsh-launch-environment": "0.3.0-rc.4",
  "@deepseek-ai/dsh-mcp-client": "0.3.0-rc.4",
  "@deepseek-ai/dsh-official-bundles": "0.3.0-rc.4",
  "@deepseek-ai/dsh-persona": "0.3.0-rc.4",
  "@deepseek-ai/dsh-plan-mode": "0.3.0-rc.4",
  "@deepseek-ai/dsh-pwsh-local": "0.3.0-rc.4",
  "@deepseek-ai/dsh-pwsh-sandbox": "0.3.0-rc.4",
  "@deepseek-ai/dsh-schedule": "0.3.0-rc.4",
  "@deepseek-ai/dsh-sdk-app": "0.3.0-rc.4",
  "@deepseek-ai/dsh-sdk-minimal": "0.3.0-rc.4",
  "@deepseek-ai/dsh-session-persistence-sqlite": "0.3.0-rc.4",
  "@deepseek-ai/dsh-session-projection": "0.3.0-rc.4",
  "@deepseek-ai/dsh-session-reference": "0.3.0-rc.4",
  "@deepseek-ai/dsh-skill": "0.3.0-rc.4",
  "@deepseek-ai/dsh-skill-filesystem": "0.3.0-rc.4",
  "@deepseek-ai/dsh-skill-office": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-workspace-dependencies": "0.3.0-rc.4",
  "@deepseek-ai/dsh-terminal": "0.3.0-rc.4",
  "@deepseek-ai/dsh-terminal-bash": "0.3.0-rc.4",
  "@deepseek-ai/dsh-time-context": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tmux-context": "0.3.0-rc.4",
  "@deepseek-ai/dsh-token-meter": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-ask-user": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-bash": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-bash-persistent": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-cordis": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-present": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-fs": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-fs-search": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-goal": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-jobs": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-pwsh": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-pwsh-persistent": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-schedule": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-skill": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-str-replace-editor": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-subagent": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-subagent-control": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-todo": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-web": "0.3.0-rc.4",
  "@deepseek-ai/dsh-tool-workflow": "0.3.0-rc.4",
  "@deepseek-ai/dsh-web-app": "0.3.0-rc.4",
  "@deepseek-ai/dsh-workflow-ptc": "0.3.0-rc.4",
  "@deepseek-ai/schemastery": "3.20.1",
  "@deepseek-ai/dsh-http-proxy": "0.3.0-rc.4",
  "@deepseek-ai/dsh-mcp-resources": "0.3.0-rc.4",
  "@deepseek-ai/dsh-plugin-manager": "0.3.0-rc.4",
  "@deepseek-ai/dsh-atomic-write": "0.3.0-rc.4",
  "@deepseek-ai/dsh-agent-preset": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-voice-input-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-auto-review": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-cot-translation-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-badge-skill-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-ralph-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-session-titles-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-terminal-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-liveshare": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-session-search": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-tool-worktree": "0.3.0-rc.4",
  // 0.3.0 split the CUA bundle into the runtime, computer-use service and
  // animation overlays; dsh-cua-bundle stopped publishing at 0.3.0-rc.1.
  "@deepseek-ai/dsh-cua": "0.3.0-rc.4",
  "@deepseek-ai/dsh-computer-use": "0.3.0-rc.4",
  "@deepseek-ai/dsh-cua-animations": "0.3.0-rc.4",
  "@deepseek-ai/dsh-cua-mcp": "0.3.0-rc.4",
  "@deepseek-ai/dsh-timeline": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-plugin-market-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-experimental-forge-bundle": "0.3.0-rc.4",
  "@deepseek-ai/dsh-deepseek-chat-import": "0.3.0-rc.4",
  "@deepseek-ai/dsh-fs": "0.3.0-rc.4",
  "@deepseek-ai/dsh-host-webserver": "0.3.0-rc.4",
  "@deepseek-ai/dsh-llm": "0.3.0-rc.4",
  "@deepseek-ai/dsh-llm-pi-ai": "0.3.0-rc.4",
  "@deepseek-ai/dsh-scope": "0.3.0-rc.4",
  "@deepseek-ai/dsh-session": "0.3.0-rc.4",
  "@deepseek-ai/dsh-session-persistence": "0.3.0-rc.4",
  "@deepseek-ai/dsh-settings": "0.3.0-rc.4",
  "@deepseek-ai/dsh-typert-protocol": "0.3.0-rc.4",
  "@deepseek-ai/dsh-util-crypto": "0.3.0-rc.4",
  "@deepseek-ai/dsh-util-values": "0.3.0-rc.4",
  // Not on the DSH manifest, but imported by community model/provider plugins
  // that declare a wide `>=0.1.7-rc.1` peer range. Pin it to the same baseline.
  "@deepseek-ai/dsh-credentials": "0.3.0-rc.4",
  "@deepseek-ai/dsh-error": "0.3.0-rc.4",
  "@deepseek-ai/dsh-authorization": "0.3.0-rc.4",
  // Armory declares a wide `>=0.1.5-rc.1` peer on dsh-tools; without an
  // explicit pin pnpm resolves a drifting copy into its virtual store.
  "@deepseek-ai/dsh-tools": "0.3.0-rc.4"
  } as const;


export const DEFAULT_FREE_MODEL_BUNDLE = {
  name: "@ebony-vinyl/dsh-our-free-model",
  version: "3.1.5",
  runtimeVersion: "0.3.0-rc.4",
  timeoutMs: 600_000,
} as const;

export const DEFAULT_FREE_SEARCH_BUNDLE = {
  name: "dsh-free-search",
  version: "1.4.5",
  runtimeVersion: "0.3.0-rc.4",
  timeoutMs: 600_000,
} as const;

export const RESIDENT_BUNDLES = [
  DEFAULT_FREE_MODEL_BUNDLE,
  DEFAULT_FREE_SEARCH_BUNDLE,
  {
    name: "dsh-connect-workbuddy",
    version: "5.43.1",
    runtimeVersion: "0.3.0-rc.4",
    timeoutMs: 600_000,
  },
  {
    // Armory owns the expert/skill/connector boards. Pin it so a profile
    // refresh cannot drift to an unverified board implementation.
    name: "dsh-armory",
    version: "2.5.21",
    runtimeVersion: "0.3.0-rc.4",
    timeoutMs: 600_000,
  },
] as const;

const WORKBUDDY_ENTRY_ID = "dsh-connect-workbuddy";

/**
 * Internal upgrade guard for bundles CoreAgent installs itself. These are not
 * a user-facing product surface: the Host writes the exact versions and the
 * DSH baseline it verified to an owner-only manifest so a later harness
 * upgrade can detect drift before resident code is loaded.
 */
export const CORE_AGENT_DSH_BASELINE = "0.3.0-rc.4" as const;

const PROFILE_NAME = CORE_AGENT_PROFILE_NAME;
const SAFE_PROFILE_NAME = "coreagent-safe";
// Production runtimes never need the development hot-reload servers. Leaving
// them on costs ~2s at boot (two watchers plus inspector handshakes) and makes
// shutdown depend on SIGKILL. The generated overlay is passed via --patch so
// the user's own cordis.patch.yml stays untouched.
const PRODUCTION_PATCH_FILE_NAME = "coreagent-production.patch.yml";
const PRODUCTION_PATCH_CONTENT = [
  "- id: hmr",
  "  disabled: true",
  "- id: client-hmr",
  "  disabled: true",
  "",
].join("\n");
const BUNDLE_NAME = "@coreagent/runtime-bundle";
const BRIDGE_BUNDLE_NAME = "@agents-anywhere/dsh-agent-bridge";
const BRIDGE_BUNDLE_SOURCE = "plugins/dsh-agent-bridge";
const BASE_BUNDLE = "@deepseek-ai/dsh-base";
const WEB_BUNDLE = "@deepseek-ai/dsh-web-app";
export const OFFICIAL_PLUGIN_MARKET_BUNDLE =
  "@deepseek-ai/dsh-experimental-plugin-market-bundle";
const READY_PATTERN = /dsh web:\s+(http:\/\/127\.0\.0\.1:(\d+)\/\?token=[A-Za-z0-9_-]{32,})/;
const MAX_LOG_LINES = 160;

export interface RuntimeSupervisorOptions {
  appRoot: string;
  paths: CoreAgentPaths;
  workspace: string;
  allowUnverifiedDsh?: boolean;
  extensionIntegrityVerifier?: ExtensionBundleIntegrityVerifier;
}

export interface RuntimeStartOptions {
  safeMode?: boolean;
}

interface LaunchCommand {
  binary: string;
  binaryPath: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
}

interface HeartbeatFile {
  bundle: string;
  pid: number;
  createdAt: string;
  version: string;
}

export interface CompatibilityManifest {
  manifestVersion: number;
  dshVersion: string;
  cordisVersion: string;
  cordisPlugins: Record<string, string>;
  nodeVersion: string;
  electronMajor: number;
  bundles: string[];
  extensionBundle: {
    name: string;
    files: Record<string, string>;
  };
  patchTargets: string[];
  slots: string[];
  residentBundles?: Array<{
    name: string;
    version: string;
    dshVersion: string;
  }>;
  remoteContracts: Array<{
    service: string;
    package: string;
    file: string;
    marker: string;
  }>;
  onboarding: {
    namespace: string;
    field: string;
    version: string;
  };
  testedAt: string;
}

export interface CompatibilityAssessment {
  compatibility: RuntimeCompatibility;
  failures: string[];
  onboardingVerified: boolean;
}

export interface DshRuntimeReady {
  baseUrl: string;
  authenticatedUrl: string;
  port: number;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function isMap(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Older CoreAgent builds wrote this row in addition to the row that
 * dsh-connect-workbuddy already ships in its package patch. DSH mounts both
 * package patches and the profile patch into one Loader tree, so the second
 * row is a duplicate id and prevents the settings section from activating.
 * Remove only the automatically generated shape; user-authored config stays.
 */
function removeLegacyDuplicateWorkBuddyRows(document: Document): boolean {
  if (!isYamlSeq(document.contents)) return false;
  const items = document.contents.items;
  let changed = false;
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const entry = items[index];
    if (
      isYamlMap(entry) &&
      entry.get("id") === WORKBUDDY_ENTRY_ID &&
      entry.get("name") === WORKBUDDY_ENTRY_ID &&
      !entry.has("config") &&
      !entry.has("disabled")
    ) {
      document.deleteIn([index]);
      changed = true;
    }
  }
  return changed;
}

const MCP_CLIENT_PLUGIN_NAME = "@deepseek-ai/dsh-mcp-client";

/**
 * Read the serverName set owned by CoreAgent's connector catalog. Those rows
 * are registered by @coreagent/runtime-bundle, so a leftover `mcp-client`
 * row in the profile patch would reserve the same `serverName` twice and DSH
 * would fail activation with "serverName ... is already in use".
 */
function coreAgentConnectorServerNames(coreAgentHome: string): Set<string> {
  const names = new Set<string>();
  try {
    const record = readJson<{ connectors?: Array<{ serverName?: unknown }> }>(
      join(coreAgentHome, "coreagent", "connectors.json"),
    );
    for (const connector of record.connectors ?? []) {
      if (typeof connector.serverName === "string" && connector.serverName !== "") {
        names.add(connector.serverName);
      }
    }
  } catch {
    // No connector ledger yet.
  }
  return names;
}

function isDuplicateConnectorRow(
  node: unknown,
  owned: ReadonlySet<string>,
): boolean {
  if (!isYamlMap(node)) return false;
  if (node.get("name") !== MCP_CLIENT_PLUGIN_NAME) return false;
  const config = node.get("config");
  if (!isYamlMap(config)) return false;
  const serverName = config.get("serverName");
  return typeof serverName === "string" && owned.has(serverName);
}

function removeDuplicateCoreAgentConnectorRows(
  document: Document,
  coreAgentHome: string,
): boolean {
  if (!isYamlSeq(document.contents)) return false;
  const owned = coreAgentConnectorServerNames(coreAgentHome);
  if (owned.size === 0) return false;
  const items = document.contents.items;
  let changed = false;
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const entry = items[index];
    if (isDuplicateConnectorRow(entry, owned)) {
      document.deleteIn([index]);
      changed = true;
      continue;
    }
    if (!isYamlMap(entry)) continue;
    const inserted = entry.get("insert");
    if (!isYamlSeq(inserted)) continue;
    for (let child = inserted.items.length - 1; child >= 0; child -= 1) {
      if (!isDuplicateConnectorRow(inserted.items[child], owned)) continue;
      inserted.items.splice(child, 1);
      changed = true;
    }
    if (inserted.items.length === 0) {
      document.deleteIn([index]);
      changed = true;
    }
  }
  return changed;
}

function removeLegacyDuplicateWorkBuddyEntry(patchPath: string): boolean {
  if (!existsSync(patchPath)) return false;
  const text = readFileSync(patchPath, "utf8");
  if (text.trim() === "") return false;
  const document = parseDocument(text, { prettyErrors: true });
  if (document.errors.length > 0) return false;
  if (!removeLegacyDuplicateWorkBuddyRows(document)) return false;
  writeFileSync(patchPath, document.toString(), { mode: 0o600 });
  chmodSync(patchPath, 0o600);
  return true;
}

function removeDuplicateCoreAgentConnectorEntry(
  patchPath: string,
  coreAgentHome: string,
): boolean {
  if (!existsSync(patchPath)) return false;
  const text = readFileSync(patchPath, "utf8");
  if (text.trim() === "") return false;
  const document = parseDocument(text, { prettyErrors: true });
  if (document.errors.length > 0) return false;
  if (!removeDuplicateCoreAgentConnectorRows(document, coreAgentHome)) {
    return false;
  }
  writeFileSync(patchPath, document.toString(), { mode: 0o600 });
  chmodSync(patchPath, 0o600);
  return true;
}

function requireCompatibilityField(
  manifest: Partial<CompatibilityManifest>,
  field: keyof CompatibilityManifest,
): void {
  if (manifest[field] === undefined || manifest[field] === null) {
    throw new Error(`CoreAgent compatibility manifest is missing "${field}"`);
  }
}

export function loadCompatibilityManifest(appRoot: string): CompatibilityManifest {
  const path = join(appRoot, "compatibility", "manifest.json");
  if (!existsSync(path)) {
    throw new Error(`CoreAgent compatibility manifest is missing: ${path}`);
  }
  const manifest = readJson<Partial<CompatibilityManifest>>(path);
  for (const field of [
    "manifestVersion",
    "dshVersion",
    "cordisVersion",
    "cordisPlugins",
    "nodeVersion",
    "electronMajor",
    "bundles",
    "extensionBundle",
    "patchTargets",
    "slots",
    "remoteContracts",
    "onboarding",
    "testedAt",
  ] as const) {
    requireCompatibilityField(manifest, field);
  }
  const extensionBundle = manifest.extensionBundle;
  if (
    !Array.isArray(manifest.bundles) ||
    !isMap(manifest.cordisPlugins) ||
    Object.entries(manifest.cordisPlugins).length === 0 ||
    Object.entries(manifest.cordisPlugins).some(
      ([packageName, version]) =>
        !packageName.startsWith("@deepseek-ai/cordis-plugin-") ||
        typeof version !== "string" ||
        version.trim() === "",
    ) ||
    !isMap(extensionBundle) ||
    typeof extensionBundle.name !== "string" ||
    !isMap(extensionBundle.files) ||
    Object.keys(extensionBundle.files).length === 0 ||
    Object.entries(extensionBundle.files).some(
      ([path, digest]) =>
        path.trim() === "" ||
        path.startsWith("/") ||
        path.split(/[\\/]/).includes("..") ||
        typeof digest !== "string" ||
        !/^[a-f0-9]{64}$/i.test(digest),
    ) ||
    !Array.isArray(manifest.patchTargets) ||
    !Array.isArray(manifest.slots) ||
    !Array.isArray(manifest.remoteContracts) ||
    manifest.remoteContracts.some(
      (contract) =>
        !isMap(contract) ||
        typeof contract.service !== "string" ||
        contract.service.trim() === "" ||
        typeof contract.package !== "string" ||
        contract.package.trim() === "" ||
        typeof contract.file !== "string" ||
        contract.file.trim() === "" ||
        contract.file.startsWith("/") ||
        contract.file.split(/[\\/]/).includes("..") ||
        typeof contract.marker !== "string" ||
        contract.marker.trim() === "",
    ) ||
    !isMap(manifest.onboarding) ||
    typeof manifest.onboarding.namespace !== "string" ||
    typeof manifest.onboarding.field !== "string" ||
    typeof manifest.onboarding.version !== "string"
  ) {
    throw new Error("CoreAgent compatibility manifest has an invalid contract shape");
  }
  return manifest as CompatibilityManifest;
}

export interface ExtensionBundleIntegrityVerifier {
  verify(
    appRoot: string,
    contract: CompatibilityManifest["extensionBundle"],
  ): string[];
  reset(): void;
}

interface ExtensionIntegrityCacheEntry {
  readonly fingerprints: readonly string[];
}

interface ExtensionBundleVerification {
  failures: string[];
  fingerprints: string[] | null;
}

function extensionIntegrityCacheKey(
  appRoot: string,
  contract: CompatibilityManifest["extensionBundle"],
): string {
  let canonicalRoot = resolve(appRoot);
  try {
    canonicalRoot = realpathSync(appRoot);
  } catch {
    // Missing roots are reported by the verification pass below.
  }
  const entries = Object.entries(contract.files)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([path, digest]) => `${path}:${digest.toLowerCase()}`);
  return [canonicalRoot, contract.name, ...entries].join("\u0000");
}

function extensionFileFingerprint(stat: BigIntStats): string {
  return `${stat.dev}:${stat.ino}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}`;
}

function sortedExtensionEntries(
  contract: CompatibilityManifest["extensionBundle"],
): Array<[string, string]> {
  return Object.entries(contract.files).sort(([left], [right]) =>
    left.localeCompare(right),
  );
}

function verifyExtensionBundleFully(
  appRoot: string,
  contract: CompatibilityManifest["extensionBundle"],
): ExtensionBundleVerification {
  const bundleRoot = resolve(appRoot, "plugins", "coreagent-runtime");
  const failures: string[] = [];
  if (contract.name !== BUNDLE_NAME) {
    failures.push(
      `extension bundle contract expected ${BUNDLE_NAME}, got ${contract.name}`,
    );
  }
  const entries = sortedExtensionEntries(contract);

  const fingerprints: string[] = [];
  for (const [relativePath, expectedDigest] of entries) {
    const target = resolve(bundleRoot, relativePath);
    const pathFromBundle = relative(bundleRoot, target);
    if (
      pathFromBundle === "" ||
      pathFromBundle.startsWith("..") ||
      resolve(bundleRoot, pathFromBundle) !== target
    ) {
      failures.push(`extension bundle contains an unsafe path: ${relativePath}`);
      continue;
    }
    try {
      const stat = lstatSync(target, { bigint: true });
      if (!stat.isFile() || stat.isSymbolicLink()) {
        failures.push(`extension bundle entry is not a regular file: ${relativePath}`);
        continue;
      }
      fingerprints.push(extensionFileFingerprint(stat));
      const actualDigest = createHash("sha256")
        .update(readFileSync(target))
        .digest("hex");
      if (actualDigest !== expectedDigest.toLowerCase()) {
        failures.push(
          `extension bundle digest mismatch: ${relativePath} (expected ${expectedDigest}, got ${actualDigest})`,
        );
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        failures.push(`extension bundle file is missing: ${relativePath}`);
        continue;
      }
      failures.push(
        `extension bundle file could not be verified: ${relativePath}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  if (failures.length > 0 || fingerprints.length !== entries.length) {
    return { failures, fingerprints: null };
  }
  return { failures, fingerprints };
}

// Strict, fail-closed verification. Every call hashes every pinned file and
// never reads or writes a cache.
export function verifyExtensionBundleIntegrity(
  appRoot: string,
  contract: CompatibilityManifest["extensionBundle"],
): string[] {
  return verifyExtensionBundleFully(appRoot, contract).failures;
}

export function createExtensionBundleIntegrityVerifier(): ExtensionBundleIntegrityVerifier {
  const cache = new Map<string, ExtensionIntegrityCacheEntry>();
  return {
    verify(appRoot, contract) {
      const verifyStart = performance.now();
      const bundleRoot = resolve(appRoot, "plugins", "coreagent-runtime");
      const entries = sortedExtensionEntries(contract);
      const cacheKey = extensionIntegrityCacheKey(appRoot, contract);
      const cached = cache.get(cacheKey);
      if (
        contract.name === BUNDLE_NAME &&
        cached !== undefined &&
        cached.fingerprints.length === entries.length
      ) {
        let stillValid = true;
        for (let index = 0; index < entries.length; index += 1) {
          const relativePath = entries[index]![0];
          const target = resolve(bundleRoot, relativePath);
          const pathFromBundle = relative(bundleRoot, target);
          if (
            pathFromBundle === "" ||
            pathFromBundle.startsWith("..") ||
            resolve(bundleRoot, pathFromBundle) !== target
          ) {
            stillValid = false;
            break;
          }
          try {
            const stat = lstatSync(target, { bigint: true });
            if (
              stat.isSymbolicLink() ||
              !stat.isFile() ||
              extensionFileFingerprint(stat) !== cached.fingerprints[index]
            ) {
              stillValid = false;
              break;
            }
          } catch {
            stillValid = false;
            break;
          }
        }
        if (stillValid) {
          startupTrace("integrity.verify", {
            hit: "metadata-cache",
            entries: entries.length,
            ms: Number((performance.now() - verifyStart).toFixed(1)),
          });
          return [];
        }
      }
      const fullStart = performance.now();
      const verification = verifyExtensionBundleFully(appRoot, contract);
      startupTrace("integrity.verify", {
        hit: "full-hash",
        entries: entries.length,
        ms: Number((performance.now() - fullStart).toFixed(1)),
        totalMs: Number((performance.now() - verifyStart).toFixed(1)),
        failures: verification.failures.length,
      });
      if (verification.failures.length > 0 || verification.fingerprints === null) {
        cache.delete(cacheKey);
        return verification.failures;
      }
      cache.set(cacheKey, { fingerprints: verification.fingerprints });
      return [];
    },
    reset() {
      cache.clear();
    },
  };
}

function verifyRuntimeVersions(
  appRoot: string,
  manifest: CompatibilityManifest,
): string[] {
  const failures: string[] = [];
  const dshPackageJson = createRequire(import.meta.url).resolve(
    "@deepseek-ai/dsh/package.json",
  );
  try {
    const cordisPackageJson = resolvePackageJson(
      "@deepseek-ai/cordis",
      dshPackageJson,
    );
    const cordisVersion = packageVersion(cordisPackageJson);
    if (cordisVersion !== manifest.cordisVersion) {
      failures.push(
        `Cordis: expected ${manifest.cordisVersion}, got ${cordisVersion}`,
      );
    }

    const appBootPackageJson = resolvePackageJson(
      "@deepseek-ai/dsh-app-boot",
      dshPackageJson,
    );
    const loaderPackageJson = resolvePackageJson(
      "@deepseek-ai/cordis-plugin-loader",
      appBootPackageJson,
    );
    const runtimeCordisPackageJson = resolvePackageJson(
      "@deepseek-ai/cordis",
      loaderPackageJson,
    );
    if (
      realpathSync(runtimeCordisPackageJson) !==
      realpathSync(cordisPackageJson)
    ) {
      failures.push(
        "Cordis runtime graph is split between DSH and cordis-plugin-loader",
      );
    }

    for (const [packageName, expectedVersion] of Object.entries(
      manifest.cordisPlugins,
    ).sort(([left], [right]) => left.localeCompare(right))) {
      const packageJson = resolvePackageJson(packageName, appBootPackageJson);
      const actualVersion = packageVersion(packageJson);
      if (actualVersion !== expectedVersion) {
        failures.push(
          `${packageName}: expected ${expectedVersion}, got ${actualVersion}`,
        );
      }
    }
  } catch (error) {
    failures.push(
      `Cordis version could not be verified: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  try {
    const runtimeNode = resolveRuntimeNode(appRoot);
    const nodeVersionStart = performance.now();
    const nodeVersion = execFileSync(runtimeNode.binary, ["--version"], {
      encoding: "utf8",
      timeout: 5_000,
      env: runtimeNode.runAsNode
        ? { ...process.env, ELECTRON_RUN_AS_NODE: "1" }
        : process.env,
    })
      .trim()
      .replace(/^v/, "");
    startupTrace("runtimeNode.version:exec", {
      ms: Number((performance.now() - nodeVersionStart).toFixed(1)),
    });
    if (nodeVersion !== manifest.nodeVersion) {
      failures.push(
        `Runtime Node: expected ${manifest.nodeVersion}, got ${nodeVersion}`,
      );
    }
  } catch (error) {
    failures.push(
      `Runtime Node version could not be verified: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const electronVersion = process.versions.electron;
  if (electronVersion !== undefined) {
    const electronMajor = Number(electronVersion.split(".")[0]);
    if (electronMajor !== manifest.electronMajor) {
      failures.push(
        `Electron: expected major ${manifest.electronMajor}, got ${electronVersion}`,
      );
    }
  }
  return failures;
}

function resolvePackageJson(packageName: string, dshPackageJson: string): string {
  const fromDsh = createRequire(dshPackageJson);
  return fromDsh.resolve(`${packageName}/package.json`);
}

function packageVersion(packageJson: string): string {
  const manifest = readJson<{ version?: string }>(packageJson);
  if (typeof manifest.version !== "string" || manifest.version.length === 0) {
    throw new Error(`Package version is missing: ${packageJson}`);
  }
  return manifest.version;
}

function packageClient(packageJson: string): string {
  return join(dirname(packageJson), "lib", "client.js");
}

export function assessDshCompatibility(
  appRoot: string,
  allowUnverified = false,
  extensionIntegrityVerifier?: ExtensionBundleIntegrityVerifier,
): CompatibilityAssessment {
  const manifest = loadCompatibilityManifest(appRoot);
  const requireFromHere = createRequire(import.meta.url);
  const dshPackageJson = requireFromHere.resolve("@deepseek-ai/dsh/package.json");
  const failures: string[] = [];
  const extensionIntegrityFailures: string[] = [];
  const checkedContracts = [
    "dsh-version",
    "cordis-version",
    "cordis-plugin-versions",
    "node-version",
    "electron-major",
    "bundle-order",
    "web-bundle-version",
    "patch-targets",
    "client-slots",
    "remote-contracts",
    "onboarding-contract",
    "coreagent-bundle-engine",
    "extension-bundle-integrity",
  ];

  const expectVersion = (label: string, packageJson: string, expected: string): void => {
    const actual = packageVersion(packageJson);
    if (actual !== expected) {
      failures.push(`${label}: expected ${expected}, got ${actual}`);
    }
  };

  expectVersion("DSH", dshPackageJson, manifest.dshVersion);
  failures.push(...verifyRuntimeVersions(appRoot, manifest));

  const expectedBundles = [
    BASE_BUNDLE,
    WEB_BUNDLE,
    OFFICIAL_PLUGIN_MARKET_BUNDLE,
    BUNDLE_NAME,
  ];
  if (
    manifest.bundles.length !== expectedBundles.length ||
    manifest.bundles.some((bundle, index) => bundle !== expectedBundles[index])
  ) {
    failures.push(
      `bundle order: expected ${expectedBundles.join(" -> ")}, got ${manifest.bundles.join(" -> ")}`,
    );
  }

  const webPackageJson = resolvePackageJson("@deepseek-ai/dsh-web-app", dshPackageJson);
  expectVersion("dsh-web-app", webPackageJson, manifest.dshVersion);

  const webPatch = readFileSync(join(dirname(webPackageJson), "cordis.patch.yml"), "utf8");
  for (const target of manifest.patchTargets) {
    if (!webPatch.includes(`id: ${target}`)) {
      failures.push(`patch target is missing from dsh-web-app: ${target}`);
    }
  }

  const sidebarPackageJson = resolvePackageJson(
    "@deepseek-ai/dsh-client-ui-sidebar",
    dshPackageJson,
  );
  const conversationPackageJson = resolvePackageJson(
    "@deepseek-ai/dsh-client-ui-conversation",
    dshPackageJson,
  );
  const layoutPackageJson = resolvePackageJson(
    "@deepseek-ai/dsh-client-ui-layout",
    dshPackageJson,
  );
  const settingsPackageJson = resolvePackageJson(
    "@deepseek-ai/dsh-client-ui-settings",
    dshPackageJson,
  );
  const modelSelectionPackageJson = resolvePackageJson(
    "@deepseek-ai/dsh-client-ui-model-selection",
    dshPackageJson,
  );
  const sidebarClient = readFileSync(packageClient(sidebarPackageJson), "utf8");
  const conversationClient = readFileSync(packageClient(conversationPackageJson), "utf8");
  const modelSelectionClient = readFileSync(packageClient(modelSelectionPackageJson), "utf8");
  const layoutClient = readFileSync(packageClient(layoutPackageJson), "utf8");
  const settingsSlotContract = readFileSync(
    join(
      dirname(settingsPackageJson),
      "lib",
      "types",
      "client",
      "contract",
      "slots.d.ts",
    ),
    "utf8",
  );
  for (const slot of manifest.slots) {
    const source = slot === "main" || slot === "shell.overlay"
      ? layoutClient
      : slot.startsWith("conversation.input.model")
        ? modelSelectionClient
        : slot.startsWith("conversation.")
          ? conversationClient
          : slot.startsWith("settings.")
            ? settingsSlotContract
            : sidebarClient;
    if (!source.includes(slot)) {
      failures.push(`client slot is missing upstream: ${slot}`);
    }
  }

  for (const bundle of manifest.residentBundles ?? []) {
    if (
      typeof bundle.name !== "string" ||
      bundle.name.trim() === "" ||
      typeof bundle.version !== "string" ||
      bundle.version.trim() === "" ||
      bundle.dshVersion !== manifest.dshVersion
    ) {
      failures.push(
        `resident bundle baseline is invalid: ${String(bundle.name ?? "unknown")}`,
      );
    }
  }

  for (const contract of manifest.remoteContracts) {
    const packageJson = resolvePackageJson(contract.package, dshPackageJson);
    expectVersion(contract.package, packageJson, manifest.dshVersion);
    const source = readFileSync(join(dirname(packageJson), contract.file), "utf8");
    if (!source.includes(contract.marker)) {
      failures.push(
        `remote contract is missing upstream: ${contract.service} (${contract.marker})`,
      );
    }
  }

  const settingsModelsPackageJson = resolvePackageJson(
    "@deepseek-ai/dsh-client-ui-settings-models",
    dshPackageJson,
  );
  const settingsModelsClient = readFileSync(packageClient(settingsModelsPackageJson), "utf8");
  const onboardingVersionPattern = new RegExp(
    "WELCOME_NOTICE_VERSION\\s*=\\s*[\"'`]" +
      escapeRegExp(manifest.onboarding.version) +
      "[\"'`]",
  );
  let onboardingVerified = false;
  if (
    !settingsModelsClient.includes(manifest.onboarding.namespace) ||
    !settingsModelsClient.includes(manifest.onboarding.field) ||
    !onboardingVersionPattern.test(settingsModelsClient)
  ) {
    failures.push("onboarding acknowledgement contract changed upstream");
  } else {
    onboardingVerified = true;
  }

  const coreBundlePackageJson = join(
    appRoot,
    "plugins",
    "coreagent-runtime",
    "package.json",
  );
  const coreBundle = readJson<{ engines?: { dsh?: string } }>(coreBundlePackageJson);
  if (coreBundle.engines?.dsh !== manifest.dshVersion) {
    failures.push(
      `CoreAgent runtime bundle requires DSH ${String(coreBundle.engines?.dsh)}, manifest pins ${manifest.dshVersion}`,
    );
  }
  extensionIntegrityFailures.push(
    ...(extensionIntegrityVerifier
      ? extensionIntegrityVerifier.verify(appRoot, manifest.extensionBundle)
      : verifyExtensionBundleIntegrity(appRoot, manifest.extensionBundle)),
  );
  failures.push(...extensionIntegrityFailures);

  return {
    compatibility: {
      status:
        extensionIntegrityFailures.length > 0
          ? "incompatible"
          : failures.length === 0
          ? "verified"
          : allowUnverified
            ? "unverified-override"
            : "incompatible",
      manifestVersion: manifest.manifestVersion,
      dshVersion: manifest.dshVersion,
      checkedContracts,
      failures,
    },
    failures,
    onboardingVerified,
  };
}

export function compatibilityFailureMessage(failures: string[]): string {
  return [
    "DSH 升级兼容性检查未通过。正常模式已停止，避免加载未验证的扩展契约。",
    ...failures.map((failure) => `- ${failure}`),
    "可使用安全模式仅加载官方 base 与 web Bundle；开发环境也可通过 CORECONA_ALLOW_UNVERIFIED_DSH=1 临时绕过。",
  ].join("\n");
}

export function verifyDshCompatibility(
  appRoot: string,
  allowUnverified = false,
): RuntimeCompatibility {
  const assessment = assessDshCompatibility(appRoot, allowUnverified);
  if (assessment.compatibility.status === "incompatible") {
    throw new Error(compatibilityFailureMessage(assessment.failures));
  }
  return assessment.compatibility;
}

export function parseDshRuntimeReady(line: string): DshRuntimeReady | null {
  const match = line.match(READY_PATTERN);
  if (match === null) return null;
  const authenticatedUrl = match[1];
  if (authenticatedUrl === undefined) return null;
  const url = new URL(authenticatedUrl);
  const token = url.searchParams.get("token");
  if (
    url.protocol !== "http:" ||
    url.hostname !== "127.0.0.1" ||
    url.pathname !== "/" ||
    token === null ||
    !/^[A-Za-z0-9_-]{32,}$/.test(token)
  ) {
    return null;
  }
  return {
    baseUrl: url.origin,
    authenticatedUrl,
    port: Number(url.port),
  };
}

export function redactRuntimeText(input: string): string {
  return input
    .replace(/([?&]token=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(authorization:\s*bearer\s+)[^\s]+/gi, "$1[REDACTED]")
    .replace(
      /\b([A-Z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD)[A-Z0-9_]*)\s*[:=]\s*([^\s,;]+)/gi,
      "$1=[REDACTED]",
    );
}

export function resolveLocalDshEntry(anchor = process.cwd()): string {
  const require = createRequire(import.meta.url);
  const packageJson = require.resolve("@deepseek-ai/dsh/package.json");
  // require.resolve yields physical paths; the anchor may traverse symlinks
  // (/tmp -> /private/tmp), so normalize both sides before the containment check.
  const anchorReal = existsSync(anchor) ? realpathSync(anchor) : resolve(anchor);
  if (relative(anchorReal, packageJson).startsWith("..")) {
    throw new Error(`Resolved DSH outside the CoreAgent installation: ${packageJson}`);
  }
  return join(dirname(packageJson), "lib", "bin.js");
}

export function resolveLocalNodeBinary(
  anchor = process.cwd(),
  platform: NodeJS.Platform = process.platform,
): string {
  const executable = platform === "win32" ? "node.exe" : "node";
  const candidates = [
    process.env.CORECONA_NODE_BINARY,
    join(anchor, "vendor", "node", "bin", executable),
    join(anchor, "vendor", "node", executable),
  ].filter((value): value is string => Boolean(value));
  for (const binary of candidates) {
    if (existsSync(binary)) return resolve(binary);
  }
  if (process.versions.electron === undefined) return process.execPath;
  throw new Error(
    "CoreAgent could not resolve vendor/node/bin/node; run `pnpm setup:node`",
  );
}

/** Packaged asar app root ends with `.asar`; dev and dir builds do not. */
export function isAsarAppRoot(appRoot: string): boolean {
  return appRoot.endsWith(".asar");
}

/**
 * Real on-disk root for files that standalone children (pnpm, the profile
 * symlinks) must read. asar contents are virtual to anything but Electron, so
 * unpacked trees live beside the archive at `<app>.asar.unpacked`.
 */
export function unpackedAppRoot(appRoot: string): string {
  return isAsarAppRoot(appRoot) ? `${appRoot}.unpacked` : appRoot;
}

/**
 * Remove a file or directory tree without Node's recursive `rm`.
 *
 * On Windows, `rmSync(path, { recursive: true })` is unsafe for the profile
 * tree: it follows directory junctions into their targets, so deleting a
 * profile link such as `node_modules/@coreagent/runtime-bundle` (a junction
 * into the packaged `app.asar.unpacked/plugins/coreagent-runtime`) wipes the
 * real bundle payload — the next launch then fails with ENOENT on its
 * package.json. Recursive `rm` also silently no-ops on paths containing
 * non-ASCII characters (e.g. `C:\Users\数据项素\…`), reporting a removal it
 * never made. Hand-walk instead: `unlink` files and links (a junction reports
 * as a symlink and is detached, never followed), `rmdir` real directories on
 * the way out. Single-entry calls are unaffected by either bug. Mirrors DSH
 * NEXT `profile/remove-tree`.
 */
export function removeTreeSync(path: string): void {
  let entry;
  try {
    entry = lstatSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  if (!entry.isDirectory() || entry.isSymbolicLink()) {
    try {
      unlinkSync(path);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      // Some Windows builds refuse unlink on a junction; rmdir detaches the
      // reparse point itself without touching the target.
      if (process.platform === "win32" && (code === "EPERM" || code === "EISDIR")) {
        rmdirSync(path);
      } else {
        throw error;
      }
    }
    return;
  }
  for (const name of readdirSync(path)) {
    removeTreeSync(join(path, name));
  }
  rmdirSync(path);
}

/**
 * Terminate a process AND its descendants. The Runtime spawns connector
 * subprocesses (uv / python / node helpers); killing only the direct child
 * leaves them orphaned, holding connector serverNames and ports so the next
 * session crash-loops ("serverName already in use", endless reconnect).
 * POSIX: the Runtime is spawned detached, so its process group can be
 * signalled in one call; older/stale trees without a group fall back to
 * enumerating descendants via ps. Windows: taskkill /T reaps the tree.
 */
export function killProcessTree(
  pid: number,
  signal: NodeJS.Signals = "SIGKILL",
): void {
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill.exe", ["/pid", String(pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });
    return;
  }
  try {
    process.kill(-pid, signal);
    return;
  } catch {
    // No such process group (stale tree from an older build): enumerate.
  }
  const descendants = new Set<number>([pid]);
  try {
    const table = execFileSync("ps", ["-eo", "pid=,ppid="], {
      encoding: "utf8",
    });
    const children = new Map<number, number[]>();
    for (const line of table.split("\n")) {
      const parts = line.trim().split(/\s+/);
      const child = Number(parts[0]);
      const parent = Number(parts[1]);
      if (!Number.isInteger(child) || !Number.isInteger(parent)) continue;
      const list = children.get(parent) ?? [];
      list.push(child);
      children.set(parent, list);
    }
    const queue = [pid];
    while (queue.length > 0) {
      const current = queue.pop() as number;
      for (const child of children.get(current) ?? []) {
        if (descendants.has(child)) continue;
        descendants.add(child);
        queue.push(child);
      }
    }
  } catch {
    // ps unavailable: fall through to signalling the root only.
  }
  for (const target of descendants) {
    try {
      process.kill(target, signal);
    } catch {
      // Already exited.
    }
  }
}

/**
 * Electron binary that runs Node work (the DSH Host) with ELECTRON_RUN_AS_NODE=1.
 * macOS uses the Helper so the child carries no Dock or single-instance
 * behaviour; other platforms use the main executable. Mirrors DSH NEXT.
 */
export function resolveElectronNodeBinary(
  execPath = process.execPath,
  platform: NodeJS.Platform = process.platform,
): string {
  if (platform !== "darwin") return execPath;
  const name = basename(execPath);
  // Already the Node-mode helper (a child re-deriving the binary): deriving
  // again would invent a nonexistent "Helper Helper.app".
  if (name.endsWith(" Helper")) return execPath;
  const contents = dirname(dirname(execPath));
  return join(
    contents,
    "Frameworks",
    `${name} Helper.app`,
    "Contents",
    "MacOS",
    `${name} Helper`,
  );
}

/**
 * DSH requires Node 24 (engines `^24.22.3`). A standalone vendor/node cannot
 * read app.asar, so in the packaged asar app the Host runs as Electron-as-node
 * (Electron 44 ships Node 24). Dev and non-asar builds keep vendor/node so the
 * existing launch contract is unchanged.
 */
export function resolveRuntimeNode(
  appRoot: string,
  platform: NodeJS.Platform = process.platform,
): {
  binary: string;
  runAsNode: boolean;
} {
  if (isAsarAppRoot(appRoot) && process.versions.electron !== undefined) {
    return { binary: resolveElectronNodeBinary(process.execPath, platform), runAsNode: true };
  }
  return {
    binary: resolveLocalNodeBinary(appRoot, platform),
    runAsNode: false,
  };
}

export function prepareCoreAgentSettings(
  paths: CoreAgentPaths,
  onboarding: CompatibilityManifest["onboarding"],
): string {
  mkdirSync(paths.root, { recursive: true, mode: 0o700 });
  const settingsPath = join(paths.root, "settings.yaml");
  const existingText = existsSync(settingsPath)
    ? readFileSync(settingsPath, "utf8")
    : "";
  const document = existingText.trim().length === 0
    ? new Document({})
    : parseDocument(existingText, { prettyErrors: true });
  if (document.errors.length > 0) {
    const detail = document.errors.map((error) => error.message).join("; ");
    throw new Error(`Refusing to modify invalid settings.yaml: ${detail}`);
  }
  const root = document.toJS() ?? {};
  if (!isMap(root)) {
    throw new Error("Refusing to modify settings.yaml because its root is not a map");
  }
  const currentLocale = root.locale;
  if (currentLocale !== undefined && !isMap(currentLocale)) {
    throw new Error(
      "Refusing to modify settings.yaml because locale is not a map",
    );
  }
  const currentLocalePreference = currentLocale?.preference;
  if (
    currentLocalePreference !== undefined &&
    typeof currentLocalePreference !== "string"
  ) {
    throw new Error(
      "Refusing to modify settings.yaml because locale.preference is not a string",
    );
  }
  const currentSection = root[onboarding.namespace];
  if (currentSection !== undefined && !isMap(currentSection)) {
    throw new Error(
      `Refusing to modify settings.yaml because ${onboarding.namespace} is not a map`,
    );
  }
  let changed = false;
  if (currentLocalePreference === undefined) {
    document.setIn(["locale", "preference"], "zh");
    changed = true;
  }
  if (currentSection?.[onboarding.field] !== onboarding.version) {
    document.setIn(
      [onboarding.namespace, onboarding.field],
      onboarding.version,
    );
    changed = true;
  }
  if (!changed) {
    ensureFileMode(settingsPath, 0o600);
    return settingsPath;
  }

  const rendered = document.toString();
  writeFileSync(
    settingsPath,
    rendered.endsWith("\n") ? rendered : `${rendered}\n`,
    { mode: 0o600 },
  );
  ensureFileMode(settingsPath, 0o600);
  return settingsPath;
}

function findPatchEntry(
  entries: readonly unknown[],
  id: string,
): { index: number; value: YAMLMap } | undefined {
  let found: { index: number; value: YAMLMap } | undefined;
  entries.forEach((entry, index) => {
    if (!isYamlMap(entry) || entry.get("id") !== id) return;
    if (found !== undefined) {
      throw new Error(`Refusing to modify cordis.patch.yml because entry "${id}" is duplicated`);
    }
    found = { index, value: entry };
  });
  return found;
}

export function prepareCoreAgentProfileSettings(
  paths: CoreAgentPaths,
  profileName: string,
  onboarding: CompatibilityManifest["onboarding"],
  options?: { migrateLegacyModels?: boolean },
): string {
  const profileDir = join(paths.profiles, profileName);
  mkdirSync(profileDir, { recursive: true, mode: 0o700 });
  const patchPath = join(profileDir, "cordis.patch.yml");
  const existingText = existsSync(patchPath)
    ? readFileSync(patchPath, "utf8")
    : "";
  const document = existingText.trim().length === 0
    ? new Document([])
    : parseDocument(existingText, { prettyErrors: true });
  if (document.errors.length > 0) {
    const detail = document.errors.map((error) => error.message).join("; ");
    throw new Error(`Refusing to modify invalid cordis.patch.yml: ${detail}`);
  }
  const root = document.contents;
  if (!isYamlSeq(root)) {
    throw new Error(
      "Refusing to modify cordis.patch.yml because its root is not a sequence",
    );
  }
  const entries = root.items;

  const locale = findPatchEntry(entries, "locale");
  const localeConfig = locale?.value.get("config");
  if (localeConfig !== undefined && !isYamlMap(localeConfig)) {
    throw new Error(
      'Refusing to modify cordis.patch.yml because entry "locale" config is not a map',
    );
  }
  const localePreference = isYamlMap(localeConfig)
    ? localeConfig.get("preference")
    : undefined;
  if (localePreference !== undefined && typeof localePreference !== "string") {
    throw new Error(
      "Refusing to modify cordis.patch.yml because locale.preference is not a string",
    );
  }

  const onboardingEntry = findPatchEntry(entries, onboarding.namespace);
  const onboardingConfig = onboardingEntry?.value.get("config");
  if (onboardingConfig !== undefined && !isYamlMap(onboardingConfig)) {
    throw new Error(
      `Refusing to modify cordis.patch.yml because entry "${onboarding.namespace}" config is not a map`,
    );
  }
  const onboardingValue = isYamlMap(onboardingConfig)
    ? onboardingConfig.get(onboarding.field)
    : undefined;

  const disabledEntries = ["ui-settings-account", "ui-account-notifications"];
  const disabledRows = disabledEntries.map((id) => {
    const entry = findPatchEntry(entries, id);
    const disabled = entry?.value.get("disabled");
    if (disabled !== undefined && typeof disabled !== "boolean") {
      throw new Error(
        `Refusing to modify cordis.patch.yml because entry "${id}" disabled is not a boolean`,
      );
    }
    return { id, entry };
  });

  const modelsEntry = findPatchEntry(entries, "ui-settings-models");
  const modelsConfig = modelsEntry?.value.get("config");
  if (modelsConfig !== undefined && !isYamlMap(modelsConfig)) {
    throw new Error(
      'Refusing to modify cordis.patch.yml because entry "ui-settings-models" config is not a map',
    );
  }
  const credentialOnboarding = isYamlMap(modelsConfig)
    ? modelsConfig.get("credentialOnboarding")
    : undefined;
  if (
    credentialOnboarding !== undefined &&
    typeof credentialOnboarding !== "boolean"
  ) {
    throw new Error(
      'Refusing to modify cordis.patch.yml because ui-settings-models.config.credentialOnboarding is not a boolean',
    );
  }

  let changed = false;
  if (locale === undefined) {
    document.add(
      document.createNode({ id: "locale", config: { preference: "zh" } }),
    );
    changed = true;
  } else if (localePreference === undefined) {
    document.setIn([locale.index, "config", "preference"], "zh");
    changed = true;
  }
  if (onboardingValue !== onboarding.version) {
    if (onboardingEntry === undefined) {
      document.add(
        document.createNode({
          id: onboarding.namespace,
          config: { [onboarding.field]: onboarding.version },
        }),
      );
    } else {
      document.setIn(
        [onboardingEntry.index, "config", onboarding.field],
        onboarding.version,
      );
    }
    changed = true;
  }
  for (const { id, entry } of disabledRows) {
    if (entry === undefined) {
      document.add(document.createNode({ id, disabled: true }));
      changed = true;
    } else if (entry.value.get("disabled") !== true) {
      document.setIn([entry.index, "disabled"], true);
      changed = true;
    }
  }
  if (credentialOnboarding !== false) {
    if (modelsEntry === undefined) {
      document.add(
        document.createNode({
          id: "ui-settings-models",
          config: { credentialOnboarding: false },
        }),
      );
    } else {
      document.setIn(
        [modelsEntry.index, "config", "credentialOnboarding"],
        false,
      );
    }
    changed = true;
  }
  if (
    options?.migrateLegacyModels !== false &&
    migrateLegacyCoreAgentModelConfig(document)
  ) {
    changed = true;
  }

  // dsh-connect-workbuddy is selected through `dsh.profile.bundles`, and its
  // own package patch already inserts its Loader row. An extra row here is a
  // duplicate id, which makes DSH report "entry did not activate" and leaves
  // the WorkBuddy settings section unavailable. Remove only the shape this
  // app used to write automatically; a user-configured row is preserved.
  // Run this last so earlier entry indexes stay valid.
  if (removeLegacyDuplicateWorkBuddyRows(document)) {
    changed = true;
  }

  if (changed || !existsSync(patchPath)) {
    const rendered = document.toString();
    writeFileSync(
      patchPath,
      rendered.endsWith("\n") ? rendered : `${rendered}\n`,
      { mode: 0o600 },
    );
  }
  ensureFileMode(patchPath, 0o600);
  return patchPath;
}

export function buildRuntimeLaunch(
  options: RuntimeSupervisorOptions,
  port = 0,
  profileName = PROFILE_NAME,
  platform: NodeJS.Platform = process.platform,
): LaunchCommand {
  const binaryPath = resolveLocalDshEntry(options.appRoot);
  const runtimeNode = resolveRuntimeNode(options.appRoot, platform);
  const nodeBinary = runtimeNode.binary;
  const env = createIsolatedRuntimeEnvironment(options.paths);
  if (runtimeNode.runAsNode) {
    // The Host reads app.asar; only an Electron-as-node child can do that.
    env.ELECTRON_RUN_AS_NODE = "1";
  }
  const pathKey =
    Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
  // Shell-launched tools (the bundled pnpm wrapper and npm fallback shim)
  // cannot enter app.asar; point PATH at the physical unpacked vendor tree.
  const vendorRoot = unpackedAppRoot(options.appRoot);
  const bundledNodeBin = runtimeNode.runAsNode
    ? join(vendorRoot, "vendor", "node", "bin")
    : dirname(nodeBinary);
  env[pathKey] = buildRuntimeChildSearchPath({
    basePath: env[pathKey],
    pnpmBin: join(vendorRoot, "vendor", "pnpm", "bin"),
    bundledNodeBin,
    platform,
  });
  const args = [binaryPath, "--profile", profileName];
  if (
    options.paths.flavor === "production" &&
    profileName !== SAFE_PROFILE_NAME
  ) {
    args.push(
      "--patch",
      join(options.paths.profiles, profileName, PRODUCTION_PATCH_FILE_NAME),
    );
  }
  args.push("--no-open", "--port", String(port));
  return {
    binary: nodeBinary,
    binaryPath,
    args,
    cwd: options.workspace,
    env,
  };
}

function ensureFileMode(path: string, mode: number): void {
  if (process.platform === "win32") return;
  try {
    if ((statSync(path).mode & 0o777) !== mode) {
      chmodSync(path, mode);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

function writeJson(path: string, value: unknown, mode = 0o600): void {
  const content = `${JSON.stringify(value, null, 2)}\n`;
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  let existing: string | null = null;
  try {
    existing = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (existing === content) {
    ensureFileMode(path, mode);
    return;
  }
  writeFileSync(path, content, { mode });
  ensureFileMode(path, mode);
}

export function prepareCoreAgentProfile(
  options: RuntimeSupervisorOptions,
  safeMode = false,
  extensionIntegrityVerifier?: ExtensionBundleIntegrityVerifier,
): string {
  const profileName = safeMode ? SAFE_PROFILE_NAME : PROFILE_NAME;
  const profileDir = join(options.paths.profiles, profileName);
  // Profile symlinks must target real on-disk dirs: pnpm is a standalone
  // process and cannot follow a link into app.asar.
  const bundleSource = join(
    unpackedAppRoot(options.appRoot),
    "plugins",
    "coreagent-runtime",
  );
  const bridgeSource = join(
    unpackedAppRoot(options.appRoot),
    BRIDGE_BUNDLE_SOURCE,
  );
  if (
    !safeMode &&
    !existsSync(join(bundleSource, "cordis.patch.yml"))
  ) {
    throw new Error(`CoreAgent bundle patch is missing: ${bundleSource}`);
  }
  if (
    !safeMode &&
    !existsSync(join(bridgeSource, "cordis.patch.yml"))
  ) {
    throw new Error(`Remote-control bundle patch is missing: ${bridgeSource}`);
  }
  if (!safeMode) {
    const manifest = loadCompatibilityManifest(options.appRoot);
    const integrityFailures = extensionIntegrityVerifier
      ? extensionIntegrityVerifier.verify(options.appRoot, manifest.extensionBundle)
      : verifyExtensionBundleIntegrity(options.appRoot, manifest.extensionBundle);
    if (integrityFailures.length > 0) {
      throw new Error(
        `CoreAgent extension bundle integrity check failed:\n${integrityFailures.join("\n")}`,
      );
    }
  }

  mkdirSync(profileDir, { recursive: true, mode: 0o700 });
  const manifestPath = join(profileDir, "package.json");
  const existing = existsSync(manifestPath)
    ? readJson<unknown>(manifestPath)
    : undefined;
  if (existing !== undefined && !isMap(existing)) {
    throw new Error(`CoreAgent profile manifest is not an object: ${manifestPath}`);
  }
  const manifest: Record<string, unknown> = safeMode
    ? {}
    : { ...(existing as Record<string, unknown> | undefined) };
  manifest.name =
    typeof manifest.name === "string" && manifest.name.trim() !== ""
      ? manifest.name
      : `coreagent-profile-${profileName}`;
  manifest.private = true;

  const dependencies = safeMode
    ? {}
    : {
        ...(isMap(manifest.dependencies) ? manifest.dependencies : {}),
        [BUNDLE_NAME]: "file:../../../../plugins/coreagent-runtime",
      [BRIDGE_BUNDLE_NAME]: "file:../../../../plugins/dsh-agent-bridge",
      // The app patch ships a provider skeleton (grouped model menu on fresh
      // installs). cordis resolves patch entries from the profile root, so the
      // provider plugin must be a direct dependency, not only transitive.
      "@deepseek-ai/dsh-llm-pi-ai": CORE_AGENT_DSH_BASELINE,
      "@deepseek-ai/dsh-credentials": CORE_AGENT_DSH_BASELINE,
      };
  // 0.3.0 upgrade: the v2 bridge (dsh-bridge-next) cannot load on this DSH
  // baseline. Drop its dependency and stale node_modules link so the profile
  // never mounts both bridges at once.
  const LEGACY_BRIDGE_NAME = "@agents-anywhere/dsh-bridge-next";
  if (!safeMode && LEGACY_BRIDGE_NAME in dependencies) {
    delete dependencies[LEGACY_BRIDGE_NAME];
    const legacyRoot = join(profileDir, "node_modules", ...LEGACY_BRIDGE_NAME.split("/"));
    try {
      removeTreeSync(legacyRoot);
    } catch {
      // Best-effort cleanup; pnpm peer sync re-links the tree anyway.
    }
  }
  manifest.dependencies = dependencies;

  const dsh = safeMode
    ? {}
    : {
        ...(isMap(manifest.dsh) ? manifest.dsh : {}),
      };
  const profile = isMap(dsh.profile) ? { ...dsh.profile } : {};
  const currentBundles = Array.isArray(profile.bundles)
    ? profile.bundles.filter(
        (bundle): bundle is string =>
          typeof bundle === "string" &&
          bundle.trim() !== "" &&
          bundle !== LEGACY_BRIDGE_NAME,
      )
    : [];
  const officialMarketInstalled =
    !safeMode &&
    isMap(manifest.dependencies) &&
    typeof manifest.dependencies[OFFICIAL_PLUGIN_MARKET_BUNDLE] === "string";
  // CoreAgent ships WorkBuddy as a resident extension. If a plugin-manager
  // rewrite drops it from `dsh.profile.bundles` the settings section silently
  // disappears, so re-add it whenever the package is still installed.
  const residentNames = RESIDENT_BUNDLES.map((bundle) => bundle.name);
  const currentWithResident = [
    ...currentBundles,
    ...residentNames.filter(
      (name) =>
        !currentBundles.includes(name) &&
        isMap(manifest.dependencies) &&
        typeof manifest.dependencies[name] === "string",
    ),
  ];
  const requiredBundles = safeMode
    ? [BASE_BUNDLE, WEB_BUNDLE]
    : officialMarketInstalled
      ? [
          BASE_BUNDLE,
          WEB_BUNDLE,
          OFFICIAL_PLUGIN_MARKET_BUNDLE,
          BRIDGE_BUNDLE_NAME,
          BUNDLE_NAME,
        ]
      : [BASE_BUNDLE, WEB_BUNDLE, BRIDGE_BUNDLE_NAME, BUNDLE_NAME];
  profile.bundles = [
    ...requiredBundles,
    ...currentWithResident.filter(
      (bundle, index) =>
        !requiredBundles.includes(bundle) &&
        currentWithResident.indexOf(bundle) === index,
    ),
  ];
  dsh.profile = profile;
  manifest.dsh = dsh;
  if (!safeMode) {
    // Community plugins declare wide peer ranges; pnpm would otherwise
    // auto-install stale DSH internals and break at Runtime import time.
    const pnpm = isMap(manifest.pnpm) ? { ...manifest.pnpm } : {};
    const overrides = isMap(pnpm.overrides) ? { ...pnpm.overrides } : {};
    manifest.pnpm = { ...pnpm, overrides: { ...overrides, ...PROFILE_PEER_OVERRIDES } };
  }
  writeJson(manifestPath, manifest, 0o600);

  if (!safeMode) {
    // Resident bundles declare peer ranges for the DSH release they were
    // published against. CoreAgent pins their exact versions, so authorize
    // those identities explicitly or DSH silently skips the whole bridge and
    // the app falls back to an unbranded upstream UI.
    const compatibilityPath = join(profileDir, "compatibility.json");
    let compatibility: Record<string, unknown> = {};
    if (existsSync(compatibilityPath)) {
      try {
        const parsed = JSON.parse(readFileSync(compatibilityPath, "utf8")) as unknown;
        if (isMap(parsed)) compatibility = parsed;
      } catch {
        compatibility = {};
      }
    }
    for (const bundle of [
      ...RESIDENT_BUNDLES,
      {
        name: BRIDGE_BUNDLE_NAME,
        version: "1.2.1",
        runtimeVersion: CORE_AGENT_DSH_BASELINE,
      },
    ]) {
      const key = `${bundle.name}@${bundle.version}`;
      const versions = Array.isArray(compatibility[key])
        ? compatibility[key].filter(
            (version): version is string => typeof version === "string",
          )
        : [];
      if (!versions.includes(bundle.runtimeVersion)) {
        compatibility[key] = [...versions, bundle.runtimeVersion];
      }
    }
    writeJson(compatibilityPath, compatibility, 0o600);
  }

  const patchPath = join(profileDir, "cordis.patch.yml");
  if (!existsSync(patchPath)) {
    writeFileSync(patchPath, "[]\n", { mode: 0o600 });
  }
  ensureFileMode(patchPath, 0o600);

  if (safeMode) return profileDir;
  if (options.paths.flavor === "production") {
    ensureProductionRuntimePatch(profileDir);
  }
  removeLegacyDuplicateWorkBuddyEntry(patchPath);
  removeDuplicateCoreAgentConnectorEntry(patchPath, options.paths.root);

  for (const [name, source] of [
    [BUNDLE_NAME, bundleSource],
    [BRIDGE_BUNDLE_NAME, bridgeSource],
  ] as const) {
    const packageRoot = join(profileDir, "node_modules", ...name.split("/"));
    mkdirSync(dirname(packageRoot), { recursive: true, mode: 0o700 });
    try {
      const stat = lstatSync(packageRoot);
      if (stat.isSymbolicLink() && bundleLinkPointsTo(packageRoot, source)) {
        continue;
      }
      removeTreeSync(packageRoot);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    symlinkSync(
      source,
      packageRoot,
      process.platform === "win32" ? "junction" : "dir",
    );
  }
  return profileDir;
}

function ensureProductionRuntimePatch(profileDir: string): void {
  const patchPath = join(profileDir, PRODUCTION_PATCH_FILE_NAME);
  let existing: string | null = null;
  try {
    existing = readFileSync(patchPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (existing !== PRODUCTION_PATCH_CONTENT) {
    writeFileSync(patchPath, PRODUCTION_PATCH_CONTENT, { mode: 0o600 });
  }
  ensureFileMode(patchPath, 0o600);
}

function bundleLinkPointsTo(linkPath: string, source: string): boolean {
  try {
    return realpathSync(linkPath) === realpathSync(source);
  } catch {
    // A link to an unmounted old DMG fails realpath. Recreate it from the
    // currently running app rather than silently launching an unbranded DSH.
    return false;
  }
}

export class RuntimeSupervisor extends EventEmitter {
  private child: ChildProcessByStdio<null, Readable, Readable> | null = null;
  private state: RuntimeState = "idle";
  private startedAt: Date | null = null;
  private port: number | null = null;
  private url: string | null = null;
  private authenticatedUrl: string | null = null;
  private lastError: string | null = null;
  private readonly logs: string[] = [];
  private profileDir: string;
  private readonly launcherPath: string;
  private readonly compatibility: RuntimeCompatibility;
  private readonly compatibilityFailures: string[];
  private readonly onboardingVerified: boolean;
  private readonly onboarding: CompatibilityManifest["onboarding"];
  private activeSafeMode = false;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private startPromise: Promise<RuntimeStatus> | null = null;

  constructor(private readonly options: RuntimeSupervisorOptions) {
    super();
    const ctorStart = performance.now();
    const manifest = loadCompatibilityManifest(options.appRoot);
    this.launcherPath = resolveLocalDshEntry(options.appRoot);
    const compatibility = traceSync("assessDshCompatibility:supervisor-ctor", () =>
      assessDshCompatibility(
        options.appRoot,
        options.allowUnverifiedDsh === true,
        options.extensionIntegrityVerifier,
      ),
    );
    startupTrace("supervisor:constructed", {
      ms: Number((performance.now() - ctorStart).toFixed(1)),
      status: compatibility.compatibility.status,
      failures: compatibility.failures.length,
    });
    this.compatibility = compatibility.compatibility;
    this.compatibilityFailures = compatibility.failures;
    this.onboardingVerified = compatibility.onboardingVerified;
    this.onboarding = manifest.onboarding;
    this.profileDir = join(options.paths.profiles, PROFILE_NAME);
  }

  start(options: RuntimeStartOptions = {}): Promise<RuntimeStatus> {
    const safeMode = options.safeMode === true;
    if (this.state === "running" && safeMode === this.activeSafeMode) {
      return this.status();
    }
    if (this.startPromise !== null) return this.startPromise;
    this.startPromise = this.startInternal(safeMode).finally(() => {
      this.startPromise = null;
    });
    return this.startPromise;
  }

  private async startInternal(safeMode: boolean): Promise<RuntimeStatus> {
    if (!safeMode && this.compatibility.status === "incompatible") {
      throw new Error(compatibilityFailureMessage(this.compatibilityFailures));
    }
    this.activeSafeMode = safeMode;
    this.profileDir = traceSync("prepareCoreAgentProfile:supervisor-start", () =>
      prepareCoreAgentProfile(
        this.options,
        safeMode,
        this.options.extensionIntegrityVerifier,
      ),
    );
    if (
      this.compatibility.status !== "incompatible" ||
      (safeMode && this.onboardingVerified)
    ) {
      traceSync("prepareCoreAgentProfileSettings", () =>
        prepareCoreAgentProfileSettings(
          this.options.paths,
          safeMode ? SAFE_PROFILE_NAME : PROFILE_NAME,
          this.onboarding,
          { migrateLegacyModels: !safeMode },
        ),
      );
    } else if (safeMode) {
      this.pushLog(
        "[supervisor] onboarding contract is unverified; settings were not modified",
      );
    }
    this.setState("starting");
    this.startedAt = new Date();
    this.lastError = null;
    this.url = null;
    this.authenticatedUrl = null;
    this.port = null;
    this.pushLog(
      safeMode
        ? "[supervisor] starting private DSH runtime in safe mode"
        : "[supervisor] starting private DSH runtime",
    );
    if (safeMode && this.compatibility.status === "incompatible") {
      this.pushLog(
        "[supervisor] compatibility contract mismatch detected; safe mode keeps official bundles only",
      );
    }

    const launch = buildRuntimeLaunch(
      this.options,
      0,
      safeMode ? SAFE_PROFILE_NAME : PROFILE_NAME,
    );
    mkdirSync(launch.cwd, { recursive: true, mode: 0o700 });
    // Reap a previous session's Runtime tree before spawning: a force-quit or
    // crash can leave the old Runtime and its connector subprocesses alive,
    // holding serverNames/ports that would crash-loop the new session.
    const stale = this.readHeartbeat();
    if (stale !== null && stale.pid !== process.pid) {
      try {
        killProcessTree(stale.pid, "SIGKILL");
      } catch {
        // Stale pid already gone or unreachable; spawning proceeds.
      }
    }
    startupTrace("runtime:spawn:begin");
    this.child = spawn(launch.binary, launch.args, {
      cwd: launch.cwd,
      env: launch.env,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });
    startupTrace("runtime:spawned", { pid: this.child.pid ?? null });

    const child = this.child;
    if (child === null) throw new Error("Runtime process failed to spawn");
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => this.consumeOutput(chunk, false));
    child.stderr.on("data", (chunk: string) => this.consumeOutput(chunk, true));
    child.once("error", (error) => {
      // Ignore a stale child's late error: only the active child may set state.
      if (this.child !== child) return;
      this.lastError = redactRuntimeText(error.message);
      this.setState("error");
      this.pushLog(`[supervisor] spawn error: ${this.lastError}`);
    });
    child.once("exit", (code, signal) => {
      // A stopped/killed child can exit after a newer child has already spawned
      // (e.g. SIGKILL after the 5s stop grace). Without this identity guard the
      // late exit would null the new child and mark the restart as failed.
      if (this.child !== child) return;
      this.clearHeartbeatTimer();
      if (this.state !== "stopping" && this.state !== "stopped") {
        this.lastError = `Runtime exited unexpectedly (code=${String(code)}, signal=${String(signal)})`;
        this.setState("error");
        this.pushLog(`[supervisor] ${this.lastError}`);
      }
      this.child = null;
    });

    // A fresh Profile may install resident bundles and relink peers before the
    // web server binds. Keep the loading page visible instead of declaring a
    // false failure at 30 seconds; child exit and the heartbeat still fail fast.
    await traceAsync("runtime.waitForReady", () => this.waitForReady(180_000));
    this.startHeartbeatTimer();
    return this.status();
  }

  async stop(): Promise<RuntimeStatus> {
    if (this.child === null) {
      this.setState("stopped");
      return this.status();
    }
    this.setState("stopping");
    const child = this.child;
    const closed = new Promise<void>((resolveClose) => {
      child.once("exit", () => resolveClose());
    });
    // Signal the whole tree first (group kill reaches connector grandchildren
    // while the leader is still alive to parent them), then the direct child
    // so non-detached/mocked children still observe the signal.
    killProcessTree(child.pid ?? 0, "SIGTERM");
    try {
      child.kill("SIGTERM");
    } catch {
      // Already exited.
    }
    await Promise.race([
      closed,
      new Promise<void>((resolveTimeout) =>
        setTimeout(() => {
          killProcessTree(child.pid ?? 0, "SIGKILL");
          try {
            child.kill("SIGKILL");
          } catch {
            // Already exited.
          }
          resolveTimeout();
        }, 5_000),
      ),
    ]);
    this.clearHeartbeatTimer();
    this.child = null;
    this.setState("stopped");
    this.url = null;
    this.authenticatedUrl = null;
    this.port = null;
    this.pushLog("[supervisor] runtime stopped");
    return await this.status();
  }

  async restart(): Promise<RuntimeStatus> {
    const safeMode = this.activeSafeMode;
    await this.stop();
    return this.start({ safeMode });
  }

  getSafeMode(): boolean {
    return this.activeSafeMode;
  }

  getCompatibility(): RuntimeCompatibility {
    return this.compatibility;
  }

  async status(): Promise<RuntimeStatus> {
    const heartbeat = this.readHeartbeat();
    const dshVersion = await this.readVersion();
    const now = Date.now();
    return {
      state: this.state,
      pid: this.child?.pid ?? null,
      version: dshVersion,
      home: this.options.paths.root,
      profile: this.profileDir,
      bundles: this.activeBundles(),
      port: this.port,
      url: this.url,
      startedAt: this.startedAt?.toISOString() ?? null,
      uptimeMs:
        this.startedAt === null || this.state === "stopped"
          ? null
          : Math.max(0, now - this.startedAt.getTime()),
      heartbeatAt: heartbeat?.createdAt ?? null,
      heartbeatAgeMs:
        heartbeat === null ? null : Math.max(0, now - Date.parse(heartbeat.createdAt)),
      bundleLoaded: heartbeat !== null && this.state === "running",
      launcher: this.launcherPath,
      lastError: this.lastError,
      safeMode: this.activeSafeMode,
      compatibility: this.compatibility,
      logs: [...this.logs],
    };
  }

  statusSnapshot(): RuntimeStatus {
    return {
      state: this.state,
      pid: this.child?.pid ?? null,
      version: null,
      home: this.options.paths.root,
      profile: this.profileDir,
      bundles: this.activeBundles(),
      port: this.port,
      url: this.url,
      startedAt: this.startedAt?.toISOString() ?? null,
      uptimeMs:
        this.startedAt === null ? null : Math.max(0, Date.now() - this.startedAt.getTime()),
      heartbeatAt: null,
      heartbeatAgeMs: null,
      bundleLoaded: false,
      launcher: this.launcherPath,
      lastError: this.lastError,
      safeMode: this.activeSafeMode,
      compatibility: this.compatibility,
      logs: [...this.logs],
    };
  }

  getAuthenticatedUrl(): string | null {
    return this.state === "running" ? this.authenticatedUrl : null;
  }

  private activeBundles(): string[] {
    return this.activeSafeMode
      ? [BASE_BUNDLE, WEB_BUNDLE]
      : [
          BASE_BUNDLE,
          WEB_BUNDLE,
          OFFICIAL_PLUGIN_MARKET_BUNDLE,
          BUNDLE_NAME,
        ];
  }

  private async readVersion(): Promise<string | null> {
    try {
      const path = join(dirname(this.launcherPath), "..", "package.json");
      const manifest = readJson<{ version?: string }>(path);
      return manifest.version ?? null;
    } catch {
      return null;
    }
  }

  private readHeartbeat(): HeartbeatFile | null {
    try {
      const heartbeatPath = join(this.options.paths.root, "coreagent", "runtime-heartbeat.json");
      const parsed = readJson<HeartbeatFile>(heartbeatPath);
      if (parsed.bundle !== BUNDLE_NAME || !Number.isInteger(parsed.pid)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private consumeOutput(chunk: string, stderr: boolean): void {
    const ready = parseDshRuntimeReady(chunk);
    if (ready !== null) {
      this.port = ready.port;
      this.url = ready.baseUrl;
      this.authenticatedUrl = ready.authenticatedUrl;
      this.setState("running");
      this.pushLog(`[runtime] ready on ${this.url}`);
    }
    for (const line of chunk.split(/\r?\n/)) {
      if (line.trim() === "" || ready !== null) continue;
      this.pushLog(`${stderr ? "[stderr]" : "[stdout]"} ${line}`);
    }
  }

  private pushLog(line: string): void {
    const clean = redactRuntimeText(line);
    this.logs.push(clean);
    if (this.logs.length > MAX_LOG_LINES) this.logs.shift();
    this.emit("log", clean);
  }

  private setState(next: RuntimeState): void {
    if (this.state === next) return;
    this.state = next;
    this.emit("state", next);
  }

  private async waitForReady(timeoutMs: number): Promise<void> {
    // consumeOutput() already parsed the ready line and set state "running".
    // Wake on that transition instead of polling every 250ms (plus a socket
    // probe per tick), which used to add up to a second of dead time to every
    // cold start. The port probe stays as a tiny safety net in case the ready
    // line raced ahead of the listening socket by a tick.
    const readyError = (): Error =>
      new Error(this.lastError ?? "Runtime failed before readiness");
    if (this.state === "running" && this.port !== null) return;
    if (this.state === "error" || this.state === "stopped") {
      throw readyError();
    }
    try {
      await new Promise<void>((resolve, reject) => {
        let settled = false;
        let probeTimer: NodeJS.Timeout | null = null;
        let timeoutTimer: NodeJS.Timeout | null = null;
        const cleanup = (): void => {
          if (timeoutTimer !== null) clearTimeout(timeoutTimer);
          if (probeTimer !== null) clearTimeout(probeTimer);
          this.off("state", onState);
        };
        const finish = (error?: Error): void => {
          if (settled) return;
          settled = true;
          cleanup();
          if (error === undefined) resolve();
          else reject(error);
        };
        const probe = (): void => {
          if (settled) return;
          const port = this.port;
          if (this.state !== "running" || port === null) return;
          void isPortReachable(port).then((reachable) => {
            if (settled || this.state !== "running") return;
            if (reachable) {
              finish();
              return;
            }
            probeTimer = setTimeout(probe, 25);
          });
        };
        const onState = (next: RuntimeState): void => {
          if (next === "running") {
            probe();
            return;
          }
          if (next === "error" || next === "stopped") {
            finish(readyError());
          }
        };
        this.on("state", onState);
        timeoutTimer = setTimeout(() => {
          finish(new Error(`Runtime did not become ready within ${timeoutMs}ms`));
        }, timeoutMs);
        // Handle a transition that somehow landed before the listener existed.
        if (this.state === "running") probe();
        else if (this.state === "error" || this.state === "stopped") finish(readyError());
      });
    } catch (error) {
      // Only a timeout leaves the supervisor in "starting" with a live child;
      // spawn errors and child exits already own their cleanup path.
      if (this.state === "starting" && this.child !== null) {
        await this.stop();
      }
      throw error;
    }
  }

  private startHeartbeatTimer(): void {
    this.clearHeartbeatTimer();
    this.heartbeatTimer = setInterval(() => {
      if (this.port === null || this.state !== "running") return;
      void isPortReachable(this.port).then((ready) => {
        if (!ready && this.state === "running") {
          this.pushLog("[health] runtime port is no longer reachable");
        }
      });
    }, 3_000);
  }

  private clearHeartbeatTimer(): void {
    if (this.heartbeatTimer !== null) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }
}

export async function isPortReachable(port: number): Promise<boolean> {
  return new Promise((resolveReady) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    const finish = (ready: boolean) => {
      socket.destroy();
      resolveReady(ready);
    };
    socket.setTimeout(700);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}
