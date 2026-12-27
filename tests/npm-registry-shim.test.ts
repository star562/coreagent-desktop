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
        fetchImpl: async (input, init) => {
          expect(String(input)).toBe(
            "https://registry.example.test/dsh-connect-workbuddy",
          );
          expect(new Headers(init?.headers).get("accept")).toBe(
            "application/json",
          );
          return new Response(JSON.stringify({
            name: "dsh-connect-workbuddy",
            "dist-tags": { latest: "5.43.1" },
            versions: {
              "5.35.1": { name: "dsh-connect-workbuddy", version: "5.35.1" },
              "5.43.1": { name: "dsh-connect-workbuddy", version: "5.43.1" },
            },
            time: {
              "5.35.1": "2026-11-30T00:00:00.000Z",
              "5.43.1": "2026-12-01T00:00:00.000Z",
            },
          }), { headers: { "content-type": "application/json" } });
        },
      },
    );
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      versions: ["5.35.1", "5.43.1"],
      time: {
        "5.35.1": "2026-11-30T00:00:00.000Z",
        "5.43.1": "2026-12-01T00:00:00.000Z",
      },
      "dist-tags": { latest: "5.43.1" },
    });
  });

  it("returns manifest facts for one exact version", async () => {
    const result = await runNpmCompat(
      [
        "view",
        "dsh-connect-workbuddy@5.43.1",
        "name",
        "version",
        "description",
        "engines",
        "peerDependencies",
        "deprecated",
        "dsh",
        "--json",
        "--registry=https://registry.example.test",
      ],
      {
        fetchImpl: async (input, init) => {
          expect(String(input)).toBe(
            "https://registry.example.test/dsh-connect-workbuddy",
          );
          expect(new Headers(init?.headers).get("accept")).toBe(
            "application/json",
          );
          return new Response(JSON.stringify({
            name: "dsh-connect-workbuddy",
            "dist-tags": { latest: "5.43.1" },
            versions: {
              "5.35.1": {
                name: "dsh-connect-workbuddy",
                version: "5.35.1",
                engines: { node: ">=24" },
              },
              "5.43.1": {
                name: "dsh-connect-workbuddy",
                version: "5.43.1",
                description: "WorkBuddy connector",
                engines: { node: ">=24" },
                peerDependencies: { react: "^18.2.0" },
                dsh: { bundle: { patch: "./cordis.patch.yml" } },
              },
            },
            time: {},
          }), { headers: { "content-type": "application/json" } });
        },
      },
    );
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      name: "dsh-connect-workbuddy",
      version: "5.43.1",
      description: "WorkBuddy connector",
      engines: { node: ">=24" },
      peerDependencies: { react: "^18.2.0" },
      dsh: { bundle: { patch: "./cordis.patch.yml" } },
    });
  });

  it("keeps dsh.bundle when the registry serves abbreviated metadata to install-v1 clients", async () => {
    const full = {
      name: "@deepseek-ai/dsh-feishu",
      version: "0.3.0-rc.4",
      description: "Feishu plugin",
      dsh: { bundle: { patch: "./cordis.patch.yml" } },
    };
    const result = await runNpmCompat(
      [
        "view",
        "@deepseek-ai/dsh-feishu@0.3.0-rc.4",
        "name",
        "version",
        "description",
        "dsh",
        "--json",
        "--registry=https://registry.example.test",
      ],
      {
        fetchImpl: async (input, init) => {
          expect(String(input)).toBe(
            "https://registry.example.test/@deepseek-ai%2Fdsh-feishu",
          );
          const accept = new Headers(init?.headers).get("accept") ?? "";
          expect(accept).toBe("application/json");
          const abbreviated = accept.includes(
            "application/vnd.npm.install-v1+json",
          );
          const manifest = abbreviated
            ? { name: full.name, version: full.version }
            : full;
          return new Response(
            JSON.stringify({
              name: full.name,
              "dist-tags": { latest: full.version },
              versions: { [full.version]: manifest },
              time: {},
            }),
            { headers: { "content-type": "application/json" } },
          );
        },
      },
    );
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual(full);
  });

  it("reports network failures with npm error codes so DSH can fall back to another registry", async () => {
    const result = await runNpmCompat(
      [
        "view",
        "@deepseek-ai/dsh-wecom@0.3.0-rc.4",
        "name",
        "version",
        "dsh",
        "--json",
        "--registry=https://registry.example.test",
      ],
      {
        fetchImpl: async () => {
          const error = new TypeError("fetch failed");
          error.cause = Object.assign(
            new Error("connect ECONNRESET 203.0.113.1:443"),
            { code: "ECONNRESET" },
          );
          throw error;
        },
      },
    );
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("npm error code ECONNRESET");
    expect(result.stderr).toContain("connect ECONNRESET");
    expect(JSON.parse(result.stdout).error.code).toBe("ECONNRESET");
  });

  it("maps undici connect timeouts to ETIMEDOUT", async () => {
    const result = await runNpmCompat(
      ["view", "dsh-wecom", "version", "--json"],
      {
        fetchImpl: async () => {
          const error = new TypeError("fetch failed");
          error.cause = Object.assign(new Error("Connect Timeout Error"), {
            code: "UND_ERR_CONNECT_TIMEOUT",
          });
          throw error;
        },
      },
    );
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("npm error code ETIMEDOUT");
    expect(JSON.parse(result.stdout).error.code).toBe("ETIMEDOUT");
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
      {
        timeoutMs: 1_000,
        fetchImpl: async () => {
          throw new TypeError("fetch failed");
        },
      },
    );
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("npm error");
    expect(JSON.parse(result.stdout).error.code).toBe("FETCH_ERROR");
  });
});
