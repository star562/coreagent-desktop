import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve, sep } from "node:path";

export type CoreAgentFlavor = "dev" | "production";

export interface CoreAgentPaths {
  flavor: CoreAgentFlavor;
  root: string;
  runtime: string;
  profiles: string;
  data: string;
  logs: string;
  connectors: string;
  workspace: string;
  secrets: string;
}

export interface ProtectedFileFingerprint {
  path: string;
  sha256: string;
  size: number;
  mtimeMs: number;
}

export interface PathPolicyOptions {
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  userHome?: string;
  flavor?: CoreAgentFlavor;
}

const CREDENTIAL_ENV_PATTERN =
  /(?:API_KEY|ACCESS_TOKEN|AUTH_TOKEN|SESSION_TOKEN|BEARER|CLIENT_SECRET|SECRET_ACCESS_KEY|ACCESS_KEY_ID|PASSWORD|PRIVATE_KEY)$/i;

export function resolveCoreAgentPaths(options: PathPolicyOptions = {}): CoreAgentPaths {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const userHome = options.userHome ?? homedir();
  const flavor = options.flavor ?? "dev";
  const directoryName = flavor === "dev" ? "CoreAgent-Dev" : "CoreAgent";
  const defaultRoot =
    platform === "darwin"
      ? join(userHome, "Library", "Application Support", directoryName)
      : platform === "win32"
        ? join(env.LOCALAPPDATA ?? join(userHome, "AppData", "Local"), directoryName)
        : join(env.XDG_DATA_HOME ?? join(userHome, ".local", "share"), directoryName);

  const root = resolve(env.CORECONA_HOME || defaultRoot);
  return {
    flavor,
    root,
    runtime: join(root, "runtime"),
    profiles: join(root, "profiles"),
    data: join(root, "data"),
    logs: join(root, "logs"),
    connectors: join(root, "connectors"),
    workspace: join(root, "workspace"),
    secrets: join(root, "secrets"),
  };
}

export function discoverDshHomes(
  env: NodeJS.ProcessEnv = process.env,
  userHome = homedir(),
): string[] {
  const candidates = [
    env.DSH_HOME,
    join(userHome, ".dsh"),
    join(userHome, "Library", "Application Support", "dsh"),
    join(userHome, "Library", "Application Support", "DeepSeek Harness"),
  ].filter((value): value is string => Boolean(value));

  return [...new Set(candidates.map((value) => resolve(value)).filter(existsSync))];
}

function comparablePath(value: string, platform: NodeJS.Platform): string {
  const normalized = resolve(value);
  return platform === "win32" ? normalized.toLowerCase() : normalized;
}

export function isPathWithin(
  candidate: string,
  parent: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const child = comparablePath(candidate, platform);
  const root = comparablePath(parent, platform);
  return child === root || child.startsWith(`${root}${sep}`);
}

export function assertIsolatedHome(
  coreAgentHome: string,
  dshHomes: string[],
  platform: NodeJS.Platform = process.platform,
): void {
  for (const dshHome of dshHomes) {
    if (
      isPathWithin(coreAgentHome, dshHome, platform) ||
      isPathWithin(dshHome, coreAgentHome, platform)
    ) {
      throw new Error(
        `CoreAgent home overlaps an existing DSH home: ${coreAgentHome} <-> ${dshHome}`,
      );
    }
  }
}

export function listInheritedDshEnvironmentKeys(env: NodeJS.ProcessEnv = process.env): string[] {
  return Object.keys(env)
    .filter((key) => key.startsWith("DSH_"))
    .sort();
}

function nodeOptionsWithIpv4First(current: string | undefined): string {
  const value = current?.trim() ?? "";
  if (/(^|\s)--dns-result-order=/.test(value)) return value;
  return value === ""
    ? "--dns-result-order=ipv4first"
    : `${value} --dns-result-order=ipv4first`;
}

export function createIsolatedRuntimeEnvironment(
  paths: CoreAgentPaths,
  baseEnv: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const scrubbed = Object.fromEntries(
    Object.entries(baseEnv).filter(
      ([key]) => !key.startsWith("DSH_") && !CREDENTIAL_ENV_PATTERN.test(key),
    ),
  );
  const inheritedNodeOptions =
    typeof scrubbed.NODE_OPTIONS === "string"
      ? scrubbed.NODE_OPTIONS
      : undefined;
  return {
    ...scrubbed,
    // Prefer IPv4 for the runtime and its pnpm/npm children. Networks with a
    // broken IPv6 route otherwise stall every registry request until timeout.
    NODE_OPTIONS: nodeOptionsWithIpv4First(inheritedNodeOptions),
    DSH_HOME: paths.root,
    DSH_PERMISSION_MODE: "workspace-write",
    DSH_TELEMETRY_DISABLED: "1",
    CORECONA_HOME: paths.root,
    CORECONA_WORKSPACE: paths.workspace,
    NO_COLOR: "1",
    // The harness plugin manager spawns pnpm inside the Runtime (uninstall /
    // upstream install). Without the private store config it resolves the
    // user-level global store and refuses with ERR_PNPM_UNEXPECTED_STORE
    // because the profile node_modules was linked from CoreAgent's store.
    // Mirror profile-installer's pnpm env so both paths agree.
    PNPM_HOME: join(paths.root, "pnpm-home"),
    npm_config_store_dir: join(paths.root, "pnpm-home", "store", "v3"),
    npm_config_cache_dir: join(paths.root, "pnpm-home", "cache"),
    npm_config_registry: "https://registry.npmmirror.com",
    npm_config_prefer_offline: "true",
    npm_config_confirm_modules_purge: "false",
    COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
  };
}

function protectedCandidates(home: string): string[] {
  const candidates = [
    join(home, "cordis.patch.yml"),
    join(home, "settings.yaml"),
    join(home, ".credentials.yaml"),
    join(home, "package.json"),
  ];
  const profilesDir = join(home, "profiles");
  if (existsSync(profilesDir)) {
    for (const profile of readdirSync(profilesDir, { withFileTypes: true })) {
      if (!profile.isDirectory()) continue;
      const profileDir = join(profilesDir, profile.name);
      candidates.push(
        join(profileDir, "package.json"),
        join(profileDir, "cordis.patch.yml"),
      );
    }
  }
  return candidates.filter(existsSync);
}

export function fingerprintProtectedDshSurface(home: string): ProtectedFileFingerprint[] {
  return protectedCandidates(home)
    .map((path) => {
      const bytes = readFileSync(path);
      const stat = statSync(path);
      return {
        path,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      };
    })
    .sort((left, right) => left.path.localeCompare(right.path));
}

export function fingerprintHomes(
  homes: string[],
): Map<string, ProtectedFileFingerprint[]> {
  return new Map(homes.map((home) => [home, fingerprintProtectedDshSurface(home)]));
}

export function changedProtectedFiles(
  before: Map<string, ProtectedFileFingerprint[]>,
  after: Map<string, ProtectedFileFingerprint[]>,
): string[] {
  const changes: string[] = [];
  for (const [home, beforeFiles] of before) {
    const afterFiles = after.get(home) ?? [];
    const beforeByPath = new Map(beforeFiles.map((file) => [file.path, file]));
    const afterByPath = new Map(afterFiles.map((file) => [file.path, file]));
    const paths = new Set([...beforeByPath.keys(), ...afterByPath.keys()]);
    for (const path of paths) {
      const previous = beforeByPath.get(path);
      const current = afterByPath.get(path);
      if (
        previous === undefined ||
        current === undefined ||
        previous.sha256 !== current.sha256 ||
        previous.size !== current.size ||
        previous.mtimeMs !== current.mtimeMs
      ) {
        changes.push(path);
      }
    }
  }
  return changes.sort();
}

export function relativeForDisplay(path: string, root: string): string {
  const rel = relative(root, path);
  return rel === "" ? "." : rel;
}
