/**
 * Plugin recovery: locate the third-party bundle that broke Runtime startup and
 * offer safe disable / remove actions. Ported from the DataElement desktop
 * `plugin-recovery-detection` design and adapted to the CoreAgent profile.
 *
 * Detection never guesses. A recovery target is only surfaced when log evidence
 * ties a configured third-party bundle to the failure (direct package reference,
 * duplicate loader entry id, or single-slot conflict). Resident and official
 * bundles are excluded so recovery can never strip CoreAgent's own shell.
 */
import { readFileSync, renameSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isMap, isSeq, parse as parseYaml, parseDocument } from "yaml";

export const PLUGIN_RECOVERY_EVIDENCE_TIMEOUT_MS = 1_500;
export const PLUGIN_RECOVERY_EVIDENCE_POLL_MS = 100;

const BRIDGED_LOG_PREFIX = "[stderr] [harness-log] ";
const ATTEMPT_MARKERS = [
  "[supervisor] starting private DSH runtime",
  "[desktop] starting ",
];
const CORE_BUNDLES = new Set(["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app"]);
const PACKAGE_NAME_PATTERN = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i;

interface ProfileManifest {
  dependencies?: Record<string, unknown>;
  dsh?: { profile?: { bundles?: unknown } };
}

interface BundleManifest {
  name?: unknown;
  version?: unknown;
  dependencies?: Record<string, unknown>;
  optionalDependencies?: Record<string, unknown>;
  dsh?: { bundle?: { patch?: unknown } };
}

/** The latest launch attempt's log lines, without bridged runtime logger output. */
export function latestHarnessAttemptLogs(
  logLines: readonly string[],
): readonly string[] {
  let start = 0;
  for (let index = logLines.length - 1; index >= 0; index -= 1) {
    const line = logLines[index]?.trimStart() ?? "";
    if (ATTEMPT_MARKERS.some((marker) => line.startsWith(marker))) {
      start = index + 1;
      break;
    }
  }
  return logLines
    .slice(start)
    .filter((line) => !line.startsWith(BRIDGED_LOG_PREFIX));
}

export function extractFailureCause(logLines: readonly string[]): string | null {
  const stderrLines: string[] = [];
  let dshEntryError: string | undefined;
  let uncaughtError: string | undefined;
  for (const line of latestHarnessAttemptLogs(logLines)) {
    if (!line.startsWith("[stderr] ")) continue;
    const text = line.slice(8);
    stderrLines.push(text);
    if (dshEntryError === undefined) {
      const match = text.match(/DSH entry failed:\s*(.+)/);
      if (match?.[1]) dshEntryError = match[1].trim();
    }
    if (uncaughtError === undefined) {
      const m1 = text.match(/uncaught exception:\s*(.+)/);
      if (m1?.[1]) uncaughtError = m1[1].trim();
      else {
        const m2 = text.match(/unhandled rejection:\s*(.+)/);
        if (m2?.[1]) uncaughtError = m2[1].trim();
      }
    }
  }
  if (dshEntryError) return dshEntryError;
  if (uncaughtError) return uncaughtError;
  for (let i = stderrLines.length - 1; i >= 0; i -= 1) {
    const line = stderrLines[i]?.trim();
    if (!line) continue;
    if (line.length < 200 && /\b(error|failed)\b/i.test(line)) return line;
  }
  const last = stderrLines[stderrLines.length - 1]?.trim();
  if (last && last.length < 200) return last;
  return null;
}

function isPackageReference(value: string): boolean {
  const candidate = value.trim();
  if (!candidate || candidate.includes(":")) return false;
  return PACKAGE_NAME_PATTERN.test(candidate);
}

export function isThirdPartyPackageName(packageName: string): boolean {
  return (
    PACKAGE_NAME_PATTERN.test(packageName) &&
    !packageName.startsWith("@deepseek-ai/") &&
    !CORE_BUNDLES.has(packageName)
  );
}

function extractPluginReferences(
  logLines: readonly string[],
  accepts: (value: string) => boolean,
): string[] {
  const plugins = new Set<string>();
  const attemptLogs = latestHarnessAttemptLogs(logLines);
  const hasDuplicatePrefixRoute = attemptLogs.some(
    (line) =>
      line.startsWith("[stderr] ") &&
      /duplicate prefix route ["'][^"']+["']/i.test(line),
  );
  for (const line of attemptLogs) {
    if (!line.startsWith("[stderr] ")) continue;
    const text = line.slice(8);
    const bootFailureLines = text.split(/\r?\n/).map((value) => value.trim());
    for (const match of text.matchAll(
      /failed to (?:apply|import|activate) loader entry [^\s]+ \((@[^)]+|[^)]+)\)/gi,
    )) {
      if (match[1] && accepts(match[1])) plugins.add(match[1].trim());
    }
    const m2 = text.match(/cannot resolve profile bundle ["']([^"']+)["']/i);
    if (m2?.[1] && accepts(m2[1])) plugins.add(m2[1].trim());
    const m3 = text.match(/profile bundle ["']([^"']+)["'] declares no dsh\.bundle/i);
    if (m3?.[1] && accepts(m3[1])) plugins.add(m3[1].trim());
    const m5 = text.match(/plugin\(s\) failed to load:\s*([a-zA-Z0-9@/_-]+)/i);
    if (m5?.[1] && accepts(m5[1])) plugins.add(m5[1].trim());
    for (const candidate of bootFailureLines) {
      const pendingEntry = candidate.match(
        /^((?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*):\s*pending\s*\(waiting for service:\s*[^)]+\)\s*$/i,
      );
      if (pendingEntry?.[1] && accepts(pendingEntry[1])) {
        plugins.add(pendingEntry[1].trim());
      }
    }
    if (hasDuplicatePrefixRoute) {
      for (const match of text.matchAll(
        /[\\/]profiles[\\/][^\\/\s]+[\\/]node_modules[\\/]((?:@[^\\/\s]+[\\/])?[^\\/\s)]+)/gi,
      )) {
        const candidate = match[1]?.replace(/\\/g, "/");
        if (candidate && accepts(candidate)) plugins.add(candidate.trim());
      }
    }
    const bootFailureTitle = bootFailureLines.findIndex(
      (value) => value === "Failed to load plugins",
    );
    if (bootFailureTitle >= 0) {
      for (const candidate of bootFailureLines.slice(bootFailureTitle + 1)) {
        if (accepts(candidate)) plugins.add(candidate);
      }
    }
  }
  return [...plugins];
}

export function extractPluginFailureReferences(logLines: readonly string[]): string[] {
  return extractPluginReferences(logLines, isPackageReference);
}

export function extractDuplicateLoaderEntryId(
  logLines: readonly string[],
): string | null {
  for (const line of latestHarnessAttemptLogs(logLines)) {
    if (!line.startsWith("[stderr] ")) continue;
    const match = line
      .slice(8)
      .match(/duplicate loader entry id:\s*["']?([^\s"']+)["']?/i);
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

export function extractSlotConflictName(logLines: readonly string[]): string | null {
  for (const line of latestHarnessAttemptLogs(logLines)) {
    if (!line.startsWith("[stderr] ")) continue;
    const text = line.slice(8);
    const loaderMatch = text.match(
      /single slot\s+["']([^"']+)["']\s+already has a registration/i,
    );
    if (loaderMatch?.[1]) return loaderMatch[1].trim();
    const rendererMatch = text.match(
      /UI slot\s+["']([^"']+)["']\s+has duplicate registrations/i,
    );
    if (rendererMatch?.[1]) return rendererMatch[1].trim();
  }
  return null;
}

function readManifest(profileDir: string): ProfileManifest | null {
  try {
    const value = JSON.parse(
      readFileSync(join(profileDir, "package.json"), "utf8"),
    ) as unknown;
    return value !== null && typeof value === "object"
      ? (value as ProfileManifest)
      : null;
  } catch {
    return null;
  }
}

function bundleNames(manifest: ProfileManifest): string[] {
  const bundles = manifest.dsh?.profile?.bundles;
  return Array.isArray(bundles)
    ? bundles.filter((b): b is string => typeof b === "string" && b.trim() !== "")
    : [];
}

/** Configured third-party bundles, excluding protected (resident/official) ones. */
export function configuredProfilePlugins(
  profileDir: string,
  protectedPlugins: readonly string[] = [],
): string[] {
  const manifest = readManifest(profileDir);
  if (manifest === null) return [];
  const protectedSet = new Set(protectedPlugins);
  const bundles = new Set(bundleNames(manifest));
  const dependencies = manifest.dependencies ?? {};
  const plugins: string[] = [];
  for (const dep of Object.keys(dependencies)) {
    if (
      bundles.has(dep) &&
      isThirdPartyPackageName(dep) &&
      !protectedSet.has(dep)
    ) {
      plugins.push(dep);
    }
  }
  return plugins;
}

function yamlPackageNamePattern(packageName: string): RegExp {
  const escaped = packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `^\\s*name:\\s*(?:["']${escaped}["']|${escaped})(?:\\s*(?:#.*)?)?$`,
    "m",
  );
}

function loaderEntryPattern(entryId: string): RegExp {
  const escaped = entryId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `^\\s*-\\s+id:\\s*(?:["']${escaped}["']|${escaped})(?:\\s*(?:#.*)?)?$`,
    "m",
  );
}

async function readBundleManifest(
  profileDir: string,
  bundle: string,
): Promise<BundleManifest | null> {
  try {
    return JSON.parse(
      await readFile(join(profileDir, "node_modules", bundle, "package.json"), "utf8"),
    ) as BundleManifest;
  } catch {
    return null;
  }
}

async function bundlePatchText(
  profileDir: string,
  bundle: string,
): Promise<string | null> {
  const manifest = await readBundleManifest(profileDir, bundle);
  const patch = manifest?.dsh?.bundle?.patch;
  if (typeof patch !== "string" || patch.trim() === "") return null;
  try {
    return await readFile(
      resolve(profileDir, "node_modules", bundle, patch),
      "utf8",
    );
  } catch {
    return null;
  }
}

async function bundleOwnsPackage(
  profileDir: string,
  bundle: string,
  packageName: string,
): Promise<boolean> {
  const manifest = await readBundleManifest(profileDir, bundle);
  if (manifest === null) return false;
  if (
    packageName in (manifest.dependencies ?? {}) ||
    packageName in (manifest.optionalDependencies ?? {})
  ) {
    return true;
  }
  const patch = await bundlePatchText(profileDir, bundle);
  return patch !== null && yamlPackageNamePattern(packageName).test(patch);
}

async function bundleDeclaresLoaderEntry(
  profileDir: string,
  bundle: string,
  entryId: string,
): Promise<boolean> {
  const patch = await bundlePatchText(profileDir, bundle);
  return patch !== null && loaderEntryPattern(entryId).test(patch);
}

async function pluginMatchesSlot(
  profileDir: string,
  plugin: string,
  slotName: string,
): Promise<boolean> {
  const packageDir = join(profileDir, "node_modules", plugin);
  for (const file of [
    "cordis.patch.yml",
    "client.js",
    "lib/client.js",
    "dist/client.js",
    "package.json",
    "index.js",
    "lib/index.js",
    "dist/index.js",
  ]) {
    try {
      if ((await readFile(join(packageDir, file), "utf8")).includes(slotName)) {
        return true;
      }
    } catch {
      // Missing file is not evidence.
    }
  }
  return false;
}

async function pluginReferencesPackage(
  profileDir: string,
  plugin: string,
  packageNames: ReadonlySet<string>,
): Promise<boolean> {
  const manifest = await readBundleManifest(profileDir, plugin);
  const declared = new Set([
    ...Object.keys(manifest?.dependencies ?? {}),
    ...Object.keys(manifest?.optionalDependencies ?? {}),
  ]);
  if ([...packageNames].some((name) => declared.has(name))) return true;
  const packageDir = join(profileDir, "node_modules", plugin);
  for (const file of ["cordis.patch.yml", "index.js", "lib/index.js", "dist/index.js"]) {
    try {
      const content = await readFile(join(packageDir, file), "utf8");
      if ([...packageNames].some((name) => content.includes(name))) return true;
    } catch {
      // Missing file is not evidence.
    }
  }
  return false;
}

/**
 * Map detected failure references to configured third-party bundles. Returns
 * only packages with direct evidence; never guesses when ownership is ambiguous.
 */
export async function resolveProfileRecoveryPlugins(
  profileDir: string,
  detectedPlugins: readonly string[],
  duplicateLoaderEntryId: string | null,
  slotConflictName: string | null,
  protectedPlugins: readonly string[] = [],
): Promise<string[]> {
  const configuredPlugins = configuredProfilePlugins(profileDir, protectedPlugins);
  const configuredSet = new Set(configuredPlugins);

  const directlyConfiguredFailures = new Set<string>();
  const matchedPlugins = new Set<string>();
  for (const detected of detectedPlugins) {
    if (!PACKAGE_NAME_PATTERN.test(detected)) continue;
    if (configuredSet.has(detected)) {
      directlyConfiguredFailures.add(detected);
      continue;
    }
    for (const configured of configuredPlugins) {
      if (await bundleOwnsPackage(profileDir, configured, detected)) {
        matchedPlugins.add(configured);
      }
    }
  }
  if (directlyConfiguredFailures.size > 0) return [...directlyConfiguredFailures];
  if (matchedPlugins.size === 1) return [...matchedPlugins];

  const dynamicallyReferencedOwners = new Set<string>();
  for (const detected of detectedPlugins) {
    if (!PACKAGE_NAME_PATTERN.test(detected) || configuredSet.has(detected)) continue;
    const packageNames = new Set([detected]);
    for (const configured of configuredPlugins) {
      if (await pluginReferencesPackage(profileDir, configured, packageNames)) {
        dynamicallyReferencedOwners.add(configured);
      }
    }
  }
  if (dynamicallyReferencedOwners.size === 1) return [...dynamicallyReferencedOwners];

  if (duplicateLoaderEntryId) {
    for (const plugin of configuredPlugins) {
      if (await bundleDeclaresLoaderEntry(profileDir, plugin, duplicateLoaderEntryId)) {
        return [plugin];
      }
    }
  }

  if (slotConflictName) {
    const slotMatched = new Set<string>();
    for (const plugin of configuredPlugins) {
      if (await pluginMatchesSlot(profileDir, plugin, slotConflictName)) {
        slotMatched.add(plugin);
      }
    }
    if (slotMatched.size === 1) return [...slotMatched];
  }

  return [];
}

export interface PluginRecoveryDetection {
  cause: string | null;
  plugins: string[];
  logs: string[];
}

export interface DetectPluginRecoveryOptions {
  profileDir: string;
  logs: readonly string[];
  protectedPlugins?: readonly string[];
  readLatestLogs?: () => readonly string[];
  timeoutMs?: number;
  pollIntervalMs?: number;
  now?: () => number;
  wait?: (milliseconds: number) => Promise<void>;
}

function mergeLogs(...groups: readonly (readonly string[])[]): string[] {
  return [...new Set(groups.flat())];
}

/**
 * Resolve a recovery target from available evidence. Frontend failures can
 * publish their detailed console error shortly after the boot failure appears,
 * so unresolved detections briefly poll the live log buffer before falling back
 * to the generic recovery page.
 */
export async function detectPluginRecovery(
  options: DetectPluginRecoveryOptions,
): Promise<PluginRecoveryDetection> {
  const protectedPlugins = options.protectedPlugins ?? [];
  const timeoutMs = Math.max(0, options.timeoutMs ?? PLUGIN_RECOVERY_EVIDENCE_TIMEOUT_MS);
  const pollIntervalMs = Math.max(1, options.pollIntervalMs ?? PLUGIN_RECOVERY_EVIDENCE_POLL_MS);
  const now = options.now ?? Date.now;
  const wait = options.wait ?? ((milliseconds: number) => delay(milliseconds));
  const deadline = now() + timeoutMs;
  while (true) {
    const logs = mergeLogs(options.logs, options.readLatestLogs?.() ?? []);
    const plugins = await resolveProfileRecoveryPlugins(
      options.profileDir,
      extractPluginFailureReferences(logs),
      extractDuplicateLoaderEntryId(logs),
      extractSlotConflictName(logs),
      protectedPlugins,
    );
    if (plugins.length > 0 || now() >= deadline) {
      return { cause: extractFailureCause(logs), plugins, logs };
    }
    await wait(Math.min(pollIntervalMs, Math.max(1, deadline - now())));
  }
}

/** Loader entry ids a bundle declares in its own patch. */
export function bundleEntryIds(patchText: string): string[] {
  let value: unknown;
  try {
    value = parseYaml(patchText);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const row of value) {
    const insert = (row as { insert?: unknown } | null)?.insert;
    if (!Array.isArray(insert)) continue;
    for (const entry of insert) {
      const id = (entry as { id?: unknown } | null)?.id;
      if (typeof id === "string") ids.push(id);
    }
  }
  return ids;
}

function belongsToPlugin(name: unknown, plugin: string): boolean {
  return typeof name === "string" && (name === plugin || name.startsWith(`${plugin}/`));
}

export interface PatchLayerPrune {
  text: string;
  removed: string[];
}

/** Drop the user patch-layer rows aimed at one plugin, preserving the rest. */
export function prunePatchLayer(
  text: string,
  plugin: string,
  entryIds: readonly string[],
): PatchLayerPrune {
  let document;
  try {
    document = parseDocument(text);
  } catch {
    return { text, removed: [] };
  }
  const contents = document.contents;
  if (!isSeq(contents)) return { text, removed: [] };
  const removed: string[] = [];
  const kept = [];
  let header: unknown;
  for (const [index, row] of contents.items.entries()) {
    if (!isMap(row)) {
      kept.push(row);
      continue;
    }
    const id = row.get("id");
    if (typeof id === "string" && entryIds.includes(id)) {
      removed.push(`id: ${id}`);
      if (index === 0) header = row.commentBefore;
      continue;
    }
    const insert = row.get("insert");
    if (isSeq(insert)) {
      const survivors = insert.items.filter((entry) => {
        const name = isMap(entry) ? entry.get("name") : undefined;
        if (!belongsToPlugin(name, plugin)) return true;
        removed.push(`insert: ${String(name)}`);
        return false;
      });
      if (survivors.length === 0 && insert.items.length > 0) {
        if (index === 0) header = row.commentBefore;
        continue;
      }
      insert.items = survivors;
    }
    kept.push(row);
  }
  if (removed.length === 0) return { text, removed };
  if (typeof header === "string") {
    const first = kept[0];
    if (isMap(first)) {
      first.commentBefore = [header, first.commentBefore].filter(Boolean).join("\n");
    } else {
      document.commentBefore = header;
    }
  }
  contents.items = kept;
  return { text: String(document), removed };
}

function writeManifestAtomic(profileDir: string, manifest: ProfileManifest): void {
  const path = join(profileDir, "package.json");
  const temporary = `${path}.recovery-tmp-${process.pid}`;
  writeFileSync(temporary, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  chmodSync(temporary, 0o600);
  renameSync(temporary, path);
}

/**
 * Disable a bundle: drop it from `dsh.profile.bundles` so the Loader skips it,
 * but keep the dependency and files installed so it can be re-enabled later.
 */
export function disableProfileBundle(profileDir: string, name: string): boolean {
  const manifest = readManifest(profileDir);
  if (manifest === null || !isThirdPartyPackageName(name)) return false;
  const bundles = bundleNames(manifest);
  if (!bundles.includes(name)) return false;
  manifest.dsh = {
    ...(manifest.dsh ?? {}),
    profile: {
      ...(manifest.dsh?.profile ?? {}),
      bundles: bundles.filter((bundle) => bundle !== name),
    },
  };
  writeManifestAtomic(profileDir, manifest);
  return true;
}

/** Re-enable a previously disabled bundle when its package is still installed. */
export function reenableProfileBundle(profileDir: string, name: string): boolean {
  const manifest = readManifest(profileDir);
  if (manifest === null || !isThirdPartyPackageName(name)) return false;
  if (!(name in (manifest.dependencies ?? {}))) return false;
  const bundles = bundleNames(manifest);
  if (bundles.includes(name)) return false;
  manifest.dsh = {
    ...(manifest.dsh ?? {}),
    profile: {
      ...(manifest.dsh?.profile ?? {}),
      bundles: [...bundles, name],
    },
  };
  writeManifestAtomic(profileDir, manifest);
  return true;
}

async function pluginDeclaredEntryIds(
  profileDir: string,
  pluginName: string,
): Promise<string[]> {
  const patch = await bundlePatchText(profileDir, pluginName);
  return patch === null ? [] : bundleEntryIds(patch);
}

export interface ProfileBundleRemoval {
  removed: boolean;
  prunedRows: string[];
}

/**
 * Remove a bundle from the profile: drop its dependency and bundle row, prune
 * the user patch-layer rows that name it, and drop the lockfile so the next
 * startup re-resolves a clean tree. Package files are reconciled by peer sync.
 */
export async function removeProfileBundle(
  profileDir: string,
  name: string,
): Promise<ProfileBundleRemoval> {
  const manifest = readManifest(profileDir);
  if (manifest === null || !isThirdPartyPackageName(name)) {
    return { removed: false, prunedRows: [] };
  }
  const dependencies = { ...(manifest.dependencies ?? {}) };
  const bundles = bundleNames(manifest);
  const configured = name in dependencies && bundles.includes(name);
  if (!configured) return { removed: false, prunedRows: [] };

  const entryIds = await pluginDeclaredEntryIds(profileDir, name);
  delete dependencies[name];
  manifest.dependencies = dependencies;
  manifest.dsh = {
    ...(manifest.dsh ?? {}),
    profile: {
      ...(manifest.dsh?.profile ?? {}),
      bundles: bundles.filter((bundle) => bundle !== name),
    },
  };
  writeManifestAtomic(profileDir, manifest);

  let prunedRows: string[] = [];
  const patchPath = join(profileDir, "cordis.patch.yml");
  try {
    const pruned = prunePatchLayer(readFileSync(patchPath, "utf8"), name, entryIds);
    if (pruned.removed.length > 0) {
      writeFileSync(patchPath, pruned.text, { mode: 0o600 });
      chmodSync(patchPath, 0o600);
      prunedRows = pruned.removed;
    }
  } catch {
    // A missing or unreadable patch layer is not a removal blocker.
  }
  rmSync(join(profileDir, "pnpm-lock.yaml"), { force: true });
  return { removed: true, prunedRows };
}

/** Installed version of a bundle, or null when it is not on disk. */
export function installedBundleVersion(
  profileDir: string,
  name: string,
): string | null {
  try {
    const manifest = JSON.parse(
      readFileSync(join(profileDir, "node_modules", name, "package.json"), "utf8"),
    ) as BundleManifest;
    return manifest.name === name && typeof manifest.version === "string"
      ? manifest.version
      : null;
  } catch {
    return null;
  }
}
