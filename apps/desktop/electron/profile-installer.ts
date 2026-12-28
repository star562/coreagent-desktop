import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  linkSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { delimiter, dirname, join, relative, resolve, sep } from "node:path";
import { parse as parseYaml } from "yaml";
import semver from "semver";
import type {
  HarnessBundleInstallRequest,
  HarnessBundleInstallResult,
} from "@coreagent/contracts";
import {
  CORE_AGENT_DSH_BASELINE,
  PROFILE_PEER_OVERRIDES,
  RESIDENT_BUNDLES,
  removeTreeSync,
  unpackedAppRoot,
} from "@coreagent/runtime-supervisor";

const PROFILE_NAME = "coreagent-p0";
const CORE_AGENT_RUNTIME_BUNDLE = "@coreagent/runtime-bundle";
export const OFFICIAL_PLUGIN_MARKET_BUNDLE = "@deepseek-ai/dsh-experimental-plugin-market-bundle";
const REMOTE_CONTROL_BUNDLE = {
  name: "@agents-anywhere/dsh-agent-bridge",
  version: "1.2.1",
  runtimeVersion: CORE_AGENT_DSH_BASELINE,
} as const;
const MAX_OUTPUT_BYTES = 80_000;


export interface ProfileCompatibilityPatch {
  id: string;
  name: string;
  version: string;
  file: string;
  sourceSha256: string;
  targetSha256: string;
  source: string;
  target: string;
}

export interface ResidentCompatibilityRecord {
  schema: 1;
  dshVersion: string;
  recordedAt: string;
  bundles: Array<{
    name: string;
    version: string;
    dshVersion: string;
    installedVersion: string | null;
    compatibilityPatches: string[];
  }>;
}

export const PROFILE_COMPATIBILITY_PATCHES: ProfileCompatibilityPatch[] = [
  {
    id: "dsh-armory-waiting-authorization-status-2.5.21",
    name: "dsh-armory",
    version: "2.5.21",
    file: "lib/mcp-registry.js",
    sourceSha256:
      "f8b140802a2534caaf8212ecfd349cc38148622ab6a209473db47c89b56f5e4d",
    targetSha256:
      "d84753b83521b70ab10f912fe95eeada802698b47cff0f919d1717b7a9ac75f3",
    source: '\t"waiting-credentials": "failed",',
    target:
      '\t"waiting-credentials": "failed",\n\t"waiting-authorization": "waiting",',
  },
  {
    id: "workspace-menu-cordis-root-2.1.0",
    name: "@0imzero/dsh-workspace-menu",
    version: "2.1.0",
    file: "lib/index.js",
    sourceSha256:
      "8f5a08cd777004f80d10715f5757bc8a4f1b70181b387f882e4b255e2450cc9a",
    targetSha256:
      "8e8cbd52a4a57a4f4f8de78d3d3ef70635c31baad472ee497347f2c6cafc9f76",
    source: "const key = ctx.root ?? ctx;",
    target: 'const key = ctx[Symbol.for("cordis.root")] ?? ctx;',
  },
  {
    id: "memsearch-default-config-fast-path-0.1.14",
    name: "@zilliz/memsearch-dsh",
    version: "0.1.14",
    file: "index.js",
    sourceSha256:
      "24b5747c8f2ee666b00f26fae380bf25a675dce7ec0273ae7000f418bb6ee1be",
    targetSha256:
      "446f4cdc713311d678b63f4860e9d6f5decdd337e2449201d353280471b33cbf",
    source: "function readMemsearchConfigValue(memsearchCmd, key) {\n  try {",
    target:
      "function readMemsearchConfigValue(memsearchCmd, key) {\n  const defaults = {\n    'plugins.dsh.summarize.provider': null,\n    'plugins.dsh.summarize.model': null,\n    'plugins.dsh.summarize.enabled': 'true',\n    'milvus.uri': '~/.memsearch/milvus.db',\n  }\n  if (\n    Object.prototype.hasOwnProperty.call(defaults, key) &&\n    !existsSync(join(homedir(), '.memsearch', 'config.toml'))\n  ) {\n    return { ok: true, value: defaults[key] }\n  }\n  try {",
  },
];

/**
 * Runs on every normal launch, not only after a fresh package install.
 * Persisted profiles can already contain the pinned version with its
 * incompatible declaration still present; an install-only hook never repairs
 * those profiles and leaves the red activation error in Plugin management.
 */
export function repairCoreAgentProfileCompatibility(
  coreAgentHome: string,
  profileName = PROFILE_NAME,
): ProfileCompatibilityRepairResult {
  return repairProfileBundleCompatibility(coreAgentHome, profileName);
}

/**
 * Owner-only upgrade ledger for the packages CoreAgent installs on every
 * launch. It is deliberately not exposed as a settings page: its purpose is to
 * make a future DSH upgrade fail closed when a pinned resident bundle or its
 * compatibility patch no longer matches what this build verified.
 */
export function recordResidentCompatibility(
  coreAgentHome: string,
  dshVersion: string = CORE_AGENT_DSH_BASELINE,
  profileName = PROFILE_NAME,
): { path: string; drift: string[] } {
  const path = join(coreAgentHome, "coreagent", "resident-compatibility.json");
  const drift: string[] = [];
  let previous: ResidentCompatibilityRecord | null = null;
  if (existsSync(path)) {
    try {
      previous = JSON.parse(readFileSync(path, "utf8")) as ResidentCompatibilityRecord;
    } catch {
      previous = null;
    }
  }
  if (previous !== null && previous.dshVersion !== dshVersion) {
    drift.push(
      `resident bundles were verified on DSH ${previous.dshVersion}, current baseline is ${dshVersion}`,
    );
  }
  const next: ResidentCompatibilityRecord = {
    schema: 1,
    dshVersion,
    recordedAt: new Date().toISOString(),
    bundles: [...RESIDENT_BUNDLES, REMOTE_CONTROL_BUNDLE].map((bundle) => {
      const installedVersion = installedBundleVersion(
        coreAgentHome,
        bundle.name,
        profileName,
      );
      if (installedVersion !== bundle.version) {
        drift.push(
          `${bundle.name}: pinned ${bundle.version}, installed ${installedVersion ?? "missing"}`,
        );
      }
      return {
        name: bundle.name,
        version: bundle.version,
        dshVersion: bundle.runtimeVersion,
        installedVersion,
        compatibilityPatches: PROFILE_COMPATIBILITY_PATCHES.filter(
          (patch) =>
            patch.name === bundle.name && patch.version === bundle.version,
        ).map((patch) => patch.id),
      };
    }),
  };
  const unchanged =
    previous !== null &&
    typeof previous.recordedAt === "string" &&
    previous.schema === next.schema &&
    previous.dshVersion === next.dshVersion &&
    JSON.stringify(previous.bundles) === JSON.stringify(next.bundles);
  if (unchanged && previous !== null) {
    next.recordedAt = previous.recordedAt;
    if (process.platform !== "win32") {
      try {
        if ((statSync(path).mode & 0o777) !== 0o600) chmodSync(path, 0o600);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    return { path, drift };
  }
  writeJsonAtomic(path, next);
  chmodSync(path, 0o600);
  return { path, drift };
}

function installedBundleVersion(
  coreAgentHome: string,
  name: string,
  profileName: string,
): string | null {
  try {
    const manifest = JSON.parse(
      readFileSync(
        join(
          coreAgentHome,
          "profiles",
          profileName,
          "node_modules",
          ...name.split("/"),
          "package.json",
        ),
        "utf8",
      ),
    ) as BundleManifest;
    return manifest.name === name && typeof manifest.version === "string"
      ? manifest.version
      : null;
  } catch {
    return null;
  }
}

interface BundleManifest {
  name?: unknown;
  version?: unknown;
  dsh?: {
    bundle?: unknown;
  };
}

interface ProfileManifest {
  dependencies?: Record<string, unknown>;
  dsh?: {
    profile?: {
      bundles?: unknown;
    };
  };
}

export interface ProfileBundleInstallOptions {
  appRoot: string;
  coreAgentHome: string;
  request: HarnessBundleInstallRequest;
  profileName?: string;
  pnpmRunner?: ProfilePnpmRunner;
  registryPreflight?: (
    name: string,
    version: string,
    registry: string,
  ) => Promise<RegistryPreflightResult>;
}

export interface ProfileCompatibilityRepairResult {
  patched: string[];
  failed: Array<{
    id: string;
    message: string;
  }>;
}

interface PnpmModulesManifest {
  storeDir?: unknown;
}

export interface ProfilePnpmRunnerOptions {
  pnpmBin: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  timeoutMs: number;
}

export type ProfilePnpmRunner = (
  options: ProfilePnpmRunnerOptions,
) => Promise<void>;

interface ProfilePnpmMigrationOptions {
  appRoot: string;
  coreAgentHome: string;
  profileDir: string;
  profileManifest: string;
  request: HarnessBundleInstallRequest;
  pnpmBin: string;
  env: NodeJS.ProcessEnv;
  run: ProfilePnpmRunner;
}

export interface ProfilePnpmMigrationResult {
  backupDir: string;
  previousStoreDir: string;
  storeDir: string;
}

export function profileBundlePaths(
  coreAgentHome: string,
  name: string,
  profileName = PROFILE_NAME,
) {
  const profileDir = join(coreAgentHome, "profiles", profileName);
  return {
    profileDir,
    profileManifest: join(profileDir, "package.json"),
    bundleManifest: join(
      profileDir,
      "node_modules",
      ...name.split("/"),
      "package.json",
    ),
    compatibilityManifest: join(profileDir, "compatibility.json"),
  };
}

export function coreAgentPnpmStoreDir(coreAgentHome: string): string {
  return join(coreAgentHome, "pnpm-home", "store", "v3");
}

export interface BundledPnpmStoreSeedResult {
  seeded: boolean;
  files: number;
}

// First launch: seed the user's private pnpm store and registry metadata
// cache from the copies shipped beside the app, so resident/market installs
// resolve the default graph without registry round-trips. Hardlinks are
// instant on the same volume; cross-device or permission failures fall back
// to a plain copy. A destination that already holds content is never touched
// (user plugins live there); store files are content-addressed and immutable,
// so sharing inodes with the bundle cannot corrupt either side.
export async function seedBundledPnpmStore(
  appRoot: string,
  coreAgentHome: string,
  link: (from: string, to: string) => void = linkSync,
): Promise<BundledPnpmStoreSeedResult> {
  const vendorRoot = unpackedAppRoot(appRoot);
  const pairs: Array<[string, string]> = [
    [
      join(vendorRoot, "vendor", "pnpm-store", "v3"),
      coreAgentPnpmStoreDir(coreAgentHome),
    ],
    [
      join(vendorRoot, "vendor", "pnpm-cache", "metadata-v1.3"),
      join(coreAgentHome, "pnpm-home", "cache", "metadata-v1.3"),
    ],
  ];
  // Seeding touches ~20k files on first launch. Yield to the event loop every
  // so often so the boot window stays responsive instead of freezing while the
  // main process hardlinks the store.
  let sinceYield = 0;
  const seedDirectory = async (from: string, to: string): Promise<number> => {
    let count = 0;
    mkdirSync(to, { recursive: true });
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      const fromPath = join(from, entry.name);
      const toPath = join(to, entry.name);
      if (entry.isDirectory()) {
        count += await seedDirectory(fromPath, toPath);
        continue;
      }
      if (!entry.isFile() || existsSync(toPath)) continue;
      try {
        link(fromPath, toPath);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code === "EEXIST") continue;
        if (code !== "EXDEV" && code !== "EPERM" && code !== "EACCES") {
          throw error;
        }
        copyFileSync(fromPath, toPath);
      }
      count += 1;
      sinceYield += 1;
      if (sinceYield >= 250) {
        sinceYield = 0;
        await new Promise((resolve) => setImmediate(resolve));
      }
    }
    return count;
  };
  let files = 0;
  for (const [source, destination] of pairs) {
    if (!existsSync(source)) continue;
    if (existsSync(destination) && readdirSync(destination).length > 0) {
      continue;
    }
    files += await seedDirectory(source, destination);
  }
  return { seeded: files > 0, files };
}

export function readProfilePnpmStoreDir(profileDir: string): string | null {
  const manifestPath = join(profileDir, "node_modules", ".modules.yaml");
  if (!existsSync(manifestPath)) return null;
  try {
    const parsed = parseYaml(readFileSync(manifestPath, "utf8")) as unknown;
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      typeof (parsed as PnpmModulesManifest).storeDir === "string"
    ) {
      return (parsed as PnpmModulesManifest).storeDir as string;
    }
    return "";
  } catch {
    return "";
  }
}

export function profileNeedsPnpmStoreMigration(
  coreAgentHome: string,
  profileDir: string,
): boolean {
  const modulesPath = join(profileDir, "node_modules", ".modules.yaml");
  if (!existsSync(modulesPath)) return false;
  const current = readProfilePnpmStoreDir(profileDir);
  if (current === null || current === "") return true;
  return !samePath(current, coreAgentPnpmStoreDir(coreAgentHome));
}

export function profileBundleIsInstalled(
  coreAgentHome: string,
  name: string,
  version: string,
  profileName = PROFILE_NAME,
): boolean {
  const paths = profileBundlePaths(coreAgentHome, name, profileName);
  try {
    const profile = JSON.parse(
      readFileSync(paths.profileManifest, "utf8"),
    ) as ProfileManifest;
    const bundle = JSON.parse(
      readFileSync(paths.bundleManifest, "utf8"),
    ) as BundleManifest;
    const bundles = profile.dsh?.profile?.bundles;
    return (
      profile.dependencies?.[name] === version &&
      Array.isArray(bundles) &&
      bundles.includes(name) &&
      bundle.name === name &&
      bundle.version === version &&
      bundle.dsh?.bundle !== undefined
    );
  } catch {
    return false;
  }
}

export function repairProfileBundleCompatibility(
  coreAgentHome: string,
  profileName = PROFILE_NAME,
  patches = PROFILE_COMPATIBILITY_PATCHES,
): ProfileCompatibilityRepairResult {
  const paths = profileBundlePaths(coreAgentHome, "@coreagent/noop", profileName);
  const result: ProfileCompatibilityRepairResult = {
    patched: [],
    failed: [],
  };
  if (!existsSync(paths.profileManifest)) return result;

  let profile: ProfileManifest;
  try {
    profile = JSON.parse(
      readFileSync(paths.profileManifest, "utf8"),
    ) as ProfileManifest;
  } catch (error) {
    result.failed.push({
      id: "profile-manifest",
      message: `Profile 清单不可读：${errorMessage(error)}`,
    });
    return result;
  }

  for (const patch of patches) {
    const dependencySpec = profile.dependencies?.[patch.name];
    const exactMatch = dependencySpec === patch.version;
    const rangeMatch =
      !exactMatch &&
      typeof dependencySpec === "string" &&
      semver.validRange(dependencySpec) !== null &&
      semver.satisfies(patch.version, dependencySpec);
    if (!exactMatch && !rangeMatch) continue;
    if (rangeMatch) {
      const installedVersion = installedPackageVersion(
        join(
          paths.profileDir,
          "node_modules",
          ...patch.name.split("/"),
        ),
      );
      if (installedVersion !== null && installedVersion !== patch.version) {
        continue;
      }
    }
    try {
      const applied = applyProfileCompatibilityPatch(paths.profileDir, patch);
      if (applied) result.patched.push(patch.id);
    } catch (error) {
      result.failed.push({
        id: patch.id,
        message: errorMessage(error),
      });
    }
  }
  return result;
}

export interface PinnedPeerLinkRepairResult {
  repaired: string[];
  missing: string[];
  failed: Array<{
    path: string;
    message: string;
  }>;
}

const PINNED_BUNDLE_REQUIRED_PEERS: Record<string, readonly string[]> = {
  "dsh-connect-workbuddy": [
    "@deepseek-ai/dsh-attachment",
    "@deepseek-ai/dsh-host-webserver",
    "@deepseek-ai/dsh-llm-pi-ai",
    "@deepseek-ai/dsh-settings",
  ],
  "dsh-armory": [
    "@deepseek-ai/cordis",
    "@deepseek-ai/cordis-plugin-loader",
    "@deepseek-ai/dsh-agent",
    "@deepseek-ai/dsh-agent-loop",
    "@deepseek-ai/dsh-atomic-write",
    "@deepseek-ai/dsh-mcp-client",
    "@deepseek-ai/dsh-scope",
    "@deepseek-ai/dsh-tools",
    "@deepseek-ai/dsh-typert-protocol",
  ],
  "@agents-anywhere/dsh-agent-bridge": [
    "@deepseek-ai/cordis",
    "@deepseek-ai/dsh-client-connection",
    "@deepseek-ai/dsh-home-paths",
    "@deepseek-ai/dsh-mcp-client",
    "@deepseek-ai/dsh-scope",
    "@deepseek-ai/dsh-typert-protocol",
    "@deepseek-ai/schemastery",
  ],
};

const PINNED_BUNDLE_VERSIONS: Record<string, string> = {
  "dsh-connect-workbuddy": "5.43.1",
  "dsh-armory": "2.5.21",
  [REMOTE_CONTROL_BUNDLE.name]: REMOTE_CONTROL_BUNDLE.version,
};

/**
 * pnpm keeps peer-resolved packages inside a virtual-store directory. An
 * existing Profile can therefore retain stale DSH links even after the
 * bundled overrides change. WorkBuddy imports those peers when it registers
 * its settings section, so repairing only its package declaration is not
 * enough: replace each stale managed peer link with the exact app baseline.
 */
export function repairPinnedBundlePeerLinks(
  appRoot: string,
  coreAgentHome: string,
  bundleName = "dsh-connect-workbuddy",
  bundleVersion = "5.43.1",
  profileName = PROFILE_NAME,
): PinnedPeerLinkRepairResult {
  const result: PinnedPeerLinkRepairResult = {
    repaired: [],
    missing: [],
    failed: [],
  };
  const profileDir = join(coreAgentHome, "profiles", profileName);
  const pnpmDir = join(profileDir, "node_modules", ".pnpm");
  if (!existsSync(pnpmDir)) return result;
  const requiredPeers = new Set(
    PINNED_BUNDLE_REQUIRED_PEERS[bundleName] ?? [],
  );

  const virtualPrefix = `${bundleName.replace("/", "+")}@${bundleVersion}`;
  const linkRoots = readdirSync(pnpmDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        (entry.name === virtualPrefix ||
          entry.name.startsWith(`${virtualPrefix}_`)),
    )
    .map((entry) => join(pnpmDir, entry.name, "node_modules"));
  linkRoots.push(join(pnpmDir, "node_modules"));

  for (const root of linkRoots) {
    for (const name of Object.keys(PROFILE_PEER_OVERRIDES)) {
      const linkPath = join(root, ...name.split("/"));
      const linkExists = pathEntryExists(linkPath);
      if (!linkExists && !requiredPeers.has(name)) continue;
      const expected = PROFILE_PEER_OVERRIDES[
        name as keyof typeof PROFILE_PEER_OVERRIDES
      ];
      if (linkExists && installedPackageVersion(linkPath) === expected) continue;
      const baseline = resolveProfilePeerBaseline(
        appRoot,
        coreAgentHome,
        name,
        expected,
      );
      if (baseline === null) {
        result.missing.push(`${name}@${expected}`);
        continue;
      }
      try {
        if (linkExists && !lstatSync(linkPath).isSymbolicLink()) {
          throw new Error("目标是真实目录，拒绝替换非 pnpm 链接");
        }
        if (linkExists) {
          removeTreeSync(linkPath);
        }
        mkdirSync(dirname(linkPath), { recursive: true, mode: 0o700 });
        symlinkSync(
          process.platform === "win32"
            ? baseline
            : relative(dirname(linkPath), baseline),
          linkPath,
          process.platform === "win32" ? "junction" : "dir",
        );
        result.repaired.push(linkPath);
      } catch (error) {
        result.failed.push({
          path: linkPath,
          message: errorMessage(error),
        });
      }
    }
  }
  return result;
}

/**
 * Repairs every resident bundle, not only WorkBuddy. The remote-control bridge
 * declares the same DSH internals as peers; leaving its virtual store on an
 * older DSH makes the sidebar action load without a usable settings panel.
 */
export function repairAllPinnedBundlePeerLinks(
  appRoot: string,
  coreAgentHome: string,
  profileName = PROFILE_NAME,
): PinnedPeerLinkRepairResult {
  const combined: PinnedPeerLinkRepairResult = {
    repaired: [],
    missing: [],
    failed: [],
  };
  for (const [bundleName, peers] of Object.entries(
    PINNED_BUNDLE_REQUIRED_PEERS,
  )) {
    if (peers.length === 0) continue;
    const bundleVersion = PINNED_BUNDLE_VERSIONS[bundleName];
    if (
      bundleVersion === undefined ||
      !pinnedBundlePresent(coreAgentHome, profileName, bundleName, bundleVersion)
    ) {
      continue;
    }
    const result = repairPinnedBundlePeerLinks(
      appRoot,
      coreAgentHome,
      bundleName,
      bundleVersion,
      profileName,
    );
    combined.repaired.push(...result.repaired);
    combined.missing.push(...result.missing);
    combined.failed.push(...result.failed);
  }
  combined.missing = [...new Set(combined.missing)];
  return combined;
}

function pinnedBundlePresent(
  coreAgentHome: string,
  profileName: string,
  bundleName: string,
  bundleVersion: string,
): boolean {
  const profileDir = join(coreAgentHome, "profiles", profileName);
  try {
    const manifest = JSON.parse(
      readFileSync(join(profileDir, "package.json"), "utf8"),
    ) as ProfileManifest;
    if (
      typeof manifest.dependencies?.[bundleName] === "string" &&
      manifest.dependencies[bundleName] !== ""
    ) {
      return true;
    }
  } catch {
    // A package or virtual-store link below can still prove the bundle exists.
  }
  if (pathEntryExists(join(profileDir, "node_modules", ...bundleName.split("/")))) {
    return true;
  }
  const virtualPrefix = `${bundleName.replace("/", "+")}@${bundleVersion}`;
  const pnpmDir = join(profileDir, "node_modules", ".pnpm");
  if (!existsSync(pnpmDir)) return false;
  return readdirSync(pnpmDir, { withFileTypes: true }).some(
    (entry) =>
      entry.isDirectory() &&
      (entry.name === virtualPrefix || entry.name.startsWith(`${virtualPrefix}_`)),
  );
}

function pathEntryExists(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

function resolveProfilePeerBaseline(
  appRoot: string,
  coreAgentHome: string,
  name: string,
  expectedVersion: string,
): string | null {
  const candidates = [
    join(appRoot, "node_modules", ".pnpm", "node_modules", ...name.split("/")),
    // Hoisted (asar) trees have no .pnpm; packages sit flat at the root.
    join(appRoot, "node_modules", ...name.split("/")),
    join(
      coreAgentHome,
      "profiles",
      PROFILE_NAME,
      "node_modules",
      ".pnpm",
      "node_modules",
      ...name.split("/"),
    ),
  ];
  for (const candidate of candidates) {
    if (
      existsSync(candidate) &&
      installedPackageVersion(candidate) === expectedVersion
    ) {
      // Keep the logical path. On macOS /var is a symlink to /private/var;
      // using realpath here creates a long cross-root relative link that can
      // be rejected by some filesystems.
      return candidate;
    }
  }
  return null;
}

function installedPackageVersion(packageDir: string): string | null {
  try {
    const manifest = JSON.parse(
      readFileSync(join(packageDir, "package.json"), "utf8"),
    ) as { version?: unknown };
    return typeof manifest.version === "string" ? manifest.version : null;
  } catch {
    return null;
  }
}

export type BundleInstallErrorCode =
  | "compatibility-conflict"
  | "not-published"
  | "registry-unavailable"
  | "install-failed";

/** Structured installer failure so the client can block with a clear dialog. */
export class BundleInstallError extends Error {
  constructor(
    message: string,
    readonly code: BundleInstallErrorCode,
  ) {
    super(message);
    this.name = "BundleInstallError";
  }
}

export function bundleInstallErrorCode(error: unknown): BundleInstallErrorCode {
  return error instanceof BundleInstallError ? error.code : "install-failed";
}

export interface ResolvedInstallSpec {
  spec: string;
  sourceType: "npm" | "git" | "tarball";
}

/**
 * The market index may distribute a plugin through git or a tarball instead of
 * the public npm registry. Honour that alternative distribution verbatim; only
 * fall back to `name@version` when the entry names no spec.
 */
export function resolveInstallSpec(
  request: HarnessBundleInstallRequest,
): ResolvedInstallSpec {
  const spec = request.spec ?? `${request.name}@${request.version}`;
  if (request.sourceType !== undefined) {
    return { spec, sourceType: request.sourceType };
  }
  if (/^(?:git\+|github:|gitlab:|bitbucket:)/u.test(spec)) {
    return { spec, sourceType: "git" };
  }
  if (/^https?:\/\/.+\.(?:tgz|tar\.gz)(?:[?#].*)?$/u.test(spec)) {
    return { spec, sourceType: "tarball" };
  }
  return { spec, sourceType: "npm" };
}

export interface RegistryPreflightResult {
  status: "available" | "not-found" | "unreachable";
  versionManifest: (BundleManifest & { engines?: { dsh?: unknown } }) | null;
  detail: string | null;
}

/**
 * Fast-fail the definite "not published" case before pnpm ever touches the
 * Profile. A network failure is reported as `unreachable` so the caller can
 * still let pnpm try its cache/offline path instead of blocking a valid install.
 */
export async function preflightRegistryPackage(
  name: string,
  version: string,
  registry: string,
  timeoutMs = 15_000,
): Promise<RegistryPreflightResult> {
  const url = `${registry.replace(/\/+$/u, "")}/${name.replace("/", "%2F")}`;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: abort.signal,
      headers: { accept: "application/json" },
    });
    if (response.status === 404) {
      return { status: "not-found", versionManifest: null, detail: null };
    }
    if (!response.ok) {
      return {
        status: "unreachable",
        versionManifest: null,
        detail: `HTTP ${response.status}`,
      };
    }
    const body = (await response.json()) as { versions?: Record<string, unknown> };
    const raw = body.versions?.[version];
    const versionManifest =
      raw !== null && typeof raw === "object"
        ? (raw as BundleManifest & { engines?: { dsh?: unknown } })
        : null;
    return { status: "available", versionManifest, detail: null };
  } catch (error) {
    return {
      status: "unreachable",
      versionManifest: null,
      detail: errorMessage(error),
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Conservative pre-install compatibility judgement against the pinned DSH
 * baseline. Only an explicit, parseable `engines.dsh` range that the baseline
 * fails is treated as a hard conflict; absent/unknown requirements never block.
 */
export function assessBundleCompatibility(
  manifest: { engines?: { dsh?: unknown } } | null,
  baseline: string = CORE_AGENT_DSH_BASELINE,
): { compatible: boolean; requirement: string | null } {
  const range = manifest?.engines?.dsh;
  if (typeof range !== "string" || range.trim() === "") {
    return { compatible: true, requirement: null };
  }
  if (semver.validRange(range) === null) {
    return { compatible: true, requirement: range };
  }
  const compatible = semver.satisfies(baseline, range, {
    includePrerelease: true,
  });
  return { compatible, requirement: range };
}

export function notPublishedMessage(
  name: string,
  version: string,
  repository?: string,
): string {
  const source =
    repository !== undefined && repository.trim() !== ""
      ? `该插件可能仅通过项目仓库分发：${repository}`
      : "该插件可能仅通过 Git 仓库或私有源分发。";
  return (
    `插件 ${name}@${version} 未发布到公共 npm Registry（HTTP 404），无法通过内置安装器安装。` +
    `${source} 请确认插件已发布到公共 npm，或改用市场提供的替代分发地址/自定义 Registry；` +
    "本次安装已取消，Profile 与 Runtime 不受影响。"
  );
}

export function compatibilityConflictMessage(
  name: string,
  version: string,
  requirement: string,
  baseline: string = CORE_AGENT_DSH_BASELINE,
): string {
  return (
    `插件 ${name}@${version} 与当前 DSH 版本冲突：它要求 DSH ${requirement}，` +
    `而 CoreAgent 固定使用 DSH ${baseline}。已阻止安装，Profile 与 Runtime 不受影响。` +
    "请选择兼容当前 DSH 版本的插件版本，或等待插件作者更新后再试。"
  );
}

/** Map raw pnpm/registry failures to a friendly, actionable message. */
export function friendlyInstallError(
  error: unknown,
  request: HarnessBundleInstallRequest,
): BundleInstallError {
  if (error instanceof BundleInstallError) return error;
  const raw = errorMessage(error);
  const missing = /ERR_PNPM_FETCH_404|E404|404 Not Found|not in the npm registry|Not Found - 404/iu.test(
    raw,
  );
  if (missing) {
    return new BundleInstallError(
      notPublishedMessage(request.name, request.version, request.repository),
      "not-published",
    );
  }
  const auth = /ERR_PNPM_FETCH_401|ERR_PNPM_FETCH_403|E401|E403|ENEEDAUTH|authentication|permission/iu.test(
    raw,
  );
  if (auth) {
    return new BundleInstallError(
      `插件 ${request.name}@${request.version} 需要 Registry 访问权限或登录凭据，内置安装器无法匿名获取。` +
        "请确认该插件已公开发布，或改用可匿名访问的分发源。本次安装已取消，Profile 与 Runtime 不受影响。",
      "not-published",
    );
  }
  return new BundleInstallError(raw, "install-failed");
}

/**
 * Official DSH connectors are published in lockstep with the harness, but the
 * registry also carries a `0.0.0-stage` placeholder whose package.json declares
 * no dsh.bundle. The connector catalogue can resolve to that placeholder, which
 * then fails the bundle inspection. For official @deepseek-ai/dsh-* packages
 * requested at the staging placeholder, install the verified baseline version
 * instead; explicit user-chosen versions are left untouched.
 */
function normalizeOfficialConnectorRequest(
  request: HarnessBundleInstallRequest,
): HarnessBundleInstallRequest {
  if (
    request.name.startsWith("@deepseek-ai/dsh-") &&
    request.version === "0.0.0-stage"
  ) {
    return { ...request, version: CORE_AGENT_DSH_BASELINE };
  }
  return request;
}

export async function installProfileBundle(
  options: ProfileBundleInstallOptions,
): Promise<HarnessBundleInstallResult> {
  const { appRoot, coreAgentHome } = options;
  const request = normalizeOfficialConnectorRequest(options.request);
  const profileName = options.profileName ?? PROFILE_NAME;
  const paths = profileBundlePaths(coreAgentHome, request.name, profileName);
  const pnpmBin = join(
    unpackedAppRoot(appRoot),
    "vendor",
    "pnpm",
    "bin",
    process.platform === "win32" ? "pnpm.cmd" : "pnpm",
  );
  if (!existsSync(pnpmBin)) {
    throw new Error(`CoreAgent 内置 pnpm 不可用：${pnpmBin}`);
  }
  if (!existsSync(paths.profileManifest)) {
    throw new Error(`DSH Profile 不存在：${paths.profileDir}`);
  }

  const storeDir = coreAgentPnpmStoreDir(coreAgentHome);
  const run = options.pnpmRunner ?? runPnpm;
  const preflight = options.registryPreflight ?? preflightRegistryPackage;
  let migration: ProfilePnpmMigrationResult | null = null;
  const originalManifest = readFileSync(paths.profileManifest, "utf8");
  const lockfilePath = join(paths.profileDir, "pnpm-lock.yaml");
  const originalLockfile = existsSync(lockfilePath)
    ? readFileSync(lockfilePath)
    : undefined;
  const { spec, sourceType } = resolveInstallSpec(request);
  const overridesChanged = ensureProfilePeerOverrides(paths.profileManifest);
  const alreadyInstalled = profileBundleIsInstalled(
    coreAgentHome,
    request.name,
    request.version,
    profileName,
  );
  const needsMigration = profileNeedsPnpmStoreMigration(
    coreAgentHome,
    paths.profileDir,
  );
  const willInstall = needsMigration || !alreadyInstalled || overridesChanged;
  // Restore the pre-install manifest and lockfile byte-for-byte. Both the pnpm
  // failure path and the post-install validation path use this, so ANY failed
  // install leaves the Profile consistent and the Runtime able to start.
  const rollbackProfile = (): void => {
    writeFileSync(paths.profileManifest, originalManifest, { mode: 0o600 });
    chmodSync(paths.profileManifest, 0o600);
    if (originalLockfile !== undefined) {
      writeFileSync(lockfilePath, originalLockfile);
      chmodSync(lockfilePath, 0o600);
    } else {
      rmSync(lockfilePath, { force: true });
    }
  };
  try {
    // Pre-install judgement before pnpm mutates the tree: confirm the package
    // is actually published and compatible with the pinned DSH baseline. Only
    // npm-source installs are preflighted; git/tarball entries use the market's
    // alternative distribution verbatim. A definite 404 or hard conflict is
    // blocked here so the Profile and Runtime are never left in a bad state.
    if (willInstall && sourceType === "npm") {
      const registry = request.registry ?? "https://registry.npmjs.org";
      const check = await preflight(request.name, request.version, registry);
      if (check.status === "not-found") {
        throw new BundleInstallError(
          notPublishedMessage(request.name, request.version, request.repository),
          "not-published",
        );
      }
      if (
        check.status === "available" &&
        request.compatibilityOverride === undefined
      ) {
        const compat = assessBundleCompatibility(check.versionManifest);
        if (!compat.compatible && compat.requirement !== null) {
          throw new BundleInstallError(
            compatibilityConflictMessage(
              request.name,
              request.version,
              compat.requirement,
            ),
            "compatibility-conflict",
          );
        }
      }
    }
    if (needsMigration) {
      migration = await migrateProfilePnpmStore({
        appRoot,
        coreAgentHome,
        profileDir: paths.profileDir,
        profileManifest: paths.profileManifest,
        request,
        pnpmBin,
        env: isolatedPnpmEnvironment(appRoot, coreAgentHome),
        run,
      });
    } else if (!alreadyInstalled || overridesChanged) {
      await run({
        pnpmBin,
        args: buildProfileInstallArgs(request, storeDir),
        cwd: paths.profileDir,
        env: isolatedPnpmEnvironment(appRoot, coreAgentHome),
        timeoutMs: request.timeoutMs ?? 300_000,
      });
    }
  } catch (error) {
    // A failed install must not leave the override write or a half-written
    // lockfile behind, otherwise the Profile manifest diverges from what is
    // actually linked on disk and the next Runtime start can fail.
    rollbackProfile();
    throw friendlyInstallError(error, request);
  }

  try {
    const manifest = readBundleManifest(paths.bundleManifest);
    const isBundle = validateBundleManifest(manifest, request);

    const peerRepair = repairPinnedBundlePeerLinks(
      appRoot,
      coreAgentHome,
      request.name,
      request.version,
      profileName,
    );
    if (peerRepair.failed.length > 0) {
      throw new Error(
        `${request.name}@${request.version} 的依赖链接修复失败：${peerRepair.failed
          .map((failure) => `${failure.path} (${failure.message})`)
          .join("；")}`,
      );
    }
    if (peerRepair.missing.length > 0) {
      throw new Error(
        `${request.name}@${request.version} 缺少兼容依赖：${peerRepair.missing.join("、")}`,
      );
    }

    const compatibility = repairProfileBundleCompatibility(
      coreAgentHome,
      profileName,
    );
    const failedCompatibility = compatibility.failed.find((failure) =>
      failure.id.startsWith("workspace-menu-"),
    );
    if (
      request.name === "@0imzero/dsh-workspace-menu" &&
      failedCompatibility !== undefined
    ) {
      throw new Error(
        `插件兼容修复失败，未启用 ${request.name}@${request.version}：${failedCompatibility.message}`,
      );
    }

    if (isBundle) {
      enableProfileBundle(
        paths.profileManifest,
        request.name,
        request.version,
        sourceType === "npm" ? undefined : spec,
      );
    } else {
      // Plain connector/MCP dependency: record it so DSH's connector machinery
      // can load it, but do not register a profile bundle layer it never declared.
      enableProfileDependency(
        paths.profileManifest,
        request.name,
        request.version,
        sourceType === "npm" ? undefined : spec,
      );
    }
    ensureCoreAgentRuntimeBundleLink(appRoot, paths.profileDir);
    if (request.compatibilityOverride !== undefined) {
      writeCompatibilityOverride(
        paths.compatibilityManifest,
        request.name,
        request.version,
        request.compatibilityOverride,
      );
    }

    return {
      ok: true,
      name: request.name,
      version: request.version,
      reloadScheduled: false,
      message: migration !== null
        ? `${request.name}@${request.version} 已安装到 CoreAgent 私有 pnpm Store，并完成 Profile 迁移；旧依赖树备份在 ${migration.backupDir}。`
        : alreadyInstalled
        ? `${request.name}@${request.version} 已存在于 Profile，无需重复下载。${
            compatibility.patched.length > 0
              ? "已应用 CoreAgent 兼容修复。"
              : ""
          }`
        : `${request.name}@${request.version} 已由 CoreAgent 内置 pnpm 安装并写入 Profile；安装脚本已禁用。${
            compatibility.patched.length > 0
              ? "已应用 CoreAgent 兼容修复。"
              : ""
          }`,
    };
  } catch (error) {
    // Post-install validation (bundle manifest, peer links, compatibility) can
    // also reject an install that pnpm already wrote. Roll back the manifest and
    // lockfile here too, so a malformed git/tarball bundle never leaves the
    // Profile diverged or the Runtime unable to start.
    rollbackProfile();
    throw friendlyInstallError(error, request);
  }
}

/**
 * Ensures the Profile manifest pins CoreAgent's peer-version overrides.
 * Returns true when the manifest was changed, so callers can relink the
 * dependency tree instead of trusting an install done with older peers.
 */
export function ensureProfilePeerOverrides(profileManifest: string): boolean {
  if (!existsSync(profileManifest)) return false;
  let manifest: Record<string, unknown>;
  try {
    manifest = JSON.parse(readFileSync(profileManifest, "utf8")) as Record<string, unknown>;
  } catch {
    return false;
  }
  const pnpm =
    manifest.pnpm !== null && typeof manifest.pnpm === "object" && !Array.isArray(manifest.pnpm)
      ? { ...(manifest.pnpm as Record<string, unknown>) }
      : {};
  const overrides =
    pnpm.overrides !== null &&
    typeof pnpm.overrides === "object" &&
    !Array.isArray(pnpm.overrides)
      ? { ...(pnpm.overrides as Record<string, unknown>) }
      : {};
  let changed = false;
  for (const [name, version] of Object.entries(PROFILE_PEER_OVERRIDES)) {
    if (overrides[name] === version) continue;
    overrides[name] = version;
    changed = true;
  }
  if (!changed) return false;
  pnpm.overrides = overrides;
  manifest.pnpm = pnpm;
  writeJsonAtomic(profileManifest, manifest);
  return true;
}

export interface ProfilePeerSyncOptions {
  appRoot: string;
  coreAgentHome: string;
  profileName?: string;
  timeoutMs?: number;
  pnpmRunner?: ProfilePnpmRunner;
}

export interface ProfilePeerSyncResult {
  synced: boolean;
  message: string;
}

/**
 * Re-links Profile dependencies when the pinned peer baseline changes or when
 * a plugin still resolved a stale DSH internal. Upgrading an existing Profile
 * (or moving DSH) leaves a lockfile that points at old peer copies, so writing
 * overrides alone is not enough.
 */
export async function syncProfilePeerDependencies(
  options: ProfilePeerSyncOptions,
): Promise<ProfilePeerSyncResult> {
  const profileName = options.profileName ?? PROFILE_NAME;
  const paths = profileBundlePaths(
    options.coreAgentHome,
    "@coreagent/noop",
    profileName,
  );
  if (!existsSync(paths.profileManifest)) {
    return { synced: false, message: "Profile 尚未创建" };
  }
  const profileNodeModules = join(paths.profileDir, "node_modules");
  const needsFullInstall = !existsSync(profileNodeModules);
  const originalManifest = readFileSync(paths.profileManifest, "utf8");

  const baselineOverrides = ensureProfilePeerOverrides(paths.profileManifest);
  const stale = findStaleDshInternals(paths.profileDir);
  const markerPath = join(paths.profileDir, ".coreagent", "peer-overrides.json");
  const digest = peerMarkerDigest();
  if (
    !needsFullInstall &&
    !baselineOverrides &&
    stale.length === 0 &&
    markerDigest(markerPath) === digest
  ) {
    return { synced: false, message: "依赖已对齐" };
  }

  const pnpmBin = join(
    unpackedAppRoot(options.appRoot),
    "vendor",
    "pnpm",
    "bin",
    process.platform === "win32" ? "pnpm.cmd" : "pnpm",
  );
  if (!existsSync(pnpmBin)) {
    throw new Error(`CoreAgent 内置 pnpm 不可用：${pnpmBin}`);
  }
  const run = options.pnpmRunner ?? runPnpm;
  const storeDir = coreAgentPnpmStoreDir(options.coreAgentHome);
  // The local runtime bundle is linked through node_modules, not resolved from
  // npm. Drop it while pnpm re-links peers, then put it back afterwards.
  const manifest = JSON.parse(originalManifest) as Record<string, unknown>;
  const dependencies = isPlainObject(manifest.dependencies)
    ? { ...manifest.dependencies }
    : {};
	// File-linked CoreAgent bundles live in the app installation. pnpm treats
	// them as ordinary dependencies and rewrites their node_modules links into
	// the private store, which leaves the Profile unable to resolve the bridge
	// and branding bundle after a fresh install. Relink only registry packages,
	// then restore the local links explicitly below.
	delete dependencies[CORE_AGENT_RUNTIME_BUNDLE];
	delete dependencies["@agents-anywhere/dsh-agent-bridge"];
  const extraOverrides: Record<string, string> = {};
  // Lockfile entries survive override edits, so drop it before re-resolving.
  const lockfilePath = join(paths.profileDir, "pnpm-lock.yaml");
  const originalLockfile = existsSync(lockfilePath)
    ? readFileSync(lockfilePath)
    : undefined;
  // A failed relink must leave the previous, working Profile intact. pnpm
  // cannot repair a tree after its store or network fails, so move the whole
  // dependency tree aside and restore it byte-for-byte on any exception.
  const backupDir = join(
    paths.profileDir,
    ".coreagent",
    `peer-sync-backup-${process.pid}-${Date.now()}`,
  );
  const backupNodeModules = join(backupDir, "node_modules");
  const backupManifest = join(backupDir, "package.json");
  const backupLockfile = join(backupDir, "pnpm-lock.yaml");
  mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  try {
    writeFileSync(backupManifest, originalManifest, { mode: 0o600 });
    if (originalLockfile !== undefined) {
      writeFileSync(backupLockfile, originalLockfile, { mode: 0o600 });
    }
    if (existsSync(profileNodeModules)) {
      renameSync(profileNodeModules, backupNodeModules);
    }
    if (originalLockfile !== undefined) rmSync(lockfilePath, { force: true });
	writeJsonAtomic(paths.profileManifest, { ...manifest, dependencies });
    await run({
      pnpmBin,
      args: buildProfileSyncArgs(storeDir),
      cwd: paths.profileDir,
      env: isolatedPnpmEnvironment(options.appRoot, options.coreAgentHome),
      timeoutMs: options.timeoutMs ?? 600_000,
    });
    // Prerelease peer ranges (`>=0.1.7-rc.1 <0.3.0-0`) exclude prereleases, so
    // pnpm can still pick a stale internal even with the static baseline. Pin
    // whatever actually resolved low and re-install once more.
    const remaining = findStaleDshInternals(paths.profileDir);
    if (remaining.length > 0) {
      const current = JSON.parse(
        readFileSync(paths.profileManifest, "utf8"),
      ) as Record<string, unknown>;
      const pnpm = isPlainObject(current.pnpm) ? { ...current.pnpm } : {};
      const overrides = isPlainObject(pnpm.overrides)
        ? { ...pnpm.overrides }
        : {};
      for (const { name, version } of remaining) overrides[name] = version;
      Object.assign(extraOverrides, overrides);
      // Keep the local bundle out of this pass too.
      writeJsonAtomic(paths.profileManifest, {
        ...current,
        dependencies,
        pnpm: { ...pnpm, overrides },
      });
      await run({
        pnpmBin,
        args: buildProfileSyncArgs(storeDir),
        cwd: paths.profileDir,
        env: isolatedPnpmEnvironment(options.appRoot, options.coreAgentHome),
        timeoutMs: options.timeoutMs ?? 600_000,
      });
    }
  } catch (error) {
    removeTreeSync(profileNodeModules);
    if (existsSync(backupNodeModules)) {
      renameSync(backupNodeModules, profileNodeModules);
    }
    writeFileSync(paths.profileManifest, originalManifest, { mode: 0o600 });
    chmodSync(paths.profileManifest, 0o600);
    if (originalLockfile !== undefined) {
      writeFileSync(lockfilePath, originalLockfile, { mode: 0o600 });
    } else {
      rmSync(lockfilePath, { force: true });
    }
    removeTreeSync(backupDir);
    throw error;
  }
  const final = JSON.parse(
    readFileSync(paths.profileManifest, "utf8"),
  ) as Record<string, unknown>;
  const current = isPlainObject(final.dependencies) ? { ...final.dependencies } : {};
  if (!(CORE_AGENT_RUNTIME_BUNDLE in current)) {
    current[CORE_AGENT_RUNTIME_BUNDLE] = "file:../../../../plugins/coreagent-runtime";
  }
	if (!("@agents-anywhere/dsh-agent-bridge" in current)) {
	  current["@agents-anywhere/dsh-agent-bridge"] =
	    "file:../../../../plugins/dsh-agent-bridge";
	}
	writeJsonAtomic(paths.profileManifest, { ...final, dependencies: current });
  chmodSync(paths.profileManifest, 0o600);
  removeTreeSync(backupDir);
  writeJsonAtomic(markerPath, {
    digest,
    overrides: { ...PROFILE_PEER_OVERRIDES, ...extraOverrides },
  });
  ensureCoreAgentRuntimeBundleLink(options.appRoot, paths.profileDir);
	ensureBridgeBundleLink(options.appRoot, paths.profileDir);
  return { synced: true, message: "已按 DSH 版本对齐社区插件依赖" };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

interface StaleInternal {
  name: string;
  version: string;
}

/**
 * Community plugins import DSH internals across a wide peer range. pnpm's
 * semver rules exclude prereleases from that range, so the oldest stable-ish
 * release wins and the Runtime imports a package that predates the current
 * API. Any linked internal older than the bundled DSH baseline is stale.
 */
function findStaleDshInternals(profileDir: string): StaleInternal[] {
  const vendor = join(profileDir, "node_modules", ".pnpm", "node_modules", "@deepseek-ai");
  const baseline = PROFILE_PEER_OVERRIDES;
  const stale = new Map<string, StaleInternal>();
  const inspect = (name: string, packageDir: string) => {
    const expected = baseline[name as keyof typeof baseline];
    if (expected === undefined) return;
    const installed = installedPackageVersion(packageDir);
    if (installed === null || installed === expected) return;
    stale.set(name, { name, version: expected });
  };

  if (existsSync(vendor)) {
    for (const entry of readdirSync(vendor)) {
      inspect(`@deepseek-ai/${entry}`, join(vendor, entry));
    }
  }

  // pnpm resolves a bundle's peers inside its own virtual-store directory.
  // A Profile can therefore keep stale DSH internals there even when the
  // hoisted `.pnpm/node_modules` links already match the baseline. WorkBuddy
  // imports these peers while loading its client, so missing this drift makes
  // its settings section silently disappear.
  const pnpmDir = join(profileDir, "node_modules", ".pnpm");
  if (existsSync(pnpmDir)) {
    for (const [bundleName, peers] of Object.entries(
      PINNED_BUNDLE_REQUIRED_PEERS,
    )) {
      const prefix = `${bundleName.replace("/", "+")}@`;
      for (const entry of readdirSync(pnpmDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.startsWith(prefix)) continue;
        const linkRoot = join(pnpmDir, entry.name, "node_modules");
        for (const peer of peers) {
          inspect(peer, join(linkRoot, ...peer.split("/")));
        }
      }
    }
  }
  return [...stale.values()];
}

function peerMarkerDigest(): string {
  return createHash("sha256")
    .update(JSON.stringify(PROFILE_PEER_OVERRIDES))
    .digest("hex");
}

function markerDigest(path: string): string | undefined {
  try {
    const stored = JSON.parse(readFileSync(path, "utf8")) as { digest?: unknown };
    return typeof stored.digest === "string" ? stored.digest : undefined;
  } catch {
    return undefined;
  }
}

function buildProfileSyncArgs(storeDir: string): string[] {
  return [
    "install",
    "--ignore-scripts",
    "--no-frozen-lockfile",
    // Overrides do not invalidate existing lockfile entries, so pnpm would
    // silently keep a stale peer resolution. Force a full resolution pass.
    "--force",
    "--config.lockfile-include-tarball-url=false",
    "--config.package-manager-strict=false",
    "--ignore-workspace",
    "--reporter=append-only",
    "--config.confirmModulesPurge=false",
    `--config.store-dir=${storeDir}`,
  ];
}

export function buildProfileInstallArgs(
  request: HarnessBundleInstallRequest,
  storeDir: string,
): string[] {
  const { spec } = resolveInstallSpec(request);
  const args = [
    "add",
    spec,
    "--save-exact",
    "--ignore-scripts",
    // A migrated Profile already references the private store. Keep the same
    // lockfile semantics so pnpm cannot reject it as an unexpected location.
    "--config.lockfile-include-tarball-url=false",
    "--config.package-manager-strict=false",
    // Profiles may live under the CoreAgent development workspace. Without
    // this, pnpm adopts the parent workspace and its unrelated store metadata.
    "--ignore-workspace",
    "--reporter=append-only",
    "--config.confirmModulesPurge=false",
    `--config.store-dir=${storeDir}`,
  ];
  if (request.registry !== undefined) {
    args.push(`--registry=${request.registry}`);
  }
  return args;
}

async function migrateProfilePnpmStore(
  options: ProfilePnpmMigrationOptions,
): Promise<ProfilePnpmMigrationResult> {
  const {
    appRoot,
    coreAgentHome,
    profileDir,
    profileManifest,
    request,
    pnpmBin,
    env,
    run,
  } = options;
  const previousStoreDir = readProfilePnpmStoreDir(profileDir) ?? "";
  const storeDir = coreAgentPnpmStoreDir(coreAgentHome);
  const migrationRoot = join(profileDir, ".coreagent", "pnpm-migrations");
  const migrationId = `${process.pid}-${Date.now()}`;
  const stagingDir = join(migrationRoot, `pending-${migrationId}`);
  const backupDir = join(migrationRoot, `backup-${migrationId}`);
  const originalManifest = readFileSync(profileManifest, "utf8");
  const profile = JSON.parse(originalManifest) as ProfileManifest;
  const stagedManifest = JSON.parse(originalManifest) as Record<string, unknown>;
  const dependencies =
    stagedManifest.dependencies !== null &&
    typeof stagedManifest.dependencies === "object" &&
    !Array.isArray(stagedManifest.dependencies)
      ? {
          ...(stagedManifest.dependencies as Record<string, unknown>),
        }
      : {};
  delete dependencies[CORE_AGENT_RUNTIME_BUNDLE];
  stagedManifest.dependencies = dependencies;

  mkdirSync(stagingDir, { recursive: true, mode: 0o700 });
  writeJsonAtomic(join(stagingDir, "package.json"), stagedManifest);
  const profileLockfile = join(profileDir, "pnpm-lock.yaml");
  const stagedLockfile = join(stagingDir, "pnpm-lock.yaml");
  if (existsSync(profileLockfile)) {
    copyFileSync(profileLockfile, stagedLockfile);
    chmodSync(stagedLockfile, 0o600);
  }

  try {
    await run({
      pnpmBin,
      args: buildProfileInstallArgs(request, storeDir),
      cwd: stagingDir,
      env,
      timeoutMs: request.timeoutMs ?? 300_000,
    });
    const stagedStoreDir = readProfilePnpmStoreDir(stagingDir);
    if (stagedStoreDir === null || !samePath(stagedStoreDir, storeDir)) {
      throw new Error(
        `Profile 迁移后 pnpm Store 仍不一致：期望 ${storeDir}，实际 ${stagedStoreDir ?? "缺失"}`,
      );
    }
    const stagedBundleManifest = readBundleManifest(
      join(stagingDir, "node_modules", ...request.name.split("/"), "package.json"),
    );
    validateBundleManifest(stagedBundleManifest, request);
    assertExistingDependenciesInstalled(profile, stagingDir);
    if (!existsSync(join(stagingDir, "node_modules"))) {
      throw new Error("Profile 迁移没有生成新的 node_modules。");
    }

    mkdirSync(backupDir, { recursive: true, mode: 0o700 });
    const profileNodeModules = join(profileDir, "node_modules");
    const backupNodeModules = join(backupDir, "node_modules");
    const backupLockfile = join(backupDir, "pnpm-lock.yaml");
    let oldNodeModulesMoved = false;
    let oldLockfileMoved = false;
    let newNodeModulesMoved = false;
    let newLockfileMoved = false;
    try {
      if (existsSync(profileNodeModules)) {
        renameSync(profileNodeModules, backupNodeModules);
        oldNodeModulesMoved = true;
      }
      if (existsSync(profileLockfile)) {
        renameSync(profileLockfile, backupLockfile);
        oldLockfileMoved = true;
      }
      renameSync(join(stagingDir, "node_modules"), profileNodeModules);
      newNodeModulesMoved = true;
      if (existsSync(stagedLockfile)) {
        renameSync(stagedLockfile, profileLockfile);
        newLockfileMoved = true;
      }
      ensureCoreAgentRuntimeBundleLink(appRoot, profileDir);
    } catch (error) {
      if (newNodeModulesMoved && existsSync(profileNodeModules)) {
        removeTreeSync(profileNodeModules);
      }
      if (newLockfileMoved && existsSync(profileLockfile)) {
        rmSync(profileLockfile, { force: true });
      }
      if (oldNodeModulesMoved && existsSync(backupNodeModules)) {
        renameSync(backupNodeModules, profileNodeModules);
      }
      if (oldLockfileMoved && existsSync(backupLockfile)) {
        renameSync(backupLockfile, profileLockfile);
      }
      throw error;
    }

    writeJsonAtomic(join(profileDir, ".coreagent", "pnpm-store-migration.json"), {
      migratedAt: new Date().toISOString(),
      previousStoreDir,
      storeDir,
      backupDir,
    });
    removeTreeSync(stagingDir);
    return { backupDir, previousStoreDir, storeDir };
  } catch (error) {
    removeTreeSync(stagingDir);
    throw error;
  }
}

function assertExistingDependenciesInstalled(
  profile: ProfileManifest,
  profileDir: string,
): void {
  for (const name of Object.keys(profile.dependencies ?? {})) {
    if (name === CORE_AGENT_RUNTIME_BUNDLE) continue;
    const manifestPath = join(
      profileDir,
      "node_modules",
      ...name.split("/"),
      "package.json",
    );
    if (!existsSync(manifestPath)) {
      throw new Error(`Profile 迁移后缺少已有依赖：${name}`);
    }
  }
}

function validateBundleManifest(
  manifest: BundleManifest,
  request: HarnessBundleInstallRequest,
): boolean {
  if (manifest.name !== request.name) {
    throw new Error(
      `安装包名称不一致：期望 ${request.name}，实际 ${String(manifest.name)}`,
    );
  }
  if (manifest.version !== request.version) {
    throw new Error(
      `安装包版本不一致：期望 ${request.version}，实际 ${String(manifest.version)}`,
    );
  }
  // Official DSH connectors (e.g. @deepseek-ai/dsh-wecom) and other plain
  // MCP/connector packages may ship without a dsh.bundle entry. They install
  // as ordinary dependencies and are loaded by DSH's connector machinery, not
  // as profile bundle layers. Only name/version integrity is hard-required;
  // the caller decides whether to enable a bundle layer or a plain dependency.
  return manifest.dsh?.bundle !== undefined;
}

function ensureCoreAgentRuntimeBundleLink(
  appRoot: string,
  profileDir: string,
): void {
  const scopeDir = join(profileDir, "node_modules", "@coreagent");
  const linkPath = join(scopeDir, "runtime-bundle");
  const bundleSource = join(
    unpackedAppRoot(appRoot),
    "plugins",
    "coreagent-runtime",
  );
  mkdirSync(scopeDir, { recursive: true, mode: 0o700 });
  // Detach any existing junction/symlink without following it into the
  // packaged bundle payload (Windows recursive rm would delete the target).
  removeTreeSync(linkPath);
  symlinkSync(
    bundleSource,
    linkPath,
    process.platform === "win32" ? "junction" : "dir",
  );
}

function ensureBridgeBundleLink(appRoot: string, profileDir: string): void {
  const scopeDir = join(profileDir, "node_modules", "@agents-anywhere");
  const linkPath = join(scopeDir, "dsh-agent-bridge");
  const bundleSource = join(
    unpackedAppRoot(appRoot),
    "plugins",
    "dsh-agent-bridge",
  );
  mkdirSync(scopeDir, { recursive: true, mode: 0o700 });
  removeTreeSync(linkPath);
  symlinkSync(
    bundleSource,
    linkPath,
    process.platform === "win32" ? "junction" : "dir",
  );
}

function samePath(left: string, right: string): boolean {
  const normalized = (value: string) => {
    const path = resolve(value);
    return process.platform === "win32" ? path.toLowerCase() : path;
  };
  return normalized(left) === normalized(right);
}

function applyProfileCompatibilityPatch(
  profileDir: string,
  patch: ProfileCompatibilityPatch,
): boolean {
  const bundleManifestPath = join(
    profileDir,
    "node_modules",
    ...patch.name.split("/"),
    "package.json",
  );
  const bundle = readBundleManifest(bundleManifestPath);
  if (bundle.name !== patch.name || bundle.version !== patch.version) {
    throw new Error(
      `兼容补丁仅适用于 ${patch.name}@${patch.version}，当前为 ${String(bundle.name)}@${String(bundle.version)}`,
    );
  }

  const packageDir = dirname(bundleManifestPath);
  const target = resolve(packageDir, patch.file);
  const targetRelative = relative(packageDir, target);
  if (
    targetRelative === "" ||
    targetRelative.startsWith(`..${sep}`) ||
    targetRelative === ".." ||
    resolve(packageDir, targetRelative) !== target
  ) {
    throw new Error(`兼容补丁包含不安全路径：${patch.file}`);
  }
  if (!existsSync(target) || !lstatSync(target).isFile()) {
    throw new Error(`兼容补丁目标文件不存在：${patch.file}`);
  }

  const realProfileDir = realpathSync(profileDir);
  const realTarget = realpathSync(target);
  const targetFromProfile = relative(realProfileDir, realTarget);
  if (
    targetFromProfile === "" ||
    targetFromProfile.startsWith(`..${sep}`) ||
    targetFromProfile === ".."
  ) {
    throw new Error(`插件文件解析到 Profile 外部：${realTarget}`);
  }

  const current = readFileSync(realTarget, "utf8");
  const currentSha256 = sha256(current);
  if (currentSha256 === patch.targetSha256) return false;
  if (currentSha256 !== patch.sourceSha256) {
    throw new Error(
      `插件源文件哈希不匹配，拒绝自动修改：${patch.file} (${currentSha256})`,
    );
  }
  if (!current.includes(patch.source)) {
    throw new Error(`插件源文件缺少预期兼容片段：${patch.file}`);
  }
  const next = current.replace(patch.source, patch.target);
  if (sha256(next) !== patch.targetSha256) {
    throw new Error(`兼容补丁结果校验失败：${patch.file}`);
  }

  const temporary = `${realTarget}.coreagent-${process.pid}-${Date.now()}.tmp`;
  writeFileSync(temporary, next, {
    mode: lstatSync(realTarget).mode,
  });
  // Windows refuses rename-over when the target carries the read-only bit
  // (pnpm store hardlinks often do); clear it before the atomic replace.
  if (process.platform === "win32" && existsSync(realTarget)) {
    chmodSync(realTarget, 0o666);
  }
  renameSync(temporary, realTarget);
  recordCompatibilityPatch(profileDir, patch);
  return true;
}

function recordCompatibilityPatch(
  profileDir: string,
  patch: ProfileCompatibilityPatch,
): void {
  const path = join(
    profileDir,
    ".coreagent",
    "compatibility-patches.json",
  );
  let records: Record<string, unknown> = {};
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        records = parsed as Record<string, unknown>;
      }
    } catch {
      records = {};
    }
  }
  records[patch.id] = {
    name: patch.name,
    version: patch.version,
    file: patch.file,
    sourceSha256: patch.sourceSha256,
    targetSha256: patch.targetSha256,
    appliedAt: new Date().toISOString(),
  };
  writeJsonAtomic(path, records);
}

export function enableProfileBundle(
  profileManifestPath: string,
  name: string,
  version: string,
  dependencySpec?: string,
): void {
  const profile = JSON.parse(
    readFileSync(profileManifestPath, "utf8"),
  ) as ProfileManifest;
  profile.dependencies = {
    ...(profile.dependencies ?? {}),
    // Git/tarball distributions must keep their alternative spec; pinning a
    // plain version would make the next pnpm resolution 404 on the public registry.
    [name]: dependencySpec ?? version,
  };
  profile.dsh = {
    ...(profile.dsh ?? {}),
    profile: {
      ...(profile.dsh?.profile ?? {}),
      bundles: appendUnique(profile.dsh?.profile?.bundles, name),
    },
  };
  writeJsonAtomic(profileManifestPath, profile);
}

/**
 * Record a plain (non-bundle) dependency without adding a profile bundle layer.
 * Official DSH connectors and MCP-only packages install this way: DSH loads
 * them through its connector machinery rather than as a cordis bundle patch.
 */
export function enableProfileDependency(
  profileManifestPath: string,
  name: string,
  version: string,
  dependencySpec?: string,
): void {
  const profile = JSON.parse(
    readFileSync(profileManifestPath, "utf8"),
  ) as ProfileManifest;
  profile.dependencies = {
    ...(profile.dependencies ?? {}),
    [name]: dependencySpec ?? version,
  };
  writeJsonAtomic(profileManifestPath, profile);
}

export function ensureOfficialPluginMarketBundle(
  profileManifestPath: string,
  runtimeVersion: string,
): boolean {
  const profile = JSON.parse(
    readFileSync(profileManifestPath, "utf8"),
  ) as ProfileManifest;
  const bundles = profile.dsh?.profile?.bundles;
  const dependencies = profile.dependencies ?? {};
  if (
    dependencies[OFFICIAL_PLUGIN_MARKET_BUNDLE] === runtimeVersion &&
    Array.isArray(bundles) &&
    bundles.includes(OFFICIAL_PLUGIN_MARKET_BUNDLE)
  ) {
    return false;
  }
  enableProfileBundle(
    profileManifestPath,
    OFFICIAL_PLUGIN_MARKET_BUNDLE,
    runtimeVersion,
  );
  return true;
}

export function writeCompatibilityOverride(
  compatibilityManifestPath: string,
  name: string,
  version: string,
  runtimeVersion: string,
): void {
  let compatibility: Record<string, unknown> = {};
  if (existsSync(compatibilityManifestPath)) {
    try {
      const parsed = JSON.parse(
        readFileSync(compatibilityManifestPath, "utf8"),
      ) as unknown;
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        compatibility = parsed as Record<string, unknown>;
      }
    } catch {
      compatibility = {};
    }
  }
  const key = `${name}@${version}`;
  compatibility[key] = appendUnique(compatibility[key], runtimeVersion);
  writeJsonAtomic(compatibilityManifestPath, compatibility);
}

function appendUnique(value: unknown, next: string): string[] {
  const current = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
  return current.includes(next) ? current : [...current, next];
}

function readBundleManifest(path: string): BundleManifest {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as BundleManifest;
  } catch {
    throw new Error(`插件已下载但包清单不可读：${path}`);
  }
}

function writeJsonAtomic(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temporary = `${path}.coreagent-${process.pid}-${Date.now()}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, {
    mode: 0o600,
  });
  chmodSync(temporary, 0o600);
  renameSync(temporary, path);
}

function nodeOptionsWithIpv4First(current: string | undefined): string {
  const value = current?.trim() ?? "";
  if (/(^|\s)--dns-result-order=/.test(value)) return value;
  return value === ""
    ? "--dns-result-order=ipv4first"
    : `${value} --dns-result-order=ipv4first`;
}

export function isolatedPnpmEnvironment(
  appRoot: string,
  coreAgentHome: string,
): NodeJS.ProcessEnv {
  const pathKey =
    Object.keys(process.env).find((key) => key.toLowerCase() === "path") ??
    "PATH";
  const cacheRoot = join(coreAgentHome, "cache");
  const home = join(coreAgentHome, "runtime-home");
  mkdirSync(cacheRoot, { recursive: true, mode: 0o700 });
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
  const systemPaths =
    process.platform === "win32"
      ? [
          join(systemRoot, "System32"),
          systemRoot,
          join(systemRoot, "System32", "Wbem"),
          join(systemRoot, "System32", "WindowsPowerShell", "v1.0"),
        ]
      : ["/usr/bin", "/bin", "/usr/sbin", "/sbin"];
  return {
    [pathKey]: [
      join(unpackedAppRoot(appRoot), "vendor", "node", "bin"),
      join(unpackedAppRoot(appRoot), "vendor", "pnpm", "bin"),
      ...systemPaths,
    ].join(delimiter),
    HOME: home,
    USERPROFILE: home,
    TMPDIR: process.env.TMPDIR,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    SystemRoot: process.env.SystemRoot,
    ComSpec: process.env.ComSpec,
    PATHEXT: process.env.PATHEXT,
    LANG: process.env.LANG ?? "zh_CN.UTF-8",
    LC_ALL: process.env.LC_ALL,
    CI: "1",
    NO_COLOR: "1",
    // Avoid stalled registry lookups on networks whose IPv6 route is broken;
    // pnpm and its npm child both inherit this Node option.
    NODE_OPTIONS: nodeOptionsWithIpv4First(process.env.NODE_OPTIONS),
    PNPM_HOME: join(coreAgentHome, "pnpm-home"),
    // Keep pnpm on CoreAgent's private store even when a user-level
    // .npmrc points at a different store directory.
    npm_config_store_dir: join(coreAgentHome, "pnpm-home", "store", "v3"),
    // Deterministic metadata cache location (the default follows HOME and
    // differs per platform); first launch seeds it from the bundled cache.
    npm_config_cache_dir: join(coreAgentHome, "pnpm-home", "cache"),
    // The bundled warm store and metadata cache are populated from npmmirror;
    // keep pnpm aligned with that cache for fast, reliable first-launch installs.
    npm_config_registry: "https://registry.npmmirror.com",
    // Prefer the private store when a package is already cached; this avoids
    // a cold 200-package resolution + download on every plugin reinstall and
    // is a big chunk of the perceived slowness on Windows (Defender scans the
    // written tree regardless, but skip the network round-trips).
    npm_config_prefer_offline: "true",
    npm_config_cache: cacheRoot,
    npm_config_confirm_modules_purge: "false",
    COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
  };
}

function runPnpm(options: ProfilePnpmRunnerOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    let output = "";
    let timedOut = false;
    let settled = false;
    const append = (chunk: Buffer) => {
      if (output.length >= MAX_OUTPUT_BYTES) return;
      output += chunk.toString("utf8").slice(0, MAX_OUTPUT_BYTES - output.length);
    };
    const launch = pnpmLaunchPlan(options.pnpmBin, process.platform);
    const child = spawn(launch.file, [...launch.prefix, ...options.args], {
      cwd: options.cwd,
      env: options.env,
      shell: false,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    const terminate = () => {
      // On Windows child.kill only terminates node.exe itself; taskkill /T
      // reaps the whole pnpm process tree so timeouts cannot leak children.
      if (process.platform === "win32" && child.pid !== undefined) {
        const killed = spawnSync(
          "taskkill.exe",
          ["/pid", String(child.pid), "/T", "/F"],
          { stdio: "ignore", windowsHide: true },
        );
        if (killed.status === 0) return;
      }
      try {
        if (process.platform !== "win32" && child.pid !== undefined) {
          process.kill(-child.pid, "SIGTERM");
        } else {
          child.kill("SIGTERM");
        }
      } catch {
        child.kill("SIGTERM");
      }
    };
    const timer = setTimeout(() => {
      timedOut = true;
      terminate();
    }, options.timeoutMs);
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error !== undefined) {
        reject(error);
      } else {
        resolve();
      }
    };
    child.once("error", (error) => {
      finish(
        new Error(
          error.message.includes("ENOENT")
            ? `CoreAgent 内置 pnpm 启动失败：${error.message}`
            : `CoreAgent 内置 pnpm 执行失败：${error.message}`,
        ),
      );
    });
    child.once("close", (code, signal) => {
      if (timedOut) {
        const diagnostic = stripAnsi(output).trim().slice(-4_000);
        finish(
          new Error(
            `插件安装超过 ${Math.round(options.timeoutMs / 1_000)} 秒，已终止 pnpm。${
              diagnostic === "" ? "" : `\n${diagnostic}`
            }${" 若长时间卡在下载/写入，请将应用安装目录加入杀毒软件排除列表后重试。"}`,
          ),
        );
        return;
      }
      if (code !== 0) {
        finish(
          new Error(
            `pnpm 安装失败${signal ? `（${signal}）` : ""}：${
              stripAnsi(output).trim().slice(-8_000) || "没有输出"
            }`,
          ),
        );
        return;
      }
      finish();
    });
  });
}

function stripAnsi(value: string): string {
  return value.replace(/\u001b\[[0-9;]*m/g, "");
}

export function pnpmLaunchPlan(
  pnpmBin: string,
  platform: NodeJS.Platform,
): { file: string; prefix: string[] } {
  if (platform !== "win32") return { file: pnpmBin, prefix: [] };
  // Node cannot spawn .cmd shims without a shell on Windows. Run the CLI
  // entry with the bundled node.exe, mirroring the .cmd alias layout.
  const cliEntry = pnpmBin.replace(/\.cmd$/u, ".cjs");
  const nodeExe = join(dirname(pnpmBin), "..", "..", "node", "bin", "node.exe");
  return { file: nodeExe, prefix: [cliEntry] };
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
