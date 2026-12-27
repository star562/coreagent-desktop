import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { describe, expect, it } from "vitest";
import {
  hasNpmOnPath,
  recoverDesktopShellPath,
  setEnvironmentPath,
} from "../apps/desktop/electron/shell-environment.js";

const appRoot = join(import.meta.dirname, "..");

function normalizedWindowsPath(path: string): string {
  return path.replaceAll("/", "\\").toLowerCase();
}

function candidateEnvironment(): NodeJS.ProcessEnv {
  return {
    NODE_HOME: "C:\\node-home",
    NVM_SYMLINK: "C:\\nvm\\current",
    VOLTA_HOME: "C:\\Users\\dev\\AppData\\Local\\Volta",
    LOCALAPPDATA: "C:\\Users\\dev\\AppData\\Local",
    ProgramFiles: "C:\\Program Files",
    "ProgramFiles(x86)": "C:\\Program Files (x86)",
    ProgramW6432: "C:\\Program Files64",
    PATH: "",
  };
}

function windowsNodeCandidates(): string[] {
  const environment = candidateEnvironment();
  return [
    environment.NODE_HOME!,
    environment.NVM_SYMLINK!,
    win32.join(environment.VOLTA_HOME!, "bin"),
    win32.join(environment.LOCALAPPDATA!, "Programs", "nodejs"),
    win32.join(environment.ProgramFiles!, "nodejs"),
    win32.join(environment["ProgramFiles(x86)"]!, "nodejs"),
    win32.join(environment.ProgramW6432!, "nodejs"),
  ];
}

describe("desktop shell environment", () => {
  it("finds a real npm executable on PATH", () => {
    const directory = mkdtempSync(join(tmpdir(), "coreagent-npm-path-"));
    try {
      const name = process.platform === "win32" ? "npm.cmd" : "npm";
      const executable = join(directory, name);
      writeFileSync(executable, process.platform === "win32" ? "@ECHO OFF\r\n" : "#!/bin/sh\n");
      chmodSync(executable, 0o755);
      expect(hasNpmOnPath({ PATH: directory }, process.platform)).toBe(true);
      expect(hasNpmOnPath({ PATH: join(directory, "missing") }, process.platform)).toBe(false);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("does not probe a shell when npm is already available", async () => {
    let captured = 0;
    const result = await recoverDesktopShellPath({
      environment: { PATH: "/custom/bin" },
      platform: "darwin",
      isPackaged: true,
      hasNpm: () => true,
      capture: async () => {
        captured += 1;
        return "/unused";
      },
    });
    expect(result).toEqual({ source: "inherited" });
    expect(captured).toBe(0);
  });

  it("only accepts Windows npm command-file extensions", () => {
    for (const name of ["npm.cmd", "npm.exe", "npm.bat"]) {
      expect(
        hasNpmOnPath(
          { PATH: "C:\\Tools\\node" },
          "win32",
          {
            isCommandFile: (path) => path === win32.join("C:\\Tools\\node", name),
          },
        ),
      ).toBe(true);
    }

    const probed: string[] = [];
    expect(
      hasNpmOnPath(
        { PATH: "C:\\Tools\\node" },
        "win32",
        {
          isCommandFile: (path) => {
            probed.push(path);
            return false;
          },
        },
      ),
    ).toBe(false);
    expect(probed).toEqual([
      "C:\\Tools\\node\\npm.cmd",
      "C:\\Tools\\node\\npm.exe",
      "C:\\Tools\\node\\npm.bat",
    ]);
    expect(probed).not.toContain("C:\\Tools\\node\\npm");
    expect(probed).not.toContain("C:\\Tools\\node\\npm.ps1");
  });

  it("ignores an npm command that lives in an excluded packaged shim", () => {
    const shim = "C:\\Apps\\CoreAgent\\resources\\app\\vendor\\node\\bin";
    expect(
      hasNpmOnPath(
        { PATH: shim },
        "win32",
        {
          excludedDirectories: [shim],
          isCommandFile: () => true,
        },
      ),
    ).toBe(false);
  });

  it("recovers all supported Windows Node locations in priority order", async () => {
    const candidates = windowsNodeCandidates();
    for (let index = 0; index < candidates.length; index += 1) {
      const allowed = new Set(candidates.slice(index));
      const result = await recoverDesktopShellPath({
        environment: candidateEnvironment(),
        platform: "win32",
        isPackaged: true,
        isCommandFile: (path) => {
          const directory =
            path.slice(0, -"\\npm.cmd".length);
          return (
            path.toLowerCase().endsWith("\\npm.cmd") &&
            [...allowed].some(
              (candidate) =>
                normalizedWindowsPath(candidate) ===
                normalizedWindowsPath(directory),
            )
          );
        },
      });
      expect(result).toEqual({
        source: "windows-node",
        path: candidates[index],
      });
    }
  });

  it("skips the packaged npm shim while recovering a Windows Node install", async () => {
    const packaged = "C:\\Apps\\CoreAgent\\resources\\app\\vendor\\node\\bin";
    const systemNode = "C:\\Program Files\\nodejs";
    const result = await recoverDesktopShellPath({
      environment: {
        ...candidateEnvironment(),
        NODE_HOME: packaged,
        ProgramFiles: "C:\\Program Files",
      },
      platform: "win32",
      isPackaged: true,
      excludedNpmDirectories: [packaged],
      isCommandFile: (path) => {
        const normalized = normalizedWindowsPath(path);
        return (
          normalized === normalizedWindowsPath(win32.join(packaged, "npm.cmd")) ||
          normalized === normalizedWindowsPath(win32.join(systemNode, "npm.cmd"))
        );
      },
    });
    expect(result).toEqual({ source: "windows-node", path: systemNode });
  });

  it("normalizes Windows PATH entries while preserving the first spelling", async () => {
    const selected = "C:\\Program Files\\nodejs";
    const inherited = [
      '"C:\\Tools\\bin"',
      "C:\\Windows\\System32",
      "",
      "c:/tools/BIN/",
      '""',
      "",
    ].join(";");
    const result = await recoverDesktopShellPath({
      environment: {
        NODE_HOME: selected,
        Path: inherited,
      },
      platform: "win32",
      isPackaged: true,
      isCommandFile: (path) =>
        normalizedWindowsPath(path) ===
        normalizedWindowsPath(win32.join(selected, "npm.cmd")),
    });
    expect(result).toEqual({
      source: "windows-node",
      path: [
        '"C:\\Tools\\bin"',
        "C:\\Windows\\System32",
        selected,
      ].join(";"),
    });
  });

  it("returns inherited when the selected Windows Node directory is already on PATH", async () => {
    const selected = "C:\\Program Files\\nodejs";
    const result = await recoverDesktopShellPath({
      environment: {
        NODE_HOME: selected,
        Path: "c:/program files/nodejs/",
      },
      platform: "win32",
      isPackaged: true,
      isCommandFile: (path) =>
        normalizedWindowsPath(path) ===
        normalizedWindowsPath(win32.join(selected, "npm.cmd")),
    });
    expect(result).toEqual({ source: "inherited" });
  });

  it("does not recover when a real Windows npm is already on PATH", async () => {
    const result = await recoverDesktopShellPath({
      environment: { PATH: "C:\\HostNode" },
      platform: "win32",
      isPackaged: true,
      isCommandFile: (path) =>
        normalizedWindowsPath(path) === "c:\\hostnode\\npm.cmd",
    });
    expect(result).toEqual({ source: "inherited" });
  });

  it("recovers a Finder-launched PATH from the user's login shell", async () => {
    const directory = mkdtempSync(join(tmpdir(), "coreagent-shell-path-"));
    try {
      const shell = join(directory, "zsh");
      writeFileSync(
        shell,
        [
          "#!/bin/sh",
          'export PATH="/recovered/node/bin:$PATH"',
          'exec /bin/sh -c "$2"',
          "",
        ].join("\n"),
      );
      chmodSync(shell, 0o755);
      const result = await recoverDesktopShellPath({
        environment: {
          HOME: directory,
          PATH: "/usr/bin:/bin",
          SHELL: shell,
        },
        platform: "darwin",
        isPackaged: true,
        shell,
        home: directory,
        timeoutMs: 2_000,
        hasNpm: () => false,
      });
      expect(result).toEqual({
        source: "login-shell",
        shell,
        path: "/recovered/node/bin:/usr/bin:/bin",
      });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("preserves the first PATH key casing and removes duplicate keys", () => {
    const environment: NodeJS.ProcessEnv = {};
    environment.Path = "C:\\Windows";
    environment.PATH = "C:\\Old";
    environment.path = "C:\\Older";
    setEnvironmentPath(environment, "C:\\Program Files\\nodejs;C:\\Windows");
    expect(
      Object.keys(environment).filter((key) => key.toLowerCase() === "path"),
    ).toEqual(["Path"]);
    expect(environment.Path).toBe("C:\\Program Files\\nodejs;C:\\Windows");
    expect(environment.PATH).toBeUndefined();
    expect(environment.path).toBeUndefined();
  });

  it("passes the packaged vendor directory as an excluded npm shim", () => {
    const main = readFileSync(
      join(appRoot, "apps", "desktop", "electron", "main.ts"),
      "utf8",
    );
    expect(main).toContain('appRoot.endsWith(".asar")');
    expect(main).toContain("${appRoot}.unpacked");
    expect(main).toContain("excludedNpmDirectories");
    expect(main).toContain(
      'join(unpackedRoot, "vendor", "node", "bin")',
    );
  });
});
