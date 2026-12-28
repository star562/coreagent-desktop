import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveCoreAgentPaths } from "../packages/path-policy/src/index.js";
import {
  assessDshCompatibility,
  buildRuntimeLaunch,
  compatibilityFailureMessage,
  createExtensionBundleIntegrityVerifier,
  PROFILE_PEER_OVERRIDES,
  parseDshRuntimeReady,
  prepareCoreAgentProfile,
  prepareCoreAgentProfileSettings,
  prepareCoreAgentSettings,
  verifyExtensionBundleIntegrity,
  verifyDshCompatibility,
} from "../packages/runtime-supervisor/src/index.js";

const appRoot = join(import.meta.dirname, "..");

describe("profile peer overrides", () => {
  it("pins every shared DSH internal to the bundled version", async () => {
    const { createRequire } = await import("node:module");
    const requireFromDesktop = createRequire(
      join(appRoot, "apps", "desktop", "package.json"),
    );
    const dshManifest = requireFromDesktop(
      requireFromDesktop.resolve("@deepseek-ai/dsh/package.json"),
    ) as { dependencies?: Record<string, string> };
    const expected = Object.entries(dshManifest.dependencies ?? {}).filter(
      ([packageName]) => packageName.startsWith("@deepseek-ai/"),
    );
    expect(expected.length).toBeGreaterThan(50);
    for (const [packageName, spec] of expected) {
      // DSH itself pins most internals exactly but leaves Cordis peers and
      // Schemastery on ranges; the override must match those resolved values.
      const version = /^[~^]/.test(spec) ? spec.replace(/^[~^]/, "") : spec;
      expect(
        PROFILE_PEER_OVERRIDES[packageName],
        `${packageName} must stay aligned with the bundled DSH`,
      ).toBe(version);
    }
    // Community model plugins import internals that DSH's own manifest does
    // not list. Wide peer ranges otherwise make pnpm install stale copies.
    for (const packageName of [
      "@deepseek-ai/dsh-agent",
      "@deepseek-ai/dsh-agent-loop",
      "@deepseek-ai/dsh-attachment",
      "@deepseek-ai/dsh-brand",
      "@deepseek-ai/dsh-commands",
      "@deepseek-ai/dsh-credentials",
      "@deepseek-ai/dsh-error",
      "@deepseek-ai/dsh-fs",
      "@deepseek-ai/dsh-host-webserver",
      "@deepseek-ai/dsh-llm",
      "@deepseek-ai/dsh-llm-pi-ai",
      "@deepseek-ai/dsh-scope",
      "@deepseek-ai/dsh-session",
      "@deepseek-ai/dsh-session-persistence",
      "@deepseek-ai/dsh-settings",
      "@deepseek-ai/dsh-typert-protocol",
      "@deepseek-ai/dsh-util-crypto",
      "@deepseek-ai/dsh-util-values",
      "@deepseek-ai/dsh-authorization",
      "@deepseek-ai/dsh-tools",
    ]) {
      expect(PROFILE_PEER_OVERRIDES[packageName]).toBe("0.3.0-rc.4");
    }
  });
});

describe("runtime launcher", () => {
  it("uses the project-local DSH entry rather than PATH", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-launch-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const launch = buildRuntimeLaunch({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    expect(launch.binary).toContain(join("vendor", "node"));
    expect(
      launch.binary.endsWith(join("bin", "node")) || launch.binary.endsWith("node.exe"),
    ).toBe(true);
    expect(launch.binaryPath).toContain(
      join("node_modules", "@deepseek-ai", "dsh", "lib", "bin.js"),
    );
    expect(launch.args).toContain("--no-open");
    expect(launch.env.DSH_HOME).toBe(paths.root);
    const entries = launch.env.PATH?.split(delimiter) ?? [];
    expect(entries[0]).toBe(join(appRoot, "vendor", "pnpm", "bin"));
    expect(entries.at(-1)).toBe(join(appRoot, "vendor", "node", "bin"));
    expect(launch.args).not.toContain("--patch");
  });

  it("disables the development HMR servers for production runtimes", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-production-patch-"));
    const paths = resolveCoreAgentPaths({
      flavor: "production",
      env: { CORECONA_HOME: join(root, "CoreAgent") },
      userHome: root,
    });
    const options = {
      appRoot,
      paths,
      workspace: paths.workspace,
    };
    const profile = prepareCoreAgentProfile(options);
    const userPatchPath = join(profile, "cordis.patch.yml");
    writeFileSync(userPatchPath, "- id: locale\n  config:\n    retained: keep\n");
    const userPatchBefore = readFileSync(userPatchPath, "utf8");

    const productionPatchPath = join(
      profile,
      "coreagent-production.patch.yml",
    );
    const productionPatch = readFileSync(productionPatchPath, "utf8");
    expect(productionPatch).toContain("- id: hmr\n  disabled: true");
    expect(productionPatch).toContain("- id: client-hmr\n  disabled: true");

    // Re-preparing the profile must not churn the generated overlay.
    utimesSync(productionPatchPath, new Date(0), new Date(1000));
    prepareCoreAgentProfile(options);
    expect(statSync(productionPatchPath).mtimeMs).toBe(1000);
    expect(readFileSync(userPatchPath, "utf8")).toBe(userPatchBefore);

    const launch = buildRuntimeLaunch(options);
    const patchFlag = launch.args.indexOf("--patch");
    expect(patchFlag).toBeGreaterThan(launch.args.indexOf("--profile"));
    expect(launch.args[patchFlag + 1]).toBe(productionPatchPath);
  });

  it("keeps safe-mode launches free of the production HMR overlay", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-safe-patch-"));
    const paths = resolveCoreAgentPaths({
      flavor: "production",
      env: { CORECONA_HOME: join(root, "CoreAgent") },
      userHome: root,
    });
    const options = {
      appRoot,
      paths,
      workspace: paths.workspace,
    };
    const safeProfile = prepareCoreAgentProfile(options, true);
    expect(
      existsSync(join(safeProfile, "coreagent-production.patch.yml")),
    ).toBe(false);
    const launch = buildRuntimeLaunch(options, 0, "coreagent-safe");
    expect(launch.args).not.toContain("--patch");
  });

  it("materializes an ordered profile with the local CoreAgent and remote-control bundles", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    expect(existsSync(join(profile, "package.json"))).toBe(true);
    expect(existsSync(join(profile, "cordis.patch.yml"))).toBe(true);
    expect(
      existsSync(join(profile, "node_modules", "@coreagent", "runtime-bundle")),
    ).toBe(true);
    expect(
      existsSync(
        join(
          profile,
          "node_modules",
          "@agents-anywhere",
          "dsh-agent-bridge",
        ),
      ),
    ).toBe(true);
    const manifest = JSON.parse(
      readFileSync(join(profile, "package.json"), "utf8"),
    ) as {
      dependencies: Record<string, string>;
      dsh: { profile: { bundles: string[] } };
    };
    expect(manifest.dependencies["@agents-anywhere/dsh-agent-bridge"]).toBe(
      "file:../../../../plugins/dsh-agent-bridge",
    );
    expect(manifest.dsh.profile.bundles).toContain(
      "@agents-anywhere/dsh-agent-bridge",
    );
    const compatibility = JSON.parse(
      readFileSync(join(profile, "compatibility.json"), "utf8"),
    ) as Record<string, string[]>;
    expect(
      compatibility[
        "@agents-anywhere/dsh-agent-bridge@1.2.1"
      ],
    ).toContain("0.3.0-rc.4");
    expect(
      compatibility["dsh-connect-workbuddy@5.43.1"],
    ).toContain("0.3.0-rc.4");
    expect(compatibility["dsh-armory@2.5.21"]).toContain("0.3.0-rc.4");
  });

  it("preserves the user profile patch when refreshing the managed profile", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-preserve-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const patchPath = join(profile, "cordis.patch.yml");
    const patch = [
      "# retained user configuration",
      "- id: llm-deepseek",
      "  config:",
      "    models:",
      "      - id: coreagent-test",
      "        name: CoreAgent Test",
      "",
    ].join("\n");
    writeFileSync(patchPath, patch, { mode: 0o600 });

    prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    expect(readFileSync(patchPath, "utf8")).toBe(patch);
  });

  it("replaces stale packaged bundle links with links to the running app", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-link-repair-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const staleRoot = join(root, "stale-app", "plugins");
    mkdirSync(staleRoot, { recursive: true });
    const runtimeLink = join(
      profile,
      "node_modules",
      "@coreagent",
      "runtime-bundle",
    );
    const bridgeLink = join(
      profile,
      "node_modules",
      "@agents-anywhere",
      "dsh-agent-bridge",
    );
    for (const target of [runtimeLink, bridgeLink]) {
      rmSync(target, { recursive: true, force: true });
      symlinkSync(
        join(staleRoot, target === runtimeLink ? "coreagent-runtime" : "dsh-agent-bridge"),
        target,
        "dir",
      );
    }

    prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });

    expect(realpathSync(runtimeLink)).toBe(
      realpathSync(join(appRoot, "plugins", "coreagent-runtime")),
    );
    expect(realpathSync(bridgeLink)).toBe(
      realpathSync(join(appRoot, "plugins", "dsh-agent-bridge")),
    );
  });

  it("preserves installed plugin dependencies and bundle selection", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-plugins-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const manifestPath = join(profile, "package.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      description?: string;
      dependencies: Record<string, string>;
      dsh: { profile: { bundles: string[]; retained?: string } };
    };
    manifest.description = "retained profile metadata";
    manifest.dependencies["dsh-demo-plugin"] = "1.2.3";
    manifest.dependencies["@deepseek-ai/dsh-experimental-plugin-market-bundle"] =
      "0.3.0-rc.4";
    manifest.dsh.profile.bundles.push("dsh-demo-plugin");
    manifest.dsh.profile.retained = "keep-me";
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });

    const refreshed = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      description?: string;
      dependencies: Record<string, string>;
      dsh: { profile: { bundles: string[]; retained?: string } };
    };
    expect(refreshed.description).toBe("retained profile metadata");
    expect(refreshed.dependencies["dsh-demo-plugin"]).toBe("1.2.3");
    expect(refreshed.dsh.profile.bundles).toEqual([
      "@deepseek-ai/dsh-base",
      "@deepseek-ai/dsh-web-app",
      "@deepseek-ai/dsh-experimental-plugin-market-bundle",
      "@agents-anywhere/dsh-agent-bridge",
      "@coreagent/runtime-bundle",
      "dsh-demo-plugin",
    ]);
    expect(refreshed.dsh.profile.retained).toBe("keep-me");
  });

  it("seeds DSH 0.2 profile settings without replacing existing entries", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-settings-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const patchPath = join(profile, "cordis.patch.yml");
    const patch = [
      "# retained user configuration",
      "- id: llm-deepseek",
      "  config:",
      "    models:",
      "      - id: coreagent-test",
      "        name: CoreAgent Test",
      "",
    ].join("\n");
    writeFileSync(patchPath, patch, { mode: 0o600 });

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    });
    const first = readFileSync(patchPath, "utf8");
    expect(first).toContain("# retained user configuration");
    expect(first).toContain("id: llm-deepseek");
    expect(first).toContain("id: coreagent-test");
    expect(first).toContain("id: locale");
    expect(first).toContain("preference: zh");
    expect(first).toContain("id: ui-settings-general");
    expect(first).toContain("welcomeNoticeVersion: 2026-09-28.1");
    expect(first).toContain("id: ui-settings-account");
    expect(first).toContain("id: ui-account-notifications");
    expect(first).toContain("id: ui-settings-models");
    expect(first).toContain("credentialOnboarding: false");

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    });
    expect(readFileSync(patchPath, "utf8")).toBe(first);
  });

  it("removes the legacy duplicate WorkBuddy loader row on startup", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-workbuddy-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const patchPath = join(profile, "cordis.patch.yml");
    writeFileSync(
      patchPath,
      [
        "# retained user configuration",
        "- insert:",
        "    - id: mcp-custom",
        "      name: '@deepseek-ai/dsh-mcp-client'",
        "- id: dsh-connect-workbuddy",
        "  name: dsh-connect-workbuddy",
        "",
      ].join("\n"),
      { mode: 0o600 },
    );

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    });

    const patch = readFileSync(patchPath, "utf8");
    // The package's own patch inserts the loader row; the profile must not
    // carry a second one or DSH reports "entry did not activate" and the
    // WorkBuddy settings section never mounts.
    expect(patch).not.toContain("name: dsh-connect-workbuddy");
    expect(patch).toContain("id: mcp-custom");
    expect(patch).toContain("# retained user configuration");
  });

  it("enforces enterprise account policy without replacing model settings", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-profile-policy-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const patchPath = join(profile, "cordis.patch.yml");
    const patch = [
      "# enterprise configuration",
      "- id: llm-deepseek",
      "  config:",
      "    models:",
      "      - id: coreagent-enterprise",
      "        name: Enterprise Model",
      "- id: ui-settings-models",
      "  config:",
      "    credentialOnboarding: true",
      "    retained: keep-me",
      "- id: ui-settings-account",
      "  disabled: false",
      "",
    ].join("\n");
    writeFileSync(patchPath, patch, { mode: 0o600 });

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    });
    const next = readFileSync(patchPath, "utf8");
    expect(next).toContain("# enterprise configuration");
    expect(next).toContain("id: coreagent-enterprise");
    expect(next).toContain("retained: keep-me");
    expect(next).toMatch(/credentialOnboarding: false/);
    expect(next).toMatch(
      /- id: ui-settings-account\n  disabled: true/,
    );
    expect(next).toMatch(
      /- id: ui-account-notifications\n  disabled: true/,
    );
  });

  it("removes the duplicate WorkBuddy loader row from older profiles", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-workbuddy-entry-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const packageDir = join(
      profile,
      "node_modules",
      "dsh-connect-workbuddy",
    );
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({ name: "dsh-connect-workbuddy", version: "5.43.1" }),
    );
    const settings = {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    };
    const patchPath = join(profile, "cordis.patch.yml");
    writeFileSync(
      patchPath,
      [
        "- id: locale",
        "  config:",
        "    preference: zh",
        "- id: dsh-connect-workbuddy",
        "  name: dsh-connect-workbuddy",
      ].join("\n"),
    );
    prepareCoreAgentProfileSettings(paths, "coreagent-p0", settings);
    const next = readFileSync(patchPath, "utf8");
    expect(next).not.toContain("id: dsh-connect-workbuddy");
    // Idempotent: a clean patch is not rewritten on every launch.
    prepareCoreAgentProfileSettings(paths, "coreagent-p0", settings);
    expect(readFileSync(patchPath, "utf8")).toBe(next);
  });

  it("materializes a safe profile without third-party bundles", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-safe-profile-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    }, true);
    const manifest = JSON.parse(
      readFileSync(join(profile, "package.json"), "utf8"),
    ) as { dependencies: Record<string, string>; dsh: { profile: { bundles: string[] } } };
    expect(manifest.dependencies).toEqual({});
    expect(manifest.dsh.profile.bundles).toEqual([
      "@deepseek-ai/dsh-base",
      "@deepseek-ai/dsh-web-app",
    ]);
    expect(
      existsSync(join(profile, "node_modules", "@coreagent", "runtime-bundle")),
    ).toBe(false);
  });

  it("acknowledges the upstream welcome notice without replacing user settings", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-settings-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    mkdirSync(paths.root, { recursive: true });
    const settingsPath = join(paths.root, "settings.yaml");
    writeFileSync(
      settingsPath,
      "# retained\nui-theme:\n  preference: dark\n",
      { mode: 0o600 },
    );
    prepareCoreAgentSettings(paths, {
      namespace: "ui-onboarding",
      field: "welcomeNoticeVersion",
      version: "2026-08-13.1",
    });
    const text = readFileSync(settingsPath, "utf8");
    expect(text).toContain("# retained");
    expect(text).toContain("preference: dark");
    expect(text).toContain("ui-onboarding:");
    expect(text).toContain("welcomeNoticeVersion: 2026-08-13.1");
    expect(text).toContain("locale:");
    expect(text).toContain("preference: zh");
  });

  it("preserves an explicit non-Chinese locale preference", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-settings-locale-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    mkdirSync(paths.root, { recursive: true });
    const settingsPath = join(paths.root, "settings.yaml");
    writeFileSync(
      settingsPath,
      "locale:\n  preference: en\n",
      { mode: 0o600 },
    );
    prepareCoreAgentSettings(paths, {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    });
    const text = readFileSync(settingsPath, "utf8");
    expect(text).toContain("preference: en");
    expect(text).not.toContain("preference: zh");
  });

  it("adds Chinese locale when onboarding is already acknowledged", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-settings-existing-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    mkdirSync(paths.root, { recursive: true });
    const settingsPath = join(paths.root, "settings.yaml");
    writeFileSync(
      settingsPath,
      "ui-settings-general:\n  welcomeNoticeVersion: 2026-09-28.1\n",
      { mode: 0o600 },
    );
    prepareCoreAgentSettings(paths, {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    });
    const text = readFileSync(settingsPath, "utf8");
    expect(text).toContain("locale:");
    expect(text).toContain("preference: zh");
    expect(text).toContain("welcomeNoticeVersion: 2026-09-28.1");
  });

  it("fails closed when settings.yaml is invalid", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-settings-invalid-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    mkdirSync(paths.root, { recursive: true });
    const settingsPath = join(paths.root, "settings.yaml");
    writeFileSync(settingsPath, "ui-theme: [unterminated\n", { mode: 0o600 });
    const before = readFileSync(settingsPath, "utf8");
    expect(() =>
      prepareCoreAgentSettings(paths, {
        namespace: "ui-onboarding",
        field: "welcomeNoticeVersion",
        version: "2026-08-13.1",
      }),
    ).toThrow(/invalid settings\.yaml/i);
    expect(readFileSync(settingsPath, "utf8")).toBe(before);
  });

  it("keeps settings and profile patch mtimes stable when nothing changed", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-idempotent-writes-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    mkdirSync(paths.root, { recursive: true });
    const onboarding = {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    };
    const settingsPath = prepareCoreAgentSettings(paths, onboarding);
    const fixed = new Date(1_700_000_000_000);
    utimesSync(settingsPath, fixed, fixed);
    const settingsMtime = statSync(settingsPath, { bigint: true }).mtimeNs;
    prepareCoreAgentSettings(paths, onboarding);
    expect(statSync(settingsPath, { bigint: true }).mtimeNs).toBe(settingsMtime);

    const patchPath = prepareCoreAgentProfileSettings(
      paths,
      "coreagent-p0",
      onboarding,
    );
    utimesSync(patchPath, fixed, fixed);
    const patchMtime = statSync(patchPath, { bigint: true }).mtimeNs;
    prepareCoreAgentProfileSettings(paths, "coreagent-p0", onboarding);
    expect(statSync(patchPath, { bigint: true }).mtimeNs).toBe(patchMtime);
  });

  it("verifies the pinned DSH extension contracts", () => {
    const compatibility = verifyDshCompatibility(appRoot);
    expect(compatibility.status).toBe("verified");
    expect(compatibility.dshVersion).toBe("0.3.0-rc.4");
    expect(compatibility.checkedContracts).toContain("onboarding-contract");
    expect(compatibility.checkedContracts).toContain("remote-contracts");
    expect(compatibility.checkedContracts).toContain("extension-bundle-integrity");
    expect(compatibility.checkedContracts).toContain("cordis-version");
    expect(compatibility.checkedContracts).toContain("cordis-plugin-versions");
    expect(compatibility.checkedContracts).toContain("node-version");
    expect(compatibility.checkedContracts).toContain("bundle-order");
  });

  it("fails closed when the local extension bundle is changed", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-bundle-integrity-"));
    const bundle = join(root, "plugins", "coreagent-runtime");
    mkdirSync(join(bundle, "dist"), { recursive: true });
    writeFileSync(join(bundle, "package.json"), '{"name":"@coreagent/runtime-bundle"}\n');
    const emptyDigest = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    const contract = {
      name: "@coreagent/runtime-bundle",
      files: { "package.json": emptyDigest },
    };
    expect(verifyExtensionBundleIntegrity(root, contract)).toEqual([
      expect.stringContaining("digest mismatch: package.json"),
    ]);

    writeFileSync(join(bundle, "package.json"), "");
    expect(verifyExtensionBundleIntegrity(root, contract)).toEqual([]);
  });

  it("keeps public extension verification strict across repeated calls", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-bundle-strict-"));
    const bundle = join(root, "plugins", "coreagent-runtime");
    mkdirSync(bundle, { recursive: true });
    const target = join(bundle, "package.json");
    const original = '{"name":"@coreagent/runtime-bundle"}\n';
    writeFileSync(target, original);
    const digest = createHash("sha256").update(original).digest("hex");
    const contract = {
      name: "@coreagent/runtime-bundle",
      files: { "package.json": digest },
    };
    expect(verifyExtensionBundleIntegrity(root, contract)).toEqual([]);
    expect(verifyExtensionBundleIntegrity(root, contract)).toEqual([]);

    const tampered = '{"name":"@coreagent/runtime-bundlX"}\n';
    expect(tampered).toHaveLength(original.length);
    writeFileSync(target, tampered);
    expect(verifyExtensionBundleIntegrity(root, contract)).toEqual([
      expect.stringContaining("digest mismatch: package.json"),
    ]);

    writeFileSync(target, original);
    expect(verifyExtensionBundleIntegrity(root, contract)).toEqual([]);
  });

  it("reuses metadata fingerprints only inside a lifecycle verifier", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-bundle-lifecycle-"));
    const bundle = join(root, "plugins", "coreagent-runtime");
    mkdirSync(bundle, { recursive: true });
    const target = join(bundle, "package.json");
    const original = '{"name":"@coreagent/runtime-bundle"}\n';
    writeFileSync(target, original);
    const digest = createHash("sha256").update(original).digest("hex");
    const contract = {
      name: "@coreagent/runtime-bundle",
      files: { "package.json": digest },
    };
    const verifier = createExtensionBundleIntegrityVerifier();

    // First pass hashes and caches; the second pass trusts matching metadata.
    expect(verifier.verify(root, contract)).toEqual([]);
    expect(verifier.verify(root, contract)).toEqual([]);

    // Metadata changes fall back to a full hash and refresh the cache.
    utimesSync(target, new Date(1_700_000_000_000), new Date(1_700_000_000_000));
    expect(verifier.verify(root, contract)).toEqual([]);

    // Failures are never cached: restoring the file recovers immediately.
    const tampered = '{"name":"@coreagent/runtime-bundlX"}\n';
    expect(tampered).toHaveLength(original.length);
    writeFileSync(target, tampered);
    expect(verifier.verify(root, contract)).toEqual([
      expect.stringContaining("digest mismatch: package.json"),
    ]);
    writeFileSync(target, original);
    expect(verifier.verify(root, contract)).toEqual([]);

    // Symlink replacement fails closed even when the linked bytes match.
    const replacement = join(bundle, "replacement.json");
    writeFileSync(replacement, original);
    rmSync(target);
    symlinkSync(replacement, target);
    expect(verifier.verify(root, contract)).toEqual([
      expect.stringContaining("not a regular file: package.json"),
    ]);

    // reset() drops cached fingerprints and performs a fresh verification.
    rmSync(target);
    writeFileSync(target, original);
    verifier.reset();
    expect(verifier.verify(root, contract)).toEqual([]);

    // Deletion also falls back to a full pass and reports the missing file.
    rmSync(target);
    expect(verifier.verify(root, contract)).toEqual([
      expect.stringContaining("missing: package.json"),
    ]);
  });

  it("reports incompatible contracts without blocking safe-mode profile creation", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-incompatible-"));
    mkdirSync(join(root, "compatibility"), { recursive: true });
    mkdirSync(join(root, "plugins", "coreagent-runtime"), { recursive: true });
    writeFileSync(
      join(root, "compatibility", "manifest.json"),
      `${JSON.stringify({
        manifestVersion: 1,
        dshVersion: "0.0.0-incompatible",
        cordisVersion: "0.0.0-incompatible",
        cordisPlugins: {
          "@deepseek-ai/cordis-plugin-loader": "0.0.0-incompatible",
        },
        nodeVersion: "24.22.3",
        electronMajor: 39,
        bundles: [
          "@deepseek-ai/dsh-base",
          "@deepseek-ai/dsh-web-app",
          "@deepseek-ai/dsh-experimental-plugin-market-bundle",
          "@coreagent/runtime-bundle",
        ],
        extensionBundle: {
          name: "@coreagent/runtime-bundle",
          files: {
            "package.json": "0".repeat(64),
          },
        },
        patchTargets: ["ui-brand-official"],
        slots: [
          "sidebar.brand.mark",
          "sidebar.brand.name",
          "conversation.hero.brand.mark",
        ],
        remoteContracts: [],
        onboarding: {
          namespace: "ui-onboarding",
          field: "welcomeNoticeVersion",
          version: "2026-08-13.1",
        },
        testedAt: "2026-11-27",
      })}\n`,
    );
    writeFileSync(
      join(root, "plugins", "coreagent-runtime", "package.json"),
      `${JSON.stringify({
        name: "@coreagent/runtime-bundle",
        engines: { dsh: "0.0.0-incompatible" },
      })}\n`,
    );

    const assessment = assessDshCompatibility(root);
    expect(assessment.compatibility.status).toBe("incompatible");
    expect(assessment.failures.join("\n")).toContain("DSH: expected 0.0.0-incompatible");
    expect(assessment.failures.join("\n")).toContain("Cordis: expected 0.0.0-incompatible");
    expect(compatibilityFailureMessage(assessment.failures)).toContain("安全模式");
    expect(() => verifyDshCompatibility(root)).toThrow(/安全模式/);

    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const safeProfile = prepareCoreAgentProfile({
      appRoot: root,
      paths,
      workspace: paths.workspace,
    }, true);
    expect(existsSync(safeProfile)).toBe(true);
    expect(
      existsSync(
        join(
          safeProfile,
          "node_modules",
          "@agents-anywhere",
          "dsh-agent-bridge",
        ),
      ),
    ).toBe(false);
  });

  it("keeps the DSH launch URL private while exposing a sanitized origin", () => {
    const token = "a".repeat(43);
    const ready = parseDshRuntimeReady(
      `dsh web: http://127.0.0.1:43123/?token=${token}`,
    );
    expect(ready).toEqual({
      baseUrl: "http://127.0.0.1:43123",
      authenticatedUrl: `http://127.0.0.1:43123/?token=${token}`,
      port: 43123,
    });
    expect(parseDshRuntimeReady("dsh web: http://example.com/?token=bad")).toBeNull();
  });

  it("keeps profile settings aligned when WorkBuddy precedes other rows", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-workbuddy-index-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const patchPath = join(profile, "cordis.patch.yml");
    writeFileSync(
      patchPath,
      [
        "- id: dsh-connect-workbuddy",
        "  name: dsh-connect-workbuddy",
        "- id: locale",
        "  config:",
        "    retainedLocale: keep",
        "- id: ui-settings-models",
        "  config:",
        "    credentialOnboarding: true",
        "    retainedModels: keep",
        "- id: ui-settings-account",
        "  disabled: false",
        "- id: ui-account-notifications",
        "  disabled: false",
        "",
      ].join("\n"),
      { mode: 0o600 },
    );

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    });
    const next = readFileSync(patchPath, "utf8");
    expect(next).not.toContain("dsh-connect-workbuddy");
    expect(next).toContain("retainedLocale: keep");
    expect(next).toContain("preference: zh");
    expect(next).toContain("retainedModels: keep");
    expect(next).toMatch(/credentialOnboarding: false/);
    expect(next).toContain("welcomeNoticeVersion: 2026-09-28.1");
    expect(next).toMatch(/- id: ui-settings-account\n  disabled: true/);
    expect(next).toMatch(/- id: ui-account-notifications\n  disabled: true/);
  });

  it("removes duplicate mcp-client rows for connectors owned by the CoreAgent catalog", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-connector-dedupe-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const patchPath = join(profile, "cordis.patch.yml");
    const coreAgentDir = join(paths.root, "coreagent");
    mkdirSync(coreAgentDir, { recursive: true });
    writeFileSync(
      join(coreAgentDir, "connectors.json"),
      JSON.stringify({
        connectors: [
          { id: "ima-mcp", serverName: "ima-mcp", transport: "streamable-http" },
        ],
      }),
    );
    writeFileSync(
      patchPath,
      [
        "- insert:",
        "    - id: mcp-ima-mcp",
        '      name: "@deepseek-ai/dsh-mcp-client"',
        "      config:",
        "        serverName: ima-mcp",
        "        transport: streamable-http",
        "        url: https://ima.qq.com/mcp",
        "- insert:",
        "    - id: mcp-keep",
        '      name: "@deepseek-ai/dsh-mcp-client"',
        "      config:",
        "        serverName: keep-me",
        "        transport: streamable-http",
        "        url: https://example.com/mcp",
        "",
      ].join("\n"),
      { mode: 0o600 },
    );

    prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const next = readFileSync(patchPath, "utf8");
    expect(next).not.toContain("serverName: ima-mcp");
    expect(next).toContain("serverName: keep-me");
  });

  it("migrates legacy local model fields unless disabled, preserving compaction and staying idempotent", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-legacy-model-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const profile = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const patchPath = join(profile, "cordis.patch.yml");
    writeFileSync(
      patchPath,
      [
        "- id: llm-pi-ai",
        '  name: "@deepseek-ai/dsh-llm-pi-ai"',
        "  config:",
        "    providers:",
        "      local-test:",
        "        baseURL: https://local-test.example.test/v1",
        "        apiKeyEnv: LOCAL_TEST_API_KEY",
        "        api: openai-completions",
        "        models:",
        "          - id: local-model",
        "            name: local-model",
        "            contextWindow: 4096",
        "            maxTokens: 32768",
        "            reasoning: high",
        "            reasoningEfforts:",
        "              low: low",
        "              high: high",
        "            compat:",
        "              supportsReasoning: true",
        "- id: compaction-basic",
        '  name: "@deepseek-ai/dsh-compaction-basic"',
        "  config:",
        "    modelPolicies:",
        "      - provider: local-test",
        "        model: local-model",
        "        headroomTokens: 2048",
        "",
      ].join("\n"),
      { mode: 0o600 },
    );
    const settings = {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    };

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", settings, {
      migrateLegacyModels: false,
    });
    const skipped = readFileSync(patchPath, "utf8");
    expect(skipped).toContain("reasoning: high");
    expect(skipped).toContain("maxTokens: 32768");

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", settings);
    const migrated = readFileSync(patchPath, "utf8");
    expect(migrated).not.toContain("reasoning: high");
    expect(migrated).not.toContain("maxTokens: 32768");
    expect(migrated).toContain("contextWindow: 4096");
    expect(migrated).toContain("reasoningEfforts:");
    expect(migrated).toContain("supportsReasoning: true");
    expect(migrated).toContain("headroomTokens: 2048");

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", settings);
    expect(readFileSync(patchPath, "utf8")).toBe(migrated);
  });
});
