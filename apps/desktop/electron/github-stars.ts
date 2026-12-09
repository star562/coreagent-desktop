import type { PluginStars } from "@coreagent/contracts";

const GITHUB_SEARCH_URL = "https://api.github.com/search/repositories";
const CACHE_TTL_MS = 24 * 60 * 60 * 1_000;
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_BATCH = 100;
const REPOSITORY =
  /^[a-z0-9][a-z0-9-_.]{0,38}\/[a-z0-9][a-z0-9-_.]{0,99}$/i;

interface GithubSearchItem {
  full_name?: unknown;
  stargazers_count?: unknown;
}

interface GithubSearchResponse {
  items?: GithubSearchItem[];
}

type FetchLike = typeof fetch;

export function repositoryFromUrl(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return "";
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    return "";
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
  if (parsed.hostname.toLowerCase() !== "github.com") return "";
  const [owner, repository] = parsed.pathname
    .replace(/^\/+/, "")
    .replace(/\.git$/i, "")
    .split("/");
  if (!owner || !repository) return "";
  return REPOSITORY.test(`${owner}/${repository}`)
    ? `${owner}/${repository}`
    : "";
}

function chunk<T>(values: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    batches.push(values.slice(index, index + size));
  }
  return batches;
}

export class GithubStarsService {
  private values = new Map<string, number>();
  private expiresAt = 0;
  private inFlight: Promise<number> | null = null;

  constructor(private readonly fetchImpl: FetchLike = fetch) {}

  async get(repositories: string[]): Promise<PluginStars[]> {
    const byKey = new Map<string, string>();
    for (const value of repositories) {
      const name = repositoryFromUrl(value) || String(value).trim();
      if (REPOSITORY.test(name)) byKey.set(name.toLowerCase(), name);
    }
    const requested = [...byKey.entries()].slice(0, 100);
    if (requested.length === 0) return [];

    const missing = requested.filter(([key]) => !this.values.has(key));
    const cacheValid = Date.now() < this.expiresAt;
    if (missing.length > 0) {
      const fresh = await this.query(missing.map(([, name]) => name));
      if (fresh > 0 || cacheValid) this.expiresAt = Date.now() + CACHE_TTL_MS;
    }

    return requested
      .filter(([key]) => this.values.has(key))
      .map(([key, name]) => ({
        repository: name.toLowerCase(),
        stars: this.values.get(key) ?? 0,
      }));
  }

  private async query(repositories: string[]): Promise<number> {
    if (this.inFlight !== null) {
      await this.inFlight;
      return 0;
    }
    const run = this.fetchBatches(repositories);
    this.inFlight = run;
    try {
      return await run;
    } finally {
      this.inFlight = null;
    }
  }

  private async fetchBatches(repositories: string[]): Promise<number> {
    const batches = chunk(repositories, MAX_BATCH);
    let updated = 0;
    for (let index = 0; index < batches.length; index += 1) {
      const batch = batches[index]!;
      try {
        const url = new URL(GITHUB_SEARCH_URL);
        url.searchParams.set(
          "q",
          batch.map((name) => `repo:${name}`).join(" "),
        );
        url.searchParams.set("per_page", "100");
        const response = await this.fetchImpl(url, {
          headers: {
            accept: "application/vnd.github+json",
            "user-agent": "CoreAgent Desktop plugin stars",
          },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) continue;
        const body = (await response.json()) as GithubSearchResponse;
        for (const item of Array.isArray(body.items) ? body.items : []) {
          if (
            typeof item.full_name !== "string" ||
            typeof item.stargazers_count !== "number"
          ) {
            continue;
          }
          const name = item.full_name.toLowerCase();
          if (!REPOSITORY.test(name)) continue;
          this.values.set(name, Math.max(0, Math.floor(item.stargazers_count)));
          updated += 1;
        }
      } catch {
        // Stars are a comparison aid; a failed batch must not break the market.
      }
      if (index < batches.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    return updated;
  }
}
