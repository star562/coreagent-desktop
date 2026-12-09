import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

const PRUNED_DIR_NAMES = new Set([
  "src",
  "benchmarks",
  "examples",
  "example",
  "__tests__",
  "tests",
  "test",
  "docs",
]);

// DSH's Computer Use provider ships per-platform native .app / .exe payloads
// under native/bin/<platform>. The mac payload is a ~85MB .app bundle whose
// paths exceed the Windows 260-char limit, so a Windows zip extract would fail
// with "Error opening output file(s)" and the installer aborts. The provider
// is enabled via cordis.patch.yml with a process.platform guard, so the other
// platform's native dir is never loaded on the host; prune it by name.
const PLATFORM_NATIVE_KITS = new Map([
  // Target platform -> foreign provider packages whose payloads must be
  // dropped: the darwin .app goes into the mac bundle only, the win32
  // provider into the Windows bundle only.
  ["darwin", ["dsh-cua-windows"]],
  ["win32", ["dsh-cua-macos"]],
]);

// Injected dependency trees bypass electron-builder's files filter, so
// dev-only artifacts and foreign-platform binaries are pruned here instead.
// Symlinks are never followed: the macOS isolated tree keeps its links while
// the real directories under .pnpm get pruned in place.
export function prunePackagedTree(root, targetPlatform, devArtifacts) {
  if (!existsSync(root)) return;
  const foreign = targetPlatform === "win32" ? "darwin" : "win32";
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isSymbolicLink()) continue;
    // DSH ships cross-platform helpers whose names still carry a platform
    // token (dsh-win32-process, dsh-sandbox-windows-acl) and imports them
    // statically on every host, so the foreign-name rule must skip that scope.
    const deepseekScope =
      entry.name.startsWith("@deepseek-ai+") ||
      path.includes(`${sep}@deepseek-ai${sep}`);
    // Per-platform optional kits (libreoffice-kit-darwin-arm64) are loaded
    // lazily for the host platform only, so they stay prunable by name.
    const bareName = entry.name.replace(/@\d.*$/u, "");
    const foreignNativeKits = PLATFORM_NATIVE_KITS.get(targetPlatform) ?? [];
    const optionalKit = /-(darwin|win32)-(arm64|x64|ia32)$/u.test(bareName);
    if (entry.name.includes(foreign) && (!deepseekScope || optionalKit)) {
      rmSync(path, { recursive: true, force: true });
      continue;
    }
    if (foreignNativeKits.includes(bareName)) {
      rmSync(path, { recursive: true, force: true });
      continue;
    }
    if (entry.isDirectory()) {
      if (devArtifacts && PRUNED_DIR_NAMES.has(entry.name)) {
        if (!isRuntimeReferenced(path)) {
          rmSync(path, { recursive: true, force: true });
          continue;
        }
      }
      prunePackagedTree(path, targetPlatform, devArtifacts);
      continue;
    }
    // .d.ts files are runtime inputs for the DSH client contract loader, so
    // only maps and build metadata are safe to drop here.
    if (
      devArtifacts &&
      (/\.(map|tsbuildinfo)$/u.test(entry.name) ||
        /^(README|CHANGELOG)/u.test(entry.name))
    ) {
      rmSync(path, { force: true });
    }
  }
}

// A dev-named directory may still be a package entry point (e.g.
// @opentelemetry/api ships build/src). Keep it when the owning manifest
// references the directory path or an ancestor of it.
export function isRuntimeReferenced(dirPath) {
  let cursor = dirname(dirPath);
  for (;;) {
    const manifest = join(cursor, "package.json");
    if (existsSync(manifest)) {
      const text = readFileSync(manifest, "utf8");
      // Manifests spell paths with "/" even when the packaging host is
      // Windows, where relative() would return backslashes.
      let rel = relative(cursor, dirPath).split(sep).join("/");
      for (;;) {
        if (text.includes(rel)) return true;
        // A referenced ancestor means this directory sits inside a runtime
        // subtree: koffi ships src/koffi/src/static.js while its manifest only
        // mentions src/koffi, and pruning the inner src broke win resolves.
        const slash = rel.lastIndexOf("/");
        if (slash <= 0) return false;
        rel = rel.slice(0, slash);
      }
    }
    const parent = dirname(cursor);
    if (parent === cursor) return false;
    cursor = parent;
  }
}
