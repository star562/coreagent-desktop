import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExpertCatalogService } from "../apps/desktop/electron/expert-catalog.js";

const CATALOG = {
  categories: [{ id: "01", name: { zh: "产品设计", en: "Product" } }],
  experts: [
    {
      id: "CamelCaseExpert",
      displayName: { zh: "测试专家", en: "Test Expert" },
      profession: { zh: "产品经理", en: "Product manager" },
      description: { zh: "负责产品方案", en: "Owns product plans" },
      categoryId: "01",
      promptFile: "/plugins/test-expert/agents/test-expert.md",
      avatar: "/avatars/test.png",
      tags: [{ zh: "需求分析" }],
      defaultInitPrompt: { zh: "帮我梳理需求" },
    },
  ],
};

function response(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

const homes: string[] = [];
function makeHome() {
  const home = mkdtempSync(join(tmpdir(), "coreagent-expert-test-"));
  homes.push(home);
  return home;
}

afterEach(() => {
  for (const home of homes.splice(0)) {
    rmSync(home, { recursive: true, force: true });
  }
});

describe("expert catalog", () => {
  it("produces a lowercase preset id so the Runtime accepts it", async () => {
    const home = makeHome();
    const fetcher = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith("expert_center.json")) return response(CATALOG);
      return new Response("# Persona\n\nYou are a product expert.\n", {
        status: 200,
      });
    });
    const catalog = new ExpertCatalogService(home, fetcher);
    const result = await catalog.install("CamelCaseExpert");
    expect(result.ok).toBe(true);
    expect(result.presetId).toMatch(/^coreagent-expert-[a-z0-9-]+$/);
    expect(result.presetId).not.toMatch(/[A-Z]/);
  });

  it("falls back to catalog metadata when the persona file is missing", async () => {
    const home = makeHome();
    const fetcher = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith("expert_center.json")) return response(CATALOG);
      return new Response("missing", { status: 404 });
    });
    const catalog = new ExpertCatalogService(home, fetcher);
    const result = await catalog.install("CamelCaseExpert");
    expect(result.ok).toBe(true);
    expect(result.message).toContain("基础人设");
    const persona = readFileSync(
      join(home, "coreagent", "experts", "CamelCaseExpert", "persona.md"),
      "utf8",
    );
    expect(persona).toContain("产品经理");
    expect(persona).toContain("负责产品方案");
    expect(persona).not.toContain("{{");
  });

  it("reports installed experts without a live status as pending", async () => {
    const home = makeHome();
    const fetcher = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith("expert_center.json")) return response(CATALOG);
      return new Response("# Persona\n\nYou are a product expert.\n", {
        status: 200,
      });
    });
    const catalog = new ExpertCatalogService(home, fetcher);
    await catalog.install("CamelCaseExpert");
    const listed = await catalog.list();
    const entry = listed.entries.find((row) => row.id === "CamelCaseExpert");
    expect(entry?.installed).toBe(true);
    expect(entry?.state).toBe("connecting");
  });

  it("reports ready only after the runtime roster confirms the preset", async () => {
    const home = makeHome();
    const fetcher = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith("expert_center.json")) return response(CATALOG);
      return new Response("# Persona\n\nYou are a product expert.\n", {
        status: 200,
      });
    });
    const catalog = new ExpertCatalogService(home, fetcher);
    const installed = await catalog.install("CamelCaseExpert");
    const statusDir = join(home, "coreagent");
    const heartbeatPath = join(statusDir, "runtime-heartbeat.json");
    const statusPath = join(statusDir, "experts-status.json");
    writeFileSync(
      heartbeatPath,
      JSON.stringify({ pid: 4242, createdAt: new Date().toISOString() }),
    );
    writeFileSync(
      statusPath,
      JSON.stringify({
        updatedAt: new Date().toISOString(),
        pid: 4242,
        experts: {
          CamelCaseExpert: {
            presetId: installed.presetId,
            state: "ready",
            error: null,
            verified: true,
          },
        },
      }),
    );
    const listed = await catalog.list();
    const entry = listed.entries.find((row) => row.id === "CamelCaseExpert");
    expect(entry?.state).toBe("ready");
    expect(entry?.verified).toBe(true);
  });

  it("does not report ready when the roster entry is unverified", async () => {
    const home = makeHome();
    const fetcher = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith("expert_center.json")) return response(CATALOG);
      return new Response("# Persona\n\nYou are a product expert.\n", {
        status: 200,
      });
    });
    const catalog = new ExpertCatalogService(home, fetcher);
    const installed = await catalog.install("CamelCaseExpert");
    const statusDir = join(home, "coreagent");
    writeFileSync(
      join(statusDir, "runtime-heartbeat.json"),
      JSON.stringify({ pid: 4242, createdAt: new Date().toISOString() }),
    );
    writeFileSync(
      join(statusDir, "experts-status.json"),
      JSON.stringify({
        updatedAt: new Date().toISOString(),
        pid: 4242,
        experts: {
          CamelCaseExpert: {
            presetId: installed.presetId,
            state: "ready",
            error: null,
            verified: false,
          },
        },
      }),
    );
    const listed = await catalog.list();
    const entry = listed.entries.find((row) => row.id === "CamelCaseExpert");
    expect(entry?.state).toBe("connecting");
    expect(entry?.verified).toBe(false);
  });

  it("does not trust a stale status report from a previous runtime", async () => {
    const home = makeHome();
    const fetcher = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith("expert_center.json")) return response(CATALOG);
      return new Response("# Persona\n\nYou are a product expert.\n", {
        status: 200,
      });
    });
    const catalog = new ExpertCatalogService(home, fetcher);
    const installed = await catalog.install("CamelCaseExpert");
    const statusDir = join(home, "coreagent");
    writeFileSync(
      join(statusDir, "runtime-heartbeat.json"),
      JSON.stringify({ pid: 5151, createdAt: new Date().toISOString() }),
    );
    writeFileSync(
      join(statusDir, "experts-status.json"),
      JSON.stringify({
        updatedAt: new Date().toISOString(),
        pid: 4242,
        experts: {
          CamelCaseExpert: {
            presetId: installed.presetId,
            state: "ready",
            error: null,
            verified: true,
          },
        },
      }),
    );
    const listed = await catalog.list();
    const entry = listed.entries.find((row) => row.id === "CamelCaseExpert");
    expect(entry?.state).toBe("connecting");
    expect(entry?.verified).toBe(false);
  });
});
