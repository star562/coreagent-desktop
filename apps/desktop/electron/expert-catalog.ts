import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve, sep } from "node:path";
import type {
  ExpertCatalog,
  ExpertCatalogEntry,
  InstallExpertResult,
} from "@coreagent/contracts";

const CATALOG_URL =
  "https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace/expert_center.json";
const PROMPT_ROOT =
  "https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace";
const AVATAR_ROOT =
  "https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace";
const CACHE_TTL_MS = 6 * 60 * 60 * 1_000;
const MAX_CATALOG_BYTES = 8 * 1024 * 1024;
const MAX_PROMPT_BYTES = 256 * 1024;
const MAX_INSTALLED = 120;
const EXPERT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

interface CatalogSource {
  version?: string;
  generatedAt?: string;
  lastUpdated?: string;
  categories?: Array<{
    id?: unknown;
    name?: { zh?: unknown; en?: unknown };
  }>;
  experts?: Array<Record<string, unknown>>;
}

interface InstalledExpert {
  id: string;
  name: string;
  profession: string;
  description: string;
  avatar: string | null;
  promptFile: string;
  presetId: string;
  installedAt: string;
  digest: string;
  fallbackPersona?: boolean;
}

interface InstalledCatalog {
  version: 1;
  experts: InstalledExpert[];
}

interface StoredCatalog {
  fetchedAt: number;
  entries: Array<ExpertCatalogEntry & { promptFile: string }>;
  categories: Array<{ id: string; name: string }>;
}

type Fetcher = (input: string | URL, init?: RequestInit) => Promise<Response>;

class ExpertPromptMissing extends Error {}

/**
 * Build a conservative persona from catalog metadata when the upstream
 * Markdown file is unavailable. It deliberately contains no template syntax,
 * so the Runtime's persona loader accepts it unchanged.
 */
function fallbackPersonaDocument(entry: ExpertCatalogEntry): string {
  const lines = [
    `# ${entry.name}`,
    "",
    `角色：${entry.profession}`,
    "",
    entry.description,
    "",
    "工作方式：",
    "1. 先确认目标、受众、已有材料与交付形式。",
    "2. 缺失关键信息时提出最少数量的澄清问题，其余部分先给出可执行草案。",
    "3. 输出结构清晰、可直接使用，并标明假设与风险。",
    "4. 不编造事实、数据或引用；不确定时明确说明。",
  ];
  if (entry.tags.length > 0) {
    lines.push("", `关注领域：${entry.tags.join("、")}`);
  }
  return `${lines.join("\n")}\n`;
}

function localized(
  value: unknown,
  fallback = "",
): string {
  if (typeof value === "string") return value.trim() || fallback;
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }
  const row = value as Record<string, unknown>;
  for (const key of ["zh", "en"]) {
    const text = row[key];
    if (typeof text === "string" && text.trim() !== "") return text.trim();
  }
  return fallback;
}

function safeId(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
}

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 10);
}

function expertPresetId(id: string): string {
  // Preset ids are lowercase kebab-case in the Runtime's validation, so the
  // upstream camel-case expert id is normalized before it is embedded.
  const slug = (safeId(id) || "expert").toLocaleLowerCase("en");
  return `coreagent-expert-${slug}-${digest(id)}`;
}

function promptUrlFor(value: string): string {
  if (
    !value.startsWith("/plugins/") ||
    !value.endsWith(".md") ||
    value.includes("..") ||
    value.includes("\\") ||
    value.includes("\0")
  ) {
    throw new Error("专家人设路径不安全");
  }
  return `${PROMPT_ROOT}${value}`;
}

function avatarUrlFor(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  try {
    // Upstream uses root-relative `/avatars/foo.png`; the asset lives below
    // the marketplace prefix rather than at the CDN origin root.
    const url = new URL(value, `${AVATAR_ROOT}/`);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function bundledAvatarName(value: string | null): string | null {
  if (value === null) return null;
  const match = /\/avatars\/([A-Za-z0-9._-]+)$/.exec(value);
  if (match === null) return null;
  return match[1]!.replace(/\.[^.]+$/, ".webp");
}

async function boundedJson(
  fetcher: Fetcher,
  url: string,
  limit: number,
): Promise<unknown> {
  const response = await fetcher(url, {
    headers: {
      accept: "application/json",
      "user-agent": "CoreAgent Desktop expert catalog",
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`专家目录返回 ${response.status}`);
  const body = await response.text();
  if (Buffer.byteLength(body) > limit) throw new Error("专家目录超过大小限制");
  return JSON.parse(body) as unknown;
}

async function boundedText(
  fetcher: Fetcher,
  url: string,
  limit: number,
): Promise<string> {
  const response = await fetcher(url, {
    headers: {
      accept: "text/markdown,text/plain;q=0.9,*/*;q=0.5",
      "user-agent": "CoreAgent Desktop expert installer",
    },
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(`专家人设下载失败：${response.status}`);
  const body = await response.text();
  if (Buffer.byteLength(body) > limit) throw new Error("专家人设超过大小限制");
  if (body.trim() === "") throw new Error("专家人设为空");
  return body;
}

function readJson<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function ensurePrivateDirectory(path: string): string {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new Error("专家目录不是安全目录");
  }
  chmodSync(path, 0o700);
  return realpathSync(path);
}

export class ExpertCatalogService {
  private cache: StoredCatalog | null = null;

  constructor(
    private readonly home: string,
    private readonly fetcher: Fetcher = fetch,
    private readonly avatarRoot = join(
      process.cwd(),
      "plugins",
      "coreagent-runtime",
      "assets",
      "experts",
      "avatars",
    ),
  ) {}

  private get root(): string {
    return ensurePrivateDirectory(join(this.home, "coreagent"));
  }

  private get catalogPath(): string {
    return join(this.root, "expert-catalog-cache.json");
  }

  private get installedPath(): string {
    return join(this.root, "experts.json");
  }

  private installed(): InstalledCatalog {
    const value = readJson<Partial<InstalledCatalog>>(this.installedPath, {
      version: 1,
      experts: [],
    });
    return {
      version: 1,
      experts: Array.isArray(value.experts)
        ? value.experts.filter(
            (row): row is InstalledExpert =>
              typeof row?.id === "string" &&
              typeof row?.name === "string" &&
              typeof row?.promptFile === "string" &&
              typeof row?.presetId === "string",
          )
        : [],
    };
  }

  private saveInstalled(value: InstalledCatalog): void {
    const path = this.installedPath;
    const temporary = `${path}.tmp-${process.pid}`;
    writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, {
      mode: 0o600,
    });
    chmodSync(temporary, 0o600);
    renameSync(temporary, path);
    chmodSync(path, 0o600);
  }

  async list(): Promise<ExpertCatalog> {
    const stored = await this.loadCatalog();
    const installed = new Map(
      this.installed().experts.map((row) => [row.id, row]),
    );
    const live = this.liveStatus();
    return {
      generatedAt: new Date().toISOString(),
      categories: stored.categories,
      entries: stored.entries.map((row) => {
        const local = installed.get(row.id);
        const status = local === undefined ? undefined : live.get(row.id);
        const verified = status?.verified === true;
        const avatar = this.avatarFor(row.avatar);
        return {
          ...row,
          avatar,
          installed: local !== undefined,
          presetId: local?.presetId ?? null,
          state:
            local === undefined
              ? ("not-installed" as const)
              : status?.state === "ready" && verified
                ? ("ready" as const)
                : status?.state === "failed"
                  ? ("failed" as const)
                  : ("connecting" as const),
          verified,
          lastError:
            status?.state === "failed" && typeof status.error === "string"
              ? status.error
              : null,
        };
      }),
    };
  }

  private avatarFor(value: string | null): string | null {
    const fileName = bundledAvatarName(value);
    if (
      fileName !== null &&
      /^[A-Za-z0-9._-]+$/.test(fileName) &&
      existsSync(join(this.avatarRoot, fileName))
    ) {
      return `asset:expert/${fileName}`;
    }
    return value;
  }

  async install(id: string): Promise<InstallExpertResult> {
    if (!EXPERT_ID.test(id)) {
      return { ok: false, id: null, presetId: null, message: "专家标识无效" };
    }
    const catalog = await this.loadCatalog();
    const entry = catalog.entries.find((row) => row.id === id);
    if (!entry) {
      return { ok: false, id, presetId: null, message: "专家目录中没有该条目" };
    }
    const installed = this.installed();
    const previous = installed.experts.find((row) => row.id === id);
    if (previous) {
      return {
        ok: true,
        id,
        presetId: previous.presetId,
        message: `${entry.name} 已安装`,
      };
    }
    if (installed.experts.length >= MAX_INSTALLED) {
      return {
        ok: false,
        id,
        presetId: null,
        message: `最多添加 ${MAX_INSTALLED} 个专家，请先移除不用的专家`,
      };
    }
    const source = catalog.entries.find((row) => row.id === id);
    if (!source) {
      return { ok: false, id, presetId: null, message: "专家目录条目缺失" };
    }
    // Some upstream entries reference a persona file that is missing from the
    // CDN. Fall back to a local persona built from verified catalog metadata so
    // the expert stays usable, and record which path was taken.
    let promptFile: string;
    let fallbackPersona = false;
    try {
      promptFile = await this.fetchPrompt(id, source);
    } catch (error) {
      if (!(error instanceof ExpertPromptMissing)) throw error;
      promptFile = fallbackPersonaDocument(source);
      fallbackPersona = true;
    }
    const expertsRoot = ensurePrivateDirectory(join(this.root, "experts"));
    const destination = resolve(expertsRoot, id);
    if (!destination.startsWith(`${expertsRoot}${sep}`)) {
      return { ok: false, id, presetId: null, message: "专家路径不安全" };
    }
    const presetId = expertPresetId(id);
    const next: InstalledExpert = {
      id,
      name: entry.name,
      profession: entry.profession,
      description: entry.description,
      avatar: entry.avatar,
      promptFile,
      presetId,
      installedAt: new Date().toISOString(),
      digest: digest(promptFile),
      fallbackPersona,
    };
    const temporary = `${destination}.tmp-${process.pid}`;
    try {
      rmSync(temporary, { recursive: true, force: true });
      mkdirSync(temporary, { recursive: true, mode: 0o700 });
      writeFileSync(join(temporary, "persona.md"), promptFile, {
        mode: 0o600,
      });
      writeFileSync(join(temporary, "meta.json"), `${JSON.stringify(next, null, 2)}\n`, {
        mode: 0o600,
      });
      chmodSync(temporary, 0o700);
      renameSync(temporary, destination);
      this.saveInstalled({
        version: 1,
        experts: [...installed.experts, next],
      });
      return {
        ok: true,
        id,
        presetId,
        message: fallbackPersona
          ? `${entry.name} 已添加（上游人设缺失，已按专家资料生成基础人设），Runtime 正在载入`
          : `${entry.name} 已添加，Runtime 正在载入专家预设`,
      };
    } catch (error) {
      rmSync(temporary, { recursive: true, force: true });
      return {
        ok: false,
        id,
        presetId: null,
        message: error instanceof Error ? error.message : "专家安装失败",
      };
    }
  }

  remove(id: string): InstallExpertResult {
    if (!EXPERT_ID.test(id)) {
      return { ok: false, id: null, presetId: null, message: "专家标识无效" };
    }
    const installed = this.installed();
    const row = installed.experts.find((item) => item.id === id);
    if (!row) {
      return { ok: false, id, presetId: null, message: "该专家尚未安装" };
    }
    const expertsRoot = ensurePrivateDirectory(join(this.root, "experts"));
    const path = resolve(expertsRoot, id);
    if (path.startsWith(`${expertsRoot}${sep}`)) {
      rmSync(path, { recursive: true, force: true });
    }
    this.saveInstalled({
      version: 1,
      experts: installed.experts.filter((item) => item.id !== id),
    });
    return {
      ok: true,
      id,
      presetId: row.presetId,
      message: `${row.name} 已移除`,
    };
  }

  private liveStatus(): Map<
    string,
    { state?: string; error?: string | null; verified?: boolean }
  > {
    try {
      const status = JSON.parse(
        readFileSync(join(this.root, "experts-status.json"), "utf8"),
      ) as {
        updatedAt?: string;
        pid?: number;
        experts?: Record<
          string,
          { state?: string; error?: string | null; verified?: boolean }
        >;
      };
      const updatedAt = Date.parse(status.updatedAt ?? "");
      if (!Number.isFinite(updatedAt)) {
        return new Map();
      }
      const heartbeat = readJson<{ pid?: number; createdAt?: string } | null>(
        join(this.root, "runtime-heartbeat.json"),
        null,
      );
      const heartbeatAt = Date.parse(heartbeat?.createdAt ?? "");
      const runtimeAlive =
        heartbeat?.pid === status.pid &&
        Number.isFinite(heartbeatAt) &&
        Date.now() - heartbeatAt <= 120_000;
      if (
        !runtimeAlive ||
        !Number.isFinite(updatedAt) ||
        Date.now() - updatedAt > 120_000
      ) {
        return new Map();
      }
      return new Map(Object.entries(status.experts ?? {}));
    } catch {
      return new Map();
    }
  }

  private async loadCatalog(): Promise<StoredCatalog> {
    if (this.cache !== null && Date.now() - this.cache.fetchedAt < CACHE_TTL_MS) {
      return this.cache;
    }
    const disk = readJson<StoredCatalog | null>(this.catalogPath, null);
    if (disk !== null && Date.now() - Number(disk.fetchedAt ?? 0) < CACHE_TTL_MS) {
      this.cache = disk;
      return disk;
    }
    try {
      const raw = (await boundedJson(
        this.fetcher,
        CATALOG_URL,
        MAX_CATALOG_BYTES,
      )) as CatalogSource;
      if (!Array.isArray(raw.experts)) throw new Error("专家目录结构无效");
      const categories = (Array.isArray(raw.categories) ? raw.categories : [])
        .map((row) => ({
          id: typeof row.id === "string" ? row.id : "",
          name: localized(row.name, "其他"),
        }))
        .filter((row) => row.id !== "");
      const entries = raw.experts
        .map((row) => this.normalizeEntry(row, categories))
        .filter(
          (
            row,
          ): row is ExpertCatalogEntry & { promptFile: string } =>
            row !== null,
        )
        .slice(0, 500);
      const stored: StoredCatalog = {
        fetchedAt: Date.now(),
        categories,
        entries,
      };
      const temporary = `${this.catalogPath}.tmp-${process.pid}`;
      writeFileSync(temporary, `${JSON.stringify(stored)}\n`, { mode: 0o600 });
      chmodSync(temporary, 0o600);
      renameSync(temporary, this.catalogPath);
      this.cache = stored;
      return stored;
    } catch (error) {
      if (disk !== null) {
        this.cache = disk;
        return disk;
      }
      throw error;
    }
  }

  private normalizeEntry(
    row: Record<string, unknown>,
    categories: Array<{ id: string; name: string }>,
  ): (ExpertCatalogEntry & { promptFile: string }) | null {
    const id = typeof row.id === "string" ? row.id : "";
    const promptFile = row.promptFile;
    if (!EXPERT_ID.test(id) || typeof promptFile !== "string") return null;
    try {
      promptUrlFor(promptFile);
    } catch {
      return null;
    }
    const categoryId = typeof row.categoryId === "string" ? row.categoryId : "";
    const category =
      categories.find((item) => item.id === categoryId)?.name ?? "其他";
    const quickPrompts = Array.isArray(row.quickPrompts)
      ? row.quickPrompts
          .map((item) => localized(item))
          .filter((item) => item !== "")
          .slice(0, 12)
      : [];
    const tags = Array.isArray(row.tags)
      ? row.tags
          .map((item) => localized(item))
          .filter((item) => item !== "")
          .slice(0, 24)
      : [];
    return {
      id,
      name: localized(row.displayName, id),
      profession: localized(row.profession, "专业助手"),
      description: localized(row.description, ""),
      categoryId,
      category,
      avatar: avatarUrlFor(row.avatar),
      tags,
      quickPrompts,
      defaultPrompt:
        localized(row.defaultInitPrompt) || quickPrompts[0] || "",
      installed: false,
      presetId: null,
      state: "not-installed",
      verified: false,
      lastError: null,
      promptFile,
    };
  }

  private async fetchPrompt(
    id: string,
    entry: ExpertCatalogEntry,
  ): Promise<string> {
    const catalog = await this.loadCatalog();
    const value = catalog.entries.find((row) => row.id === id)?.promptFile;
    if (value === undefined) {
      throw new Error("专家人设路径缺失，请刷新目录后重试");
    }
    try {
      return await boundedText(
        this.fetcher,
        promptUrlFor(value),
        MAX_PROMPT_BYTES,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        /专家人设下载失败：404/.test(error.message)
      ) {
        throw new ExpertPromptMissing(error.message);
      }
      throw error;
    }
  }
}
