import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PluginCatalogServer } from "../apps/desktop/electron/plugin-catalog-server.js";

const running: PluginCatalogServer[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((server) => server.close()));
});

function fixtureCatalog(plugins: unknown[]): string {
  const root = mkdtempSync(join(tmpdir(), "coreagent-catalog-server-"));
  const catalogPath = join(root, "index.json");
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      name: "dsh-plugin-catalog",
      version: "2026.1214.34946",
    }),
  );
  writeFileSync(
    catalogPath,
    JSON.stringify({
      format: 1,
      title: { en: "Test catalogue", zh: "测试目录" },
      metadata: { categories: {}, labels: {} },
      plugins,
    }),
  );
  return catalogPath;
}

describe("PluginCatalogServer", () => {
  it("serves the bundled catalogue from loopback and reuses one URL", async () => {
    const server = new PluginCatalogServer({
      catalogPath: fixtureCatalog([{ name: "dsh-test-plugin" }]),
    });
    running.push(server);

    const first = await server.start();
    const second = await server.start();
    expect(second.url).toBe(first.url);
    expect(first.url).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/coreagent\/plugin-catalog\/index\.json$/,
    );

    const response = await fetch(first.url);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.json()).resolves.toMatchObject({
      format: 1,
      plugins: [{ name: "dsh-test-plugin" }],
    });
  });

  it("rejects a malformed catalogue before starting a server", async () => {
    const catalogPath = fixtureCatalog([]);
    writeFileSync(catalogPath, JSON.stringify({ format: 2, plugins: [] }));
    const server = new PluginCatalogServer({ catalogPath });
    running.push(server);

    await expect(server.start()).rejects.toThrow("插件目录格式无效");
  });

  it("serves the packaged production catalogue", async () => {
    const server = new PluginCatalogServer();
    running.push(server);

    const handle = await server.start();
    expect(handle.version).toBe("2026.1214.34946");
    const response = await fetch(handle.url);
    const document = (await response.json()) as {
      format: number;
      plugins: unknown[];
    };
    expect(document.format).toBe(1);
    expect(document.plugins.length).toBeGreaterThan(5000);
  });
});
