import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, posix, relative, resolve, win32 } from "node:path";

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

export interface RuntimeChildSearchPathOptions {
  basePath?: string;
  pnpmBin: string;
  bundledNodeBin: string;
  platform?: NodeJS.Platform;
}

const CREDENTIAL_ENV_PATTERN =
  /(?:API_KEY|ACCESS_TOKEN|AUTH_TOKEN|SESSION_TOKEN|BEARER|CLIENT_SECRET|SECRET_ACCESS_KEY|ACCESS_KEY_ID|PASSWORD|PRIVATE_KEY)$/i;

function pathEntryText(entry: string): string {
  let value = entry.trim();
  if (
    value.length >= 2 &&
    value.startsWith('"') &&
    value.endsWith('"')
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

function pathEntryIdentity(entry: string, platform: NodeJS.Platform): string {
  const value = pathEntryText(entry);
  if (platform !== "win32") {
    const withoutTrailingSeparators = value.replace(/\/+$/u, "");
    return withoutTrailingSeparators === "" ? value : withoutTrailingSeparators;
  }

  const normalized = value.replaceAll("/", "\\").toLowerCase();
  // Preserve drive roots while collapsing `C:`, `C:\\\\`, and `C:/` to the
  // same comparison key. The original PATH entry is never rewritten.
  if (/^[a-z]:\\+$/u.test(normalized)) return `${normalized.slice(0, 2)}\\`;
  const withoutTrailingSeparators = normalized.replace(/\\+$/u, "");
  return withoutTrailingSeparators === "" ? normalized : withoutTrailingSeparators;
}

/**
 * Keep CoreAgent's pinned pnpm first while letting a real Node/npm install
 * win over the bundled compatibility shim. The bundled node directory stays
 * at the end as a fallback and for shell scripts that only call `node`.
 */
export function buildRuntimeChildSearchPath(
  options: RuntimeChildSearchPathOptions,
): string {
  const platform = options.platform ?? process.platform;
  const pathDelimiter = platform === "win32" ? ";" : ":";
  const bundledNodeIdentity = pathEntryIdentity(
    options.bundledNodeBin,
    platform,
  );
  const inherited = (options.basePath ?? "")
    .split(pathDelimiter)
    .filter((entry) => pathEntryText(entry) !== "")
    .filter(
      (entry) => pathEntryIdentity(entry, platform) !== bundledNodeIdentity,
    );
  const seen = new Set<string>();
  const ordered = [
    options.pnpmBin,
    ...inherited,
    options.bundledNodeBin,
  ].filter((entry) => {
    const identity = pathEntryIdentity(entry, platform);
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
  return ordered.join(pathDelimiter);
}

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
  const pathApi = platform === "win32" ? win32 : posix;
  const normalized = pathApi.resolve(value);
  return platform === "win32" ? normalized.toLowerCase() : normalized;
}

export function isPathWithin(
  candidate: string,
  parent: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const pathApi = platform === "win32" ? win32 : posix;
  const child = comparablePath(candidate, platform);
  const root = comparablePath(parent, platform);
  if (child === root) return true;
  const rel = pathApi.relative(root, child);
  return (
    rel !== "" &&
    rel !== ".." &&
    !rel.startsWith(`..${pathApi.sep}`) &&
    !pathApi.isAbsolute(rel)
  );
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
  const pathKey =
    Object.keys(scrubbed).find((key) => key.toLowerCase() === "path") ?? "PATH";
  const inheritedPath = scrubbed[pathKey];
  for (const key of Object.keys(scrubbed)) {
    if (key.toLowerCase() === "path") delete scrubbed[key];
  }

  return {
    ...scrubbed,
    ...(inheritedPath === undefined ? {} : { [pathKey]: inheritedPath }),
    // Prefer IPv4 for the runtime and its pnpm/npm children. Networks with a
    // broken IPv6 route otherwise stall every registry request until timeout.
    NODE_OPTIONS: nodeOptionsWithIpv4First(
      typeof scrubbed.NODE_OPTIONS === "string"
        ? scrubbed.NODE_OPTIONS
        : undefined,
    ),
    DSH_HOME: paths.root,
    DSH_PERMISSION_MODE: "workspace-write",
    DSH_TELEMETRY_DISABLED: "1",
    CORECONA_HOME: paths.root,
    CORECONA_WORKSPACE: paths.workspace,
    NO_COLOR: "1",
    // The bundled pnpm wrapper applies CoreAgent's private store and cache
    // settings only to pnpm. Keeping npm_config_* out of the Runtime
    // environment lets a real npm in the integrated terminal honor its own
    // .npmrc, registry mirror, cache, and offline preferences.
    PNPM_HOME: join(paths.root, "pnpm-home"),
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
