import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertIsolatedHome,
  changedProtectedFiles,
  createIsolatedRuntimeEnvironment,
  fingerprintHomes,
  resolveCoreAgentPaths,
} from "../packages/path-policy/src/index.js";

describe("path policy", () => {
  it("keeps the development home outside existing DSH homes", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-policy-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    expect(() => assertIsolatedHome(paths.root, [join(root, ".dsh")])).not.toThrow();
    expect(() =>
      assertIsolatedHome(join(root, ".dsh", "nested"), [join(root, ".dsh")]),
    ).toThrow(/overlaps/);
  });

  it("keeps packaged data separate from the development home", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-flavor-"));
    const development = resolveCoreAgentPaths({
      env: {},
      userHome: root,
      platform: "darwin",
      flavor: "dev",
    });
    const production = resolveCoreAgentPaths({
      env: {},
      userHome: root,
      platform: "darwin",
      flavor: "production",
    });
    expect(development.root).toContain("CoreAgent-Dev");
    expect(production.root).toContain("Library/Application Support/CoreAgent");
    expect(production.root).not.toBe(development.root);
  });

  it("removes inherited DSH and credential environment values", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-env-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const env = createIsolatedRuntimeEnvironment(paths, {
      PATH: "/usr/bin",
      DSH_HOME: "/Users/example/.dsh",
      DSH_PERMISSION_MODE: "danger-full-access",
      DEEPSEEK_API_KEY: "secret",
      AWS_ACCESS_KEY_ID: "access",
      AWS_SECRET_ACCESS_KEY: "secret-access",
      NORMAL_VALUE: "kept",
      NODE_OPTIONS: "--max-old-space-size=4096",
    });
    expect(env.DSH_HOME).toBe(paths.root);
    expect(env.DSH_PERMISSION_MODE).toBe("workspace-write");
    expect(env.DEEPSEEK_API_KEY).toBeUndefined();
    expect(env.AWS_ACCESS_KEY_ID).toBeUndefined();
    expect(env.AWS_SECRET_ACCESS_KEY).toBeUndefined();
    expect(env.NORMAL_VALUE).toBe("kept");
    expect(env.DSH_TELEMETRY_DISABLED).toBe("1");
    expect(env.CORECONA_WORKSPACE).toBe(paths.workspace);
    expect(env.NODE_OPTIONS).toBe(
      "--max-old-space-size=4096 --dns-result-order=ipv4first",
    );
    expect(env.npm_config_registry).toBe("https://registry.npmmirror.com");
  });

  it("detects a changed protected DSH control file", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-fingerprint-"));
    const dshHome = join(root, ".dsh");
    mkdirSync(join(dshHome, "profiles", "web"), { recursive: true });
    const patch = join(dshHome, "profiles", "web", "cordis.patch.yml");
    writeFileSync(patch, "[]\n");
    const before = fingerprintHomes([dshHome]);
    writeFileSync(patch, "- insert: []\n");
    const after = fingerprintHomes([dshHome]);
    expect(changedProtectedFiles(before, after)).toEqual([patch]);
  });
});
