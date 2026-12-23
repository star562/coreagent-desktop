import { chmodSync, copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { runNpmCompat } from "../scripts/npm_registry_shim.mjs";

describe("packaged npm compatibility command", () => {
  it("prints the npm version used by the packaged runtime", async () => {
    const result = await runNpmCompat(["--version"]);
    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe("11.19.1");
  });

  it("explains how to configure a real npm instead of claiming install is supported", async () => {
    const result = await runNpmCompat(["install"]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("未检测到本机 npm");
    expect(result.stderr).toContain("安装 Node.js");
    expect(result.stderr).toContain("PATH");
    expect(result.stderr).toContain("which npm");
    expect(result.stderr).toContain("where npm");
  });

  it("works from a path containing spaces without a host PATH", () => {
    const directory = mkdtempSync(join(tmpdir(), "coreagent npm compat "));
    const script = join(directory, "npm.mjs");
    try {
      copyFileSync(
        join(import.meta.dirname, "..", "scripts", "npm_registry_shim.mjs"),
        script,
      );
      copyFileSync(process.execPath, join(directory, "node"));
      chmodSync(join(directory, "node"), 0o755);
      const result = spawnSync(process.execPath, [script, "--version"], {
        encoding: "utf8",
      });
      expect(result.status).toBe(0);
      expect(result.stdout.trim(), result.stderr).toBe("11.19.1");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("returns the version list, publication times and dist-tags", async () => {
    const result = await runNpmCompat(
      [
        "view",
        "dsh-connect-workbuddy",
        "versions",
        "time",
        "dist-tags",
        "--json",
        "--registry=https://registry.example.test",
        "--config.fetch-retries=0",
      ],
      {
        fetchImpl: async (input) => {
          expect(String(input)).toBe(
            "https://registry.example.test/dsh-connect-workbuddy",
          );
          return new Response(JSON.stringify({
            name: "dsh-connect-workbuddy",
            "dist-tags": { latest: "5.35.2" },
            versions: {
              "5.35.1": { name: "dsh-connect-workbuddy", version: "5.35.1" },
              "5.35.2": { name: "dsh-connect-workbuddy", version: "5.35.2" },
            },
            time: {
              "5.35.1": "2026-11-30T00:00:00.000Z",
              "5.35.2": "2026-12-01T00:00:00.000Z",
            },
          }), { headers: { "content-type": "application/json" } });
        },
      },
    );
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      versions: ["5.35.1", "5.35.2"],
      time: {
        "5.35.1": "2026-11-30T00:00:00.000Z",
        "5.35.2": "2026-12-01T00:00:00.000Z",
      },
      "dist-tags": { latest: "5.35.2" },
    });
  });

  it("returns manifest facts for one exact version", async () => {
    const result = await runNpmCompat(
      [
        "view",
        "dsh-connect-workbuddy@5.35.2",
        "name",
        "version",
        "engines",
        "peerDependencies",
        "deprecated",
        "dsh",
        "--json",
        "--registry=https://registry.example.test",
      ],
      {
        fetchImpl: async () =>
          new Response(JSON.stringify({
            name: "dsh-connect-workbuddy",
            "dist-tags": { latest: "5.35.2" },
            versions: {
              "5.35.1": {
                name: "dsh-connect-workbuddy",
                version: "5.35.1",
                engines: { node: ">=24" },
              },
              "5.35.2": {
                name: "dsh-connect-workbuddy",
                version: "5.35.2",
                engines: { node: ">=24" },
                peerDependencies: { react: "^18.2.0" },
                dsh: { bundle: { patch: "./cordis.patch.yml" } },
              },
            },
            time: {},
          }), { headers: { "content-type": "application/json" } }),
      },
    );
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      name: "dsh-connect-workbuddy",
      version: "5.35.2",
      engines: { node: ">=24" },
      peerDependencies: { react: "^18.2.0" },
      dsh: { bundle: { patch: "./cordis.patch.yml" } },
    });
  });

  it("reports an unavailable registry as a command failure", async () => {
    const result = await runNpmCompat(
      [
        "view",
        "dsh-connect-workbuddy",
        "versions",
        "--json",
        "--registry=http://127.0.0.1:1",
      ],
      { timeoutMs: 1_000 },
    );
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("npm error");
    expect(JSON.parse(result.stdout).error.code).toBe("EVIEW");
  });
});
