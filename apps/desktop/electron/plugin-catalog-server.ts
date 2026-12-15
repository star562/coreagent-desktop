import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const CATALOG_ROUTE = "/coreagent/plugin-catalog/index.json";
const MAX_CATALOG_BYTES = 40 * 1024 * 1024;

export interface PluginCatalogHandle {
  url: string;
  version: string;
}

interface PluginCatalogServerOptions {
  catalogPath?: string;
}

interface CatalogPackage {
  version?: unknown;
}

interface CatalogDocument {
  format?: unknown;
  plugins?: unknown;
}

function defaultCatalogPath(): string {
  return createRequire(import.meta.url).resolve("dsh-plugin-catalog/index.json");
}

function readCatalog(catalogPath: string): {
  body: Buffer;
  version: string;
} {
  const body = readFileSync(catalogPath);
  if (body.byteLength > MAX_CATALOG_BYTES) {
    throw new Error("插件目录文件超过允许大小");
  }
  let document: CatalogDocument;
  try {
    document = JSON.parse(body.toString("utf8")) as CatalogDocument;
  } catch {
    throw new Error("插件目录不是有效 JSON");
  }
  if (document.format !== 1 || !Array.isArray(document.plugins)) {
    throw new Error("插件目录格式无效");
  }
  let version = "unknown";
  try {
    const manifest = JSON.parse(
      readFileSync(join(dirname(catalogPath), "package.json"), "utf8"),
    ) as CatalogPackage;
    if (typeof manifest.version === "string" && manifest.version !== "") {
      version = manifest.version;
    }
  } catch {
    // The catalogue content is still usable when only its version is absent.
  }
  return { body, version };
}

export class PluginCatalogServer {
  private readonly catalogPath: string;
  private server: Server | null = null;
  private starting: Promise<PluginCatalogHandle> | null = null;
  private handle: PluginCatalogHandle | null = null;
  private catalog: { body: Buffer; version: string } | null = null;

  constructor(options: PluginCatalogServerOptions = {}) {
    this.catalogPath = options.catalogPath ?? defaultCatalogPath();
  }

  async start(): Promise<PluginCatalogHandle> {
    if (this.handle !== null) return this.handle;
    if (this.starting !== null) return await this.starting;
    this.starting = this.listen().catch((error) => {
      this.starting = null;
      throw error;
    });
    const handle = await this.starting;
    this.starting = null;
    return handle;
  }

  async close(): Promise<void> {
    if (this.starting !== null) {
      await this.starting.catch(() => undefined);
    }
    const server = this.server;
    this.server = null;
    this.handle = null;
    this.catalog = null;
    if (server === null || !server.listening) return;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error !== undefined) reject(error);
        else resolve();
      });
    });
  }

  private async listen(): Promise<PluginCatalogHandle> {
    this.catalog = readCatalog(this.catalogPath);
    const catalog = this.catalog;
    const server = createServer((request, response) => {
      const pathname = new URL(
        request.url ?? "/",
        "http://127.0.0.1",
      ).pathname;
      if (pathname !== CATALOG_ROUTE) {
        response.writeHead(404, {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        });
        response.end("Not found");
        return;
      }
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, {
          allow: "GET, HEAD",
          "cache-control": "no-store",
        });
        response.end();
        return;
      }
      response.writeHead(200, {
        "content-type": "application/json; charset=utf-8",
        "content-length": String(catalog.body.byteLength),
        "cache-control": "public, max-age=3600",
        etag: `"plugin-catalog-${catalog.version}"`,
      });
      if (request.method === "HEAD") response.end();
      else response.end(catalog.body);
    });

    await new Promise<void>((resolve, reject) => {
      const onError = (error: Error) => {
        server.off("listening", onListening);
        reject(error);
      };
      const onListening = () => {
        server.off("error", onError);
        resolve();
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(0, "127.0.0.1");
    });
    server.unref();
    this.server = server;
    const address = server.address() as AddressInfo | null;
    if (address === null || typeof address === "string") {
      await this.close();
      throw new Error("无法获取插件目录本地端口");
    }
    this.handle = {
      url: `http://127.0.0.1:${address.port}${CATALOG_ROUTE}`,
      version: catalog.version,
    };
    return this.handle;
  }
}
