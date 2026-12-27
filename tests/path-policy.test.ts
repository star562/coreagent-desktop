import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertIsolatedHome,
  buildRuntimeChildSearchPath,
  changedProtectedFiles,
  createIsolatedRuntimeEnvironment,
  fingerprintHomes,
  isPathWithin,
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
  });

  it("prefers the host npm and keeps bundled Node only as the final fallback", () => {
    const searchPath = buildRuntimeChildSearchPath({
      basePath: [
        "/Applications/CoreAgent/vendor/node/bin",
        "/opt/homebrew/bin",
        "/usr/bin",
      ].join(":"),
      pnpmBin: "/Applications/CoreAgent/vendor/pnpm/bin",
      bundledNodeBin: "/Applications/CoreAgent/vendor/node/bin",
      platform: "darwin",
    });
    expect(searchPath.split(":")).toEqual([
      "/Applications/CoreAgent/vendor/pnpm/bin",
      "/opt/homebrew/bin",
      "/usr/bin",
      "/Applications/CoreAgent/vendor/node/bin",
    ]);
  });

  it("deduplicates Windows PATH entries case-insensitively", () => {
    const searchPath = buildRuntimeChildSearchPath({
      basePath: [
        '"C:\\Program Files\\nodejs"',
        "",
        "c:/program files/nodejs/",
        '"C:\\Users\\Dev\\bin\\"',
        "C:\\USERS\\DEV\\BIN",
        "C:\\Program Files\\CoreAgent\\vendor\\node\\bin",
        '"c:/program files/coreagent/vendor/node/bin/"',
      ].join(";"),
      pnpmBin: "C:\\Program Files\\CoreAgent\\vendor\\pnpm\\bin",
      bundledNodeBin: "C:\\Program Files\\CoreAgent\\vendor\\node\\bin",
      platform: "win32",
    });
    expect(searchPath.split(";")).toEqual([
      "C:\\Program Files\\CoreAgent\\vendor\\pnpm\\bin",
      '"C:\\Program Files\\nodejs"',
      '"C:\\Users\\Dev\\bin\\"',
      "C:\\Program Files\\CoreAgent\\vendor\\node\\bin",
    ]);
  });

  it("keeps only the trailing bundled Node entry for equivalent Windows paths", () => {
    const searchPath = buildRuntimeChildSearchPath({
      basePath: [
        "C:\\Tools",
        '"c:/coreagent/vendor/node/bin/"',
        "C:\\Windows",
        "c:\\COREAGENT\\VENDOR\\NODE\\BIN\\\\",
      ].join(";"),
      pnpmBin: "C:\\CoreAgent\\vendor\\pnpm\\bin",
      bundledNodeBin: "C:\\CoreAgent\\vendor\\node\\bin",
      platform: "win32",
    });
    const entries = searchPath.split(";");
    expect(entries).toEqual([
      "C:\\CoreAgent\\vendor\\pnpm\\bin",
      "C:\\Tools",
      "C:\\Windows",
      "C:\\CoreAgent\\vendor\\node\\bin",
    ]);
    expect(
      entries.filter((entry) => entry.toLowerCase().includes("vendor\\node\\bin")),
    ).toHaveLength(1);
  });

  it("preserves the first PATH key casing and removes duplicate Windows keys", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-path-env-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const environment = createIsolatedRuntimeEnvironment(paths, {
      Path: "C:\\Windows",
      PATH: "C:\\Old",
      path: "C:\\Older",
    });
    expect(
      Object.keys(environment).filter((key) => key.toLowerCase() === "path"),
    ).toEqual(["Path"]);
    expect(environment.Path).toBe("C:\\Windows");
    expect(environment.PATH).toBeUndefined();
    expect(environment.path).toBeUndefined();
  });

  it("does not inject npm_config variables into the whole Runtime environment", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-npm-env-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const environment = createIsolatedRuntimeEnvironment(paths, {
      PATH: "/usr/bin",
      NORMAL_VALUE: "kept",
    });
    expect(
      Object.keys(environment).filter((key) => key.toLowerCase().startsWith("npm_config_")),
    ).toEqual([]);
    expect(environment.NORMAL_VALUE).toBe("kept");
  });

  it("compares paths with the selected platform rather than the host platform", () => {
    expect(isPathWithin("D:\\Data\\child", "C:\\Data", "win32")).toBe(false);
    expect(isPathWithin("c:/users/dev/child", "C:\\Users\\Dev", "win32")).toBe(true);
    expect(isPathWithin("C:\\Users\\Dev", "c:/users/dev/", "win32")).toBe(true);
    expect(isPathWithin("/srv/app/child", "/srv/app", "posix")).toBe(true);
    expect(isPathWithin("/srv/application", "/srv/app", "posix")).toBe(false);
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
