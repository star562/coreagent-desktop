import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { SkillLibrary } from "../apps/desktop/electron/skill-library.js";
import { SkillMarketService } from "../apps/desktop/electron/skill-market.js";

function temporaryDirectory(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("skill market", () => {
  it("searches SkillHub and normalizes its catalogue", async () => {
    const fetcher = async (input: string | URL): Promise<Response> => {
      const url = new URL(String(input));
      if (url.hostname === "api.skillhub.cn") {
        return jsonResponse({
          code: 0,
          data: {
            skills: [
              {
                name: "ppt-generator-skill",
                slug: "ppt-generator-skill",
                namespace: {
                  handle: "user_3b34947d",
                  canonicalName: "@user_3b34947d/ppt-generator-skill",
                },
                description_zh: "智能 PPT 生成助手",
                iconUrl:
                  "https://cloudcache.tencent-cloud.com/skill-icons/ppt.png",
                downloads: 1_126_672,
                installs: 1_378,
                stars: 394,
              },
            ],
          },
        });
      }
      throw new Error(`Unexpected URL ${url}`);
    };
    const service = new SkillMarketService(
      new SkillLibrary(temporaryDirectory("coreagent-skill-market-home-")),
      fetcher,
    );

    const entries = await service.search({ query: "ppt", source: "all" });

    expect(entries).toHaveLength(1);
    expect(entries.map((entry) => entry.source)).toEqual(["skillhub"]);
    expect(entries[0]).toMatchObject({
      name: "ppt-generator-skill",
      owner: "user_3b34947d",
      slug: "ppt-generator-skill",
      downloads: 1_126_672,
      stars: 394,
      iconUrl: "https://cloudcache.tencent-cloud.com/skill-icons/ppt.png",
    });
  });

  it("loads the SkillHub download ranking without a query", async () => {
    const fetcher = vi.fn(async (input: string | URL): Promise<Response> => {
      const url = new URL(String(input));
      if (url.hostname === "api.skillhub.cn") {
        expect(url.searchParams.get("sortBy")).toBe("downloads");
        return jsonResponse({
          code: 0,
          data: {
            skills: [
              {
                name: "编程大神.Skill",
                slug: "dev-god",
                namespace: {
                  handle: "ake",
                  canonicalName: "@ake/dev-god",
                },
                description_zh: "全栈编程助手",
                downloads: 12_456_167,
                installs: 0,
                stars: 166,
              },
            ],
          },
        });
      }
      throw new Error(`Unexpected URL ${url}`);
    });
    const service = new SkillMarketService(
      new SkillLibrary(temporaryDirectory("coreagent-skill-market-home-")),
      fetcher,
    );

    const entries = await service.search({ query: "", source: "all" });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(entries[0]).toMatchObject({
      name: "编程大神.Skill",
      downloads: 12_456_167,
      stars: 166,
      source: "skillhub",
    });
  });

  it("uses the public skills.sh search endpoint with the typed query", async () => {
    const requested: URL[] = [];
    const fetcher = vi.fn(async (input: string | URL): Promise<Response> => {
      const url = new URL(String(input));
      if (url.hostname === "clawhub.ai") return jsonResponse({ items: [] });
      if (url.hostname === "skills.sh") {
        requested.push(url);
        return jsonResponse({
          data: [
            {
              id: "anthropics/skills/pptx",
              source: "anthropics/skills",
              skillId: "pptx",
              name: "pptx",
              installs: 266_622,
            },
          ],
        });
      }
      throw new Error(`Unexpected URL ${url}`);
    });
    const service = new SkillMarketService(
      new SkillLibrary(temporaryDirectory("coreagent-skill-market-home-")),
      fetcher,
    );

    const entries = await service.search({ query: "pptx", source: "skillsh" });

    expect(requested).toHaveLength(1);
    expect(requested[0]?.pathname).toBe("/api/search");
    expect(requested[0]?.searchParams.get("q")).toBe("pptx");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ name: "pptx", skillId: "pptx" });
  });

  it("reuses the featured skills.sh catalogue for the initial reload", async () => {
    const fetcher = vi.fn(async (input: string | URL): Promise<Response> => {
      const url = new URL(String(input));
      if (url.hostname === "clawhub.ai") return jsonResponse({ items: [] });
      if (url.hostname === "skills.sh") {
        const query = url.searchParams.get("q") ?? "";
        return jsonResponse({
          skills: [
            {
              id: `anthropics/skills/${query}`,
              source: "anthropics/skills",
              skillId: query,
              name: query,
              installs: 1,
            },
          ],
        });
      }
      throw new Error(`Unexpected URL ${url}`);
    });
    const service = new SkillMarketService(
      new SkillLibrary(temporaryDirectory("coreagent-skill-market-home-")),
      fetcher,
    );

    const first = await service.search({ query: "", source: "skillsh" });
    const second = await service.search({ query: "", source: "skillsh" });

    expect(second).toEqual(first);
    expect(
      fetcher.mock.calls.filter(([input]) =>
        String(input).startsWith("https://skills.sh/"),
      ),
    ).toHaveLength(8);
  });

  it("retains the cached catalogue when a featured refresh is rate limited", async () => {
    let available = true;
    const fetcher = vi.fn(async (input: string | URL): Promise<Response> => {
      const url = new URL(String(input));
      if (url.hostname === "clawhub.ai") {
        return jsonResponse({
          items: [
            {
              ownerHandle: "awspace",
              slug: "pdf",
              displayName: "Pdf",
              summary: "PDF toolkit",
              stats: { downloads: 52_901, installs: 1_503, stars: 67 },
            },
          ],
        });
      }
      if (url.hostname === "skills.sh") {
        if (!available) {
          return new Response("rate limited", { status: 429 });
        }
        const query = url.searchParams.get("q") ?? "";
        return jsonResponse({
          skills: [
            {
              id: `anthropics/skills/${query}`,
              source: "anthropics/skills",
              skillId: query,
              name: query,
              installs: 100,
            },
          ],
        });
      }
      throw new Error(`Unexpected URL ${url}`);
    });
    const service = new SkillMarketService(
      new SkillLibrary(temporaryDirectory("coreagent-skill-market-home-")),
      fetcher,
    );

    const first = await service.search({ query: "", source: "skillsh" });
    expect(first.some((entry) => entry.source === "skillsh")).toBe(true);
    available = false;
    const current = Date.now();
    try {
      vi.spyOn(Date, "now").mockReturnValue(current + 6 * 60_000);
      const second = await service.search({ query: "", source: "skillsh" });
      expect(second).toEqual(first);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("returns ClawHub results when explicitly selected", async () => {
    const service = new SkillMarketService(
      new SkillLibrary(temporaryDirectory("coreagent-skill-market-home-")),
      async (input) => {
        const url = new URL(String(input));
        if (url.hostname === "clawhub.ai") {
          return jsonResponse({
            items: [
              {
                ownerHandle: "awspace",
                slug: "pdf",
                displayName: "Pdf",
                summary: "PDF toolkit",
                stats: { downloads: 10, installs: 5, stars: 2 },
              },
            ],
          });
        }
        return new Response("rate limited", { status: 429 });
      },
    );

    const entries = await service.search({ query: "", source: "clawhub" });

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      source: "clawhub",
      name: "Pdf",
    });
  });

  it("installs a skills.sh file package into the managed skill directory", async () => {
    const home = temporaryDirectory("coreagent-skill-market-home-");
    const service = new SkillMarketService(
      new SkillLibrary(home),
      async (input) => {
        const url = new URL(String(input));
        expect(url.pathname).toBe("/api/download/anthropics/skills/pptx");
        return jsonResponse({
          files: [
            {
              path: "SKILL.md",
              contents: [
                "---",
                'name: "market-pptx"',
                'description: "从技能市场安装的演示文稿技能"',
                "metadata:",
                '  icon: "presentation"',
                '  color: "amber"',
                "---",
                "",
                "先确认受众、目标和素材，再生成演示文稿。",
              ].join("\n"),
            },
            {
              path: "references/style.md",
              contents: "# Style\n",
            },
          ],
        });
      },
    );

    const result = await service.install({
      source: "skillsh",
      repository: "anthropics/skills",
      skillId: "pptx",
      name: "pptx",
    });

    expect(result.ok).toBe(true);
    expect(result.name).toBe("market-pptx");
    expect(
      existsSync(
        join(
          home,
          "skills",
          "market-pptx",
          "references",
          "style.md",
        ),
      ),
    ).toBe(true);
  });

  it("installs a ClawHub ZIP through the shared archive safeguards", async () => {
    const source = temporaryDirectory("coreagent-skill-market-zip-source-");
    writeFileSync(
      join(source, "SKILL.md"),
      [
        "---",
        'name: "market-pdf"',
        'description: "从 ClawHub 安装的 PDF 技能"',
        "---",
        "",
        "读取 PDF 并提取结构化文本。",
      ].join("\n"),
    );
    const archive = join(source, "skill.zip");
    const packed = spawnSync(
      "ditto",
      ["-c", "-k", "--norsrc", "--noextattr", source, archive],
      { encoding: "utf8" },
    );
    expect(packed.status, packed.stderr).toBe(0);
    const bytes = readFileSync(archive);
    const home = temporaryDirectory("coreagent-skill-market-home-");
    const service = new SkillMarketService(
      new SkillLibrary(home),
      async (input) => {
        const url = new URL(String(input));
        expect(url.pathname).toBe("/api/v1/download");
        expect(url.searchParams.get("owner")).toBe("awspace");
        expect(url.searchParams.get("slug")).toBe("pdf");
        return new Response(bytes, {
          status: 200,
          headers: { "content-type": "application/zip" },
        });
      },
    );

    const result = await service.install({
      source: "clawhub",
      owner: "awspace",
      slug: "pdf",
      name: "Pdf",
    });

    expect(result.ok).toBe(true);
    expect(result.name).toBe("market-pdf");
    expect(existsSync(join(home, "skills", "market-pdf", "SKILL.md"))).toBe(
      true,
    );
  });

  it("rejects directory traversal in skills.sh packages", async () => {
    const home = temporaryDirectory("coreagent-skill-market-home-");
    const service = new SkillMarketService(
      new SkillLibrary(home),
      async () =>
        jsonResponse({
          files: [
            {
              path: "../escape/SKILL.md",
              contents: "---\nname: escape\ndescription: escape\n---\n",
            },
          ],
        }),
    );

    const result = await service.install({
      source: "skillsh",
      repository: "owner/repository",
      skillId: "escape",
      name: "escape",
    });

    expect(result.ok).toBe(false);
    expect(result.message).toContain("非法文件路径");
    expect(existsSync(join(home, "escape"))).toBe(false);
  });
});
