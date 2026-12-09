import type { PluginPopularity } from "@coreagent/contracts";

const NPM_SEARCH_URL =
  "https://registry.npmjs.org/-/v1/search?text=dsh&size=250";
const NPM_DOWNLOAD_BASE = "https://api.npmjs.org/downloads/point/last-month";
const CACHE_TTL_MS = 6 * 60 * 60 * 1_000;
const REQUEST_TIMEOUT_MS = 8_000;
const PACKAGE_NAME =
  /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i;

interface NpmSearchObject {
  downloads?: {
    monthly?: unknown;
    weekly?: unknown;
  };
  package?: {
    name?: unknown;
    downloads?: {
      monthly?: unknown;
      weekly?: unknown;
    };
  };
  score?: {
    detail?: {
      popularity?: unknown;
    };
  };
}

interface NpmSearchResponse {
  objects?: NpmSearchObject[];
}

type FetchLike = typeof fetch;

function nonNegativeInteger(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

function unitInterval(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : 0;
}

export function normalizeNpmPopularity(
  objects: NpmSearchObject[],
): PluginPopularity[] {
  const byName = new Map<string, PluginPopularity>();
  for (const object of objects) {
    const packageName = object.package?.name;
    if (typeof packageName !== "string" || !PACKAGE_NAME.test(packageName)) {
      continue;
    }
    byName.set(packageName, {
      packageName,
      monthlyDownloads: nonNegativeInteger(
        object.downloads?.monthly ?? object.package?.downloads?.monthly,
      ),
      weeklyDownloads: nonNegativeInteger(
        object.downloads?.weekly ?? object.package?.downloads?.weekly,
      ),
      popularity: unitInterval(object.score?.detail?.popularity),
    });
  }
  return [...byName.values()];
}

export class NpmPopularityService {
  private values = new Map<string, PluginPopularity>();
  private expiresAt = 0;
  private inFlight: Promise<void> | null = null;
  private downloadCache = new Map<
    string,
    { value: PluginPopularity; expiresAt: number }
  >();

  constructor(private readonly fetchImpl: FetchLike = fetch) {}

  async get(packageNames: string[]): Promise<PluginPopularity[]> {
    const requested = [
      ...new Set(
        packageNames.filter(
          (name): name is string =>
            typeof name === "string" && PACKAGE_NAME.test(name),
        ),
      ),
    ].slice(0, 250);
    if (requested.length === 0) return [];
    if (Date.now() >= this.expiresAt) await this.refresh();
    const missing = requested.filter((name) => !this.values.has(name));
    // The registry search is the batch source. Only use per-package download
    // lookups when the search produced no usable values at all; calling the
    // endpoint for one unknown name on every query is both slow and noisy.
    if (missing.length > 0 && this.values.size === 0) {
      const downloads = await this.downloads(missing);
      for (const value of downloads) {
        this.values.set(value.packageName, value);
      }
    }
    return requested
      .map((name) => this.values.get(name))
      .filter((value): value is PluginPopularity => value !== undefined);
  }

  private async downloads(packageNames: string[]): Promise<PluginPopularity[]> {
    const now = Date.now();
    const pending = packageNames.filter((name) => {
      const cached = this.downloadCache.get(name);
      return cached === undefined || cached.expiresAt <= now;
    });
    await Promise.all(
      pending.map(async (name) => {
        try {
          const response = await this.fetchImpl(
            `${NPM_DOWNLOAD_BASE}/${encodeURIComponent(name)}`,
            {
              headers: {
                accept: "application/json",
                "user-agent": "CoreAgent Desktop npm downloads",
              },
              signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            },
          );
          if (!response.ok) return;
          const body = (await response.json()) as { downloads?: unknown };
          const monthly = nonNegativeInteger(body.downloads);
          this.downloadCache.set(name, {
            value: {
              packageName: name,
              monthlyDownloads: monthly,
              weeklyDownloads: 0,
              popularity: 0,
            },
            expiresAt: now + CACHE_TTL_MS,
          });
        } catch {
          // Popularity is an optional ordering hint.
        }
      }),
    );
    return packageNames.flatMap((name) => {
      const cached = this.downloadCache.get(name);
      return cached === undefined ? [] : [cached.value];
    });
  }

  private async refresh(): Promise<void> {
    if (this.inFlight !== null) {
      await this.inFlight;
      return;
    }
    this.inFlight = (async () => {
      const response = await this.fetchImpl(NPM_SEARCH_URL, {
        headers: {
          accept: "application/json",
          "user-agent": "CoreAgent Desktop npm popularity",
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`npm Registry 返回 ${response.status}`);
      }
      const body = (await response.json()) as NpmSearchResponse;
      const values = normalizeNpmPopularity(
        Array.isArray(body.objects) ? body.objects : [],
      );
      this.values = new Map(values.map((value) => [value.packageName, value]));
      this.expiresAt = Date.now() + CACHE_TTL_MS;
    })().finally(() => {
      this.inFlight = null;
    });
    await this.inFlight;
  }
}
