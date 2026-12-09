import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import type {
  SkillMarketEntry,
  SkillMarketInstallRequest,
  SkillMarketSearchRequest,
  SkillMutationResult,
} from "@coreagent/contracts";
import { SkillLibrary } from "./skill-library.js";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const MAX_SEARCH_BYTES = 1024 * 1024;
const MAX_DOWNLOAD_BYTES = 32 * 1024 * 1024;
const MAX_FILES = 1_000;
const SEARCH_TIMEOUT_MS = 12_000;
const DOWNLOAD_TIMEOUT_MS = 60_000;
const FEATURED_CACHE_MS = 5 * 60_000;
const FEATURED_FAILURE_BACKOFF_MS = 60_000;
const FEATURED_QUERIES = [
  "ppt",
  "pdf",
  "excel",
  "word",
  "research",
  "design",
  "coding",
  "data",
] as const;
const FEATURED_CONCURRENCY = 4;
const SKILLHUB_API = "https://api.skillhub.cn/api/skills";

interface SkillStats {
  downloads: number | null;
  installs: number | null;
  stars: number | null;
}

type Fetcher = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function nonNegativeInteger(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
    ? value
    : null;
}

function boundedString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text !== "" && text.length <= maxLength ? text : null;
}

function readStats(value: unknown): SkillStats {
  const stats = record(value);
  return {
    downloads: nonNegativeInteger(stats?.downloads),
    installs: nonNegativeInteger(stats?.installs),
    stars: nonNegativeInteger(stats?.stars),
  };
}

function marketError(message: string, cause?: unknown): Error {
  const suffix =
    cause instanceof Error && cause.message.trim() !== ""
      ? ` ${cause.message.trim()}`
      : "";
  return new Error(`${message}${suffix}`.trim());
}

async function readBounded(
  response: Response,
  limit: number,
  label: string,
): Promise<Uint8Array> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`${label}超过 ${Math.floor(limit / 1024 / 1024)} MB`);
  }
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        throw new Error(`${label}超过 ${Math.floor(limit / 1024 / 1024)} MB`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

async function readJson(
  response: Response,
  limit: number,
  label: string,
): Promise<Record<string, unknown>> {
  const bytes = await readBounded(response, limit, label);
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error(`${label}不是有效 JSON`);
  }
  const value = record(payload);
  if (!value) throw new Error(`${label}结构无效`);
  return value;
}

function safeRelativePath(value: string): boolean {
  if (
    value === "" ||
    value.includes("\0") ||
    value.includes("\\") ||
    value.startsWith("/") ||
    /^[A-Za-z]:/.test(value)
  ) {
    return false;
  }
  const normalized = value
    .split("/")
    .filter((segment) => segment !== "" && segment !== ".");
  return normalized.length > 0 && !normalized.includes("..");
}

export class SkillMarketService {
  private featuredCache:
    | { expiresAt: number; entries: SkillMarketEntry[] }
    | null = null;

  constructor(
    private readonly library: SkillLibrary,
    private readonly fetcher: Fetcher = fetch,
  ) {}

  async search(
    request: SkillMarketSearchRequest,
  ): Promise<SkillMarketEntry[]> {
    const query = request.query.trim();
    if (query.length > 100) throw new Error("技能搜索词不能超过 100 个字符");
    if (request.source === "clawhub" || request.source === "skillsh") {
      return this.searchLegacy(request.source, query);
    }
    return this.searchSkillHub(query);
  }

  async install(
    request: SkillMarketInstallRequest,
  ): Promise<SkillMutationResult> {
    if (request.source === "clawhub") {
      return this.installClawHub(request);
    }
    if (request.source === "skillsh") {
      return this.installSkillsSh(request);
    }
    return this.installSkillHub(request);
  }

  private async searchLegacy(
    source: "clawhub" | "skillsh",
    query: string,
  ): Promise<SkillMarketEntry[]> {
    if (source === "clawhub") return this.searchClawHub(query);
    return query === ""
      ? this.featuredSkillsSh()
      : this.searchSkillsSh(query);
  }

  private async searchSkillHub(query: string): Promise<SkillMarketEntry[]> {
    const url = new URL(SKILLHUB_API);
    url.searchParams.set("page", "1");
    url.searchParams.set("pageSize", query === "" ? "72" : "48");
    url.searchParams.set("sortBy", query === "" ? "downloads" : "score");
    url.searchParams.set("order", "desc");
    if (query !== "") url.searchParams.set("keyword", query);
    const response = await this.fetchJsonUrl(url, "SkillHub 搜索");
    const data = record(response.data);
    const values = Array.isArray(data?.skills) ? data.skills : [];
    const entries: SkillMarketEntry[] = [];
    for (const value of values) {
      const candidate = record(value);
      if (!candidate) continue;
      const namespace = record(candidate.namespace);
      const owner =
        boundedString(namespace?.handle, 128) ??
        boundedString(candidate.ownerName, 128);
      const slug = boundedString(candidate.slug, 128);
      const name = boundedString(candidate.name, 256);
      if (
        !owner ||
        !slug ||
        !name ||
        !IDENTIFIER.test(owner) ||
        !IDENTIFIER.test(slug)
      ) {
        continue;
      }
      const iconUrl = boundedString(candidate.iconUrl, 2_048);
      const summary =
        boundedString(candidate.description_zh, 8_192) ??
        boundedString(candidate.description, 8_192) ??
        "";
      entries.push({
        id:
          boundedString(namespace?.canonicalName, 768) ??
          `${owner}/${slug}`,
        source: "skillhub",
        name,
        summary,
        owner,
        slug,
        repository: null,
        skillId: slug,
        iconUrl:
          iconUrl !== null && iconUrl.startsWith("https://") ? iconUrl : null,
        downloads: nonNegativeInteger(candidate.downloads),
        installs: nonNegativeInteger(candidate.installs),
        stars: nonNegativeInteger(candidate.stars),
      });
    }
    return entries.slice(0, query === "" ? 72 : 48);
  }

  private async searchClawHub(query: string): Promise<SkillMarketEntry[]> {
    if (query !== "") {
      return (await this.searchClawHubPage(query, null)).entries;
    }
    const first = await this.searchClawHubPage("", null);
    if (first.nextCursor === null) return first.entries;
    const second = await this.searchClawHubPage("", first.nextCursor);
    return [...first.entries, ...second.entries];
  }

  private async searchClawHubPage(
    query: string,
    cursor: string | null,
  ): Promise<{
    entries: SkillMarketEntry[];
    nextCursor: string | null;
  }> {
    const url = new URL(
      query === ""
        ? "https://clawhub.ai/api/v1/skills"
        : "https://clawhub.ai/api/v1/search",
    );
    if (query === "") {
      url.searchParams.set("sort", "downloads");
      url.searchParams.set("limit", "60");
    } else {
      url.searchParams.set("q", query);
      url.searchParams.set("limit", "60");
    }
    if (cursor !== null) url.searchParams.set("cursor", cursor);
    const response = await this.fetchJsonUrl(url, "ClawHub 搜索");
    const values =
      query === ""
        ? Array.isArray(response.items)
          ? response.items
          : []
        : Array.isArray(response.results)
          ? response.results
          : [];
    const entries: SkillMarketEntry[] = [];
    for (const value of values) {
      const candidate = record(value);
      if (!candidate) continue;
      if (
        candidate.source !== undefined &&
        candidate.source !== null &&
        candidate.source !== "clawhub"
      ) {
        continue;
      }
      const ownerRecord = record(candidate.owner);
      const owner =
        boundedString(candidate.ownerHandle, 128) ??
        boundedString(ownerRecord?.handle, 128);
      const slug = boundedString(candidate.slug, 128);
      if (!owner || !slug || !IDENTIFIER.test(owner) || !IDENTIFIER.test(slug)) {
        continue;
      }
      const native = record(candidate.native);
      const nativeSkill = record(native?.skill);
      const stats = readStats(candidate.stats ?? nativeSkill?.stats);
      const name =
        boundedString(candidate.displayName, 256) ??
        boundedString(nativeSkill?.displayName, 256) ??
        slug;
      const summary =
        boundedString(candidate.summary, 8_192) ??
        boundedString(nativeSkill?.summary, 8_192) ??
        "";
      entries.push({
        id: `${owner}/${slug}`,
        source: "clawhub",
        name,
        summary,
        owner,
        slug,
        repository: null,
        skillId: null,
        iconUrl: null,
        downloads:
          nonNegativeInteger(candidate.downloads) ?? stats.downloads,
        installs: stats.installs,
        stars: stats.stars,
      });
    }
    return {
      entries,
      nextCursor: boundedString(response.nextCursor, 4_096),
    };
  }

  private async searchFeaturedSkillsSh(): Promise<SkillMarketEntry[]> {
    const settled: PromiseSettledResult<SkillMarketEntry[]>[] = [];
    for (
      let offset = 0;
      offset < FEATURED_QUERIES.length;
      offset += FEATURED_CONCURRENCY
    ) {
      const batch = FEATURED_QUERIES.slice(
        offset,
        offset + FEATURED_CONCURRENCY,
      );
      settled.push(
        ...(await Promise.allSettled(
          batch.map((query) => this.searchFeaturedQuery(query, 40)),
        )),
      );
    }
    const entries = settled.flatMap((result) =>
      result.status === "fulfilled" ? result.value : [],
    );
    if (entries.length === 0) {
      const failure = settled.find(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      );
      throw marketError("skills.sh 精选技能暂时不可用。", failure?.reason);
    }
    return entries;
  }

  private async featuredSkillsSh(): Promise<SkillMarketEntry[]> {
    const cached = this.featuredCache;
    if (cached !== null && cached.expiresAt > Date.now()) {
      return cached.entries;
    }
    try {
      const entries = await this.searchFeaturedSkillsSh();
      this.featuredCache = {
        entries,
        expiresAt: Date.now() + FEATURED_CACHE_MS,
      };
      return entries;
    } catch (error) {
      if (cached !== null && cached.entries.length > 0) {
        // Keep a usable catalogue when the upstream service is rate limited.
        this.featuredCache = {
          entries: cached.entries,
          expiresAt: Date.now() + FEATURED_FAILURE_BACKOFF_MS,
        };
        return cached.entries;
      }
      throw error;
    }
  }

  private async searchFeaturedQuery(
    query: string,
    limit: number,
  ): Promise<SkillMarketEntry[]> {
    return this.searchSkillsSh(query, limit);
  }

  private async searchSkillsSh(
    query: string,
    limit = 100,
  ): Promise<SkillMarketEntry[]> {
    const url = new URL("https://skills.sh/api/search");
    url.searchParams.set("q", query);
    const response = await this.fetchJsonUrl(url, "skills.sh 搜索");
    const values = Array.isArray(response.data)
      ? response.data
      : Array.isArray(response.skills)
        ? response.skills
        : [];
    const entries: SkillMarketEntry[] = [];
    for (const value of values) {
      const candidate = record(value);
      if (!candidate) continue;
      const repository = boundedString(candidate.source, 257);
      const skillId = boundedString(candidate.skillId, 128);
      const name = boundedString(candidate.name, 256);
      if (
        !repository ||
        !skillId ||
        !name ||
        repository.split("/").length !== 2 ||
        !repository
          .split("/")
          .every((part) => IDENTIFIER.test(part)) ||
        !IDENTIFIER.test(skillId)
      ) {
        continue;
      }
      entries.push({
        id:
          boundedString(candidate.id, 768) ?? `${repository}/${skillId}`,
        source: "skillsh",
        name,
        summary: "",
        owner: repository.split("/")[0] ?? null,
        slug: null,
        repository,
        skillId,
        iconUrl: null,
        downloads: null,
        installs: nonNegativeInteger(candidate.installs),
        stars: null,
      });
    }
    return entries.slice(0, limit);
  }

  private async fetchJsonUrl(
    url: URL,
    label: string,
  ): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await this.fetcher(url, {
        headers: { accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
      });
    } catch (error) {
      throw marketError(`${label}服务暂时不可用。`, error);
    }
    if (!response.ok) {
      throw new Error(`${label}返回 HTTP ${response.status}`);
    }
    return readJson(response, MAX_SEARCH_BYTES, `${label}响应`);
  }

  private async installClawHub(
    request: Extract<SkillMarketInstallRequest, { source: "clawhub" }>,
  ): Promise<SkillMutationResult> {
    const url = new URL("https://clawhub.ai/api/v1/download");
    url.searchParams.set("slug", request.slug);
    url.searchParams.set("owner", request.owner);
    let response: Response;
    try {
      response = await this.fetcher(url, {
        headers: { accept: "application/zip" },
        redirect: "error",
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
    } catch (reason) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: marketError("ClawHub 技能下载失败。", reason).message,
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: `ClawHub 技能下载失败：HTTP ${response.status}`,
      };
    }

    let temporary: string | null = null;
    try {
      const bytes = await readBounded(
        response,
        MAX_DOWNLOAD_BYTES,
        "ClawHub 技能包",
      );
      temporary = mkdtempSync(join(tmpdir(), "coreagent-skill-market-"));
      const archive = join(temporary, "skill.zip");
      writeFileSync(archive, bytes, { mode: 0o600 });
      return this.library.import(archive);
    } catch (reason) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: marketError("ClawHub 技能安装未完成。", reason).message,
      };
    } finally {
      if (temporary) rmSync(temporary, { recursive: true, force: true });
    }
  }

  private async installSkillsSh(
    request: Extract<SkillMarketInstallRequest, { source: "skillsh" }>,
  ): Promise<SkillMutationResult> {
    const [owner, repository] = request.repository.split("/");
    if (!owner || !repository) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: "skills.sh 来源格式无效",
      };
    }
    const url = new URL(
      `https://skills.sh/api/download/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/${encodeURIComponent(request.skillId)}`,
    );
    let response: Response;
    try {
      response = await this.fetcher(url, {
        headers: { accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
    } catch (reason) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: marketError("skills.sh 技能下载失败。", reason).message,
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: `skills.sh 技能下载失败：HTTP ${response.status}`,
      };
    }

    let temporary: string | null = null;
    try {
      const payload = await readJson(
        response,
        MAX_DOWNLOAD_BYTES,
        "skills.sh 技能包",
      );
      const files = Array.isArray(payload.files) ? payload.files : [];
      if (files.length === 0 || files.length > MAX_FILES) {
        throw new Error(`技能文件数量无效（1-${MAX_FILES}）`);
      }
      temporary = mkdtempSync(join(tmpdir(), "coreagent-skill-market-"));
      const root = resolve(temporary);
      let totalBytes = 0;
      for (const value of files) {
        const file = record(value);
        const path = boundedString(file?.path, 1_024);
        const contents =
          typeof file?.contents === "string" ? file.contents : null;
        if (!path || contents === null || !safeRelativePath(path)) {
          throw new Error("技能包包含非法文件路径或内容");
        }
        const destination = resolve(root, ...path.split("/"));
        const relation = relative(root, destination);
        if (
          relation === "" ||
          relation === ".." ||
          relation.startsWith(`..${sep}`) ||
          relation.includes("\0")
        ) {
          throw new Error("技能包包含目录穿越路径");
        }
        const bytes = Buffer.from(contents, "utf8");
        totalBytes += bytes.byteLength;
        if (totalBytes > MAX_DOWNLOAD_BYTES) {
          throw new Error("技能包展开后超过 32 MB");
        }
        mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
        writeFileSync(destination, bytes, { mode: 0o600 });
      }
      chmodSync(temporary, 0o700);
      return this.library.import(temporary);
    } catch (reason) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: marketError("skills.sh 技能安装未完成。", reason).message,
      };
    } finally {
      if (temporary) rmSync(temporary, { recursive: true, force: true });
    }
  }

  private async installSkillHub(
    request: Extract<SkillMarketInstallRequest, { source: "skillhub" }>,
  ): Promise<SkillMutationResult> {
    const url = new URL("https://api.skillhub.cn/api/v1/download");
    url.searchParams.set("slug", request.slug);
    url.searchParams.set("namespace", request.owner);
    let response: Response;
    try {
      response = await this.fetcher(url, {
        headers: { accept: "application/zip" },
        redirect: "follow",
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
    } catch (reason) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: marketError("SkillHub 技能下载失败。", reason).message,
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: `SkillHub 技能下载失败：HTTP ${response.status}`,
      };
    }
    let temporary: string | null = null;
    try {
      const bytes = await readBounded(
        response,
        MAX_DOWNLOAD_BYTES,
        "SkillHub 技能包",
      );
      temporary = mkdtempSync(join(tmpdir(), "coreagent-skill-market-"));
      const archive = join(temporary, "skill.zip");
      writeFileSync(archive, bytes, { mode: 0o600 });
      return this.library.import(archive);
    } catch (reason) {
      return {
        ok: false,
        canceled: false,
        name: null,
        path: null,
        message: marketError("SkillHub 技能安装未完成。", reason).message,
      };
    } finally {
      if (temporary) rmSync(temporary, { recursive: true, force: true });
    }
  }
}
