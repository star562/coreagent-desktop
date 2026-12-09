import { describe, expect, it, vi } from "vitest";
import {
  NpmPopularityService,
  normalizeNpmPopularity,
} from "../apps/desktop/electron/npm-popularity.js";

describe("npm plugin popularity", () => {
  it("normalizes registry search entries and ignores malformed packages", () => {
    const values = normalizeNpmPopularity([
      {
        downloads: { monthly: 12_345.9, weekly: 678.2 },
        package: {
          name: "dsh-plan-note",
        },
        score: { detail: { popularity: 0.42 } },
      },
      {
        package: {
          name: "dsh-plan-note",
          downloads: { monthly: 99, weekly: 10 },
        },
        score: { detail: { popularity: 2 } },
      },
      {
        package: {
          name: "../unsafe",
          downloads: { monthly: 1, weekly: 1 },
        },
      },
      {
        package: {
          name: "@scope/dsh-tool",
          downloads: { monthly: -1, weekly: Number.NaN },
        },
        score: { detail: { popularity: -3 } },
      },
    ]);

    expect(values).toEqual([
      {
        packageName: "dsh-plan-note",
        monthlyDownloads: 99,
        weeklyDownloads: 10,
        popularity: 1,
      },
      {
        packageName: "@scope/dsh-tool",
        monthlyDownloads: 0,
        weeklyDownloads: 0,
        popularity: 0,
      },
    ]);
  });

  it("deduplicates requests and reuses the six-hour in-memory cache", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({
          objects: [
            {
              downloads: { monthly: 42, weekly: 7 },
              package: {
                name: "dsh-plan-note",
              },
              score: { detail: { popularity: 0.5 } },
            },
          ],
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const service = new NpmPopularityService(fetchImpl as typeof fetch);

    const first = await Promise.all([
      service.get(["dsh-plan-note", "dsh-plan-note"]),
      service.get(["dsh-plan-note", "missing-plugin"]),
    ]);
    const second = await service.get(["dsh-plan-note"]);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(first[0]).toEqual(first[1]);
    expect(second).toEqual(first[0]);
    expect(second[0]?.monthlyDownloads).toBe(42);
  });
});
