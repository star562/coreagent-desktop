import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolveCoreAgentPaths } from "../packages/path-policy/src/index.js";
import {
  CORE_AGENT_DSH_BASELINE,
  DEFAULT_FREE_SEARCH_BUNDLE,
  RESIDENT_BUNDLES,
  prepareCoreAgentProfile,
  prepareCoreAgentProfileSettings,
} from "../packages/runtime-supervisor/src/index.js";

// dsh-free-search is the default web_search source. The app guarantees it is
// installed + authorized as a resident bundle; the plugin itself takes over
// web.searchProvider at runtime (id "ddg") and auto-routes / falls back across
// free engines. These tests lock the app-side half of that contract so a future
// change cannot silently drop the free-search default or statically pin a
// provider that would dangle when the plugin is disabled (plugin issue #51).

const roots: string[] = [];

function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

// A self-consistent fake appRoot: the extension-bundle digests are computed from
// the fixture files, so prepareCoreAgentProfile's integrity gate passes without
// depending on the real (actively rebuilt) client bundle.
function makeAppRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "coreagent-free-search-"));
  roots.push(root);
  const bundleRoot = join(root, "plugins", "coreagent-runtime");
  const bridgeRoot = join(root, "plugins", "dsh-agent-bridge");
  mkdirSync(join(bundleRoot, "dist"), { recursive: true });
  mkdirSync(bridgeRoot, { recursive: true });
  mkdirSync(join(root, "compatibility"), { recursive: true });

  const bundleFiles: Record<string, string> = {
    "package.json": JSON.stringify({
      name: "@coreagent/runtime-bundle",
      version: "0.0.0",
    }),
    "cordis.patch.yml": "[]\n",
    "dist/index.js": "export {};\n",
    "dist/client.js": "// fixture client\n",
  };
  for (const [relativePath, content] of Object.entries(bundleFiles)) {
    writeFileSync(join(bundleRoot, relativePath), content);
  }
  writeFileSync(join(bridgeRoot, "cordis.patch.yml"), "[]\n");

  const files = Object.fromEntries(
    Object.keys(bundleFiles).map((relativePath) => [
      relativePath,
      sha256(join(bundleRoot, relativePath)),
    ]),
  );
  const manifest = {
    manifestVersion: 2,
    dshVersion: CORE_AGENT_DSH_BASELINE,
    cordisVersion: "4.2.1",
    cordisPlugins: { "@deepseek-ai/cordis-plugin-loader": "1.2.1" },
    nodeVersion: "24.22.3",
    electronMajor: 39,
    bundles: [
      "@deepseek-ai/dsh-base",
      "@deepseek-ai/dsh-web-app",
      "@coreagent/runtime-bundle",
    ],
    extensionBundle: { name: "@coreagent/runtime-bundle", files },
    patchTargets: ["ui-brand-official"],
    slots: ["main"],
    remoteContracts: [],
    onboarding: {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    },
    testedAt: "2026-12-05",
  };
  writeFileSync(
    join(root, "compatibility", "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  return root;
}

function makePaths(appRoot: string) {
  return resolveCoreAgentPaths({
    env: { CORECONA_HOME: join(appRoot, "coreagent-home") },
    userHome: appRoot,
  });
}

function readJson(path: string): Record<string, any> {
  return JSON.parse(readFileSync(path, "utf8")) as Record<string, any>;
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("free-search default wiring", () => {
  it("installs default bundles before the runtime composes client modules", () => {
    const controller = readFileSync(
      join(import.meta.dirname, "..", "apps", "desktop", "electron", "controller.ts"),
      "utf8",
    );
    const start = controller.indexOf("await this.installDefaultBundles();");
    const boot = controller.indexOf("this.runtime.start({ safeMode: attemptSafeMode })");
    expect(start).toBeGreaterThan(-1);
    expect(boot).toBeGreaterThan(start);
    // No post-boot deferred install may remain: a bundle installed after the
    // runtime boots has no browser client module until the next restart.
    expect(controller).not.toContain("void this.deferOptionalBundles()");
  });

  it("pins dsh-free-search as a resident bundle at the verified DSH baseline", () => {
    expect(DEFAULT_FREE_SEARCH_BUNDLE.name).toBe("dsh-free-search");
    expect(DEFAULT_FREE_SEARCH_BUNDLE.version).toBe("1.4.5");
    expect(DEFAULT_FREE_SEARCH_BUNDLE.runtimeVersion).toBe(
      CORE_AGENT_DSH_BASELINE,
    );
    expect(RESIDENT_BUNDLES.map((bundle) => bundle.name)).toContain(
      "dsh-free-search",
    );
  });

  it("authorizes dsh-free-search for the bundled DSH even before it is installed", () => {
    const appRoot = makeAppRoot();
    const paths = makePaths(appRoot);
    const profileDir = prepareCoreAgentProfile({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const compatibility = readJson(join(profileDir, "compatibility.json"));
    expect(compatibility["dsh-free-search@1.4.5"]).toContain(
      CORE_AGENT_DSH_BASELINE,
    );
  });

  it("enables the installed free-search bundle without statically pinning a search provider", () => {
    const appRoot = makeAppRoot();
    const paths = makePaths(appRoot);
    const profileDir = join(paths.profiles, "coreagent-p0");
    mkdirSync(profileDir, { recursive: true });
    // Simulate the post-install state: the resident dependency is present.
    writeFileSync(
      join(profileDir, "package.json"),
      JSON.stringify({
        name: "coreagent-profile-coreagent-p0",
        private: true,
        dependencies: { "dsh-free-search": "1.4.5" },
        dsh: { profile: { bundles: ["@deepseek-ai/dsh-base"] } },
      }),
    );

    prepareCoreAgentProfile({ appRoot, paths, workspace: paths.workspace });

    const manifest = readJson(join(profileDir, "package.json"));
    expect(manifest.dsh.profile.bundles).toContain("dsh-free-search");
    const compatibility = readJson(join(profileDir, "compatibility.json"));
    expect(compatibility["dsh-free-search@1.4.5"]).toContain(
      CORE_AGENT_DSH_BASELINE,
    );

    // The app must NOT write web.searchProvider itself: the plugin owns the
    // runtime takeover, and a static pin would dangle if it were disabled.
    const patch = readFileSync(join(profileDir, "cordis.patch.yml"), "utf8");
    expect(patch).not.toContain("searchProvider");
    expect(patch).not.toContain("web-search-free");
  });

  it("preserves the plugin's runtime search-provider selection across launches", () => {
    const appRoot = makeAppRoot();
    const paths = makePaths(appRoot);
    const profileDir = join(paths.profiles, "coreagent-p0");
    mkdirSync(profileDir, { recursive: true });
    // The shape the plugin's settings.mutate takeover persists.
    writeFileSync(
      join(profileDir, "cordis.patch.yml"),
      [
        "- id: web",
        '  name: "@deepseek-ai/dsh-web"',
        "  config:",
        "    searchProvider: ddg",
        "    fetchProvider: fs-quality-fetch",
        "",
      ].join("\n"),
    );

    prepareCoreAgentProfileSettings(paths, "coreagent-p0", {
      namespace: "ui-settings-general",
      field: "welcomeNoticeVersion",
      version: "2026-09-28.1",
    });

    const patch = readFileSync(join(profileDir, "cordis.patch.yml"), "utf8");
    expect(patch).toContain("searchProvider: ddg");
    expect(patch).toContain("fetchProvider: fs-quality-fetch");
  });
});
