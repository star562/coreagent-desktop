import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { installPnpmCommandAliases } from "../scripts/bundle_pnpm_runtime.mjs";
import { stageWindowsNodeModules } from "../scripts/stage_win_node_modules.mjs";

const appRoot = join(import.meta.dirname, "..");

function stagePnpm(): string {
  const root = mkdtempSync(join(tmpdir(), "coreagent-win-aliases-"));
  mkdirSync(join(root, "bin"), { recursive: true });
  for (const command of ["pnpm", "pnpx"]) {
    writeFileSync(join(root, "bin", `${command}.cjs`), "#!/usr/bin/env node\n");
  }
  return root;
}

describe("windows package staging", () => {
  it("writes win32 cmd aliases that launch the staged node.exe", () => {
    const root = stagePnpm();
    installPnpmCommandAliases(root, "win32");
    for (const command of ["pnpm", "pnpx"]) {
      const cmd = readFileSync(join(root, "bin", `${command}.cmd`), "utf8");
      expect(cmd).toContain("%~dp0..\\..\\node\\bin\\node.exe");
      expect(cmd).toContain(`%~dp0${command}.cjs`);
      expect(cmd).toContain("CORECONA_HOME");
      expect(cmd).toContain("npm_config_store_dir");
      expect(cmd).toContain("\r\n");
      expect(
        cmd.endsWith(
          `"%NODE%" "%~dp0${command}.cjs" %*\r\nEXIT /B %ERRORLEVEL%\r\n`,
        ),
      ).toBe(true);
      const lines = cmd.split("\r\n");
      const blockStart = lines.indexOf("IF DEFINED CORECONA_HOME (");
      const blockEnd = lines.indexOf(")", blockStart + 1);
      expect(blockStart).toBeGreaterThan(-1);
      expect(blockEnd).toBeGreaterThan(blockStart);
      const conditionalAssignments = lines
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => /^\s*SET "(?:npm_config_|COREPACK_)/iu.test(line));
      expect(conditionalAssignments.length).toBeGreaterThan(0);
      for (const assignment of conditionalAssignments) {
        expect(assignment.index).toBeGreaterThan(blockStart);
        expect(assignment.index).toBeLessThan(blockEnd);
      }
      expect(existsSync(join(root, "bin", command))).toBe(false);
    }
  });

  it("ships only npm.cmd for Windows and points it at the ESM shim", () => {
    const packager = readFileSync(
      join(appRoot, "scripts", "package_desktop.mjs"),
      "utf8",
    );
    const expectedShim =
      '@ECHO OFF\\r\\n"%~dp0node.exe" "%~dp0npm.mjs" %*\\r\\n';
    expect(packager).toContain(expectedShim);
    expect(packager).toContain("`${npmCommand}.cmd`");
    const branchStart = packager.indexOf(
      'if (targetPlatform === "win32") {',
      packager.indexOf("const npmCommand"),
    );
    const branchEnd = packager.indexOf("} else {", branchStart);
    expect(branchStart).toBeGreaterThan(-1);
    expect(branchEnd).toBeGreaterThan(branchStart);
    const windowsBranch = packager.slice(branchStart, branchEnd);
    expect(windowsBranch).toContain("`${npmCommand}.cmd`");
    expect(windowsBranch).not.toContain("spawnSync(");
    expect(windowsBranch).not.toContain("writeFileSync(npmCommand");
  });

  it("keeps posix aliases as executable copies for the mac target", () => {
    const root = stagePnpm();
    installPnpmCommandAliases(root, "darwin");
    expect(existsSync(join(root, "bin", "pnpm"))).toBe(true);
    expect(existsSync(join(root, "bin", "pnpm.cmd"))).toBe(false);
  });

  it("pins the windows node runtime and the nsis cross-build contract", () => {
    const setup = readFileSync(
      join(appRoot, "scripts", "setup_node_runtime_win.sh"),
      "utf8",
    );
    expect(setup).toContain("node-v${VERSION}-win-x64");
    expect(setup).toContain("24.22.3");
    const packager = readFileSync(
      join(appRoot, "scripts", "package_desktop.mjs"),
      "utf8",
    );
    expect(packager).toContain('target !== "mac" && target !== "win"');
    expect(packager).toContain('"nsis"');
    expect(packager).toContain("win-unpacked");
    expect(packager).toContain("node.exe");
    expect(packager).toContain('"--win"');
    expect(packager).toContain('"CoreAgent.ico"');
    expect(packager).toContain(
      "Both installers ship from the same checksum file",
    );
    expect(packager).not.toContain(
      'writeFileSync(checksumFile, `${digest}  ${archiveName}\\n`);',
    );
    expect(packager).toContain('"!**/src/**"');
    expect(packager).toContain('"!**/*darwin*"');
    expect(packager).toContain("prunePackagedTree(");
    expect(packager).toContain("augmentTargetOptionals(");
    expect(packager).toContain("collectMissingTargetOptionals(");
    expect(packager).toContain("node-addon-require-builtin-win32-x64-msvc");
    expect(packager).toContain("@deepseek-ai/dsh-cua-windows");
    expect(packager).toContain("dsh-cua-macos");
    expect(packager).toContain("installer.nsh");
    const nsh = readFileSync(
      join(appRoot, "apps", "desktop", "build", "installer.nsh"),
      "utf8",
    );
    expect(nsh).toContain("!macro customInit");
    expect(nsh).toContain("!macro customUnInit");
    expect(nsh).toContain("taskkill /F /IM CoreAgent.exe /T");
    expect(nsh).toContain("Stop-Process");
    expect(nsh).toContain("Get-Process");
    expect(nsh).toContain("$INSTDIR");
    const pruneModule = readFileSync(
      join(appRoot, "scripts", "prune_packaged_tree.mjs"),
      "utf8",
    );
    expect(pruneModule).toContain("isRuntimeReferenced(");
    expect(pruneModule).toContain("/\\.(map|tsbuildinfo)$/u");
    expect(pruneModule).toContain(".d.ts files are runtime inputs");
    expect(pruneModule).toContain('entry.name.startsWith("@deepseek-ai+")');
    expect(pruneModule).toContain("PLATFORM_NATIVE_KITS");
    const manifest = JSON.parse(readFileSync(join(appRoot, "package.json"), "utf8"));
    expect(manifest.scripts["package:win"]).toContain("package_desktop.mjs win");
    expect(manifest.scripts["setup:node:win"]).toContain("setup_node_runtime_win.sh");
  });

  it("packs the windows installer only after node_modules is staged and verified", () => {
    const packager = readFileSync(
      join(appRoot, "scripts", "package_desktop.mjs"),
      "utf8",
    );
    // The first cross-build run must emit only the unpacked dir; the NSIS
    // installer is packed afterwards from the dependency-injected dir. Packing
    // NSIS in the first run shipped an app with an empty node_modules.
    const dirRun = packager.indexOf('["--win", "--x64", "--dir"]');
    const stage = packager.indexOf("stageWindowsNodeModules(");
    const verify = packager.indexOf("await verifyPackagedRuntime(");
    const prepackaged = packager.indexOf('"--prepackaged"');
    const installerCopy = packager.indexOf("cpSync(installer, finalArchive)");
    expect(dirRun).toBeGreaterThan(-1);
    expect(stage).toBeGreaterThan(dirRun);
    expect(verify).toBeGreaterThan(stage);
    expect(prepackaged).toBeGreaterThan(verify);
    expect(installerCopy).toBeGreaterThan(prepackaged);
    // macOS hands the signed app bundle straight to DMG creation; no ZIP.
    expect(packager).toContain('run("ditto", [builtAppBundle, macPayloadApp])');
    expect(packager).not.toContain("--sequesterRsrc");
  });
});

function writePackage(dir: string, name: string, version: string, deps: Record<string, string> = {}): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({ name, version, type: "module", dependencies: deps }),
  );
  mkdirSync(join(dir, "dist"), { recursive: true });
  writeFileSync(join(dir, "dist", "index.js"), `export const name = ${JSON.stringify(name)};\n`);
}

function hasSymlink(root: string): boolean {
  for (const child of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, child.name);
    if (child.isSymbolicLink()) return true;
    if (child.isDirectory() && hasSymlink(path)) return true;
  }
  return false;
}

function resolveVersion(fromDir: string, depName: string): string | null {
  let dir = fromDir;
  for (;;) {
    const candidate = join(dir, "node_modules", depName, "package.json");
    if (existsSync(candidate)) {
      return JSON.parse(readFileSync(candidate, "utf8")).version;
    }
    const parent = join(dir, "..");
    if (parent === dir) return null;
    dir = parent;
  }
}

describe("windows node_modules materialization", () => {
  it("re-stages the isolated pnpm symlink farm as a symlink-free hoisted tree", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-win-hoist-"));
    try {
      const production = join(root, "production", "node_modules");
      const store = join(production, ".pnpm");
      const contractsEntry = "@coreagent+contracts@file+packages+contracts";
      const contractsDir = join(store, contractsEntry, "node_modules", "@coreagent", "contracts");
      writePackage(contractsDir, "@coreagent/contracts", "0.1.0-p0", { zod: "^3.25.76" });
      const consumerDir = join(store, "consumer@1.0.0", "node_modules", "consumer");
      writePackage(consumerDir, "consumer", "1.0.0", { zod: "^4.0.0" });
      const zod3 = join(store, "zod@3.25.76", "node_modules", "zod");
      const zod4 = join(store, "zod@4.6.6", "node_modules", "zod");
      writePackage(zod3, "zod", "3.25.76");
      writePackage(zod4, "zod", "4.6.6");
      // pnpm virtual-store dependency links (relative symlinks).
      symlinkSync("../../zod@3.25.76/node_modules/zod", join(store, contractsEntry, "node_modules", "zod"));
      symlinkSync("../../zod@4.6.6/node_modules/zod", join(store, "consumer@1.0.0", "node_modules", "zod"));
      // Top-level project links.
      mkdirSync(join(production, "@coreagent"), { recursive: true });
      symlinkSync(`../.pnpm/${contractsEntry}/node_modules/@coreagent/contracts`, join(production, "@coreagent", "contracts"));
      symlinkSync(".pnpm/consumer@1.0.0/node_modules/consumer", join(production, "consumer"));
      symlinkSync(".pnpm/zod@3.25.76/node_modules/zod", join(production, "zod"));

      const destination = join(root, "win-unpacked", "resources", "app", "node_modules");
      stageWindowsNodeModules(production, destination);

      expect(hasSymlink(destination)).toBe(false);
      const contractsPackage = join(destination, "@coreagent", "contracts");
      expect(existsSync(join(contractsPackage, "package.json"))).toBe(true);
      expect(existsSync(join(contractsPackage, "dist", "index.js"))).toBe(true);
      expect(statSync(join(contractsPackage, "dist", "index.js")).isFile()).toBe(true);
      // The project's direct zod wins the top-level slot; the consumer's
      // conflicting zod is nested so both resolve to their pinned versions.
      expect(resolveVersion(contractsPackage, "zod")).toBe("3.25.76");
      expect(resolveVersion(join(destination, "consumer"), "zod")).toBe("4.6.6");
      expect(existsSync(join(destination, ".pnpm"))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
