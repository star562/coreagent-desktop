import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bundleEntryIds,
  configuredProfilePlugins,
  detectPluginRecovery,
  disableProfileBundle,
  extractDuplicateLoaderEntryId,
  extractFailureCause,
  extractPluginFailureReferences,
  extractSlotConflictName,
  installedBundleVersion,
  latestHarnessAttemptLogs,
  prunePatchLayer,
  reenableProfileBundle,
  removeProfileBundle,
  resolveProfileRecoveryPlugins,
} from "../apps/desktop/electron/plugin-recovery.js";

const START = "[supervisor] starting private DSH runtime";

function makeProfile(
  home: string,
  options: {
    bundles: string[];
    dependencies: Record<string, string>;
    plugins?: Record<string, { version?: string; patch?: string; deps?: Record<string, string> }>;
    patchLayer?: string;
  },
): string {
  const profileDir = join(home, "profiles", "coreagent-p0");
  mkdirSync(profileDir, { recursive: true });
  writeFileSync(
    join(profileDir, "package.json"),
    JSON.stringify({
      name: "coreagent-profile",
      private: true,
      dependencies: options.dependencies,
      dsh: { profile: { bundles: options.bundles } },
    }),
  );
  writeFileSync(join(profileDir, "cordis.patch.yml"), options.patchLayer ?? "[]\n");
  for (const [name, spec] of Object.entries(options.plugins ?? {})) {
    const dir = join(profileDir, "node_modules", name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({
        name,
        version: spec.version ?? "1.0.0",
        dependencies: spec.deps ?? {},
        dsh: { bundle: { patch: "cordis.patch.yml" } },
      }),
    );
    writeFileSync(join(dir, "cordis.patch.yml"), spec.patch ?? "[]\n");
  }
  return profileDir;
}

describe("plugin recovery log extraction", () => {
  it("keeps only the latest attempt and drops bridged runtime logs", () => {
    const logs = [
      START,
      "[stderr] old failure",
      START,
      "[stderr] [harness-log] runtime warning",
      "[stderr] duplicate loader entry id: \"dup-entry\"",
    ];
    const attempt = latestHarnessAttemptLogs(logs);
    expect(attempt).toEqual([
      "[stderr] duplicate loader entry id: \"dup-entry\"",
    ]);
  });

  it("extracts plugin references from loader and boot failures", () => {
    const logs = [
      START,
      "[stderr] failed to apply loader entry cordis:include (bad-plugin)",
      "[stderr] cannot resolve profile bundle 'missing-plugin'",
      "[stderr] plugin(s) failed to load: another-plugin",
      "[stderr] Failed to load plugins\nlisted-plugin",
    ];
    const refs = extractPluginFailureReferences(logs);
    expect(refs).toContain("bad-plugin");
    expect(refs).toContain("missing-plugin");
    expect(refs).toContain("another-plugin");
    expect(refs).toContain("listed-plugin");
  });

  it("extracts duplicate loader entry id and slot conflict name", () => {
    const logs = [
      START,
      "[stderr] duplicate loader entry id: 'workbuddy-settings'",
      "[stderr] single slot \"conversation.hero\" already has a registration",
    ];
    expect(extractDuplicateLoaderEntryId(logs)).toBe("workbuddy-settings");
    expect(extractSlotConflictName(logs)).toBe("conversation.hero");
  });

  it("prefers the DSH entry failure cause", () => {
    const logs = [START, "[stderr] DSH entry failed: boom went wrong"];
    expect(extractFailureCause(logs)).toBe("boom went wrong");
  });
});

describe("plugin recovery resolution", () => {
  it("matches a directly configured third-party bundle", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["@deepseek-ai/dsh-base", "bad-plugin"],
        dependencies: { "@deepseek-ai/dsh-base": "0.2.3", "bad-plugin": "1.0.0" },
        plugins: { "bad-plugin": {} },
      });
      const result = await resolveProfileRecoveryPlugins(
        profileDir,
        ["bad-plugin"],
        null,
        null,
      );
      expect(result).toEqual(["bad-plugin"]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("attributes a duplicate loader entry to the bundle that declares it", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["good-plugin", "bad-plugin"],
        dependencies: { "good-plugin": "1.0.0", "bad-plugin": "1.0.0" },
        plugins: {
          "good-plugin": { patch: "- id: good-entry\n" },
          "bad-plugin": { patch: "- id: dup-entry\n" },
        },
      });
      const result = await resolveProfileRecoveryPlugins(
        profileDir,
        [],
        "dup-entry",
        null,
      );
      expect(result).toEqual(["bad-plugin"]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("attributes a slot conflict to the single matching bundle", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["good-plugin", "bad-plugin"],
        dependencies: { "good-plugin": "1.0.0", "bad-plugin": "1.0.0" },
        plugins: {
          "good-plugin": { patch: "[]\n" },
          "bad-plugin": { patch: "- slot: conversation.hero\n" },
        },
      });
      const result = await resolveProfileRecoveryPlugins(
        profileDir,
        [],
        null,
        "conversation.hero",
      );
      expect(result).toEqual(["bad-plugin"]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("attributes an owned sub-package back to its configured root", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["bad-plugin"],
        dependencies: { "bad-plugin": "1.0.0" },
        plugins: { "bad-plugin": { deps: { "bad-plugin-core": "1.0.0" } } },
      });
      const result = await resolveProfileRecoveryPlugins(
        profileDir,
        ["bad-plugin-core"],
        null,
        null,
      );
      expect(result).toEqual(["bad-plugin"]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("never surfaces protected resident bundles", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["dsh-armory", "bad-plugin"],
        dependencies: { "dsh-armory": "2.5.19", "bad-plugin": "1.0.0" },
        plugins: { "dsh-armory": {}, "bad-plugin": {} },
      });
      expect(configuredProfilePlugins(profileDir, ["dsh-armory"])).toEqual([
        "bad-plugin",
      ]);
      const result = await resolveProfileRecoveryPlugins(
        profileDir,
        ["dsh-armory"],
        null,
        null,
        ["dsh-armory"],
      );
      expect(result).toEqual([]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("returns nothing when ownership is ambiguous", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["plugin-a", "plugin-b"],
        dependencies: { "plugin-a": "1.0.0", "plugin-b": "1.0.0" },
        plugins: {
          "plugin-a": { deps: { "shared-core": "1.0.0" } },
          "plugin-b": { deps: { "shared-core": "1.0.0" } },
        },
      });
      const result = await resolveProfileRecoveryPlugins(
        profileDir,
        ["shared-core"],
        null,
        null,
      );
      expect(result).toEqual([]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("polls live logs until evidence appears, then falls back on timeout", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["bad-plugin"],
        dependencies: { "bad-plugin": "1.0.0" },
        plugins: { "bad-plugin": {} },
      });
      let clock = 0;
      let calls = 0;
      const detected = await detectPluginRecovery({
        profileDir,
        logs: [START],
        readLatestLogs: () => {
          calls += 1;
          return calls >= 2
            ? [START, "[stderr] failed to apply loader entry x (bad-plugin)"]
            : [START];
        },
        timeoutMs: 1_000,
        now: () => clock,
        wait: async (ms) => {
          clock += ms;
        },
      });
      expect(detected.plugins).toEqual(["bad-plugin"]);

      clock = 0;
      const fallback = await detectPluginRecovery({
        profileDir,
        logs: [START, "[stderr] some unrelated warning"],
        timeoutMs: 100,
        now: () => clock,
        wait: async (ms) => {
          clock += ms;
        },
      });
      expect(fallback.plugins).toEqual([]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

describe("plugin recovery actions", () => {
  it("disables and re-enables a bundle without touching its dependency", () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["@deepseek-ai/dsh-base", "bad-plugin"],
        dependencies: { "@deepseek-ai/dsh-base": "0.2.3", "bad-plugin": "1.0.0" },
        plugins: { "bad-plugin": {} },
      });
      expect(disableProfileBundle(profileDir, "bad-plugin")).toBe(true);
      let manifest = JSON.parse(readFileSync(join(profileDir, "package.json"), "utf8"));
      expect(manifest.dsh.profile.bundles).toEqual(["@deepseek-ai/dsh-base"]);
      expect(manifest.dependencies["bad-plugin"]).toBe("1.0.0");
      expect(disableProfileBundle(profileDir, "bad-plugin")).toBe(false);

      expect(reenableProfileBundle(profileDir, "bad-plugin")).toBe(true);
      manifest = JSON.parse(readFileSync(join(profileDir, "package.json"), "utf8"));
      expect(manifest.dsh.profile.bundles).toContain("bad-plugin");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("removes a bundle, prunes its patch rows and drops the lockfile", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["bad-plugin", "good-plugin"],
        dependencies: { "bad-plugin": "1.0.0", "good-plugin": "1.0.0" },
        plugins: {
          "bad-plugin": { patch: "- insert:\n    - id: bad-entry\n      name: bad-plugin\n" },
          "good-plugin": {},
        },
        patchLayer:
          "# header\n- id: bad-entry\n  config: {}\n- id: good-entry\n  config: {}\n- insert:\n    - name: bad-plugin\n    - name: good-plugin\n",
      });
      writeFileSync(join(profileDir, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
      const result = await removeProfileBundle(profileDir, "bad-plugin");
      expect(result.removed).toBe(true);
      expect(result.prunedRows).toContain("id: bad-entry");
      expect(result.prunedRows).toContain("insert: bad-plugin");
      const manifest = JSON.parse(readFileSync(join(profileDir, "package.json"), "utf8"));
      expect(manifest.dependencies["bad-plugin"]).toBeUndefined();
      expect(manifest.dsh.profile.bundles).toEqual(["good-plugin"]);
      const patch = readFileSync(join(profileDir, "cordis.patch.yml"), "utf8");
      expect(patch).toContain("good-entry");
      expect(patch).toContain("good-plugin");
      expect(patch).not.toContain("bad-entry");
      expect(patch).toContain("# header");
      expect(existsSync(join(profileDir, "pnpm-lock.yaml"))).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("refuses to remove core or unconfigured packages", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["@deepseek-ai/dsh-base"],
        dependencies: { "@deepseek-ai/dsh-base": "0.2.3" },
      });
      expect((await removeProfileBundle(profileDir, "@deepseek-ai/dsh-base")).removed).toBe(false);
      expect((await removeProfileBundle(profileDir, "not-installed")).removed).toBe(false);
      expect(disableProfileBundle(profileDir, "@deepseek-ai/dsh-base")).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("reads bundle entry ids and installed versions", () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-recovery-"));
    try {
      const profileDir = makeProfile(home, {
        bundles: ["bad-plugin"],
        dependencies: { "bad-plugin": "1.2.3" },
        plugins: {
          "bad-plugin": {
            version: "1.2.3",
            patch: "- insert:\n    - id: entry-one\n    - id: entry-two\n",
          },
        },
      });
      expect(bundleEntryIds("- insert:\n    - id: entry-one\n    - id: entry-two\n")).toEqual([
        "entry-one",
        "entry-two",
      ]);
      expect(installedBundleVersion(profileDir, "bad-plugin")).toBe("1.2.3");
      expect(installedBundleVersion(profileDir, "absent")).toBeNull();
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("prunePatchLayer leaves unrelated rows untouched", () => {
    const text = "- id: keep\n  config: {}\n";
    const result = prunePatchLayer(text, "bad-plugin", ["bad-entry"]);
    expect(result.removed).toEqual([]);
    expect(result.text).toBe(text);
  });
});
