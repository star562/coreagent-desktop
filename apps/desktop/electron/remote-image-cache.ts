import { createHash } from "node:crypto";
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { ConnectorAssetResult } from "@coreagent/contracts";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_HOSTS = new Set([
  "acc-1258344699.cos.accelerate.myqcloud.com",
  "cloudcache.tencent-cloud.com",
  "skillhub-1388575217.cos.accelerate.myqcloud.com",
  "cdn.jsdelivr.net",
  "unpkg.com",
  "avatars.githubusercontent.com",
  "raw.githubusercontent.com",
  "www.google.com",
]);

const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};

interface StoredImage {
  fetchedAt: number;
  contentType: string;
  base64: string;
}

function safeDirectory(path: string): string {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new Error("图片缓存目录不安全");
  }
  chmodSync(path, 0o700);
  return realpathSync(path);
}

function imageType(value: string): string | null {
  const normalized = value.toLowerCase().split(";")[0]?.trim() ?? "";
  return Object.values(MIME).includes(normalized) ? normalized : null;
}

/**
 * Cache catalog artwork in the Electron main process. The renderer cannot
 * fetch the WorkBuddy CDN directly because its responses are blocked by ORB.
 */
export class RemoteImageCache {
  private inFlight = new Map<string, Promise<ConnectorAssetResult>>();

  constructor(
    private readonly home: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async get(value: string): Promise<ConnectorAssetResult> {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return { ok: false, dataUrl: null, message: "图片地址无效" };
    }
    if (
      url.protocol !== "https:" ||
      !ALLOWED_HOSTS.has(url.hostname.toLowerCase())
    ) {
      return { ok: false, dataUrl: null, message: "图片域名未获许可" };
    }
    const key = createHash("sha256").update(url.toString()).digest("hex");
    const active = this.inFlight.get(key);
    if (active !== undefined) return active;
    const pending = this.load(url, key).finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, pending);
    return pending;
  }

  private async load(url: URL, key: string): Promise<ConnectorAssetResult> {
    const root = safeDirectory(join(this.home, "coreagent", "image-cache"));
    const path = join(root, `${key}.json`);
    try {
      const cached = JSON.parse(readFileSync(path, "utf8")) as StoredImage;
      if (
        typeof cached.contentType === "string" &&
        typeof cached.base64 === "string" &&
        cached.base64.length > 0
      ) {
        return {
          ok: true,
          dataUrl: `data:${cached.contentType};base64,${cached.base64}`,
          message: null,
        };
      }
    } catch {
      // A missing or damaged entry is fetched again below.
    }
    try {
      const response = await this.fetcher(url, {
        headers: {
          accept: "image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.8",
          "user-agent": "CoreAgent Desktop image cache",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        return {
          ok: false,
          dataUrl: null,
          message: `图片服务返回 ${response.status}`,
        };
      }
      const finalUrl = new URL(response.url);
      if (!ALLOWED_HOSTS.has(finalUrl.hostname.toLowerCase())) {
        return { ok: false, dataUrl: null, message: "图片重定向域名未获许可" };
      }
      const contentType =
        imageType(response.headers.get("content-type") ?? "") ??
        MIME[url.pathname.split(".").pop()?.toLowerCase() ?? ""] ??
        null;
      if (contentType === null) {
        return { ok: false, dataUrl: null, message: "返回内容不是支持的图片" };
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
        return { ok: false, dataUrl: null, message: "图片大小超出限制" };
      }
      const base64 = bytes.toString("base64");
      const temporary = `${path}.tmp-${process.pid}`;
      writeFileSync(
        temporary,
        JSON.stringify({
          fetchedAt: Date.now(),
          contentType,
          base64,
        } satisfies StoredImage),
        { mode: 0o600 },
      );
      chmodSync(temporary, 0o600);
      renameSync(temporary, path);
      return {
        ok: true,
        dataUrl: `data:${contentType};base64,${base64}`,
        message: null,
      };
    } catch (error) {
      return {
        ok: false,
        dataUrl: null,
        message: error instanceof Error ? error.message : "图片下载失败",
      };
    }
  }
}
