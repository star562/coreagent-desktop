import { describe, expect, it, vi } from "vitest";
import {
  GithubStarsService,
  repositoryFromUrl,
} from "../apps/desktop/electron/github-stars.js";

describe("github plugin stars", () => {
  it("accepts only github.com repository URLs", () => {
    expect(repositoryFromUrl("https://github.com/DDDMUC/dsh-free-search")).toBe(
      "DDDMUC/dsh-free-search",
    );
    expect(repositoryFromUrl("https://github.com/a/b.git")).toBe("a/b");
    expect(repositoryFromUrl("https://gitlab.com/a/b")).toBe("");
    expect(repositoryFromUrl("javascript:alert(1)")).toBe("");
    expect(repositoryFromUrl("")).toBe("");
  });

  it("batches repositories into one search request and caches the result", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({
          items: [
            {
              full_name: "DDDMUC/dsh-free-search",
              stargazers_count: 1807,
            },
            {
              full_name: "0-0-user/dsh-plan-note",
              stargazers_count: 3,
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const service = new GithubStarsService(fetchImpl as typeof fetch);

    const first = await service.get([
      "https://github.com/DDDMUC/dsh-free-search",
      "https://github.com/0-0-user/dsh-plan-note",
      "https://github.com/DDDMUC/dsh-free-search",
    ]);
    const second = await service.get([
      "https://github.com/DDDMUC/dsh-free-search",
    ]);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(first).toEqual([
      { repository: "dddmuc/dsh-free-search", stars: 1807 },
      { repository: "0-0-user/dsh-plan-note", stars: 3 },
    ]);
    expect(second).toEqual([{ repository: "dddmuc/dsh-free-search", stars: 1807 }]);
  });

  it("keeps the market working when GitHub is unavailable", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down");
    });
    const service = new GithubStarsService(fetchImpl as typeof fetch);
    await expect(
      service.get(["https://github.com/DDDMUC/dsh-free-search"]),
    ).resolves.toEqual([]);
  });
});
