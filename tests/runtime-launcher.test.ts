import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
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
      expect(PROFILE_PEER_OVERRIDES[packageName]).toBe("0.2.3-alpha.2");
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
          "dsh-bridge-next",
        ),
      ),
    ).toBe(true);
    const manifest = JSON.parse(
      readFileSync(join(profile, "package.json"), "utf8"),
    ) as {
      dependencies: Record<string, string>;
      dsh: { profile: { bundles: string[] } };
    };
    expect(manifest.dependencies["@agents-anywhere/dsh-bridge-next"]).toBe(
      "file:../../../../plugins/dsh-bridge-next",
    );
    expect(manifest.dsh.profile.bundles).toContain(
      "@agents-anywhere/dsh-bridge-next",
    );
    const compatibility = JSON.parse(
      readFileSync(join(profile, "compatibility.json"), "utf8"),
    ) as Record<string, string[]>;
    expect(
      compatibility[
        "@agents-anywhere/dsh-bridge-next@2.2.0-desktop.cb364f42d2f3f.r2afb7d8b"
      ],
    ).toContain("0.2.3-alpha.2");
    expect(
      compatibility["dsh-connect-workbuddy@5.35.2"],
    ).toContain("0.2.3-alpha.2");
    expect(compatibility["dsh-armory@2.5.19"]).toContain("0.2.3-alpha.2");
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
      "dsh-bridge-next",
    );
    for (const target of [runtimeLink, bridgeLink]) {
      rmSync(target, { recursive: true, force: true });
      symlinkSync(
        join(staleRoot, target === runtimeLink ? "coreagent-runtime" : "dsh-bridge-next"),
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
      realpathSync(join(appRoot, "plugins", "dsh-bridge-next")),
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
      "0.2.3-alpha.2";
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
      "@agents-anywhere/dsh-bridge-next",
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
      JSON.stringify({ name: "dsh-connect-workbuddy", version: "5.35.2" }),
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

  it("verifies the pinned DSH extension contracts", () => {
    const compatibility = verifyDshCompatibility(appRoot);
    expect(compatibility.status).toBe("verified");
    expect(compatibility.dshVersion).toBe("0.2.3-alpha.2");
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
          "dsh-bridge-next",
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
});
