import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildAgentLaunch } from "../packages/agent-session/src/index.js";
import { resolveCoreAgentPaths } from "../packages/path-policy/src/index.js";
import {
  buildRuntimeLaunch,
  CORE_AGENT_PROFILE_NAME,
} from "../packages/runtime-supervisor/src/index.js";

const appRoot = join(import.meta.dirname, "..");
const read = (...parts: string[]) =>
  readFileSync(join(appRoot, ...parts), "utf8");

describe("windows platform parity", () => {
  it("checks expert and skill directory boundaries with the platform separator", () => {
    const catalog = read("apps", "desktop", "electron", "expert-catalog.ts");
    expect(catalog).toContain("destination.startsWith(`${expertsRoot}${sep}`)");
    expect(catalog).toContain("path.startsWith(`${expertsRoot}${sep}`)");
    expect(catalog).not.toContain("startsWith(`${expertsRoot}/`)");
    const spine = read("plugins", "coreagent-runtime", "src", "index.ts");
    expect(spine).toContain("destination.startsWith(`${root}${sep}`)");
    expect(spine).toContain("folder.startsWith(`${rootReal}${sep}`)");
    expect(spine).not.toContain("startsWith(`${root}/`)");
    expect(spine).not.toContain("startsWith(`${rootReal}/`)");
  });

  it("runs the system-info connector as plain Node instead of a second app", () => {
    const controller = read("apps", "desktop", "electron", "controller.ts");
    expect(controller).toContain('ELECTRON_RUN_AS_NODE: "1"');
  });

  it("keeps Windows system tools reachable and reaps pnpm process trees", () => {
    const installer = read("apps", "desktop", "electron", "profile-installer.ts");
    expect(installer).toContain('join(systemRoot, "System32")');
    expect(installer).toContain('"taskkill.exe"');
    expect(installer).toContain('["/pid", String(child.pid), "/T", "/F"]');
    expect(installer).toContain("chmodSync(realTarget, 0o666)");
  });

  it("uses the Windows bundled pnpm and Node fallback order for both launch paths", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-win-parity-"));
    const keys = [
      "CORECONA_NODE_BINARY",
      "Path",
      "PATH",
      "path",
    ] as const;
    const original = Object.fromEntries(
      keys.map((key) => [key, process.env[key]]),
    ) as Record<(typeof keys)[number], string | undefined>;
    try {
      const nodeDirectory = join(root, "portable-node");
      const nodeBinary = join(nodeDirectory, "node.exe");
      mkdirSync(nodeDirectory, { recursive: true });
      writeFileSync(nodeBinary, "");
      process.env.CORECONA_NODE_BINARY = nodeBinary;
      process.env.Path = "C:\\Windows;C:\\Tools";
      delete process.env.PATH;
      delete process.env.path;

      const paths = resolveCoreAgentPaths({
        env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
        userHome: root,
      });
      const options = {
        appRoot,
        paths,
        workspace: paths.workspace,
      };
      const agentLaunch = buildAgentLaunch(options, "win32");
      const runtimeLaunch = buildRuntimeLaunch(
        options,
        0,
        CORE_AGENT_PROFILE_NAME,
        "win32",
      );

      for (const launch of [agentLaunch, runtimeLaunch]) {
        expect(launch.binary).toBe(nodeBinary);
        const pathKey =
          Object.keys(launch.env).find((key) => key.toLowerCase() === "path") ??
          "PATH";
        const entries = String(launch.env[pathKey]).split(";");
        expect(entries).toEqual([
          join(appRoot, "vendor", "pnpm", "bin"),
          "C:\\Windows",
          "C:\\Tools",
          dirname(nodeBinary),
        ]);
      }
    } finally {
      for (const key of keys) {
        const value = original[key];
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("launches packaged CLI checks with node.exe on Windows hosts", () => {
    const packager = read("scripts", "package_desktop.mjs");
    expect(packager).toContain(
      'join(resourcesApp, "vendor", "pnpm", "bin", "pnpm.cjs")',
    );
    expect(packager).toContain(
      'join(resourcesApp, "vendor", "node", "bin", "npm.mjs")',
    );
    expect(packager).not.toMatch(
      /spawnSync\(\s*(process\.)?platform === "win32" \? "pnpm\.cmd"/u,
    );
    expect(packager).toContain("hostPnpm");
    expect(packager).toContain("./vendor/node/bin/npm.mjs");
  });
});
