import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, delimiter, dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { installPnpmCommandAliases } from "./bundle_pnpm_runtime.mjs";
import { assertNoSecrets } from "./assert_no_secrets.mjs";
import { prunePackagedTree } from "./prune_packaged_tree.mjs";
import { repairPackagedSymlinks } from "./repair_packaged_symlinks.mjs";
import { stageWindowsNodeModules } from "./stage_win_node_modules.mjs";
import { CORE_AGENT_DSH_BASELINE } from "../packages/runtime-supervisor/dist/index.js";

const appRoot = resolve(import.meta.dirname, "..");
// Warm-store and target-optional fetches default to the domestic mirror for
// reliable downloads on CN networks; override with COREAGENT_NPM_REGISTRY.
const npmRegistry =
  process.env.COREAGENT_NPM_REGISTRY?.trim() || "https://registry.npmmirror.com";
const outputDir = join(appRoot, "dist-packages");
const checksumFile = join(outputDir, "SHA256SUMS");
const target = process.argv[2] ?? "mac";
if (target !== "mac" && target !== "win") {
  throw new Error(`Unsupported package target: ${target}`);
}
// Staging decisions follow the TARGET platform, not the host: the Windows
// installer is cross-built from macOS with win32 shims and a staged node.exe.
const targetPlatform = target === "win" ? "win32" : process.platform;
const macPayloadDir = join(outputDir, ".CoreAgent-mac-payload");
const macPayloadApp = join(macPayloadDir, "CoreAgent.app");
const finalArchive =
  target === "win" ? join(outputDir, "CoreAgent-win-x64-setup.exe") : macPayloadApp;
// DSH requires Node 24 (engines ^24.22.3). Electron 44 ships Node 24, which lets
// the Host run as Electron-as-node and read app.asar (the DSH NEXT approach).
const electronVersion = "44.11.5";
// asar packaging (default): collapse the loose node_modules farm into app.asar
// so Finder copy / AV scan / install touch one archive instead of ~30k files.
// Verified 2026-12-08: headless Host boot from the archive, token auth -> 200,
// resident bundles active. COREAGENT_ASAR=0 restores the legacy loose tree.
const asarMode = process.env.COREAGENT_ASAR !== "0";
const stagingRoot = mkdtempSync(join(tmpdir(), "coreagent-package-"));
const appDir = join(stagingRoot, "app");
const productionDir = join(stagingRoot, "production");
const builderOutput = join(stagingRoot, "builder-output");
const desktopRoot = join(appRoot, "apps", "desktop");

function nodeOptionsWithIpv4First(current) {
  const value = current?.trim() ?? "";
  if (/(^|\s)--dns-result-order=/.test(value)) return value;
  return value === ""
    ? "--dns-result-order=ipv4first"
    : `${value} --dns-result-order=ipv4first`;
}

// electron-builder runs with identity:null, so the bundle only carries the
// linker's ad-hoc signature (no resource seal). Gatekeeper treats quarantined
// copies of such a bundle as "damaged". Sign nested code first, then seal the
// outer bundle, and fail the build if the seal does not verify.
function adHocSignMacAppBundle(appBundle) {
  const frameworksDir = join(appBundle, "Contents", "Frameworks");
  const nested = readdirSync(frameworksDir).filter(
    (name) => name.endsWith(".framework") || name.endsWith(".app"),
  );
  for (const name of nested) {
    run("codesign", [
      "--force",
      "--sign",
      "-",
      "--timestamp=none",
      join(frameworksDir, name),
    ]);
  }
  run("codesign", ["--force", "--sign", "-", "--timestamp=none", appBundle]);
  run("codesign", ["--verify", "--strict", "--verbose=2", appBundle]);
}

// Collapse the staged loose app tree into app.asar. Pure-JS modules live in the
// archive; plugins/, vendor/ and every native binary stay in app.asar.unpacked
// so standalone children (pnpm) and the OS can still read/exec them. The Host
// reads the archive as Electron-as-node. Mirrors the DSH NEXT payload layout.
async function packAppAsar(resourcesApp) {
  const asarPackage = readdirSync(join(appRoot, "node_modules", ".pnpm")).find(
    (name) => name.startsWith("@electron+asar@"),
  );
  if (asarPackage === undefined) {
    throw new Error("@electron/asar is not installed; cannot pack app.asar");
  }
  const asar = createRequire(join(appRoot, "package.json"))(
    join(
      appRoot,
      "node_modules",
      ".pnpm",
      asarPackage,
      "node_modules",
      "@electron",
      "asar",
    ),
  );
  const asarPath = join(dirname(resourcesApp), "app.asar");
  assertNoSecrets(resourcesApp);
  await asar.createPackageWithOptions(resourcesApp, asarPath, {
    // asar matches `unpack` against ABSOLUTE file paths, so directory-scoped
    // patterns like plugins/** never hit; unpackDir matches relative dirs.
    // Packages whose payloads are executed or dlopen'd by non-Electron code
    // (signed helper .app bundles, LibreOffice, onnxruntime data) must stay
    // physical; mirrors the DSH NEXT asarUnpack policy.
    unpackDir:
      "{plugins,vendor,**/node_modules/@deepseek-ai/dsh-cua-macos,**/node_modules/@deepseek-ai/libreoffice-kit*,**/node_modules/sherpa-onnx*,**/node_modules/@deepseek-ai/dsh-agent-preset,**/node_modules/@deepseek-ai/dsh-skill-badge,**/node_modules/@deepseek-ai/dsh-skill-office}",
    unpack:
      "{**/*.node,**/*.dylib,**/*.dll,**/*.so,**/*.so.*,**/*.exe,**/spawn-helper,**/bin/rg,**/bin/uv,**/landlock-run}",
  });
  rmSync(resourcesApp, { recursive: true, force: true });
  return asarPath;
}

// Resident bundles ship unpacked (standalone pnpm must read their manifests),
// but after packing their upward module resolution can no longer reach the
// hoisted node_modules inside app.asar. Materialize the bundles' shared JS
// dependency closure as a real plugins/node_modules directory: symlink-free
// (codesign follows directory links and rejects targets inside the archive),
// readable by both the Electron-as-node Host and standalone children.
function materializePluginDependencyClosure(resourcesApp) {
  const pluginsRoot = join(resourcesApp, "plugins");
  const hoisted = join(resourcesApp, "node_modules");
  const bridgeModules = join(pluginsRoot, "dsh-agent-bridge", "node_modules");
  const destination = join(pluginsRoot, "node_modules");

  const packageDir = (root, name) => join(root, ...name.split("/"));
  const readManifest = (root, name) => {
    const manifestPath = join(packageDir(root, name), "package.json");
    if (!existsSync(manifestPath)) return null;
    return JSON.parse(readFileSync(manifestPath, "utf8"));
  };

  const roots = new Set();
  // cpSync rewrites the bridge's workspace links to absolute build-machine
  // paths; replace them with hoisted-tree copies found by package name.
  const listed = spawnSync("find", [pluginsRoot, "-type", "l"], {
    encoding: "utf8",
  });
  if (listed.status !== 0) {
    throw new Error(`find failed: ${listed.stderr || listed.status}`);
  }
  for (const link of listed.stdout.split("\n").filter(Boolean)) {
    const name = relative(bridgeModules, link).split(/[\\/]/u).join("/");
    if (!name.startsWith("..")) roots.add(name);
    rmSync(link, { force: true });
  }
  const runtimeManifest = readManifest(pluginsRoot, "coreagent-runtime");
  // The CoreAgent bundle resolves its own dependencies from plugins/node_modules,
  // not from the bridge's private tree. The bridge vendors some of the same
  // packages at different major versions (e.g. zod v4 vs the bundle's zod v3),
  // so the bundle's direct deps must always be materialized from the hoisted
  // app tree even when the bridge also ships them.
  const runtimeDirectDeps = new Set(
    Object.keys({
      ...runtimeManifest?.dependencies,
      ...runtimeManifest?.peerDependencies,
    }),
  );
  for (const dep of runtimeDirectDeps) roots.add(dep);
  // Vendored bridge packages stay in place; only their transitive deps join
  // the shared closure.
  const vendored = new Set();
  for (const entry of readdirSync(bridgeModules, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith("@")) {
      for (const sub of readdirSync(join(bridgeModules, entry.name), {
        withFileTypes: true,
      })) {
        if (sub.isDirectory()) {
          roots.add(`${entry.name}/${sub.name}`);
          vendored.add(`${entry.name}/${sub.name}`);
        }
      }
    } else {
      roots.add(entry.name);
      vendored.add(entry.name);
    }
  }

  mkdirSync(destination, { recursive: true });
  const visited = new Set();
  const queue = [...roots];
  let copied = 0;
  let copiedBytes = 0;
  while (queue.length > 0) {
    const name = queue.shift();
    if (visited.has(name)) continue;
    visited.add(name);
    const forceHoisted = runtimeDirectDeps.has(name);
    const inBridge = !forceHoisted && existsSync(packageDir(bridgeModules, name));
    const source = inBridge ? bridgeModules : hoisted;
    const manifest = readManifest(source, name);
    if (manifest === null) continue; // platform-optional or absent
    if (forceHoisted || (!inBridge && !vendored.has(name))) {
      const target = packageDir(destination, name);
      if (!existsSync(target)) {
        cpSync(packageDir(source, name), target, {
          recursive: true,
          dereference: true,
          filter: (path) => !isRuntimeDependencyNoise(path),
        });
        copied += 1;
      }
    }
    for (const dep of Object.keys({
      ...manifest.dependencies,
      ...manifest.peerDependencies,
      ...manifest.optionalDependencies,
    })) {
      queue.push(dep);
    }
  }
  const measure = (dir) => {
    let total = 0;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) total += measure(path);
      else if (entry.isFile()) total += lstatSync(path).size;
    }
    return total;
  };
  copiedBytes = measure(destination);
  return { copied, bytes: copiedBytes };
}

// Walk an installed (isolated pnpm) tree and collect every optionalDependency
// whose name carries the target platform token, regardless of whether it was
// installed on this host.
function collectTargetOptionalsFromInstalled(treeRoot, token) {
  const wanted = new Map();
  const visitModules = (modulesDir) => {
    if (!existsSync(modulesDir)) return;
    for (const entry of readdirSync(modulesDir, { withFileTypes: true })) {
      const path = join(modulesDir, entry.name);
      if (entry.name.startsWith("@")) {
        visitModules(path);
        continue;
      }
      const manifestPath = join(path, "package.json");
      if (!existsSync(manifestPath)) continue;
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
        for (const [name, spec] of Object.entries(
          manifest.optionalDependencies ?? {},
        )) {
          if (name.includes(token)) wanted.set(name, String(spec));
        }
      } catch {
        // unreadable manifest: skip
      }
    }
  };
  visitModules(treeRoot);
  const pnpmDir = join(treeRoot, ".pnpm");
  if (existsSync(pnpmDir)) {
    for (const entry of readdirSync(pnpmDir)) {
      visitModules(join(pnpmDir, entry, "node_modules"));
    }
  }
  return wanted;
}

// The agent bridge depends on @anthropic-ai/claude-agent-sdk, whose platform
// packages bundle the full Claude Code CLI native binary (~400MB each). The
// bridge only spawns that binary when orchestrating Claude Code through the
// connector; DSH session sharing and mobile connectivity never execute it.
// Drop the native CLI packages to keep the installer lean. The JS SDK wrapper
// stays, so the bridge still loads; only Claude Code orchestration is unavailable.
function pruneClaudeCliBinaries(bridgeNodeModules) {
  const scope = join(bridgeNodeModules, "@anthropic-ai");
  if (!existsSync(scope)) return;
  let removed = 0;
  for (const entry of readdirSync(scope, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (/^claude-agent-sdk-(darwin|win32|linux)/u.test(entry.name)) {
      rmSync(join(scope, entry.name), { recursive: true, force: true });
      removed += 1;
    }
  }
  if (removed > 0) {
    console.log(`[package] pruned ${removed} Claude Code CLI native package(s) from the bridge`);
  }
}

// Pre-download the default profile's full dependency graph into a portable
// pnpm store shipped beside the app. First launch seeds the user store from
// it, so resident/market installs run offline (prefer_offline) instead of
// fetching ~230 packages from the registry on the user's first start.
async function stageWarmPnpmStore(resourcesApp, targetPlatform) {
  const supervisor = await import(
    pathToFileURL(
      join(appRoot, "packages", "runtime-supervisor", "dist", "index.js"),
    ).href
  );
  const scratch = join(stagingRoot, "warm-store-project");
  mkdirSync(scratch, { recursive: true });
  const storeDir = join(resourcesApp, "vendor", "pnpm-store", "v3");
  const cacheDir = join(resourcesApp, "vendor", "pnpm-cache");
  const seedStore = process.env.CORECONA_SEED_PNPM_STORE?.trim();
  if (seedStore && existsSync(seedStore)) {
    cpSync(seedStore, storeDir, { recursive: true, force: true });
  }
  const seedCache = process.env.CORECONA_SEED_PNPM_CACHE?.trim();
  if (seedCache && existsSync(seedCache)) {
    cpSync(seedCache, cacheDir, { recursive: true, force: true });
  }
  const install = (dependencies, extraArgs = []) => {
    writeFileSync(
      join(scratch, "package.json"),
      `${JSON.stringify(
        {
          name: "coreagent-warm-store",
          private: true,
          // pnpm resolves packageManager from the PROJECT manifest (--dir),
          // not the cwd. Without this pin a pnpm 10 host would write the
          // incompatible v10 store layout instead of the v3 layout the
          // bundled pnpm 9 reads.
          packageManager: workspaceManifest.packageManager,
          dependencies,
          pnpm: { overrides: supervisor.PROFILE_PEER_OVERRIDES },
        },
        null,
        2,
      )}\n`,
    );
    run(
      "pnpm",
      [
        "install",
        ...extraArgs,
        "--ignore-scripts",
        "--ignore-workspace",
        "--config.confirmModulesPurge=false",
        "--reporter=append-only",
        `--config.store-dir=${storeDir}`,
        // Run from the repo cwd so the pinned pnpm (packageManager) is used;
        // a bare tmpdir cwd would resolve to whatever pnpm is on PATH.
        `--dir=${scratch}`,
      ],
      {
        env: {
          ...process.env,
          // Broken IPv6 routes are common on CN networks; pnpm should try
          // IPv4 first instead of stalling until each registry request times out.
          NODE_OPTIONS: nodeOptionsWithIpv4First(process.env.NODE_OPTIONS),
          npm_config_registry: npmRegistry,
          // Pin the metadata cache beside the store so it can ship with the
          // app; first launch then resolves the default graph with zero
          // registry round-trips, not just zero tarball downloads.
          npm_config_cache_dir: cacheDir,
          COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
        },
      },
    );
  };
  const dependencies = {
    [supervisor.OFFICIAL_PLUGIN_MARKET_BUNDLE]: supervisor.CORE_AGENT_DSH_BASELINE,
    // file: links make pnpm auto-install the resident bundles' peers (react,
    // cordis, ...) exactly as the live profile does.
    "@coreagent/runtime-bundle": `file:${join(resourcesApp, "plugins", "coreagent-runtime")}`,
  };
  // The agent bridge is vendored and linked into the profile at first launch,
  // not installed from the store. Its unique heavy dependencies (the Claude
  // Code CLI native binary, the meshcall router) ship inside the vendored
  // bridge node_modules, so keeping the bridge file: link here would bloat the
  // warm store with ~400MB of binaries the first-launch install never fetches.
  for (const bundle of supervisor.RESIDENT_BUNDLES) {
    dependencies[bundle.name] = bundle.version;
  }
  install(dependencies);
  if (targetPlatform !== process.platform) {
    // Cross-build: pass 1 resolved HOST-platform optionals; fetch the target's
    // as direct deps (direct deps ignore os/cpu filtering).
    const token = targetPlatform === "win32" ? "win32-x64" : "darwin-arm64";
    const wanted = collectTargetOptionalsFromInstalled(
      join(scratch, "node_modules"),
      token,
    );
    const provider =
      targetPlatform === "win32"
        ? "@deepseek-ai/dsh-cua-windows"
        : "@deepseek-ai/dsh-cua-macos";
    wanted.set(provider, supervisor.CORE_AGENT_DSH_BASELINE);
    install(Object.fromEntries(wanted));
  }
  // The runtime's peer sync runs `pnpm install --force`, which re-resolves and
  // fetches EVERY optional tarball, including other-platform natives that are
  // only skipped at link time (e.g. node-addon-require-builtin-win32-x64).
  // Mirror that pass so the shipped store covers the whole first-launch
  // sequence, not just the incremental adds; otherwise a truly fresh machine
  // still downloads those natives on first start.
  // The sync strips the two local file: bundles first (they are relinked
  // manually), so it resolves only registry packages. Match that exactly:
  // keeping the bridge here would drag in every platform's uv/meshcall
  // binaries (~450MB) that the real sync never fetches.
  const syncDependencies = { ...dependencies };
  delete syncDependencies["@coreagent/runtime-bundle"];
  delete syncDependencies["@agents-anywhere/dsh-agent-bridge"];
  install(syncDependencies, ["--force"]);
  let files = 0;
  let bytes = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        files += 1;
        bytes += lstatSync(path).size;
      }
    }
  };
  walk(storeDir);
  return { files, bytes };
}
const sourceManifest = JSON.parse(
  readFileSync(join(desktopRoot, "package.json"), "utf8"),
);
const workspaceManifest = JSON.parse(
  readFileSync(join(appRoot, "package.json"), "utf8"),
);
const expectedPnpmVersion =
  /^pnpm@(.+)$/u.exec(String(workspaceManifest.packageManager ?? ""))?.[1];

if (expectedPnpmVersion === undefined) {
  throw new Error("package.json must pin pnpm in packageManager");
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: appRoot,
    env: process.env,
    stdio: "inherit",
    ...options,
  });
  if (result.status !== 0) {
    throw new Error(`${command} exited with status ${result.status ?? "unknown"}`);
  }
}

function isShadowFile(path) {
  return path.split(/[\\/]/).some((part) => part.startsWith("._"));
}

function copyTree(source, destination) {
  rmSync(destination, { recursive: true, force: true });
  cpSync(source, destination, {
    recursive: true,
    dereference: false,
    filter: (path) => !isShadowFile(path),
  });
}

function isRuntimeDependencyNoise(path) {
  const parts = path.split(/[\\/]/);
  if (parts.some((part) => part.startsWith("._"))) return true;
  const basename = parts.at(-1) ?? "";
  return (
    /\.(?:map|d\.ts|d\.mts|d\.cts)$/u.test(basename) ||
    /^(?:README|CHANGELOG)(?:\..*)?$/iu.test(basename) ||
    ["docs", "test", "tests", "__tests__"].includes(basename)
  );
}

function copyBridgeRuntimeDependencies(sourceBundle, packagedApp) {
  const metadataPath = join(sourceBundle, ".vendor-source.json");
  if (!existsSync(metadataPath)) {
    throw new Error(`Missing Bridge dependency manifest: ${metadataPath}`);
  }
  const metadata = JSON.parse(readFileSync(metadataPath, "utf8"));
  if (!Array.isArray(metadata.packages)) {
    throw new Error(`Invalid Bridge dependency manifest: ${metadataPath}`);
  }
  const packages = [
    ...metadata.packages,
    "node_modules/@deepseek-ai",
  ].filter((value) => typeof value === "string");
  const destinationRoot = join(
    packagedApp,
    "plugins",
    "dsh-agent-bridge",
    "node_modules",
  );
  mkdirSync(destinationRoot, { recursive: true });
  for (const relativePath of packages) {
    if (!relativePath.startsWith("node_modules/")) {
      throw new Error(`Unsafe Bridge dependency path: ${relativePath}`);
    }
    if (relativePath === "node_modules/@agents-anywhere/dsh-agent-bridge") {
      continue;
    }
    const source = join(sourceBundle, relativePath);
    if (!existsSync(source)) {
      throw new Error(`Missing Bridge runtime dependency: ${source}`);
    }
    const destination = join(
      destinationRoot,
      relativePath.slice("node_modules/".length),
    );
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(source, destination, {
      recursive: true,
      dereference: false,
      force: true,
      filter: (path) => !isRuntimeDependencyNoise(path),
    });
  }
}

// pnpm deploy/install only fetches optionalDependencies for the HOST platform,
// so a cross-built Windows tree ships darwin natives and lacks the win32 ones
// (require_builtin.node, uv, meshcall-router). Collect the missing target
// optionals from every manifest in the staged tree, fetch them as direct deps
// of a scratch project (direct deps ignore platform filtering), and place the
// real directories back where upward node resolution finds them.
function collectMissingTargetOptionals(treeRoot, targetPlatform) {
  const token = targetPlatform === "win32" ? "win32-x64" : "darwin-arm64";
  const wanted = new Map();
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const path = join(dir, entry.name);
      if (entry.name.startsWith("@")) {
        visit(path);
        continue;
      }
      const manifestPath = join(path, "package.json");
      if (!existsSync(manifestPath)) continue;
      let manifest;
      try {
        manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      } catch {
        continue;
      }
      for (const [name, spec] of Object.entries(manifest.optionalDependencies ?? {})) {
        if (!name.includes(token) || existsSync(join(treeRoot, name))) continue;
        wanted.set(name, String(spec));
      }
    }
  };
  visit(treeRoot);
  // The Computer Use provider ships native binaries outside the default
  // dependency graph. cross-Windows builds stage only the host (mac)
  // provider, so explicitly add the target provider as a direct dependency;
  // the foreign provider is pruned separately by name.
  const cuaProvider =
    targetPlatform === "win32"
      ? "@deepseek-ai/dsh-cua-windows"
      : "@deepseek-ai/dsh-cua-macos";
  if (!existsSync(join(treeRoot, cuaProvider))) {
    wanted.set(cuaProvider, CORE_AGENT_DSH_BASELINE);
  }
  return wanted;
}

function augmentTargetOptionals(treeRoot, targetPlatform) {
  const wanted = collectMissingTargetOptionals(treeRoot, targetPlatform);
  if (wanted.size === 0) return;
  const scratch = mkdtempSync(join(tmpdir(), "coreagent-target-optionals-"));
  writeFileSync(
    join(scratch, "package.json"),
    `${JSON.stringify(
      {
        name: "coreagent-target-optionals",
        private: true,
        dependencies: Object.fromEntries(wanted),
      },
      null,
      2,
    )}\n`,
  );
  run("pnpm", ["--dir", scratch, "install", "--ignore-scripts"], {
    env: {
      ...process.env,
      npm_config_registry: npmRegistry,
      npm_config_prefer_offline: "true",
    },
  });
  for (const name of wanted.keys()) {
    const source = join(scratch, "node_modules", name);
    if (!existsSync(source)) {
      throw new Error(`Target optional package missing after fetch: ${name}`);
    }
    const destination = join(treeRoot, name);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(source, destination, {
      recursive: true,
      dereference: true,
      force: true,
    });
  }
  console.log(
    `[package] staged ${wanted.size} target-platform optionals: ${[...wanted.keys()].join(", ")}`,
  );
}

function removeShadowFiles(root) {
  if (!existsSync(root)) return;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.name.startsWith("._")) {
      rmSync(path, { recursive: true, force: true });
      continue;
    }
    if (entry.isDirectory() && !entry.isSymbolicLink()) {
      removeShadowFiles(path);
    }
  }
}

async function verifyPackagedRuntime(appBundle, platform = process.platform) {
  const resourcesApp =
    platform === "win32"
      ? join(appBundle, "resources", "app")
      : join(appBundle, "Contents", "Resources", "app");
  const pluginCatalog = join(
    resourcesApp,
    "node_modules",
    "dsh-plugin-catalog",
    "index.json",
  );
  if (!existsSync(pluginCatalog)) {
    throw new Error(`Packaged plugin catalogue is missing: ${pluginCatalog}`);
  }
  const pluginCatalogDocument = JSON.parse(readFileSync(pluginCatalog, "utf8"));
  if (
    pluginCatalogDocument.format !== 1 ||
    !Array.isArray(pluginCatalogDocument.plugins) ||
    pluginCatalogDocument.plugins.length < 1000
  ) {
    throw new Error("Packaged plugin catalogue is invalid");
  }
  const pnpmCommand = join(
    resourcesApp,
    "vendor",
    "pnpm",
    "bin",
    platform === "win32" ? "pnpm.cmd" : "pnpm",
  );
  if (!existsSync(pnpmCommand)) {
    throw new Error(`Packaged pnpm executable is missing: ${pnpmCommand}`);
  }
  // Cross-built Windows bundles cannot execute node.exe/pnpm.cmd on a macOS
  // host: prove the module graph with the host node and assert the win32
  // launchers exist instead of running them.
  const crossWin = platform === "win32" && process.platform !== "win32";
  if (crossWin) {
    for (const relative of [
      join("vendor", "node", "bin", "node.exe"),
      join("vendor", "node", "bin", "npm.cmd"),
      join("vendor", "pnpm", "bin", "pnpm.cmd"),
    ]) {
      if (!existsSync(join(resourcesApp, relative))) {
        throw new Error(`Packaged Windows launcher is missing: ${relative}`);
      }
    }
    // The mac Computer Use provider ships a native .app whose paths exceed the
    // Windows 260-char limit; if it ever comes back, the zip extract will fail
    // with "Error opening output file(s)" instead of a clear build error.
    const cuaMacosDir = join(
      resourcesApp,
      "node_modules",
      "@deepseek-ai",
      "dsh-cua-macos",
    );
    if (existsSync(cuaMacosDir)) {
      throw new Error(
        "Windows bundle must not contain the dsh-cua-macos provider (darwin .app paths exceed Windows path limits); rerun prunePackagedTree",
      );
    }
    const cuaWindowsNested = join(
      resourcesApp,
      "node_modules",
      "@deepseek-ai",
      "dsh-cua-windows",
    );
    if (!existsSync(cuaWindowsNested)) {
      throw new Error("Windows bundle is missing the dsh-cua-windows provider payload");
    }
  }
  const smokeBinary =
    process.platform === "win32"
      ? nodeBinary
      : join(appRoot, "vendor", "node", "bin", "node");
  const smokeScript = [
    'await import("@coreagent/contracts");',
    'await import("@coreagent/path-policy");',
    'await import("@coreagent/runtime-supervisor");',
    'await import("@coreagent/agent-session");',
    'await import("@coreagent/connector-gateway");',
    'await import("@coreagent/workspace-index");',
    'await import("./plugins/coreagent-runtime/dist/index.js");',
    'await import("./plugins/dsh-agent-bridge/lib/index.js");',
    'const { createRequire } = await import("node:module");',
    'const bridgeRequire = createRequire(new URL("./plugins/dsh-agent-bridge/package.json", import.meta.url));',
    'bridgeRequire.resolve("meshcall/package.json");',
    // The subprocess/sandbox chain statically imports platform-tokened DSH
    // helpers; prove those imports resolve in the packaged tree so a prune
    // regression fails the build instead of the first session create.
    'const { readdirSync, existsSync } = await import("node:fs");',
    'const { pathToFileURL } = await import("node:url");',
    'const smokeRequire = createRequire(new URL("./package.json", import.meta.url));',
    // koffi reaches src/koffi/src/static.js through relative imports that no
    // manifest lists verbatim; prove the nested runtime files survived prune
    // so a regression fails the build instead of the first Windows task.
    'if (existsSync("./node_modules/koffi")) {',
    '  for (const rel of ["koffi/index.js", "koffi/src/koffi/index.js", "koffi/src/koffi/src/static.js"]) {',
    '    if (!existsSync("./node_modules/" + rel)) throw new Error("missing packaged koffi runtime file: " + rel);',
    '  }',
    '}',
    // LibreOffice Kit reaches restructure's ESM src files; these are runtime
    // modules even though their directory name looks like source code.
    `const targetPlatform = ${JSON.stringify(platform)};`,
    'const officeEngine = targetPlatform === "win32" ? "@deepseek-ai/libreoffice-kit-win32-x64" : "@deepseek-ai/libreoffice-kit-darwin-arm64";',
    'for (const rel of [',
    '  "node_modules/restructure/src/EncodeStream.js",',
    '  "node_modules/@deepseek-ai/libreoffice-kit/lib/index.js",',
    '  "node_modules/@deepseek-ai/dsh-office-kit/lib/index.js",',
    '  `node_modules/${officeEngine}/bin/${targetPlatform === "win32" ? "dsoffice.exe" : "dsoffice"}`,',
    ']) {',
    '  if (!existsSync("./" + rel)) throw new Error("missing packaged Office preview runtime file: " + rel);',
    '}',
    // Cross-built win trees carry win-only native prebuilds, so executing the
    // sandbox chain on a mac host would fail for the wrong reason; resolution
    // alone proves the prune kept every statically imported package.
    ...(crossWin
      ? [
          'for (const name of ["@deepseek-ai/dsh-subprocess-local", "@deepseek-ai/dsh-sandbox-local", "@deepseek-ai/dsh-win32-process", "@deepseek-ai/dsh-sandbox-windows-acl"]) smokeRequire.resolve(name);',
          'for (const name of ["node-addon-require-builtin-win32-x64-msvc"]) smokeRequire.resolve(name + "/package.json");',
          'for (const name of ["meshcall-router-win32-x64"]) bridgeRequire.resolve(name + "/package.json");',
        ]
      : [
          'for (const name of ["dsh-subprocess-local", "dsh-sandbox-local"]) {',
          '  const scoped = "@deepseek-ai/" + name;',
          '  if (existsSync("./node_modules/.pnpm")) {',
          '    const entry = readdirSync("./node_modules/.pnpm").find((n) => n.startsWith("@deepseek-ai+" + name + "@"));',
          '    if (!entry) throw new Error("missing packaged package: " + scoped);',
          '    await import(new URL(`./node_modules/.pnpm/${entry}/node_modules/${scoped}/lib/index.js`, import.meta.url).href);',
          '  } else {',
          '    await import(pathToFileURL(smokeRequire.resolve(scoped)).href);',
          '  }',
          '}',
        ]),
    'console.log("packaged-runtime-imports-ok");',
  ].join("\n");
  const result = spawnSync(
    smokeBinary,
    ["--input-type=module", "--eval", smokeScript],
    {
      cwd: resourcesApp,
      encoding: "utf8",
      env: {
        ...process.env,
        CORECONA_CAPTURE: "1",
      },
    },
  );
  if (result.status !== 0) {
    const detail = [result.stdout, result.stderr]
      .filter((value) => typeof value === "string" && value.trim().length > 0)
      .join("\n")
      .trim();
    throw new Error(
      `Packaged runtime dependency smoke test failed:\n${detail || "unknown error"}`,
    );
  }
  console.log("packaged-runtime-imports-ok");
  if (crossWin) {
    console.log("packaged-win-static-ok");
    return;
  }

  const packagedPath = [
    join(resourcesApp, "vendor", "node", "bin"),
    join(resourcesApp, "vendor", "pnpm", "bin"),
  ]
    .filter((value) => typeof value === "string" && value !== "")
    .join(platform === "win32" ? ";" : delimiter);
  const isolatedEnv = {
    ...process.env,
    PATH: packagedPath,
  };
  if (platform === "win32") {
    isolatedEnv.Path = packagedPath;
  }
  delete isolatedEnv.npm_execpath;
  // Node >=18.20 refuses to spawn .cmd shims without a shell on Windows;
  // launch the bundled CLI entries with node.exe directly instead.
  const pnpmResult = spawnSync(
    platform === "win32"
      ? join(resourcesApp, "vendor", "node", "bin", "node.exe")
      : "pnpm",
    platform === "win32"
      ? [join(resourcesApp, "vendor", "pnpm", "bin", "pnpm.cjs"), "--version"]
      : ["--version"],
    {
      cwd: resourcesApp,
      encoding: "utf8",
      env: isolatedEnv,
      shell: false,
    },
  );
  const pnpmVersion = pnpmResult.stdout?.trim();
  if (pnpmResult.status !== 0 || pnpmVersion !== expectedPnpmVersion) {
    const detail = [pnpmResult.stdout, pnpmResult.stderr]
      .filter((value) => typeof value === "string" && value.trim().length > 0)
      .join("\n")
      .trim();
    throw new Error(
      `Packaged pnpm check failed: expected ${expectedPnpmVersion}, got ${pnpmVersion ?? "nothing"}\n${detail}`,
    );
  }
  console.log(`packaged-pnpm-ok ${pnpmVersion}`);

  const npmResult = spawnSync(
    platform === "win32"
      ? join(resourcesApp, "vendor", "node", "bin", "node.exe")
      : join(resourcesApp, "vendor", "node", "bin", "npm"),
    platform === "win32"
      ? [join(resourcesApp, "vendor", "node", "bin", "npm.mjs"), "--version"]
      : ["--version"],
    {
      cwd: resourcesApp,
      encoding: "utf8",
      env: isolatedEnv,
      shell: false,
    },
  );
  const npmVersion = npmResult.stdout?.trim();
  if (npmResult.status !== 0 || npmVersion !== "11.19.1") {
    const detail = [npmResult.stdout, npmResult.stderr]
      .filter((value) => typeof value === "string" && value.trim().length > 0)
      .join("\n")
      .trim();
    throw new Error(
      `Packaged npm compatibility check failed: expected 11.19.1, got ${npmVersion ?? "nothing"}\n${detail}`,
    );
  }

  const registryCheck = spawnSync(
    smokeBinary,
    [
      "--input-type=module",
      "--eval",
      [
        'import { spawn } from "node:child_process";',
        ...(platform === "win32"
          ? ['const child = spawn(process.execPath, ["./vendor/node/bin/npm.mjs", "--version"], { env: process.env, shell: false });']
          : ["const child = spawn(\"npm\", [\"--version\"], { env: process.env, shell: false });"]),
        'let stdout = "";',
        'let stderr = "";',
        'child.stdout.on("data", (chunk) => { stdout += chunk; });',
        'child.stderr.on("data", (chunk) => { stderr += chunk; });',
        'child.on("error", (error) => { stderr += String(error); });',
        'child.on("close", (code) => {',
        '  if (code !== 0 || stdout.trim() !== "11.19.1") {',
        '    console.error(JSON.stringify({ code, stdout, stderr }));',
        "    process.exit(1);",
        "  }",
        '  process.stdout.write("packaged-npm-view-ok\\n");',
        "});",
      ].join("\n"),
    ],
    {
      cwd: resourcesApp,
      encoding: "utf8",
      env: isolatedEnv,
      shell: false,
      timeout: 30_000,
    },
  );
  if (registryCheck.status !== 0) {
    const detail = [registryCheck.stdout, registryCheck.stderr]
      .filter((value) => typeof value === "string" && value.trim().length > 0)
      .join("\n")
      .trim();
    throw new Error(
      `Packaged npm registry query failed:\n${detail || "unknown error"}`,
    );
  }
  console.log(`packaged-npm-ok ${npmVersion}`);
}

function resolvePnpmPackageRoot() {
  const candidates = [process.env.npm_execpath];
  const located = spawnSync("which", ["pnpm"], {
    cwd: appRoot,
    encoding: "utf8",
  });
  if (located.status === 0 && located.stdout.trim() !== "") {
    candidates.push(located.stdout.trim());
  }
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === "" || !existsSync(candidate)) {
      continue;
    }
    const cli = realpathSync(candidate);
    if (basename(cli) !== "pnpm.cjs") continue;
    const root = resolve(dirname(cli), "..");
    const manifestPath = join(root, "package.json");
    if (!existsSync(manifestPath)) continue;
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (manifest.name !== "pnpm") continue;
    if (manifest.version !== expectedPnpmVersion) {
      throw new Error(
        `Packaging requires pnpm ${expectedPnpmVersion}, found ${String(manifest.version)} at ${root}`,
      );
    }
    return root;
  }
  throw new Error(
    `Could not locate the active pnpm ${expectedPnpmVersion} installation`,
  );
}

function deployDesktopApp(destination) {
  // Node >=18.20 refuses to spawn .cmd shims without a shell on Windows.
  // This script itself runs under pnpm, so npm_execpath points at the host
  // pnpm CLI entry we can launch with the current node binary instead.
  const hostPnpm =
    process.platform === "win32" &&
    typeof process.env.npm_execpath === "string" &&
    /\.[cm]?js$/u.test(process.env.npm_execpath)
      ? { file: process.execPath, shell: false, prefix: [process.env.npm_execpath] }
      : {
          file: process.platform === "win32" ? "pnpm.cmd" : "pnpm",
          shell: process.platform === "win32",
          prefix: [],
        };
  const result = spawnSync(
    hostPnpm.file,
    [
      ...hostPnpm.prefix,
      "--filter",
      "@coreagent/desktop",
      "deploy",
      "--prod",
      // Native modules ship prebuilds inside the packages; postinstall scripts
      // only validate/download and can spawn a lingering child that holds the
      // captured stdout open, hanging spawnSync after the tree is written.
      "--ignore-scripts",
      destination,
    ],
    {
      cwd: appRoot,
      encoding: "utf8",
      shell: hostPnpm.shell,
      env: {
        ...process.env,
        // Dependencies are already in the local virtual store; `prefer-offline`
        // still fills registry metadata from the mirror when the metadata cache
        // is cold, instead of failing the deploy outright.
        npm_config_prefer_offline: "true",
      },
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  const output = [result.stdout, result.stderr]
    .filter((value) => typeof value === "string" && value.trim().length > 0)
    .join("\n")
    .trim();
  const deployedVirtualStore = join(destination, "node_modules", ".pnpm");
  const onlyBinLinkFailure =
    existsSync(deployedVirtualStore) &&
    output.includes("_linkBins") &&
    output.includes("EPERM");
  if (result.status !== 0 && !onlyBinLinkFailure) {
    throw new Error(
      `pnpm deploy failed with status ${result.status ?? "unknown"}:\n${output}`,
    );
  }
  if (onlyBinLinkFailure) {
    console.warn(
      "[package] pnpm deploy could not create development bin links; production runtime modules were staged and will be verified",
    );
  }
}

function findElectronCache() {
  const cacheRoot = join(homedir(), "Library", "Caches", "electron");
  if (!existsSync(cacheRoot)) return null;
  const zipName = `electron-v${electronVersion}-${target === "win" ? "win32-x64" : "darwin-arm64"}.zip`;
  for (const entry of readdirSync(cacheRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = join(cacheRoot, entry.name);
    if (existsSync(join(path, zipName))) {
      return path;
    }
  }
  return null;
}

if (target === "mac") {
  if (process.platform !== "darwin" || process.arch !== "arm64") {
    throw new Error("The macOS package target must be built on darwin/arm64");
  }
} else if (process.platform !== "darwin" && process.platform !== "win32") {
  throw new Error("The Windows package target must be built on darwin or win32");
}

const nodeBinary =
  target === "win"
    ? join(appRoot, "vendor", "node-win", "node.exe")
    : join(appRoot, "vendor", "node", "bin", "node");
if (!existsSync(nodeBinary)) {
  throw new Error(
    target === "win"
      ? "Missing vendor/node-win/node.exe; run `pnpm setup:node:win` first"
      : "Missing vendor/node/bin/node; run `pnpm setup:node` first",
  );
}

const coreAgentBundle = join(appRoot, "plugins", "coreagent-runtime");
if (
  !existsSync(join(coreAgentBundle, "dist", "index.js")) ||
  !existsSync(join(coreAgentBundle, "dist", "client.js"))
) {
  throw new Error("Missing built CoreAgent runtime bundle; run `pnpm build` first");
}
const bridgeBundle = join(appRoot, "plugins", "dsh-agent-bridge");
if (
  !existsSync(join(bridgeBundle, "lib", "index.js")) ||
  !existsSync(join(bridgeBundle, "lib", "client.js")) ||
  !existsSync(join(bridgeBundle, "cordis.patch.yml"))
) {
  throw new Error("Missing vendored DSH Remote Control bridge");
}

const appIcon = join(
  appRoot,
  "apps",
  "desktop",
  "build",
  target === "win" ? "CoreAgent.ico" : "CoreAgent.icns",
);
if (!existsSync(appIcon)) {
  throw new Error(
    `Missing ${basename(appIcon)}; run \`pnpm build:icons\` first`,
  );
}

try {
  mkdirSync(stagingRoot, { recursive: true });
  mkdirSync(builderOutput, { recursive: true });
  rmSync(appDir, { recursive: true, force: true });
  deployDesktopApp(productionDir);

  copyTree(
    join(appRoot, "apps", "desktop", "dist-electron"),
    join(appDir, "dist-electron"),
  );
  copyTree(
    join(appRoot, "apps", "desktop", "dist-renderer"),
    join(appDir, "dist-renderer"),
  );
  copyTree(coreAgentBundle, join(appDir, "plugins", "coreagent-runtime"));
  copyTree(bridgeBundle, join(appDir, "plugins", "dsh-agent-bridge"));
  copyTree(
    join(appRoot, "compatibility"),
    join(appDir, "compatibility"),
  );
  mkdirSync(join(appDir, "vendor", "node", "bin"), { recursive: true });
  if (targetPlatform === "win32") {
    cpSync(nodeBinary, join(appDir, "vendor", "node", "bin", "node.exe"));
  } else {
    cpSync(nodeBinary, join(appDir, "vendor", "node", "bin", "node"));
    chmodSync(join(appDir, "vendor", "node", "bin", "node"), 0o755);
  }
  // Keep the ESM extension. A bare `npm` file is parsed as CommonJS by Node
  // and fails before printing `--version`, which breaks plugin update checks.
  const npmShim = join(appDir, "vendor", "node", "bin", "npm.mjs");
  cpSync(join(appRoot, "scripts", "npm_registry_shim.mjs"), npmShim);
  chmodSync(npmShim, 0o755);
  const npmCommand = join(appDir, "vendor", "node", "bin", "npm");
  if (targetPlatform === "win32") {
    writeFileSync(
      `${npmCommand}.cmd`,
      '@ECHO OFF\r\n"%~dp0node.exe" "%~dp0npm.mjs" %*\r\n',
      { mode: 0o755 },
    );
  } else {
    const compile = spawnSync(
      "/usr/bin/clang",
      [
        "-O2",
        join(appRoot, "scripts", "npm_compat_launcher.c"),
        "-o",
        npmCommand,
      ],
      { encoding: "utf8" },
    );
    if (compile.status !== 0) {
      throw new Error(`Could not compile npm compatibility launcher:\n${compile.stderr}`);
    }
  }
  if (targetPlatform !== "win32") {
    chmodSync(npmCommand, 0o755);
  }
  copyTree(
    resolvePnpmPackageRoot(),
    join(appDir, "vendor", "pnpm"),
  );
  installPnpmCommandAliases(join(appDir, "vendor", "pnpm"), targetPlatform);
  const nodeLicense =
    target === "win" && existsSync(join(appRoot, "vendor", "node-win", "LICENSE"))
      ? join(appRoot, "vendor", "node-win", "LICENSE")
      : join(appRoot, "vendor", "node", "LICENSE");
  if (existsSync(nodeLicense)) {
    cpSync(nodeLicense, join(appDir, "vendor", "node", "LICENSE"));
  }

  rmSync(join(appDir, "plugins", "coreagent-runtime", "node_modules"), {
    recursive: true,
    force: true,
  });
  const electronCache = findElectronCache();
  const builderConfig = {
    appId: "ai.coreagent.desktop",
    productName: "CoreAgent",
    copyright: "Copyright 2026 CoreAgent",
    asar: false,
    npmRebuild: false,
    nodeGypRebuild: false,
    forceCodeSigning: false,
    electronVersion,
    ...(electronCache === null ? {} : { electronDist: electronCache }),
    directories: {
      output: builderOutput,
    },
    files: [
      "package.json",
      "dist-electron/**",
      "dist-renderer/**",
      "plugins/**",
      "compatibility/**",
      "vendor/**",
      "!**/._*",
      "!**/*.map",
      "!**/*.d.ts",
      "!**/*.d.mts",
      "!**/*.d.cts",
      "!**/README*",
      "!**/CHANGELOG*",
      "!**/docs/**",
      "!**/test/**",
      "!**/tests/**",
      "!**/src/**",
      "!**/benchmarks/**",
      "!**/examples/**",
      "!**/example/**",
      "!**/__tests__/**",
      ...(target === "win"
        ? ["!**/*darwin*", "!**/*darwin*/**"]
        : ["!**/*win32*", "!**/*win32*/**"]),
    ],
    ...(target === "win"
      ? {
          win: {
            icon: appIcon,
            forceCodeSigning: false,
            artifactName: "CoreAgent-win-x64-setup.${ext}",
            target: [
              {
                target: "nsis",
                arch: ["x64"],
              },
            ],
          },
          nsis: {
            oneClick: false,
            perMachine: false,
            allowToChangeInstallationDirectory: true,
            createDesktopShortcut: true,
            createStartMenuShortcut: true,
            shortcutName: "CoreAgent",
            uninstallDisplayName: "CoreAgent",
            include: join(appRoot, "apps", "desktop", "build", "installer.nsh"),
            // Install-speed fix: the default 7z path (extractUsing7za) inflates
            // the app into $PLUGINSDIR\7z-out and then CopyFiles /SILENT shells
            // every one of ~37k files into $INSTDIR. Both the Nsis7z plugin call
            // and the per-file SHFileOperation copy give no progress feedback,
            // so the bar freezes past halfway while Defender scans each file.
            // useZip + differentialPackage:false makes buildAppPackage emit a
            // zip and the template's decompress macro take the nsisunz branch,
            // which extracts straight into $INSTDIR (no temp dir, no CopyFiles,
            // no double write). compression stays "normal" (Deflate), so the
            // package grows ~297MB -> ~397MB rather than ballooning to ~1GB
            // with compression:"store". CoreAgent ships no electron-updater, so
            // dropping the differential blockmap has no update-side effect.
            useZip: true,
            differentialPackage: false,
          },
        }
      : {
          mac: {
            category: "public.app-category.developer-tools",
            hardenedRuntime: false,
            identity: null,
            icon: appIcon,
            target: [
              {
                target: "dir",
                arch: ["arm64"],
              },
            ],
          },
        }),
  };
  const builderConfigPath = join(appDir, "electron-builder.json");
  writeFileSync(builderConfigPath, `${JSON.stringify(builderConfig, null, 2)}\n`);

  writeFileSync(
    join(appDir, "package.json"),
    `${JSON.stringify(
      {
        name: "coreagent",
        productName: "CoreAgent",
        version: sourceManifest.version,
        description: "CoreAgent desktop workspace for local AI agents",
        author: "CoreAgent",
        private: true,
        type: "module",
        main: "dist-electron/main.js",
        dependencies: {},
      },
      null,
      2,
    )}\n`,
  );
  const requireFromProduction = createRequire(join(productionDir, "package.json"));
  const resolvedDsh = requireFromProduction.resolve("@deepseek-ai/dsh/package.json");
  if (!existsSync(resolvedDsh)) {
    throw new Error(
      "The application dependency graph is missing @deepseek-ai/dsh; refusing to package",
    );
  }
  const resolvedTypertProtocol = requireFromProduction.resolve(
    "@deepseek-ai/dsh-typert-protocol/package.json",
  );
  if (!existsSync(resolvedTypertProtocol)) {
    throw new Error(
      "The application dependency graph is missing @deepseek-ai/dsh-typert-protocol; refusing to package",
    );
  }
  const resolvedZod = requireFromProduction.resolve("zod/package.json");
  if (!existsSync(resolvedZod)) {
    throw new Error(
      "The application dependency graph is missing zod; refusing to package",
    );
  }

  run(
    "pnpm",
    [
      "exec",
      "electron-builder",
      "--projectDir",
      appDir,
      "--config",
      builderConfigPath,
      // electron-builder picks the platform from CLI flags, not config keys;
      // without --win a cross-build would fall back to the host mac packager.
      // Windows is packed in two phases: this run only produces the unpacked
      // dir (--dir); the NSIS installer is built later from the dependency-
      // injected dir (--prepackaged). Packing NSIS here would ship an app whose
      // node_modules is still empty, since runtime deps are injected afterwards.
      ...(target === "win" ? ["--win", "--x64", "--dir"] : []),
    ],
    {
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: "false",
      },
    },
  );

  const builtAppBundle =
    target === "win"
      ? join(builderOutput, "win-unpacked")
      : join(builderOutput, "mac-arm64", "CoreAgent.app");
  if (!existsSync(builtAppBundle)) {
    throw new Error(`Expected ${target} application was not created: ${builtAppBundle}`);
  }
  const builtResourcesApp = join(
    builtAppBundle,
    ...(target === "win" ? ["resources", "app"] : ["Contents", "Resources", "app"]),
  );
  rmSync(join(builtResourcesApp, "node_modules"), {
    recursive: true,
    force: true,
  });
  if (target === "win" || asarMode) {
    // The isolated pnpm deploy tree is a symlink farm. NSIS cannot restore those
    // symlinks, and asar needs real resolvable modules (a symlink farm would
    // bloat or break the archive). Re-stage the same pinned resolution as a
    // symlink-free hoisted tree. Non-asar macOS keeps the isolated tree verbatim.
    stageWindowsNodeModules(
      join(productionDir, "node_modules"),
      join(builtResourcesApp, "node_modules"),
    );
  } else {
    run("ditto", [
      join(productionDir, "node_modules"),
      join(builtResourcesApp, "node_modules"),
    ]);
  }
  prunePackagedTree(
    join(builtResourcesApp, "node_modules"),
    targetPlatform,
    true,
  );
  prunePackagedTree(
    join(builtResourcesApp, "vendor", "pnpm", "dist"),
    targetPlatform,
    false,
  );
  augmentTargetOptionals(
    join(builtResourcesApp, "node_modules"),
    targetPlatform,
  );
  copyBridgeRuntimeDependencies(bridgeBundle, builtResourcesApp);
  // The vendored bridge tree carries host-platform natives: drop the
  // foreign-platform ones (name rule only, devArtifacts stays off so the
  // opentelemetry build/src runtime dirs survive) and fetch the target ones.
  const bridgeNodeModules = join(
    builtResourcesApp,
    "plugins",
    "dsh-agent-bridge",
    "node_modules",
  );
  prunePackagedTree(bridgeNodeModules, targetPlatform, false);
  augmentTargetOptionals(bridgeNodeModules, targetPlatform);
  pruneClaudeCliBinaries(bridgeNodeModules);
  const warmStore = await stageWarmPnpmStore(builtResourcesApp, targetPlatform);
  console.log(
    `[package] warm pnpm store: ${warmStore.files} files, ${(warmStore.bytes / 1048576).toFixed(1)}MB`,
  );
  removeShadowFiles(builtAppBundle);
  await verifyPackagedRuntime(builtAppBundle, targetPlatform);
  if (asarMode) {
    const closure = materializePluginDependencyClosure(builtResourcesApp);
    console.log(
      `[asar] plugin dependency closure: ${closure.copied} packages, ${(closure.bytes / 1048576).toFixed(1)}MB`,
    );
    const asarPath = await packAppAsar(builtResourcesApp);
    console.log(`[asar] packed ${asarPath}`);
  }
  if (target === "win") {
    // Pack the NSIS installer from the verified, dependency-injected unpacked
    // dir. This is the artifact that actually ships, so it must be built after
    // node_modules is staged and verified, not before.
    run(
      "pnpm",
      [
        "exec",
        "electron-builder",
        "--projectDir",
        appDir,
        "--config",
        builderConfigPath,
        "--win",
        "--x64",
        "--prepackaged",
        builtAppBundle,
      ],
      {
        env: {
          ...process.env,
          CSC_IDENTITY_AUTO_DISCOVERY: "false",
        },
      },
    );
  }
  if (target !== "win") {
    if (asarMode) {
      console.log("[mac] symlink repair skipped: hoisted asar tree has no links");
    } else {
      const repaired = repairPackagedSymlinks(builtResourcesApp, builtAppBundle);
      console.log(`[mac] symlink repair: ${JSON.stringify(repaired)}`);
    }
    adHocSignMacAppBundle(builtAppBundle);
  }
  mkdirSync(outputDir, { recursive: true });
  if (target === "win") {
    rmSync(finalArchive, { force: true });
    const installer = join(builderOutput, "CoreAgent-win-x64-setup.exe");
    if (!existsSync(installer)) {
      throw new Error(`Expected Windows installer was not created: ${installer}`);
    }
    cpSync(installer, finalArchive);
    const checksum = spawnSync("shasum", ["-a", "256", finalArchive], {
      encoding: "utf8",
    });
    if (checksum.status !== 0) {
      throw new Error(
        `Failed to compute SHA-256: ${checksum.stderr || checksum.stdout || "unknown error"}`,
      );
    }
    const digest = checksum.stdout.trim().split(/\s+/)[0];
    if (digest === undefined || !/^[a-f0-9]{64}$/i.test(digest)) {
      throw new Error(`Unexpected SHA-256 output: ${checksum.stdout.trim()}`);
    }
    const archiveName = finalArchive.split(/[\\/]/).at(-1);
    // Both installers ship from the same checksum file: keep the other
    // platform's line instead of truncating it.
    const previous = existsSync(checksumFile)
      ? readFileSync(checksumFile, "utf8")
          .split(/\r?\n/u)
          .filter((line) => line.trim() !== "" && !line.endsWith(`  ${archiveName}`))
      : [];
    writeFileSync(
      checksumFile,
      [...previous, `${digest}  ${archiveName}`].join("\n") + "\n",
    );
    console.log(finalArchive);
    console.log(checksumFile);
  } else {
    // Hand the signed bundle straight to package_dmg.mjs. Keeping a ZIP as an
    // intermediate doubled disk usage and its AppleDouble files polluted
    // dist-packages.
    rmSync(macPayloadDir, { recursive: true, force: true });
    mkdirSync(macPayloadDir, { recursive: true });
    run("ditto", [builtAppBundle, macPayloadApp]);

    // Drop stale Mac ZIP artifacts and AppleDouble metadata from older builds.
    rmSync(join(outputDir, "CoreAgent-mac-arm64.zip"), { force: true });
    for (const entry of readdirSync(outputDir)) {
      if (entry === ".DS_Store" || entry.startsWith("._")) {
        rmSync(join(outputDir, entry), { recursive: true, force: true });
      }
    }
    if (existsSync(checksumFile)) {
      const kept = readFileSync(checksumFile, "utf8")
        .split(/\r?\n/u)
        .filter(
          (line) =>
            line.trim() !== "" && !line.trim().endsWith("  CoreAgent-mac-arm64.zip"),
        );
      writeFileSync(
        checksumFile,
        kept.length > 0 ? `${kept.join("\n")}\n` : "",
      );
    }
    console.log(macPayloadApp);
  }
} finally {
  rmSync(stagingRoot, { recursive: true, force: true });
}
