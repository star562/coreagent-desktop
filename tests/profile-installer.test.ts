import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildProfileInstallArgs,
  coreAgentPnpmStoreDir,
  enableProfileBundle,
  ensureProfilePeerOverrides,
  ensureOfficialPluginMarketBundle,
  isolatedPnpmEnvironment,
  installProfileBundle,
  OFFICIAL_PLUGIN_MARKET_BUNDLE,
  PROFILE_COMPATIBILITY_PATCHES,
  profileNeedsPnpmStoreMigration,
  profileBundleIsInstalled,
  profileBundlePaths,
  pnpmLaunchPlan,
  readProfilePnpmStoreDir,
  recordResidentCompatibility,
  repairProfileBundleCompatibility,
  repairAllPinnedBundlePeerLinks,
  repairPinnedBundlePeerLinks,
  seedBundledPnpmStore,
  syncProfilePeerDependencies,
  writeCompatibilityOverride,
  resolveInstallSpec,
  assessBundleCompatibility,
  preflightRegistryPackage,
  BundleInstallError,
  bundleInstallErrorCode,
  friendlyInstallError,
  notPublishedMessage,
  compatibilityConflictMessage,
} from "../apps/desktop/electron/profile-installer.js";

const roots: string[] = [];
const name = "@acme/dsh-demo";
const version = "1.2.3";
const workBuddyPeerVersions: Record<string, string> = {
  "@deepseek-ai/dsh-attachment": "0.3.0-rc.4",
  "@deepseek-ai/dsh-host-webserver": "0.3.0-rc.4",
  "@deepseek-ai/dsh-llm-pi-ai": "0.3.0-rc.4",
  "@deepseek-ai/dsh-settings": "0.3.0-rc.4",
  "@deepseek-ai/cordis": "4.2.1",
  "@deepseek-ai/dsh-llm": "0.3.0-rc.4",
  "@deepseek-ai/dsh-session": "0.3.0-rc.4",
  "@deepseek-ai/dsh-typert-protocol": "0.3.0-rc.4",
  "@deepseek-ai/schemastery": "3.20.1",
  "@deepseek-ai/dsh-client-connection": "0.3.0-rc.4",
  "@deepseek-ai/dsh-home-paths": "0.3.0-rc.4",
  "@deepseek-ai/dsh-mcp-client": "0.3.0-rc.4",
  "@deepseek-ai/dsh-scope": "0.3.0-rc.4",
};

function versionForPeer(peer: string): string {
  const value = workBuddyPeerVersions[peer];
    if (value === undefined) throw new Error(`Unknown pinned peer: ${peer}`);
  return value;
}

// Installer tests simulate pnpm; keep the registry preflight offline too.
const availablePreflight = async () => ({
  status: "available" as const,
  versionManifest: null,
  detail: null,
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "coreagent-profile-installer-"));
  roots.push(root);
  const paths = profileBundlePaths(root, name);
  mkdirSync(join(paths.profileDir, "node_modules", ...name.split("/")), {
    recursive: true,
  });
  writeFileSync(
    paths.profileManifest,
    JSON.stringify(
      {
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: {},
        dsh: {
          profile: {
            bundles: ["@deepseek-ai/dsh-base"],
          },
        },
      },
      null,
      2,
    ),
  );
  writeFileSync(
    paths.bundleManifest,
    JSON.stringify({
      name,
      version,
      dsh: {
        bundle: {
          patch: "./cordis.patch.yml",
        },
      },
    }),
  );
  return { root, paths };
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("desktop profile bundle installer", () => {
  it("keeps pnpm isolated from a parent workspace and third-party scripts", () => {
    expect(
      buildProfileInstallArgs({
        name,
        version,
        registry: "https://registry.example.test",
      }, "/tmp/coreagent-store"),
    ).toEqual([
      "add",
      `${name}@${version}`,
      "--save-exact",
      "--ignore-scripts",
      "--config.lockfile-include-tarball-url=false",
      "--config.package-manager-strict=false",
      "--ignore-workspace",
      "--reporter=append-only",
      "--config.confirmModulesPurge=false",
      "--config.store-dir=/tmp/coreagent-store",
      "--registry=https://registry.example.test",
    ]);
  });

  it("pins pnpm to the private store and public registry", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-pnpm-env-"));
    roots.push(root);
    const env = isolatedPnpmEnvironment("/app", root);
    expect(env.npm_config_store_dir).toBe(coreAgentPnpmStoreDir(root));
    expect(env.npm_config_cache_dir).toBe(join(root, "pnpm-home", "cache"));
    expect(env.PNPM_HOME).toBe(join(root, "pnpm-home"));
    expect(env.npm_config_registry).toBe("https://registry.npmmirror.com");
    expect(env.NODE_OPTIONS).toContain("--dns-result-order=ipv4first");
  });

  it("launches pnpm through bundled node.exe on windows, not the .cmd shim", () => {
    const winBin = join("C:", "CoreAgent", "vendor", "pnpm", "bin", "pnpm.cmd");
    const win = pnpmLaunchPlan(winBin, "win32");
    expect(win.file).toBe(
      join("C:", "CoreAgent", "vendor", "node", "bin", "node.exe"),
    );
    expect(win.prefix).toEqual([
      join("C:", "CoreAgent", "vendor", "pnpm", "bin", "pnpm.cjs"),
    ]);
    const macBin = join("/opt", "CoreAgent", "vendor", "pnpm", "bin", "pnpm");
    expect(pnpmLaunchPlan(macBin, "darwin")).toEqual({
      file: macBin,
      prefix: [],
    });
  });

  it("detects profile node_modules linked to an external pnpm store", () => {
    const { root, paths } = fixture();
    writeFileSync(
      join(paths.profileDir, "node_modules", ".modules.yaml"),
      "layoutVersion: 5\nstoreDir: /Users/example/Library/pnpm/store/v3\n",
    );
    expect(profileNeedsPnpmStoreMigration(root, paths.profileDir)).toBe(true);
    const storeDir = coreAgentPnpmStoreDir(root);
    writeFileSync(
      join(paths.profileDir, "node_modules", ".modules.yaml"),
      `layoutVersion: 5\nstoreDir: ${storeDir}\n`,
    );
    expect(profileNeedsPnpmStoreMigration(root, paths.profileDir)).toBe(false);
  });

  it("migrates an external pnpm store through a verified staging tree", async () => {
    const { root, paths } = fixture();
    const oldStore = join(root, "global-pnpm-store");
    const privateStore = coreAgentPnpmStoreDir(root);
    const profile = JSON.parse(
      readFileSync(paths.profileManifest, "utf8"),
    ) as {
      dependencies: Record<string, string>;
    };
    profile.dependencies["@coreagent/runtime-bundle"] =
      "file:../../../../plugins/coreagent-runtime";
    writeFileSync(
      paths.profileManifest,
      `${JSON.stringify(profile, null, 2)}\n`,
    );
    writeFileSync(
      join(paths.profileDir, "node_modules", ".modules.yaml"),
      `layoutVersion: 5\nstoreDir: ${oldStore}\n`,
    );
    writeFileSync(join(paths.profileDir, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
    const appRoot = join(root, "app");
    const pnpmBin = join(appRoot, "vendor", "pnpm", "bin", "pnpm");
    mkdirSync(join(appRoot, "vendor", "pnpm", "bin"), { recursive: true });
    writeFileSync(pnpmBin, "");
    mkdirSync(join(appRoot, "plugins", "coreagent-runtime"), { recursive: true });

    const calls: Array<{ cwd: string; args: string[] }> = [];
    const result = await installProfileBundle({
      appRoot,
      coreAgentHome: root,
      request: { name, version, timeoutMs: 30_000 },
      registryPreflight: availablePreflight,
      pnpmRunner: async (options) => {
        calls.push({ cwd: options.cwd, args: options.args });
        const stagedManifest = JSON.parse(
          readFileSync(join(options.cwd, "package.json"), "utf8"),
        ) as { dependencies: Record<string, string> };
        expect(stagedManifest.dependencies["@coreagent/runtime-bundle"]).toBeUndefined();
        const packageDir = join(
          options.cwd,
          "node_modules",
          ...name.split("/"),
        );
        mkdirSync(packageDir, { recursive: true });
        writeFileSync(
          join(packageDir, "package.json"),
          JSON.stringify({
            name,
            version,
            dsh: { bundle: { patch: "./cordis.patch.yml" } },
          }),
        );
        writeFileSync(
          join(options.cwd, "node_modules", ".modules.yaml"),
          `layoutVersion: 5\nstoreDir: ${privateStore}\n`,
        );
        writeFileSync(
          join(options.cwd, "pnpm-lock.yaml"),
          "lockfileVersion: '9.0'\n",
        );
      },
    });

    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.cwd).toContain(join(".coreagent", "pnpm-migrations"));
    expect(calls[0]?.args).toContain(`--config.store-dir=${privateStore}`);
    expect(readProfilePnpmStoreDir(paths.profileDir)).toBe(privateStore);
    expect(profileBundleIsInstalled(root, name, version)).toBe(true);
    expect(
      existsSync(
        join(paths.profileDir, "node_modules", "@coreagent", "runtime-bundle"),
      ),
    ).toBe(true);
    const migration = JSON.parse(
      readFileSync(
        join(paths.profileDir, ".coreagent", "pnpm-store-migration.json"),
        "utf8",
      ),
    ) as { backupDir: string; previousStoreDir: string };
    expect(migration.previousStoreDir).toBe(oldStore);
    expect(
      readFileSync(join(migration.backupDir, "node_modules", ".modules.yaml"), "utf8"),
    ).toContain(oldStore);
    expect(
      readFileSync(join(paths.profileDir, "package.json"), "utf8"),
    ).toContain("@coreagent/runtime-bundle");
  });

  it("keeps the original tree when a store migration install fails", async () => {
    const { root, paths } = fixture();
    const oldStore = join(root, "global-pnpm-store");
    const oldModules = `layoutVersion: 5\nstoreDir: ${oldStore}\n`;
    writeFileSync(
      join(paths.profileDir, "node_modules", ".modules.yaml"),
      oldModules,
    );
    const appRoot = join(root, "app");
    const pnpmBin = join(appRoot, "vendor", "pnpm", "bin", "pnpm");
    mkdirSync(join(appRoot, "vendor", "pnpm", "bin"), { recursive: true });
    writeFileSync(pnpmBin, "");
    const originalProfile = readFileSync(paths.profileManifest, "utf8");

    await expect(
      installProfileBundle({
        appRoot,
        coreAgentHome: root,
        request: { name, version },
        registryPreflight: availablePreflight,
        pnpmRunner: async () => {
          throw new Error("simulated registry failure");
        },
      }),
    ).rejects.toThrow("simulated registry failure");

    expect(readFileSync(paths.profileManifest, "utf8")).toBe(originalProfile);
    expect(
      readFileSync(join(paths.profileDir, "node_modules", ".modules.yaml"), "utf8"),
    ).toBe(oldModules);
  });

  it("rolls back the manifest and lockfile when post-install validation rejects a downloaded bundle", async () => {
    const { root, paths } = fixture();
    const appRoot = join(root, "app");
    const pnpmBin = join(appRoot, "vendor", "pnpm", "bin", "pnpm");
    mkdirSync(join(appRoot, "vendor", "pnpm", "bin"), { recursive: true });
    writeFileSync(pnpmBin, "");
    mkdirSync(join(appRoot, "plugins", "coreagent-runtime"), { recursive: true });
    // pnpm "succeeds", but the downloaded bundle declares the wrong version, so
    // validateBundleManifest rejects it only after the tree was already written.
    // This is the git/tarball failure mode: the rollback must still fire.
    writeFileSync(
      paths.bundleManifest,
      JSON.stringify({
        name,
        version: "9.9.9",
        dsh: { bundle: { patch: "./cordis.patch.yml" } },
      }),
    );
    const originalLockfile = "lockfileVersion: '9.0'\n";
    writeFileSync(join(paths.profileDir, "pnpm-lock.yaml"), originalLockfile);
    const originalProfile = readFileSync(paths.profileManifest, "utf8");

    await expect(
      installProfileBundle({
        appRoot,
        coreAgentHome: root,
        request: { name, version },
        registryPreflight: availablePreflight,
        pnpmRunner: async (options) => {
          const manifest = JSON.parse(
            readFileSync(join(options.cwd, "package.json"), "utf8"),
          ) as { dependencies: Record<string, string> };
          manifest.dependencies[name] = version;
          writeFileSync(
            join(options.cwd, "package.json"),
            `${JSON.stringify(manifest, null, 2)}\n`,
          );
          writeFileSync(
            join(options.cwd, "pnpm-lock.yaml"),
            "lockfileVersion: '9.0'\n# rewritten by pnpm\n",
          );
        },
      }),
    ).rejects.toThrow("安装包版本不一致");

    expect(readFileSync(paths.profileManifest, "utf8")).toBe(originalProfile);
    expect(readFileSync(join(paths.profileDir, "pnpm-lock.yaml"), "utf8")).toBe(
      originalLockfile,
    );
  });

  it("enables an exact bundle once without dropping existing entries", () => {
    const { paths } = fixture();
    enableProfileBundle(paths.profileManifest, name, version);
    enableProfileBundle(paths.profileManifest, name, version);

    const profile = JSON.parse(
      readFileSync(paths.profileManifest, "utf8"),
    ) as {
      dependencies: Record<string, string>;
      dsh: { profile: { bundles: string[] } };
    };
    expect(profile.dependencies[name]).toBe(version);
    expect(profile.dsh.profile.bundles).toEqual([
      "@deepseek-ai/dsh-base",
      name,
    ]);
  });

  it("enables the single official plugin-market provider idempotently", () => {
    const { paths } = fixture();
    const runtimeVersion = "0.3.0-rc.4";
    expect(
      ensureOfficialPluginMarketBundle(paths.profileManifest, runtimeVersion),
    ).toBe(true);
    expect(
      ensureOfficialPluginMarketBundle(paths.profileManifest, runtimeVersion),
    ).toBe(false);

    const profile = JSON.parse(
      readFileSync(paths.profileManifest, "utf8"),
    ) as {
      dependencies: Record<string, string>;
      dsh: { profile: { bundles: string[] } };
    };
    expect(profile.dependencies[OFFICIAL_PLUGIN_MARKET_BUNDLE]).toBe(
      runtimeVersion,
    );
    expect(
      profile.dsh.profile.bundles.filter(
        (bundle) => bundle === OFFICIAL_PLUGIN_MARKET_BUNDLE,
      ),
    ).toHaveLength(1);
  });

  it("verifies the package name, exact version, selection and bundle entry", () => {
    const { root } = fixture();
    expect(profileBundleIsInstalled(root, name, version)).toBe(false);

    const { paths } = fixture();
    enableProfileBundle(paths.profileManifest, name, version);
    expect(profileBundleIsInstalled(root, name, version)).toBe(false);
    const installedRoot = paths.profileDir.replace(/\/profiles\/[^/]+$/u, "");
    expect(profileBundleIsInstalled(installedRoot, name, version)).toBe(true);
    expect(profileBundleIsInstalled(installedRoot, name, "1.2.4")).toBe(false);
  });

  it("merges compatibility overrides without losing existing entries", () => {
    const { paths } = fixture();
    writeCompatibilityOverride(
      paths.compatibilityManifest,
      name,
      version,
      "0.3.0-rc.4",
    );
    writeCompatibilityOverride(
      paths.compatibilityManifest,
      name,
      version,
      "0.2.4",
    );
    expect(
      JSON.parse(readFileSync(paths.compatibilityManifest, "utf8")),
    ).toEqual({
      [`${name}@${version}`]: ["0.3.0-rc.4", "0.2.4"],
    });
  });

  it("applies a pinned compatibility patch once", () => {
    const workspaceName = "@0imzero/dsh-workspace-menu";
    const workspaceVersion = "2.1.0";
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-compat-"));
    roots.push(root);
    const paths = profileBundlePaths(root, workspaceName);
    const packageDir = join(
      paths.profileDir,
      "node_modules",
      ...workspaceName.split("/"),
    );
    mkdirSync(join(packageDir, "lib"), { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: {
          [workspaceName]: workspaceVersion,
        },
        dsh: {
          profile: {
            bundles: ["@deepseek-ai/dsh-base", workspaceName],
          },
        },
      }),
    );
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({
        name: workspaceName,
        version: workspaceVersion,
        dsh: { bundle: { patch: "./cordis.patch.yml" } },
      }),
    );
    const source = "const key = ctx.root ?? ctx;\n";
    const target = 'const key = ctx[Symbol.for("cordis.root")] ?? ctx;\n';
    const sourcePath = join(packageDir, "lib", "index.js");
    writeFileSync(sourcePath, source);
    const digest = (value: string) =>
      createHash("sha256").update(value).digest("hex");
    const patches = [
      {
        id: "workspace-menu-test",
        name: workspaceName,
        version: workspaceVersion,
        file: "lib/index.js",
        sourceSha256: digest(source),
        targetSha256: digest(target),
        source: source.trim(),
        target: target.trim(),
      },
    ];

    const first = repairProfileBundleCompatibility(root, undefined, patches);
    expect(first.failed).toEqual([]);
    expect(first.patched).toEqual(["workspace-menu-test"]);
    expect(readFileSync(sourcePath, "utf8")).toBe(target);

    const second = repairProfileBundleCompatibility(root, undefined, patches);
    expect(second.failed).toEqual([]);
    expect(second.patched).toEqual([]);
  });

  it("applies a compatibility patch declared with a semver range", () => {
    const bundleName = "@acme/ranged-bundle";
    const bundleVersion = "0.1.14";
    const root = mkdtempSync(join(tmpdir(), "coreagent-ranged-patch-"));
    roots.push(root);
    const paths = profileBundlePaths(root, bundleName);
    const packageDir = join(
      paths.profileDir,
      "node_modules",
      ...bundleName.split("/"),
    );
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: { [bundleName]: "^0.1.14" },
      }),
    );
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({ name: bundleName, version: bundleVersion }),
    );
    const source = "export const marker = 'before';\n";
    const target = "export const marker = 'after';\n";
    const sourcePath = join(packageDir, "index.js");
    writeFileSync(sourcePath, source);
    const digest = (value: string) =>
      createHash("sha256").update(value).digest("hex");
    const patches = [
      {
        id: "ranged-patch-test",
        name: bundleName,
        version: bundleVersion,
        file: "index.js",
        sourceSha256: digest(source),
        targetSha256: digest(target),
        source: source.trim(),
        target: target.trim(),
      },
    ];

    const first = repairProfileBundleCompatibility(root, undefined, patches);
    expect(first).toEqual({ patched: ["ranged-patch-test"], failed: [] });
    expect(readFileSync(sourcePath, "utf8")).toBe(target);

    const second = repairProfileBundleCompatibility(root, undefined, patches);
    expect(second).toEqual({ patched: [], failed: [] });
  });

  it("skips a ranged patch when a different compatible version is installed", () => {
    const bundleName = "@acme/ranged-newer-bundle";
    const root = mkdtempSync(join(tmpdir(), "coreagent-ranged-skip-"));
    roots.push(root);
    const paths = profileBundlePaths(root, bundleName);
    const packageDir = join(
      paths.profileDir,
      "node_modules",
      ...bundleName.split("/"),
    );
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: { [bundleName]: "^0.1.14" },
      }),
    );
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({ name: bundleName, version: "0.1.15" }),
    );
    const sourcePath = join(packageDir, "index.js");
    writeFileSync(sourcePath, "untouched\n");
    const patches = [
      {
        id: "ranged-skip-test",
        name: bundleName,
        version: "0.1.14",
        file: "index.js",
        sourceSha256: createHash("sha256").update("before\n").digest("hex"),
        targetSha256: createHash("sha256").update("after\n").digest("hex"),
        source: "before",
        target: "after",
      },
    ];

    const result = repairProfileBundleCompatibility(root, undefined, patches);
    expect(result).toEqual({ patched: [], failed: [] });
    expect(readFileSync(sourcePath, "utf8")).toBe("untouched\n");
  });

  it("fails closed for a ranged patch with a changed source hash", () => {
    const bundleName = "@acme/ranged-changed-bundle";
    const bundleVersion = "0.1.14";
    const root = mkdtempSync(join(tmpdir(), "coreagent-ranged-drift-"));
    roots.push(root);
    const paths = profileBundlePaths(root, bundleName);
    const packageDir = join(
      paths.profileDir,
      "node_modules",
      ...bundleName.split("/"),
    );
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: { [bundleName]: "^0.1.14" },
      }),
    );
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({ name: bundleName, version: bundleVersion }),
    );
    const sourcePath = join(packageDir, "index.js");
    writeFileSync(sourcePath, "changed upstream source\n");
    const patches = [
      {
        id: "ranged-drift-test",
        name: bundleName,
        version: bundleVersion,
        file: "index.js",
        sourceSha256: createHash("sha256").update("expected\n").digest("hex"),
        targetSha256: createHash("sha256").update("patched\n").digest("hex"),
        source: "expected",
        target: "patched",
      },
    ];

    const result = repairProfileBundleCompatibility(root, undefined, patches);
    expect(result.patched).toEqual([]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.message).toContain("哈希不匹配");
    expect(readFileSync(sourcePath, "utf8")).toBe("changed upstream source\n");
  });

  it("keeps a missing ranged package as a patch failure", () => {
    const bundleName = "@acme/ranged-missing-bundle";
    const root = mkdtempSync(join(tmpdir(), "coreagent-ranged-missing-"));
    roots.push(root);
    const paths = profileBundlePaths(root, bundleName);
    mkdirSync(paths.profileDir, { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: { [bundleName]: "^0.1.14" },
      }),
    );
    const patches = [
      {
        id: "ranged-missing-test",
        name: bundleName,
        version: "0.1.14",
        file: "index.js",
        sourceSha256: createHash("sha256").update("before").digest("hex"),
        targetSha256: createHash("sha256").update("after").digest("hex"),
        source: "before",
        target: "after",
      },
    ];

    const result = repairProfileBundleCompatibility(root, undefined, patches);
    expect(result.patched).toEqual([]);
    expect(result.failed).toHaveLength(1);
  });

  it("uses memsearch defaults without spawning its CLI when no global config exists", async () => {
    const patch = PROFILE_COMPATIBILITY_PATCHES.find(
      (candidate) =>
        candidate.id === "memsearch-default-config-fast-path-0.1.14",
    );
    if (patch === undefined) throw new Error("missing memsearch patch");

    const root = mkdtempSync(join(tmpdir(), "coreagent-memsearch-patch-"));
    roots.push(root);
    const paths = profileBundlePaths(root, patch.name);
    const packageDir = join(
      paths.profileDir,
      "node_modules",
      ...patch.name.split("/"),
    );
    mkdirSync(join(packageDir, "lib"), { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: { [patch.name]: `^${patch.version}` },
      }),
    );
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({ name: patch.name, version: patch.version }),
    );

    const source = `import { existsSync } from "node:fs";
import { join } from "node:path";
export const testState = { home: "", calls: [], output: "", fail: false };
function homedir() { return testState.home; }
function execCommandSync(command, args) {
  testState.calls.push({ command, args });
  if (testState.fail) throw new Error("command failed");
  return testState.output;
}
${patch.source}
    const result = execCommandSync(memsearchCmd, ["config", "get", key]);
    return { ok: true, value: result.trim() || null };
  } catch {
    return { ok: false, value: null };
  }
}
export { readMemsearchConfigValue };
`;
    const target = source.replace(patch.source, patch.target);
    expect(target).not.toBe(source);
    const digest = (value: string) =>
      createHash("sha256").update(value).digest("hex");
    const sourcePath = join(packageDir, "index.mjs");
    writeFileSync(sourcePath, source);

    const result = repairProfileBundleCompatibility(root, undefined, [
      {
        ...patch,
        file: "index.mjs",
        sourceSha256: digest(source),
        targetSha256: digest(target),
      },
    ]);
    expect(result).toEqual({ patched: [patch.id], failed: [] });
    expect(readFileSync(sourcePath, "utf8")).toBe(target);

    const module = (await import(pathToFileURL(sourcePath).href)) as {
      testState: {
        home: string;
        calls: Array<{ command: string; args: string[] }>;
        output: string;
        fail: boolean;
      };
      readMemsearchConfigValue: (
        command: string,
        key: string,
      ) => { ok: boolean; value: string | null };
    };
    const home = join(root, "home");
    mkdirSync(home, { recursive: true });
    module.testState.home = home;

    expect(
      module.readMemsearchConfigValue(
        "memsearch",
        "plugins.dsh.summarize.provider",
      ),
    ).toEqual({ ok: true, value: null });
    expect(
      module.readMemsearchConfigValue(
        "memsearch",
        "plugins.dsh.summarize.model",
      ),
    ).toEqual({ ok: true, value: null });
    expect(
      module.readMemsearchConfigValue(
        "memsearch",
        "plugins.dsh.summarize.enabled",
      ),
    ).toEqual({ ok: true, value: "true" });
    expect(
      module.readMemsearchConfigValue("memsearch", "milvus.uri"),
    ).toEqual({ ok: true, value: "~/.memsearch/milvus.db" });
    expect(module.testState.calls).toEqual([]);

    module.testState.output = "  configured  ";
    expect(module.readMemsearchConfigValue("memsearch", "custom.key")).toEqual({
      ok: true,
      value: "configured",
    });
    expect(module.testState.calls).toEqual([
      {
        command: "memsearch",
        args: ["config", "get", "custom.key"],
      },
    ]);

    mkdirSync(join(home, ".memsearch"), { recursive: true });
    writeFileSync(join(home, ".memsearch", "config.toml"), "[plugins.dsh.summarize]\n");
    module.testState.calls = [];
    module.testState.output = "  configured-model  ";
    expect(
      module.readMemsearchConfigValue(
        "memsearch",
        "plugins.dsh.summarize.model",
      ),
    ).toEqual({ ok: true, value: "configured-model" });
    expect(module.testState.calls).toHaveLength(1);

    module.testState.output = "   ";
    expect(
      module.readMemsearchConfigValue(
        "memsearch",
        "plugins.dsh.summarize.enabled",
      ),
    ).toEqual({ ok: true, value: null });
    module.testState.fail = true;
    expect(
      module.readMemsearchConfigValue("memsearch", "plugins.dsh.summarize.model"),
    ).toEqual({ ok: false, value: null });
  });

  it("repairs the pinned WorkBuddy settings client declaration idempotently", () => {
    const bundleName = "dsh-connect-workbuddy";
    const bundleVersion = "5.43.1";
    const root = mkdtempSync(join(tmpdir(), "coreagent-workbuddy-compat-"));
    roots.push(root);
    const paths = profileBundlePaths(root, bundleName);
    const packageDir = join(
      paths.profileDir,
      "node_modules",
      ...bundleName.split("/"),
    );
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: {
          [bundleName]: bundleVersion,
        },
        dsh: {
          profile: {
            bundles: ["@deepseek-ai/dsh-base", bundleName],
          },
        },
      }),
    );
    const manifestWithUnpublishedClient = `${JSON.stringify(
      {
        name: bundleName,
        version: bundleVersion,
        dsh: {
          bundle: { patch: "./cordis.patch.yml" },
          client: {
            inject: [
              "@deepseek-ai/dsh-client-ui-settings",
              "@deepseek-ai/dsh-client-ui-slots",
              "@deepseek-ai/dsh-client-ui-settings-plugins",
              "@deepseek-ai/dsh-client-locale",
            ],
            platform: "web",
          },
        },
      },
      null,
      2,
    )}\n`;
    const packagePath = join(packageDir, "package.json");
    writeFileSync(packagePath, manifestWithUnpublishedClient);

    const sourceSha256 = createHash("sha256")
      .update(manifestWithUnpublishedClient)
      .digest("hex");
    const targetSource = manifestWithUnpublishedClient.replace(
      '        "@deepseek-ai/dsh-client-ui-settings-plugins",\n',
      "",
    );
    const targetSha256 = createHash("sha256")
      .update(targetSource)
      .digest("hex");
    const patches = [
      {
        id: "connect-workbuddy-unpublished-settings-client-test",
        name: bundleName,
        version: bundleVersion,
        file: "package.json",
        sourceSha256,
        targetSha256,
        source:
          '        "@deepseek-ai/dsh-client-ui-settings",\n        "@deepseek-ai/dsh-client-ui-slots",\n        "@deepseek-ai/dsh-client-ui-settings-plugins",\n        "@deepseek-ai/dsh-client-locale"',
        target:
          '        "@deepseek-ai/dsh-client-ui-settings",\n        "@deepseek-ai/dsh-client-ui-slots",\n        "@deepseek-ai/dsh-client-locale"',
      },
    ];

    const first = repairProfileBundleCompatibility(root, undefined, patches);
    expect(first.failed).toEqual([]);
    expect(first.patched).toEqual([
      "connect-workbuddy-unpublished-settings-client-test",
    ]);
    const repairedManifest = JSON.parse(
      readFileSync(packagePath, "utf8"),
    ) as { dsh: { client: { inject: string[] } } };
    expect(repairedManifest.dsh.client.inject).toEqual([
      "@deepseek-ai/dsh-client-ui-settings",
      "@deepseek-ai/dsh-client-ui-slots",
      "@deepseek-ai/dsh-client-locale",
    ]);

    const second = repairProfileBundleCompatibility(root, undefined, patches);
    expect(second.failed).toEqual([]);
    expect(second.patched).toEqual([]);
    const records = JSON.parse(
      readFileSync(
        join(paths.profileDir, ".coreagent", "compatibility-patches.json"),
        "utf8",
      ),
    ) as Record<string, unknown>;
    expect(
      records["connect-workbuddy-unpublished-settings-client-test"],
    ).toBeDefined();
  });

  it("repairs stale WorkBuddy virtual-store peer links idempotently", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-workbuddy-links-"));
    roots.push(root);
    const appRoot = join(root, "app");
    const paths = profileBundlePaths(root, "dsh-connect-workbuddy");
    const virtualRoot = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      "dsh-connect-workbuddy@5.43.1_peerhash",
      "node_modules",
    );
    const vendorRoot = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      "node_modules",
    );
    const writePackage = (packageDir: string, version: string) => {
      mkdirSync(packageDir, { recursive: true });
      writeFileSync(
        join(packageDir, "package.json"),
        JSON.stringify({ name: packageDir, version }),
      );
    };
    for (const peer of [
      "@deepseek-ai/dsh-attachment",
      "@deepseek-ai/dsh-host-webserver",
      "@deepseek-ai/dsh-llm-pi-ai",
      "@deepseek-ai/dsh-settings",
    ]) {
      const expected = versionForPeer(peer);
      writePackage(
        join(appRoot, "node_modules", ".pnpm", "node_modules", ...peer.split("/")),
        expected,
      );
      const stale = join(
        paths.profileDir,
        "node_modules",
        ".pnpm",
        `stale-${peer.split("/").at(-1)}`,
        "node_modules",
        ...peer.split("/"),
      );
      writePackage(stale, "0.1.7-rc.2");
      mkdirSync(join(virtualRoot, ...peer.split("/").slice(0, -1)), {
        recursive: true,
      });
      const virtualLink = join(virtualRoot, ...peer.split("/"));
      symlinkSync(
        relative(dirname(virtualLink), stale),
        virtualLink,
        "dir",
      );
      mkdirSync(join(vendorRoot, ...peer.split("/").slice(0, -1)), {
        recursive: true,
      });
      const vendorLink = join(vendorRoot, ...peer.split("/"));
      symlinkSync(
        relative(dirname(vendorLink), stale),
        vendorLink,
        "dir",
      );
    }

    const first = repairPinnedBundlePeerLinks(appRoot, root);
    expect(first.failed).toEqual([]);
    expect(first.missing).toEqual([]);
    expect(first.repaired).toHaveLength(8);
    for (const peer of [
      "@deepseek-ai/dsh-attachment",
      "@deepseek-ai/dsh-host-webserver",
      "@deepseek-ai/dsh-llm-pi-ai",
      "@deepseek-ai/dsh-settings",
    ]) {
      expect(
        JSON.parse(
          readFileSync(
            join(virtualRoot, ...peer.split("/"), "package.json"),
            "utf8",
          ),
        ).version,
      ).toBe(versionForPeer(peer));
    }

    const second = repairPinnedBundlePeerLinks(appRoot, root);
    expect(second.repaired).toEqual([]);
    expect(second.failed).toEqual([]);
  });

  it("creates missing WorkBuddy virtual-store peer links", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-workbuddy-missing-links-"));
    roots.push(root);
    const appRoot = join(root, "app");
    const paths = profileBundlePaths(root, "dsh-connect-workbuddy");
    const virtualRoot = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      "dsh-connect-workbuddy@5.43.1_peerhash",
      "node_modules",
    );
    const vendorRoot = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      "node_modules",
    );
    const peers = [
      "@deepseek-ai/dsh-attachment",
      "@deepseek-ai/dsh-host-webserver",
      "@deepseek-ai/dsh-llm-pi-ai",
      "@deepseek-ai/dsh-settings",
    ];
    mkdirSync(virtualRoot, { recursive: true });
    mkdirSync(vendorRoot, { recursive: true });
    for (const peer of peers) {
      const packageDir = join(
        appRoot,
        "node_modules",
        ".pnpm",
        "node_modules",
        ...peer.split("/"),
      );
      mkdirSync(packageDir, { recursive: true });
      writeFileSync(
        join(packageDir, "package.json"),
        JSON.stringify({ name: peer, version: versionForPeer(peer) }),
      );
    }

    const first = repairPinnedBundlePeerLinks(appRoot, root);
    expect(first.failed).toEqual([]);
    expect(first.missing).toEqual([]);
    expect(first.repaired).toHaveLength(8);
    for (const peer of peers) {
      for (const linkRoot of [virtualRoot, vendorRoot]) {
        expect(
          JSON.parse(
            readFileSync(join(linkRoot, ...peer.split("/"), "package.json"), "utf8"),
          ).version,
        ).toBe(versionForPeer(peer));
      }
    }

    const second = repairPinnedBundlePeerLinks(appRoot, root);
    expect(second.repaired).toEqual([]);
    expect(second.failed).toEqual([]);
  });

  it("repairs remote-control bridge peer links in every pinned virtual store", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-bridge-peer-links-"));
    roots.push(root);
    const appRoot = join(root, "app");
    const bundleName = "@agents-anywhere/dsh-agent-bridge";
    const bundleVersion =
      "1.2.1";
    const paths = profileBundlePaths(root, bundleName);
    const virtualRoot = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      `${bundleName.replace("/", "+")}@${bundleVersion}_peerhash`,
      "node_modules",
    );
    const vendorRoot = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      "node_modules",
    );
    const peers = [
      "@deepseek-ai/cordis",
      "@deepseek-ai/dsh-client-connection",
      "@deepseek-ai/dsh-home-paths",
      "@deepseek-ai/dsh-mcp-client",
      "@deepseek-ai/dsh-scope",
      "@deepseek-ai/dsh-typert-protocol",
      "@deepseek-ai/schemastery",
    ];
    mkdirSync(virtualRoot, { recursive: true });
    mkdirSync(vendorRoot, { recursive: true });
    for (const peer of peers) {
      const packageDir = join(
        appRoot,
        "node_modules",
        ".pnpm",
        "node_modules",
        ...peer.split("/"),
      );
      mkdirSync(packageDir, { recursive: true });
      writeFileSync(
        join(packageDir, "package.json"),
        JSON.stringify({ name: peer, version: versionForPeer(peer) }),
      );
    }

    const first = repairAllPinnedBundlePeerLinks(appRoot, root);
    expect(first.failed).toEqual([]);
    expect(first.missing).toEqual([]);
    expect(first.repaired).toHaveLength(14);
    for (const peer of peers) {
      for (const linkRoot of [virtualRoot, vendorRoot]) {
        expect(
          JSON.parse(
            readFileSync(
              join(linkRoot, ...peer.split("/"), "package.json"),
              "utf8",
            ),
          ).version,
        ).toBe(versionForPeer(peer));
      }
    }

    const second = repairAllPinnedBundlePeerLinks(appRoot, root);
    expect(second.repaired).toEqual([]);
    expect(second.failed).toEqual([]);
    expect(second.missing).toEqual([]);
  });

  it("repairs Armory peer links in the resident sweep", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-armory-peer-links-"));
    roots.push(root);
    const appRoot = join(root, "app");
    const paths = profileBundlePaths(root, "dsh-armory");
    const virtualRoot = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      "dsh-armory@2.5.21_peerhash",
      "node_modules",
    );
    const vendorRoot = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      "node_modules",
    );
    const peers = [
      "@deepseek-ai/cordis",
      "@deepseek-ai/cordis-plugin-loader",
      "@deepseek-ai/dsh-agent",
      "@deepseek-ai/dsh-agent-loop",
      "@deepseek-ai/dsh-atomic-write",
      "@deepseek-ai/dsh-mcp-client",
      "@deepseek-ai/dsh-scope",
      "@deepseek-ai/dsh-tools",
      "@deepseek-ai/dsh-typert-protocol",
    ];
    const pinnedVersions: Record<string, string> = {
      "@deepseek-ai/cordis": "4.2.1",
      "@deepseek-ai/cordis-plugin-loader": "1.2.1",
    };
    const versionFor = (peer: string) =>
      pinnedVersions[peer] ?? "0.3.0-rc.4";
    mkdirSync(virtualRoot, { recursive: true });
    mkdirSync(vendorRoot, { recursive: true });
    for (const peer of peers) {
      const baselineDir = join(
        appRoot,
        "node_modules",
        ".pnpm",
        "node_modules",
        ...peer.split("/"),
      );
      mkdirSync(baselineDir, { recursive: true });
      writeFileSync(
        join(baselineDir, "package.json"),
        JSON.stringify({ name: peer, version: versionFor(peer) }),
      );
      const staleDir = join(
        paths.profileDir,
        "node_modules",
        ".pnpm",
        `stale-${peer.split("/").at(-1)}`,
        "node_modules",
        ...peer.split("/"),
      );
      mkdirSync(staleDir, { recursive: true });
      writeFileSync(
        join(staleDir, "package.json"),
        JSON.stringify({ name: peer, version: "0.1.7-rc.2" }),
      );
      for (const linkRoot of [virtualRoot, vendorRoot]) {
        mkdirSync(join(linkRoot, ...peer.split("/").slice(0, -1)), {
          recursive: true,
        });
        const linkPath = join(linkRoot, ...peer.split("/"));
        symlinkSync(relative(dirname(linkPath), staleDir), linkPath, "dir");
      }
    }

    const first = repairAllPinnedBundlePeerLinks(appRoot, root);
    expect(first.failed).toEqual([]);
    expect(first.missing).toEqual([]);
    expect(first.repaired).toHaveLength(peers.length * 2);
    for (const peer of peers) {
      for (const linkRoot of [virtualRoot, vendorRoot]) {
        expect(
          JSON.parse(
            readFileSync(
              join(linkRoot, ...peer.split("/"), "package.json"),
              "utf8",
            ),
          ).version,
        ).toBe(versionFor(peer));
      }
    }

    const second = repairAllPinnedBundlePeerLinks(appRoot, root);
    expect(second.repaired).toEqual([]);
    expect(second.failed).toEqual([]);
    expect(second.missing).toEqual([]);
  });

  it("reinstalls peers when the WorkBuddy virtual store drifts", async () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-workbuddy-peer-drift-"));
    roots.push(root);
    const appRoot = join(root, "app");
    const paths = profileBundlePaths(root, "dsh-connect-workbuddy");
    mkdirSync(paths.profileDir, { recursive: true });
    mkdirSync(join(paths.profileDir, "node_modules"), { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: {},
        dsh: { profile: { bundles: [] } },
      }),
    );
    ensureProfilePeerOverrides(paths.profileManifest);
    const pnpmBin = join(
      appRoot,
      "vendor",
      "pnpm",
      "bin",
      process.platform === "win32" ? "pnpm.cmd" : "pnpm",
    );
    mkdirSync(dirname(pnpmBin), { recursive: true });
    writeFileSync(pnpmBin, "");
    const runs: ProfilePnpmRunnerOptions[] = [];
    const options = {
      appRoot,
      coreAgentHome: root,
      pnpmRunner: async (run: ProfilePnpmRunnerOptions) => {
        runs.push(run);
      },
    };

    const first = await syncProfilePeerDependencies(options);
    expect(first.synced).toBe(true);
    expect(runs).toHaveLength(1);

    const stalePeer = join(
      paths.profileDir,
      "node_modules",
      ".pnpm",
      "dsh-connect-workbuddy@5.43.1_peerhash",
      "node_modules",
      "@deepseek-ai",
      "dsh-settings",
    );
    mkdirSync(stalePeer, { recursive: true });
    writeFileSync(
      join(stalePeer, "package.json"),
      JSON.stringify({
        name: "@deepseek-ai/dsh-settings",
        version: "0.1.5-rc.3",
      }),
    );

    const second = await syncProfilePeerDependencies(options);
    expect(second.synced).toBe(true);
    expect(runs).toHaveLength(2);
  });

  it("restores the complete Profile tree when peer relinking fails", async () => {
    const { root, paths } = fixture();
    const appRoot = join(root, "app");
    const pnpmBin = join(
      appRoot,
      "vendor",
      "pnpm",
      "bin",
      process.platform === "win32" ? "pnpm.cmd" : "pnpm",
    );
    mkdirSync(dirname(pnpmBin), { recursive: true });
    writeFileSync(pnpmBin, "");
    const originalManifest = readFileSync(paths.profileManifest, "utf8");
    writeFileSync(
      join(paths.profileDir, "pnpm-lock.yaml"),
      "lockfileVersion: '9.0'\n",
    );
    writeFileSync(
      join(paths.profileDir, "node_modules", ".modules.yaml"),
      "layoutVersion: 5\n",
    );

    await expect(
      syncProfilePeerDependencies({
        appRoot,
        coreAgentHome: root,
        pnpmRunner: async () => {
          throw new Error("simulated relink failure");
        },
      }),
    ).rejects.toThrow("simulated relink failure");

    expect(readFileSync(paths.profileManifest, "utf8")).toBe(originalManifest);
    expect(
      readFileSync(join(paths.profileDir, "pnpm-lock.yaml"), "utf8"),
    ).toBe("lockfileVersion: '9.0'\n");
    expect(
      readFileSync(join(paths.profileDir, "node_modules", ".modules.yaml"), "utf8"),
    ).toBe("layoutVersion: 5\n");
  });

  it("rebuilds a Profile whose node_modules was removed by a failed install", async () => {
    const { root, paths } = fixture();
    rmSync(join(paths.profileDir, "node_modules"), {
      recursive: true,
      force: true,
    });
    const appRoot = join(root, "app");
    const pnpmBin = join(
      appRoot,
      "vendor",
      "pnpm",
      "bin",
      process.platform === "win32" ? "pnpm.cmd" : "pnpm",
    );
    mkdirSync(dirname(pnpmBin), { recursive: true });
    writeFileSync(pnpmBin, "");
    const runs: string[] = [];

    const result = await syncProfilePeerDependencies({
      appRoot,
      coreAgentHome: root,
      pnpmRunner: async (run) => {
        runs.push(run.args[0] ?? "");
      },
    });

    expect(result.synced).toBe(true);
    expect(runs.length).toBeGreaterThan(0);
  });

  it("refuses to patch a changed workspace menu source", () => {
    const workspaceName = "@0imzero/dsh-workspace-menu";
    const workspaceVersion = "2.1.0";
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-compat-"));
    roots.push(root);
    const paths = profileBundlePaths(root, workspaceName);
    const packageDir = join(
      paths.profileDir,
      "node_modules",
      ...workspaceName.split("/"),
    );
    mkdirSync(join(packageDir, "lib"), { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: {
          [workspaceName]: workspaceVersion,
        },
        dsh: { profile: { bundles: [] } },
      }),
    );
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({
        name: workspaceName,
        version: workspaceVersion,
        dsh: { bundle: { patch: "./cordis.patch.yml" } },
      }),
    );
    const sourcePath = join(packageDir, "lib", "index.js");
    writeFileSync(sourcePath, "const changed = true;\n");

    const result = repairProfileBundleCompatibility(root);
    expect(result.patched).toEqual([]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.message).toContain("哈希不匹配");
    expect(readFileSync(sourcePath, "utf8")).toBe("const changed = true;\n");
  });

  it("records resident bundle baselines in an owner-only ledger", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-resident-ledger-"));
    roots.push(root);
    const paths = profileBundlePaths(root, "dsh-connect-workbuddy");
    const packageDir = join(
      paths.profileDir,
      "node_modules",
      "dsh-connect-workbuddy",
    );
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({
        name: "dsh-connect-workbuddy",
        version: "5.43.1",
        dsh: { bundle: { patch: "./cordis.patch.yml" } },
      }),
    );
    const first = recordResidentCompatibility(root);
    expect(first.drift.join("\n")).toContain(
      "@ebony-vinyl/dsh-our-free-model",
    );
    expect(first.drift.join("\n")).toContain("dsh-armory: pinned 2.5.21");
    const ledger = JSON.parse(
      readFileSync(first.path, "utf8"),
    ) as {
      dshVersion: string;
      bundles: Array<{
        name: string;
        version: string;
        installedVersion: string | null;
        compatibilityPatches: string[];
      }>;
    };
    expect(ledger.dshVersion).toBe("0.3.0-rc.4");
    expect(
      ledger.bundles.find((row) => row.name === "dsh-connect-workbuddy"),
    ).toMatchObject({
      version: "5.43.1",
      installedVersion: "5.43.1",
      // 5.43.1 fixed the unpublished client-inject declaration upstream.
      compatibilityPatches: [],
    });
    expect(
      ledger.bundles.find(
        (row) => row.name === "@ebony-vinyl/dsh-our-free-model",
      )?.installedVersion,
    ).toBeNull();
    expect(
      ledger.bundles.find(
        (row) => row.name === "@agents-anywhere/dsh-agent-bridge",
      ),
    ).toMatchObject({
      version: "1.2.1",
      installedVersion: null,
      compatibilityPatches: [],
    });
    expect(
      ledger.bundles.find((row) => row.name === "dsh-armory"),
    ).toMatchObject({
      version: "2.5.21",
      installedVersion: null,
      compatibilityPatches: ["dsh-armory-waiting-authorization-status-2.5.21"],
    });
    const recordedAt = (JSON.parse(readFileSync(first.path, "utf8")) as {
      recordedAt: string;
    }).recordedAt;
    const fixed = new Date(1_700_000_000_000);
    utimesSync(first.path, fixed, fixed);
    const mtimeBefore = statSync(first.path, { bigint: true }).mtimeNs;
    const repeat = recordResidentCompatibility(root);
    expect(repeat.drift.join("\n")).toContain("@ebony-vinyl/dsh-our-free-model");
    expect(
      (JSON.parse(readFileSync(first.path, "utf8")) as { recordedAt: string })
        .recordedAt,
    ).toBe(recordedAt);
    expect(statSync(first.path, { bigint: true }).mtimeNs).toBe(mtimeBefore);

    const second = recordResidentCompatibility(root, "0.2.4-alpha.1");
    expect(second.drift.join("\n")).toContain("0.3.0-rc.4");
    expect(statSync(first.path).mtimeMs).toBeGreaterThan(fixed.getTime());
  });
});

describe("install spec resolution and alternative distribution", () => {
  it("defaults to name@version on the public registry", () => {
    expect(resolveInstallSpec({ name, version })).toEqual({
      spec: `${name}@${version}`,
      sourceType: "npm",
    });
  });

  it("honours a git spec from the market index instead of forcing npm", () => {
    const spec = "git+https://github.com/Anmulzhao/DSH-AGINT.git#651fc94";
    expect(resolveInstallSpec({ name, version, spec })).toEqual({
      spec,
      sourceType: "git",
    });
    expect(
      buildProfileInstallArgs({ name, version, spec }, "/tmp/store")[1],
    ).toBe(spec);
  });

  it("detects a tarball distribution and an explicit source type", () => {
    expect(
      resolveInstallSpec({ name, version, spec: "https://example.test/p.tgz" })
        .sourceType,
    ).toBe("tarball");
    expect(
      resolveInstallSpec({ name, version, spec: `${name}@${version}`, sourceType: "npm" })
        .sourceType,
    ).toBe("npm");
  });
});

describe("pre-install compatibility judgement", () => {
  it("accepts a DSH engine range that covers the pinned baseline", () => {
    expect(
      assessBundleCompatibility({ engines: { dsh: ">=0.1.7-rc.1 <0.4.0-0" } }),
    ).toMatchObject({ compatible: true });
  });

  it("flags a hard conflict when the baseline is outside the engine range", () => {
    const result = assessBundleCompatibility({ engines: { dsh: ">=0.3.0" } });
    expect(result.compatible).toBe(false);
    expect(result.requirement).toBe(">=0.3.0");
  });

  it("never blocks on absent or unparseable engine requirements", () => {
    expect(assessBundleCompatibility(null).compatible).toBe(true);
    expect(assessBundleCompatibility({}).compatible).toBe(true);
    expect(
      assessBundleCompatibility({ engines: { dsh: "not-a-range" } }).compatible,
    ).toBe(true);
  });

  it("builds a conflict message naming both versions", () => {
    const message = compatibilityConflictMessage(name, version, ">=0.3.0");
    expect(message).toContain(name);
    expect(message).toContain(">=0.3.0");
    expect(message).toContain("0.3.0-rc.4");
    expect(message).toContain("已阻止安装");
  });
});

describe("registry preflight", () => {
  it("reports a definite 404 as not-found", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({ status: 404, ok: false })) as unknown as typeof fetch;
    try {
      const result = await preflightRegistryPackage(name, version, "https://registry.npmjs.org");
      expect(result.status).toBe("not-found");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("returns the version manifest when the package is published", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({
        status: 200,
        ok: true,
        json: async () => ({
          versions: { [version]: { name, version, engines: { dsh: ">=0.3.0" } } },
        }),
      })) as unknown as typeof fetch;
    try {
      const result = await preflightRegistryPackage(name, version, "https://registry.npmjs.org");
      expect(result.status).toBe("available");
      expect(result.versionManifest?.engines?.dsh).toBe(">=0.3.0");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("treats a network failure as unreachable, not not-found", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("getaddrinfo ENOTFOUND registry.npmjs.org");
    }) as unknown as typeof fetch;
    try {
      const result = await preflightRegistryPackage(name, version, "https://registry.npmjs.org");
      expect(result.status).toBe("unreachable");
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe("friendly install failure classification", () => {
  it("maps a raw pnpm 404 to a not-published message", () => {
    const raw = new Error(
      "pnpm 安装失败：ERR_PNPM_FETCH_404 GET https://registry.npmjs.org/@agint%2Fhost: Not Found - 404",
    );
    const mapped = friendlyInstallError(raw, { name: "@agint/host", version: "0.13.0" });
    expect(mapped.code).toBe("not-published");
    expect(mapped.message).toContain("未发布到公共 npm");
    expect(mapped.message).not.toContain("ERR_PNPM_FETCH_404");
  });

  it("preserves structured errors and classifies unknown failures", () => {
    const conflict = new BundleInstallError("冲突", "compatibility-conflict");
    expect(friendlyInstallError(conflict, { name, version })).toBe(conflict);
    expect(bundleInstallErrorCode(conflict)).toBe("compatibility-conflict");
    expect(bundleInstallErrorCode(new Error("boom"))).toBe("install-failed");
  });

  it("not-published message points at the repository when provided", () => {
    const message = notPublishedMessage(name, version, "https://github.com/a/b");
    expect(message).toContain("https://github.com/a/b");
    expect(message).toContain("Profile 与 Runtime 不受影响");
  });
});

describe("official DSH connector install", () => {
  it("installs a non-bundle connector as a plain dependency and normalizes the staging version", async () => {
    const connectorName = "@deepseek-ai/dsh-wecom";
    const baseline = "0.3.0-rc.4";
    const root = mkdtempSync(join(tmpdir(), "coreagent-connector-install-"));
    roots.push(root);
    const paths = profileBundlePaths(root, connectorName);
    mkdirSync(join(paths.profileDir, "node_modules"), { recursive: true });
    writeFileSync(
      paths.profileManifest,
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: {},
        dsh: { profile: { bundles: ["@deepseek-ai/dsh-base"] } },
      }),
    );
    const appRoot = join(root, "app");
    mkdirSync(join(appRoot, "vendor", "pnpm", "bin"), { recursive: true });
    writeFileSync(join(appRoot, "vendor", "pnpm", "bin", "pnpm"), "");
    mkdirSync(join(appRoot, "plugins", "coreagent-runtime"), { recursive: true });

    const result = await installProfileBundle({
      appRoot,
      coreAgentHome: root,
      // The connector catalogue can resolve to the bundle-less staging placeholder.
      request: { name: connectorName, version: "0.0.0-stage" },
      registryPreflight: availablePreflight,
      pnpmRunner: async (options) => {
        const packageDir = join(
          options.cwd,
          "node_modules",
          ...connectorName.split("/"),
        );
        mkdirSync(packageDir, { recursive: true });
        // Real baseline connector ships a cordis patch but no dsh.bundle layer.
        writeFileSync(
          join(packageDir, "package.json"),
          JSON.stringify({ name: connectorName, version: baseline }),
        );
        writeFileSync(
          join(options.cwd, "node_modules", ".modules.yaml"),
          "layoutVersion: 5\n",
        );
        writeFileSync(join(options.cwd, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
      },
    });

    expect(result.ok).toBe(true);
    const profile = JSON.parse(readFileSync(paths.profileManifest, "utf8")) as {
      dependencies: Record<string, string>;
      dsh?: { profile?: { bundles?: string[] } };
    };
    // Normalized to the baseline and recorded as a plain dependency, not a bundle layer.
    expect(profile.dependencies[connectorName]).toBe(baseline);
    expect(profile.dsh?.profile?.bundles ?? []).not.toContain(connectorName);
  });
});

describe("installProfileBundle preflight, conflict and rollback", () => {
  function installFixture() {
    const { root, paths } = fixture();
    const appRoot = join(root, "app");
    const pnpmBin = join(
      appRoot,
      "vendor",
      "pnpm",
      "bin",
      process.platform === "win32" ? "pnpm.cmd" : "pnpm",
    );
    mkdirSync(dirname(pnpmBin), { recursive: true });
    writeFileSync(pnpmBin, "");
    mkdirSync(join(appRoot, "plugins", "coreagent-runtime"), { recursive: true });
    return { root, paths, appRoot };
  }

  it("blocks a not-published plugin before pnpm runs and keeps the Profile intact", async () => {
    const { root, paths, appRoot } = installFixture();
    const originalManifest = readFileSync(paths.profileManifest, "utf8");
    const lockfile = join(paths.profileDir, "pnpm-lock.yaml");
    writeFileSync(lockfile, "lockfileVersion: '9.0'\n");
    const originalLockfile = readFileSync(lockfile, "utf8");
    let pnpmCalled = false;

    await expect(
      installProfileBundle({
        appRoot,
        coreAgentHome: root,
        request: { name, version },
        registryPreflight: async () => ({
          status: "not-found" as const,
          versionManifest: null,
          detail: null,
        }),
        pnpmRunner: async () => {
          pnpmCalled = true;
        },
      }),
    ).rejects.toMatchObject({ code: "not-published" });

    expect(pnpmCalled).toBe(false);
    expect(readFileSync(paths.profileManifest, "utf8")).toBe(originalManifest);
    expect(readFileSync(lockfile, "utf8")).toBe(originalLockfile);
  });

  it("blocks a hard compatibility conflict before mutating the Profile", async () => {
    const { root, paths, appRoot } = installFixture();
    const originalManifest = readFileSync(paths.profileManifest, "utf8");
    let pnpmCalled = false;

    await expect(
      installProfileBundle({
        appRoot,
        coreAgentHome: root,
        request: { name, version },
        registryPreflight: async () => ({
          status: "available" as const,
          versionManifest: { name, version, engines: { dsh: ">=0.3.0" } },
          detail: null,
        }),
        pnpmRunner: async () => {
          pnpmCalled = true;
        },
      }),
    ).rejects.toMatchObject({ code: "compatibility-conflict" });

    expect(pnpmCalled).toBe(false);
    expect(readFileSync(paths.profileManifest, "utf8")).toBe(originalManifest);
  });

  it("installs a git-spec plugin without a registry preflight", async () => {
    const { root, paths, appRoot } = installFixture();
    const spec = "git+https://github.com/a/b.git#abc123";
    const calls: string[][] = [];
    const result = await installProfileBundle({
      appRoot,
      coreAgentHome: root,
      request: { name, version, spec, sourceType: "git" },
      registryPreflight: async () => {
        throw new Error("registry preflight must not run for git sources");
      },
      pnpmRunner: async (options) => {
        calls.push(options.args);
      },
    });
    expect(result.ok).toBe(true);
    expect(calls[0]?.[1]).toBe(spec);
    // The alternative distribution spec must survive in the Profile manifest so
    // a later peer re-sync does not 404 on a plain version in the public registry.
    const manifest = JSON.parse(readFileSync(paths.profileManifest, "utf8")) as {
      dependencies: Record<string, string>;
      dsh: { profile: { bundles: string[] } };
    };
    expect(manifest.dependencies[name]).toBe(spec);
    expect(manifest.dsh.profile.bundles).toContain(name);
  });

  it("restores the lockfile when pnpm fails mid-install", async () => {
    const { root, paths, appRoot } = installFixture();
    const lockfile = join(paths.profileDir, "pnpm-lock.yaml");
    writeFileSync(lockfile, "lockfileVersion: '9.0'\n");
    const originalLockfile = readFileSync(lockfile, "utf8");
    const originalManifest = readFileSync(paths.profileManifest, "utf8");

    await expect(
      installProfileBundle({
        appRoot,
        coreAgentHome: root,
        request: { name, version },
        registryPreflight: availablePreflight,
        pnpmRunner: async () => {
          writeFileSync(lockfile, "lockfileVersion: '9.0'\n# partial\n");
          throw new Error("simulated link failure");
        },
      }),
    ).rejects.toThrow("simulated link failure");

    expect(readFileSync(lockfile, "utf8")).toBe(originalLockfile);
    expect(readFileSync(paths.profileManifest, "utf8")).toBe(originalManifest);
  });
});

describe("bundled pnpm store seeding", () => {
  function seedFixture() {
    const root = mkdtempSync(join(tmpdir(), "coreagent-store-seed-"));
    roots.push(root);
    const appRoot = join(root, "app");
    const home = join(root, "home");
    const storeFiles = join(appRoot, "vendor", "pnpm-store", "v3", "files");
    mkdirSync(join(storeFiles, "ab"), { recursive: true });
    mkdirSync(join(storeFiles, "cd"), { recursive: true });
    writeFileSync(join(storeFiles, "ab", "hash-one"), "package-one");
    writeFileSync(join(storeFiles, "cd", "hash-two"), "package-two");
    const metadata = join(
      appRoot,
      "vendor",
      "pnpm-cache",
      "metadata-v1.3",
      "registry.npmjs.org",
    );
    mkdirSync(metadata, { recursive: true });
    writeFileSync(join(metadata, "demo.json"), "{\"versions\":{}}");
    return { appRoot, home, storeFiles };
  }

  it("hardlinks the bundled store and metadata into an empty home", async () => {
    const { appRoot, home, storeFiles } = seedFixture();
    expect(await seedBundledPnpmStore(appRoot, home)).toEqual({
      seeded: true,
      files: 3,
    });
    const seeded = join(coreAgentPnpmStoreDir(home), "files", "ab", "hash-one");
    expect(readFileSync(seeded, "utf8")).toBe("package-one");
    expect(statSync(seeded).ino).toBe(
      statSync(join(storeFiles, "ab", "hash-one")).ino,
    );
    expect(
      readFileSync(
        join(home, "pnpm-home", "cache", "metadata-v1.3", "registry.npmjs.org", "demo.json"),
        "utf8",
      ),
    ).toBe("{\"versions\":{}}");
  });

  it("never touches a user store that already has content", async () => {
    const { appRoot, home } = seedFixture();
    const userStore = coreAgentPnpmStoreDir(home);
    mkdirSync(join(userStore, "files", "ff"), { recursive: true });
    writeFileSync(join(userStore, "files", "ff", "user-plugin"), "user-data");
    const userMetadata = join(
      home,
      "pnpm-home",
      "cache",
      "metadata-v1.3",
      "registry.npmjs.org",
    );
    mkdirSync(userMetadata, { recursive: true });
    writeFileSync(join(userMetadata, "existing.json"), "{}");
    expect(await seedBundledPnpmStore(appRoot, home)).toEqual({
      seeded: false,
      files: 0,
    });
    expect(
      readFileSync(join(userStore, "files", "ff", "user-plugin"), "utf8"),
    ).toBe("user-data");
    expect(existsSync(join(userStore, "files", "ab"))).toBe(false);
    expect(existsSync(join(userMetadata, "demo.json"))).toBe(false);
  });

  it("seeds metadata even when the user store already has content", async () => {
    const { appRoot, home } = seedFixture();
    const userStore = coreAgentPnpmStoreDir(home);
    mkdirSync(join(userStore, "files", "ff"), { recursive: true });
    writeFileSync(join(userStore, "files", "ff", "user-plugin"), "user-data");
    expect(await seedBundledPnpmStore(appRoot, home)).toEqual({
      seeded: true,
      files: 1,
    });
    expect(existsSync(join(userStore, "files", "ab"))).toBe(false);
    expect(
      existsSync(
        join(home, "pnpm-home", "cache", "metadata-v1.3", "registry.npmjs.org", "demo.json"),
      ),
    ).toBe(true);
  });

  it("is a no-op when the app ships no bundled store", async () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-store-seed-"));
    roots.push(root);
    const home = join(root, "home");
    expect(await seedBundledPnpmStore(join(root, "app"), home)).toEqual({
      seeded: false,
      files: 0,
    });
    expect(existsSync(coreAgentPnpmStoreDir(home))).toBe(false);
  });

  it("does not reseed on the second launch", async () => {
    const { appRoot, home } = seedFixture();
    expect((await seedBundledPnpmStore(appRoot, home)).seeded).toBe(true);
    expect(await seedBundledPnpmStore(appRoot, home)).toEqual({
      seeded: false,
      files: 0,
    });
  });

  it("falls back to copying when hardlinks are refused", async () => {
    const { appRoot, storeFiles } = seedFixture();
    for (const code of ["EXDEV", "EPERM", "EACCES"]) {
      const home = mkdtempSync(join(tmpdir(), "coreagent-store-seed-copy-"));
      roots.push(home);
      const result = await seedBundledPnpmStore(appRoot, home, () => {
        throw Object.assign(new Error("link refused"), { code });
      });
      expect(result).toEqual({ seeded: true, files: 3 });
      const seeded = join(
        coreAgentPnpmStoreDir(home),
        "files",
        "ab",
        "hash-one",
      );
      expect(readFileSync(seeded, "utf8")).toBe("package-one");
      expect(statSync(seeded).ino).not.toBe(
        statSync(join(storeFiles, "ab", "hash-one")).ino,
      );
    }
  });

  it("tolerates a racing EEXIST but surfaces unexpected link errors", async () => {
    const { appRoot, home } = seedFixture();
    expect(
      await seedBundledPnpmStore(appRoot, home, () => {
        throw Object.assign(new Error("already there"), { code: "EEXIST" });
      }),
    ).toEqual({ seeded: false, files: 0 });
    const freshHome = mkdtempSync(join(tmpdir(), "coreagent-store-seed-eio-"));
    roots.push(freshHome);
    await expect(
      seedBundledPnpmStore(appRoot, freshHome, () => {
        throw Object.assign(new Error("disk on fire"), { code: "EIO" });
      }),
    ).rejects.toThrow("disk on fire");
  });
});
