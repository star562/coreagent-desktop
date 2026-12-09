import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type {
  ConnectorCatalog,
  ConnectorCatalogEntry,
  ConnectorCredentialResult,
  InstallConnectorResult,
} from "@coreagent/contracts";
import { isMap, parseDocument } from "yaml";

const MAX_INSTALLED = 64;
const NAME = /^[A-Za-z0-9_-]{1,32}$/;
const SERVER_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const CREDENTIAL_REF = /^[A-Za-z_][A-Za-z0-9_]*$/;
const PROFILE_NAME = "coreagent-p0";

/**
 * Minimal surface of dsh-armory's battle-tested MCP OAuth client. It handles
 * RFC 9728/8414 discovery, dynamic client registration, PKCE and the loopback
 * callback that actually opens the provider's consent page.
 */
interface ArmoryOAuthModule {
  beginAuthorization(options: {
    serverName: string;
    serverUrl: string;
    headers?: Record<string, string>;
    clientName?: string;
  }): Promise<{
    ok: boolean;
    sessionId: string;
    authorizeUrl: string;
    mode: string;
    hint?: string;
    error: string;
    manualTokenOnly?: boolean;
  }>;
  authorizationStatus(sessionId: string): {
    ok: boolean;
    status: string;
    error: string;
  };
  submitCallback(
    sessionId: string,
    callbackUrl: string,
  ): Promise<{ ok: boolean; status: string; error: string }>;
  cancelAuthorization(sessionId: string): { ok: boolean };
  ensureAccessToken(
    serverUrl: string,
  ): Promise<{ ok: boolean; accessToken: string; error: string }>;
}

interface ConnectorCredentialSpec {
  ref: string;
  label: string;
  placeholder: string | null;
  help: string | null;
  documentationUrl: string | null;
  location: "url" | "header";
  headerName: string | null;
  headerPrefix: string | null;
}

interface BundledEntry {
  id: string;
  name: string;
  description: string;
  serverName: string;
  url: string;
  categoryId: string;
  category: string;
  tags: string[];
  logo: string;
  homepage: string;
  auth: "public" | "oauth" | "token" | "unknown";
  examples: string[];
}

/**
 * Only an explicit catalog homepage is a human-facing provider page. An MCP
 * endpoint is an API transport, not an authorization page: opening its origin
 * dumps the user on a marketing site or bare login form while the connector
 * still waits for OAuth.
 */
function platformEntryUrl(homepage: string, endpoint: string): string | null {
  void endpoint;
  return homepage === "" ? null : safeLogo(homepage);
}

interface BundledCatalog {
  generatedAt: string;
  categories: Array<{ id: string; name: string }>;
  entries: BundledEntry[];
}

interface InstalledConnector {
  id: string;
  name: string;
  description: string;
  serverName: string;
  transport: "stdio" | "streamable-http";
  url: string | null;
  authMode: string;
  examples: string[];
  installedAt: string;
  oauthCredentialKey?: string;
  authorizeOnActivate?: boolean;
  credentialRef?: string;
  credentialHeaders?: Record<string, string>;
  credentialVersion?: number;
  authorizationSessionId?: string;
  authorizationStartedAt?: string;
  hostOAuth?: boolean;
  authorizationUrl?: string;
}

interface InstalledCatalog {
  version: 1;
  connectors: InstalledConnector[];
}

interface LiveConnectorStatus {
  state?: string;
  error?: string | null;
  authorizationPhase?: string | null;
  authorizationUrl?: string | null;
  authorizationError?: string | null;
}

type CatalogState =
  | "not-installed"
  | "installing"
  | "connecting"
  | "authorization-required"
  | "ready"
  | "failed"
  | "disabled";

function connectorState(value: string | undefined): CatalogState {
  switch (value) {
    case "connected":
      return "ready";
    case "connecting":
    case "reconnecting":
      return "connecting";
    case "disabled":
      return "disabled";
    case "waiting-authorization":
      return "authorization-required";
    case "waiting-credentials":
      return "authorization-required";
    case "closed":
    case "failed":
      return "failed";
    default:
      return "connecting";
  }
}

function ensurePrivateDirectory(path: string): string {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new Error("连接器目录不是安全目录");
  }
  chmodSync(path, 0o700);
  return realpathSync(path);
}

function credentialKeyFor(serverName: string): string {
  return `mcp-client/coreagent-${serverName}`;
}

function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function credentialRefsIn(value: string): string[] {
  return [...value.matchAll(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map(
    (match) => match[1]!,
  );
}

function credentialLabel(ref: string): string {
  const labels: Record<string, string> = {
    BAIDU_MAP_AK: "百度地图 AK",
    BAYUEGUA_API_KEY: "八月瓜 API Key",
    FAISCO_API_KEY: "凡科 API Key",
    GILDATA_TOKEN: "恒生聚源 Access Token",
    KUAIDI100_API_KEY: "快递100 API Key",
    SYSPETRO_MCP_API_KEY: "辛孚物 API Key",
    TENCENT_MAP_KEY: "腾讯地图 Key",
    TUSHARE_TOKEN: "Tushare Token",
    API_KEY: "API Key",
    SERVICE_TOKEN: "Access Token",
    IMA_ACCESS_TOKEN: "IMA 访问令牌",
    TENCNET_DOCS_ACCESS_TOKEN: "腾讯文档企业身份令牌",
    TENCENT_DOCS_ACCESS_TOKEN: "腾讯文档企业身份令牌",
  };
  return labels[ref] ?? ref.replaceAll("_", " ");
}

function credentialSpecFor(
  entry: BundledEntry,
  authentication: "oauth" | "token" | "public" | "unknown",
): ConnectorCredentialSpec | null {
  if (authentication !== "token") return null;
  const urlRefs = credentialRefsIn(entry.url);
  if (urlRefs.length > 0) {
    const ref = urlRefs[0]!;
    return {
      ref,
      label: credentialLabel(ref),
      placeholder:
        entry.id === "baidu-maps"
          ? "请使用百度地图开放平台的「服务器端」AK"
          : null,
      help: "凭据只保存在本机 DSH 凭据库中，连接时由 Runtime 注入，不会写入连接器配置或上传云端。",
      documentationUrl: safeHttpsUrl(entry.homepage),
      location: "url",
      headerName: null,
      headerPrefix: null,
    };
  }
  if (entry.id === "ima-mcp") {
    return {
      ref: "IMA_ACCESS_TOKEN",
      label: "IMA 访问令牌",
      placeholder: "粘贴 ima 网页端提供的访问令牌",
      help: "ima 目前没有提供标准 MCP OAuth 授权页，只支持 Authorization 访问令牌。请先在 ima 网页端登录并复制访问令牌；CoreAgent 不会再打开普通登录页冒充授权页。令牌只写入本机凭据库。",
      documentationUrl: "https://ima.qq.com/",
      location: "header",
      headerName: "Authorization",
      headerPrefix: "Bearer ",
    };
  }
  if (entry.id === "tencent-docs-oa") {
    return {
      ref: "TENCENT_DOCS_ACCESS_TOKEN",
      label: "腾讯文档企业身份令牌",
      placeholder: "粘贴企业 OneID 访问令牌",
      help: "腾讯文档企业版要求 X-Oneid-Access-Token 请求头。令牌只保存在本机，不会上传到 CoreAgent。",
      documentationUrl: "https://docs.qq.com/",
      location: "header",
      headerName: "X-Oneid-Access-Token",
      headerPrefix: null,
    };
  }
  return null;
}

function normalizeCredentialTemplate(value: string): string {
  return value.replace(
    /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g,
    (_match, ref: string) => `\${credential:${ref}}`,
  );
}

function safeLogo(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (/^asset:connector\/[A-Za-z0-9._-]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Reads the connector catalog bundled with the desktop app. The catalog is a
 * frozen snapshot of the official WorkBuddy MCP distribution: platform names,
 * descriptions, icons and HTTPS endpoints all come from that package.
 */
export class ConnectorCatalogService {
  private catalog: BundledCatalog | null = null;
  private armoryOAuth: Promise<ArmoryOAuthModule | null> | null = null;
  /**
   * Electron armory sessions that are actually alive in this process, keyed by
   * connector id. Persisted markers from a previous run are NOT live: their
   * loopback listener died with the old process, so they must never compete
   * with the Runtime's own OAuth flow.
   */
  private readonly liveOAuthSessions = new Map<string, string>();

  constructor(
    private readonly home: string,
    private readonly assetRoot = join(
      process.cwd(),
      "plugins",
      "coreagent-runtime",
      "assets",
      "connectors",
    ),
  ) {}

  private get root(): string {
    return ensurePrivateDirectory(join(this.home, "coreagent"));
  }

  private get installedPath(): string {
    return join(this.root, "connectors.json");
  }

  private get credentialsPath(): string {
    return join(this.home, ".credentials.yaml");
  }

  private get oauthModulePath(): string {
    return join(
      this.home,
      "profiles",
      PROFILE_NAME,
      "node_modules",
      "dsh-armory",
      "lib",
      "mcp-oauth.js",
    );
  }

  /**
   * The OAuth client is vendored next to the compiled Host so a fresh install
   * can run interactive authorization without depending on the user having
   * manually installed the dsh-armory plugin. The profile copy stays as a
   * fallback for older layouts.
   */
  private get vendoredOAuthPath(): string {
    return fileURLToPath(new URL("./mcp-oauth.js", import.meta.url));
  }

  /**
   * dsh-armory ships a complete MCP OAuth client. Loading it from the profile
   * (instead of copying it) keeps this behaviour aligned with the installed
   * plugin version and avoids a second, divergent OAuth implementation.
   */
  private armory(): Promise<ArmoryOAuthModule | null> {
    if (this.armoryOAuth !== null) return this.armoryOAuth;
    this.armoryOAuth = (async () => {
      // Prefer an installed dsh-armory when present (keeps behaviour aligned
      // with the plugin the user already has); fall back to the vendored copy
      // so a fresh install can still run interactive authorization.
      for (const path of [this.oauthModulePath, this.vendoredOAuthPath]) {
        if (!existsSync(path)) continue;
        try {
          const module = (await import(
            pathToFileURL(path).href
          )) as ArmoryOAuthModule;
          if (
            typeof module.beginAuthorization !== "function" ||
            typeof module.authorizationStatus !== "function"
          ) {
            continue;
          }
          return module;
        } catch {
          // Try the next candidate layout.
        }
      }
      return null;
    })();
    return this.armoryOAuth;
  }

  private bundled(): BundledCatalog {
    if (this.catalog !== null) return this.catalog;
    const raw = JSON.parse(
      readFileSync(join(this.assetRoot, "catalog.json"), "utf8"),
    ) as BundledCatalog;
    this.catalog = {
      generatedAt:
        typeof raw.generatedAt === "string"
          ? raw.generatedAt
          : new Date(0).toISOString(),
      categories: Array.isArray(raw.categories) ? raw.categories : [],
      entries: Array.isArray(raw.entries)
        ? raw.entries.filter(
            (row): row is BundledEntry =>
              typeof row?.id === "string" &&
              typeof row?.name === "string" &&
              typeof row?.serverName === "string" &&
              typeof row?.url === "string" &&
              row.url.startsWith("https://") &&
              (row.auth === "public" ||
                row.auth === "oauth" ||
                row.auth === "token" ||
                row.auth === "unknown"),
          )
        : [],
    };
    return this.catalog;
  }

  /** Resolve a bundled logo without exposing arbitrary filesystem paths. */
  asset(relativePath: string): string | null {
    const match = /^icons\/([A-Za-z0-9._-]+)$/.exec(relativePath);
    if (match === null) return null;
    const path = join(this.assetRoot, "icons", match[1]!);
    try {
      return readFileSync(path).toString("base64");
    } catch {
      return null;
    }
  }

  private installed(): InstalledCatalog {
    try {
      const value = JSON.parse(
        readFileSync(this.installedPath, "utf8"),
      ) as Partial<InstalledCatalog>;
      return {
        version: 1,
        connectors: Array.isArray(value.connectors)
          ? value.connectors.filter(
              (row): row is InstalledConnector =>
                typeof row?.id === "string" &&
                typeof row?.serverName === "string" &&
                (row?.transport === "stdio" ||
                  row?.transport === "streamable-http"),
            )
          : [],
      };
    } catch {
      return { version: 1, connectors: [] };
    }
  }

  /**
   * Keep previously installed connectors aligned with the bundled catalog.
   * Older builds marked token-only services as OAuth; without this migration
   * they keep using a stale credential key and never show the real auth mode.
   */
  private migrateInstalled(value: InstalledCatalog): InstalledCatalog {
    const bundled = new Map(
      this.bundled().entries.map((entry) => [entry.id, entry]),
    );
    let changed = false;
    const connectors = value.connectors.map((row) => {
      const entry = bundled.get(row.id);
      if (entry === undefined) return row;
      const spec = credentialSpecFor(entry, entry.auth);
      // Older builds persisted the MCP endpoint origin as `authorizationUrl`
      // even though no OAuth session ever existed. That URL is a homepage or
      // login page, not a consent page; keeping it would reopen the wrong page
      // even after the fallback code is gone.
      const staleAuthorizationUrl =
        typeof row.authorizationUrl === "string" &&
        typeof row.authorizationSessionId !== "string";
      const needsCredentialMetadata =
        spec !== null &&
        (row.credentialRef !== spec.ref ||
          row.url !== normalizeCredentialTemplate(entry.url) ||
          (spec.location === "header" &&
            row.credentialHeaders?.[spec.headerName ?? ""] !==
              `${spec.headerPrefix ?? ""}\${credential:${spec.ref}}`));
      // Electron armory markers persisted by an older build (or a previous
      // process) describe a loopback session that no longer exists. The
      // Runtime owns OAuth now, so stale markers are cleared and the connector
      // re-armed for host authorization. A fallback session that is still alive
      // in THIS process is left untouched so the two flows never compete.
      const liveSession =
        typeof row.authorizationSessionId === "string" &&
        this.liveOAuthSessions.get(row.id) === row.authorizationSessionId;
      const electronOAuthMarkers =
        row.hostOAuth !== undefined ||
        typeof row.authorizationSessionId === "string" ||
        typeof row.authorizationUrl === "string" ||
        typeof row.authorizationStartedAt === "string";
      const staleElectronOAuth = electronOAuthMarkers && !liveSession;
      const needsHostOAuth =
        entry.auth === "oauth" &&
        !liveSession &&
        (staleElectronOAuth || typeof row.oauthCredentialKey !== "string");
      if (
        row.authMode === entry.auth &&
        !needsCredentialMetadata &&
        !staleAuthorizationUrl &&
        !staleElectronOAuth &&
        !needsHostOAuth
      ) {
        return row;
      }
      changed = true;
      const rest: InstalledConnector = { ...row };
      delete rest.oauthCredentialKey;
      delete rest.authorizeOnActivate;
      if (staleAuthorizationUrl || staleElectronOAuth) {
        delete rest.authorizationUrl;
        delete rest.authorizationStartedAt;
        delete rest.authorizationSessionId;
        delete rest.hostOAuth;
      }
      return {
        ...rest,
        authMode: entry.auth,
        url: spec === null ? row.url : normalizeCredentialTemplate(entry.url),
        ...(spec === null
          ? {}
          : {
              credentialRef: spec.ref,
              ...(spec.location === "header" && spec.headerName !== null
                ? {
                    credentialHeaders: {
                      [spec.headerName]: `${spec.headerPrefix ?? ""}\${credential:${spec.ref}}`,
                    },
                  }
                : {}),
            }),
        ...(entry.auth === "oauth"
          ? {
              oauthCredentialKey: credentialKeyFor(entry.serverName),
              authorizeOnActivate: true,
            }
          : {}),
      };
    });
    if (!changed) return value;
    const next = { version: 1 as const, connectors };
    this.save(next);
    return next;
  }

  private save(value: InstalledCatalog): void {
    const path = this.installedPath;
    const temporary = `${path}.tmp-${process.pid}`;
    writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, {
      mode: 0o600,
    });
    chmodSync(temporary, 0o600);
    renameSync(temporary, path);
    chmodSync(path, 0o600);
  }

  private liveStatus(): Map<string, LiveConnectorStatus> {
    try {
      const value = JSON.parse(
        readFileSync(join(this.root, "connector-status.json"), "utf8"),
      ) as {
        updatedAt?: string;
        connectors?: Record<string, LiveConnectorStatus>;
      };
      const updatedAt = Date.parse(value.updatedAt ?? "");
      if (!Number.isFinite(updatedAt) || Date.now() - updatedAt > 60_000) {
        return new Map();
      }
      return new Map(Object.entries(value.connectors ?? {}));
    } catch {
      return new Map();
    }
  }

  /**
   * Whether the running Runtime exposes native MCP OAuth. `null` means the
   * status file is stale or predates the capability flag, so the caller must
   * infer support from observed authorization phases instead.
   */
  hostOAuthSupported(): boolean | null {
    try {
      const value = JSON.parse(
        readFileSync(join(this.root, "connector-status.json"), "utf8"),
      ) as { updatedAt?: string; oauthSupported?: unknown };
      const updatedAt = Date.parse(value.updatedAt ?? "");
      if (!Number.isFinite(updatedAt) || Date.now() - updatedAt > 60_000) {
        return null;
      }
      return typeof value.oauthSupported === "boolean"
        ? value.oauthSupported
        : null;
    } catch {
      return null;
    }
  }

  private credentialConfigured(ref: string): boolean {
    if (!CREDENTIAL_REF.test(ref)) return false;
    try {
      const document = parseDocument(
        readFileSync(this.credentialsPath, "utf8"),
        { prettyErrors: false, uniqueKeys: true },
      );
      if (document.errors.length > 0) return false;
      const root = document.toJS() as unknown;
      if (typeof root !== "object" || root === null || Array.isArray(root)) {
        return false;
      }
      const refs = (root as { refs?: unknown }).refs;
      if (typeof refs !== "object" || refs === null || Array.isArray(refs)) {
        return false;
      }
      const value = (refs as Record<string, unknown>)[ref];
      return typeof value === "string" && value.trim() !== "";
    } catch {
      return false;
    }
  }

  private writeCredential(ref: string, value: string): void {
    if (!CREDENTIAL_REF.test(ref)) {
      throw new Error("凭据引用格式无效");
    }
    const secret = value.trim();
    if (secret === "" || /[\u0000-\u001f\u007f]/.test(secret)) {
      throw new Error("凭据不能为空或包含控制字符");
    }
    const document = parseDocument(
      existsSync(this.credentialsPath)
        ? readFileSync(this.credentialsPath, "utf8")
        : "version: 1\nrefs: {}\nrecords: {}\n",
      { prettyErrors: true, uniqueKeys: true },
    );
    if (document.errors.length > 0) {
      throw new Error("本机 DSH 凭据文件格式无效，已停止写入");
    }
    if (!isMap(document.contents)) {
      throw new Error("本机 DSH 凭据文件根节点无效");
    }
    document.setIn(["version"], 1);
    document.setIn(["refs", ref], secret);
    const temporary = `${this.credentialsPath}.tmp-${process.pid}`;
    mkdirSync(this.home, { recursive: true, mode: 0o700 });
    writeFileSync(temporary, document.toString(), { mode: 0o600 });
    chmodSync(temporary, 0o600);
    renameSync(temporary, this.credentialsPath);
    chmodSync(this.credentialsPath, 0o600);
  }

  private credentialSpec(entry: BundledEntry): ConnectorCredentialSpec | null {
    const spec = credentialSpecFor(entry, entry.auth);
    if (spec === null || spec.documentationUrl !== null) return spec;
    return {
      ...spec,
      documentationUrl: safeHttpsUrl(entry.homepage),
    };
  }

  list(): ConnectorCatalog {
    const stored = this.migrateInstalled(this.installed());
    const installed = new Map(stored.connectors.map((row) => [row.id, row]));
    const live = this.liveStatus();
    const catalog = this.bundled();
    const describe = (input: {
      id: string;
      name: string;
      description: string;
      serverName: string;
      url: string;
      logo: string | null;
      category: string;
      tags: string[];
      homepage: string | null;
      authMode: string;
      authorizationMode: "oauth" | "token" | "public" | "unknown";
      providerActionUrl: string | null;
      requiresAuthorization: boolean;
      examples: string[];
      credentialSpec: ConnectorCredentialSpec | null;
    }): ConnectorCatalogEntry => {
      const local = installed.get(input.id);
      const status = local === undefined ? undefined : live.get(input.serverName);
      const credentialConfigured =
        input.credentialSpec === null
          ? false
          : this.credentialConfigured(input.credentialSpec.ref);
      const authorizationPhase = status?.authorizationPhase ?? null;
      const rawError =
        typeof status?.authorizationError === "string" &&
        status.authorizationError !== ""
          ? status.authorizationError
          : typeof status?.error === "string" && status.error !== ""
            ? status.error
            : null;
      const state: CatalogState =
        local === undefined
          ? "not-installed"
          : local.hostOAuth === true
            ? this.credentialConfigured(
                local.credentialRef ?? `MISSING_${local.id}`,
              )
              ? connectorState(status?.state)
              : "authorization-required"
          : local.authMode === "token" &&
              input.credentialSpec !== null &&
              !credentialConfigured
            ? "authorization-required"
          : status === undefined &&
              local.authMode === "oauth" &&
              (local as InstalledConnector & { authorizeOnActivate?: boolean })
                .authorizeOnActivate === true
            ? "authorization-required"
          : authorizationPhase === "waiting-browser" ||
              authorizationPhase === "starting"
            ? "authorization-required"
            : local.authMode === "token" &&
                rawError !== null &&
                /authorization|unauthorized|401|missing/i.test(rawError)
              ? "failed"
            : connectorState(status?.state);
      // While authorization is pending the Host mcp-client inevitably logs a
      // bare 401 startup error (it has no token yet). Surfacing that raw text
      // reads as "authorization failed" even though the browser flow is live.
      const displayError =
        state === "authorization-required" ? null : rawError;
      // Only an electron armory session that is alive in this process may
      // surface its own consent URL. Otherwise the Runtime's host OAuth URL
      // wins, and a persisted URL from a dead session is never reopened.
      const liveElectronSession =
        typeof local?.authorizationSessionId === "string" &&
        this.liveOAuthSessions.get(input.id) === local.authorizationSessionId;
      const localAuthorizationUrl =
        typeof local?.authorizationUrl === "string" &&
        local.authorizationUrl.startsWith("https://")
          ? local.authorizationUrl
          : null;
      const hostAuthorizationUrl =
        typeof status?.authorizationUrl === "string" &&
        status.authorizationUrl !== ""
          ? status.authorizationUrl
          : null;
      const authorizationUrl =
        state === "ready" || authorizationPhase === "authorized"
          ? null
          : liveElectronSession
            ? localAuthorizationUrl ?? hostAuthorizationUrl
            : hostAuthorizationUrl;
      return {
        ...input,
        transport: "streamable-http",
        loginUrl: input.requiresAuthorization
          ? platformEntryUrl(input.homepage ?? "", input.url)
          : null,
        authorizationMode:
          local?.hostOAuth === true ? "oauth" : input.authorizationMode,
        providerActionUrl: input.providerActionUrl,
        authorizationPhase,
        authorizationUrl,
        authorizationError:
          state === "authorization-required"
            ? null
            : typeof status?.authorizationError === "string"
            ? status.authorizationError
            : null,
        authorizationSupported:
          local?.hostOAuth === true ||
          typeof local?.oauthCredentialKey === "string" ||
          (input.authMode !== "public" &&
            (authorizationPhase === "waiting-browser" ||
              authorizationPhase === "authorized")),
        credential:
          input.credentialSpec === null
            ? null
            : {
                ...input.credentialSpec,
                configured: credentialConfigured,
              },
        installed: local !== undefined,
        state,
        lastError: displayError,
      };
    };
    const entries: ConnectorCatalogEntry[] = catalog.entries.map((entry) =>
      describe({
        id: entry.id,
        name: entry.name,
        description: entry.description,
        serverName: entry.serverName,
        url: entry.url,
        logo: safeLogo(entry.logo),
        category: entry.category,
        tags: entry.tags,
        homepage: entry.homepage === "" ? null : safeLogo(entry.homepage),
        authMode: entry.auth,
        authorizationMode: entry.auth,
        providerActionUrl:
          entry.auth === "oauth" || entry.auth === "unknown"
            ? platformEntryUrl(entry.homepage ?? "", entry.url)
            : null,
        requiresAuthorization:
          entry.auth === "oauth" ||
          entry.auth === "token" ||
          entry.auth === "unknown",
        examples: entry.examples,
        credentialSpec: this.credentialSpec(entry),
      }),
    );
    const bundledIds = new Set(catalog.entries.map((row) => row.id));
    for (const local of installed.values()) {
      if (bundledIds.has(local.id)) continue;
      entries.push(
        describe({
          id: local.id,
          name: local.name,
          description: local.description,
          serverName: local.serverName,
          url: local.url ?? "",
          logo: null,
          category: "自定义",
          tags: ["自定义 MCP"],
          homepage: null,
          authMode: local.authMode,
          authorizationMode:
            local.authMode === "oauth" ||
            local.authMode === "token" ||
            local.authMode === "public"
              ? local.authMode
              : "unknown",
          providerActionUrl:
            local.authMode === "oauth" || local.authMode === "unknown"
              ? platformEntryUrl("", local.url ?? "")
              : null,
          requiresAuthorization: local.authMode === "oauth",
          examples: Array.isArray(local.examples) ? local.examples : [],
          credentialSpec: null,
        }),
      );
    }
    return {
      generatedAt: catalog.generatedAt,
      categories: catalog.categories,
      entries,
    };
  }

  install(id: string): InstallConnectorResult {
    const entry = this.bundled().entries.find((row) => row.id === id);
    if (!entry) {
      return {
        ok: false,
        id: null,
        serverName: null,
        phase: "failed",
        authorizationUrl: null,
        message: "连接器目录中没有该服务",
      };
    }
    if (!SERVER_ID.test(entry.serverName)) {
      return {
        ok: false,
        id,
        serverName: null,
        phase: "failed",
        authorizationUrl: null,
        message: "连接器服务标识无效",
      };
    }
    const installed = this.migrateInstalled(this.installed());
    if (installed.connectors.some((row) => row.id === id)) {
      if (entry.auth === "oauth") {
        const credentialKey = credentialKeyFor(entry.serverName);
        this.save({
          version: 1,
          connectors: installed.connectors.map((row) =>
            row.id === id
              ? {
                  ...row,
                  authMode: "oauth",
                  oauthCredentialKey:
                    typeof row.oauthCredentialKey === "string"
                      ? row.oauthCredentialKey
                      : credentialKey,
                  authorizeOnActivate: true,
                }
              : row,
          ),
        });
        return {
          ok: true,
          id,
          serverName: entry.serverName,
          phase: "authorization-required",
          authorizationUrl: null,
          message: `${entry.name} 已安装，正在重新申请官方授权页`,
        };
      }
      return {
        ok: true,
        id,
        serverName: entry.serverName,
        phase: "configured",
        authorizationUrl: null,
        message: `${entry.name} 已安装`,
      };
    }
    if (installed.connectors.length >= MAX_INSTALLED) {
      return {
        ok: false,
        id,
        serverName: null,
        phase: "failed",
        authorizationUrl: null,
        message: `最多添加 ${MAX_INSTALLED} 个连接器`,
      };
    }
    this.save({
      version: 1,
      connectors: [
        ...installed.connectors,
        {
          id: entry.id,
          name: entry.name,
          description: entry.description,
          serverName: entry.serverName,
          transport: "streamable-http",
          url:
            credentialSpecFor(entry, entry.auth) === null
              ? entry.url
              : normalizeCredentialTemplate(entry.url),
          authMode: entry.auth,
          examples: entry.examples,
          installedAt: new Date().toISOString(),
          ...(credentialSpecFor(entry, entry.auth) === null
            ? {}
            : {
                credentialRef: credentialSpecFor(entry, entry.auth)!.ref,
                ...(credentialSpecFor(entry, entry.auth)!.location ===
                  "header" &&
                credentialSpecFor(entry, entry.auth)!.headerName !== null
                  ? {
                      credentialHeaders: {
                        [credentialSpecFor(entry, entry.auth)!.headerName!]:
                          `${credentialSpecFor(entry, entry.auth)!.headerPrefix ?? ""}\${credential:${credentialSpecFor(entry, entry.auth)!.ref}}`,
                      },
                    }
                  : {}),
              }),
          ...(entry.auth === "oauth"
            ? {
                oauthCredentialKey: credentialKeyFor(entry.serverName),
                authorizeOnActivate: true,
              }
            : {}),
        },
      ],
    });
    return {
      ok: true,
      id,
      serverName: entry.serverName,
      phase: entry.auth === "oauth" ? "authorization-required" : "configured",
      authorizationUrl: null,
      message:
        entry.auth === "oauth"
          ? `${entry.name} 已添加，正在向服务方申请官方授权页`
          : entry.auth === "token"
            ? `${entry.name} 已添加；该服务需要服务方令牌，CoreAgent 不会伪造登录授权`
            : entry.auth === "unknown"
              ? `${entry.name} 已添加；该服务未声明标准 OAuth，需在服务方确认接入方式`
          : `${entry.name} 已添加，正在建立连接`,
    };
  }

  /** Re-arm the one-shot marker consumed by the Runtime. */
  authorize(id: string): InstallConnectorResult {
    const installed = this.migrateInstalled(this.installed());
    const row = installed.connectors.find((item) => item.id === id);
    if (!row) {
      return {
        ok: false,
        id,
        serverName: null,
        phase: "failed",
        authorizationUrl: null,
        message: "该连接器尚未添加",
      };
    }
    if (row.authMode !== "oauth") {
      return {
        ok: false,
        id,
        serverName: row.serverName,
        phase: "failed",
        authorizationUrl: null,
        message:
          row.authMode === "token"
            ? "该服务需要服务方令牌，不支持 OAuth 登录"
            : "该服务未声明标准 OAuth 授权",
      };
    }
    const credentialKey =
      typeof row.oauthCredentialKey === "string"
        ? row.oauthCredentialKey
        : credentialKeyFor(row.serverName);
    this.save({
      version: 1,
      connectors: installed.connectors.map((item) =>
        item.id === id
          ? {
              ...item,
              oauthCredentialKey: credentialKey,
              authorizeOnActivate: true,
            }
          : item,
      ),
    });
    return {
      ok: true,
      id,
      serverName: row.serverName,
      phase: "authorization-required",
      authorizationUrl: null,
      message: `${row.name} 已重新发起授权，Runtime 正在探测服务方的 OAuth 能力`,
    };
  }

  /**
   * Fallback OAuth flow through the vendored dsh-armory client, used only when
   * the Runtime cannot drive native MCP OAuth. Returns the provider's consent
   * URL so the Host can open it immediately; completion runs in the background
   * and swaps the resulting token into the connector's static header.
   */
  async beginOAuth(id: string): Promise<InstallConnectorResult> {
    const installed = this.migrateInstalled(this.installed());
    const row = installed.connectors.find((item) => item.id === id);
    if (
      !row ||
      (row.authMode !== "oauth" &&
        row.authMode !== "token" &&
        row.authMode !== "unknown")
    ) {
      return {
        ok: false,
        id,
        serverName: row?.serverName ?? null,
        phase: "failed",
        authorizationUrl: null,
        message: row
          ? "该连接器不需要交互式授权"
          : "该连接器尚未添加",
      };
    }
    const module = await this.armory();
    if (module === null) {
      return {
        ok: false,
        id,
        serverName: row.serverName,
        phase: "failed",
        authorizationUrl: null,
        message:
          "内置 OAuth 组件不可用，请先安装 dsh-armory 插件后重试",
      };
    }
    const serverUrl = this.effectiveUrl(row);
    if (serverUrl === null) {
      return {
        ok: false,
        id,
        serverName: row.serverName,
        phase: "failed",
        authorizationUrl: null,
        message: "连接器地址无效",
      };
    }
    try {
      const result = await this.withDshHome(() =>
        module.beginAuthorization({
          serverName: row.serverName,
          serverUrl,
          headers: this.staticHeaders(row),
          clientName: "CoreAgent",
        }),
      );
      if (!result.ok || !result.authorizeUrl.startsWith("https://")) {
        this.save({
          version: 1,
          connectors: installed.connectors.map((item) => {
            if (item.id !== id) return item;
            const { oauthCredentialKey: _key, ...rest } = item;
            return { ...rest, authorizeOnActivate: false };
          }),
        });
        this.liveOAuthSessions.delete(id);
        return {
          ok: false,
          id,
          serverName: row.serverName,
          phase: "failed",
          authorizationUrl: null,
          message: [
            result.error ||
              "服务方未返回标准 OAuth 授权页，无法自动完成登录授权",
            result.hint,
            result.manualTokenOnly === true
              ? "该服务方没有提供标准 OAuth 授权页，请在连接器详情中配置访问令牌。"
              : "",
          ]
            .filter((value): value is string => typeof value === "string" && value !== "")
            .join("\n"),
        };
      }
      this.save({
        version: 1,
        connectors: installed.connectors.map((item) => {
          if (item.id !== id) return item;
          const { oauthCredentialKey: _key, ...rest } = item;
          return {
            ...rest,
            authorizationSessionId: result.sessionId,
            authorizationStartedAt: new Date().toISOString(),
            // Fallback path only: the Runtime has no native MCP OAuth, so the
            // vendored armory client drives the flow. Dropping both SDK markers
            // keeps the Runtime from replaying `startAuthorization` against a
            // registration that cannot authorize.
            authorizeOnActivate: false,
            hostOAuth: true,
            authorizationUrl: result.authorizeUrl,
          };
        }),
      });
      this.liveOAuthSessions.set(id, result.sessionId);
      this.watchAuthorization(id, row.serverName, serverUrl, result.sessionId);
      return {
        ok: true,
        id,
        serverName: row.serverName,
        phase: "authorization-required",
        authorizationUrl: result.authorizeUrl,
        message:
          result.mode === "manual-callback"
            ? `${row.name}：请在浏览器完成授权，然后把跳转后的完整地址粘贴回来`
            : `${row.name}：已在浏览器打开官方授权页，完成后会自动连接`,
      };
    } catch (error) {
      this.liveOAuthSessions.delete(id);
      return {
        ok: false,
        id,
        serverName: row.serverName,
        phase: "failed",
        authorizationUrl: null,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /** Status probe for the UI and for manual-callback fallbacks. */
  async oauthProgress(id: string): Promise<InstallConnectorResult> {
    const installed = this.installed();
    const row = installed.connectors.find((item) => item.id === id);
    if (!row) {
      return {
        ok: false,
        id,
        serverName: null,
        phase: "failed",
        authorizationUrl: null,
        message: "该连接器尚未添加",
      };
    }
    const result = await this.completeIfAuthorized(row);
    if (result === "authorized") {
      return {
        ok: true,
        id,
        serverName: row.serverName,
        phase: "authorized",
        authorizationUrl: null,
        message: `${row.name} 授权完成，正在重连`,
      };
    }
    return {
      ok: true,
      id,
      serverName: row.serverName,
      phase: "authorization-required",
      authorizationUrl: null,
      message:
        result === "pending"
          ? `${row.name} 正在等待服务方授权完成`
          : `${row.name} 尚未完成授权，请重新打开授权页`,
    };
  }

  /**
   * Manual-callback seam: providers that only accept a custom scheme cannot
   * complete on loopback, so the user pastes the browser's redirect URL and we
   * exchange the code here.
   */
  async completeOAuthCallback(
    id: string,
    callbackUrl: string,
  ): Promise<InstallConnectorResult> {
    const installed = this.installed();
    const row = installed.connectors.find((item) => item.id === id);
    if (!row || typeof row.authorizationSessionId !== "string") {
      return {
        ok: false,
        id,
        serverName: row?.serverName ?? null,
        phase: "failed",
        authorizationUrl: null,
        message: "没有进行中的授权，请先点击重新授权",
      };
    }
    const module = await this.armory();
    if (module === null || typeof module.submitCallback !== "function") {
      return {
        ok: false,
        id,
        serverName: row.serverName,
        phase: "failed",
        authorizationUrl: null,
        message: "内置 OAuth 组件不可用",
      };
    }
    const trimmed = callbackUrl.trim();
    if (trimmed === "" || trimmed.length > 8_192) {
      return {
        ok: false,
        id,
        serverName: row.serverName,
        phase: "failed",
        authorizationUrl: null,
        message: "请粘贴浏览器地址栏里的完整回调地址",
      };
    }
    const outcome = await this.withDshHome(() =>
      module.submitCallback(row.authorizationSessionId as string, trimmed),
    );
    if (!outcome.ok) {
      return {
        ok: false,
        id,
        serverName: row.serverName,
        phase: "authorization-required",
        authorizationUrl: null,
        message: outcome.error || "回调地址未通过校验",
      };
    }
    const completed = await this.completeIfAuthorized(row);
    return completed === "authorized"
      ? {
          ok: true,
          id,
          serverName: row.serverName,
          phase: "authorized",
          authorizationUrl: null,
          message: `${row.name} 授权完成，正在重连`,
        }
      : {
          ok: false,
          id,
          serverName: row.serverName,
          phase: "failed",
          authorizationUrl: null,
          message: "已收到回调，但换取令牌失败，请重新发起授权",
        };
  }

  private effectiveUrl(row: InstalledConnector): string | null {
    const raw = typeof row.url === "string" ? row.url : "";
    const stripped = raw.replace(/\$\{credential:[^}]+\}/g, "").trim();
    const candidates = [raw, stripped];
    for (const value of candidates) {
      try {
        const parsed = new URL(value);
        if (parsed.protocol === "https:") return parsed.toString();
      } catch {
        // try the next candidate
      }
    }
    try {
      const parsed = new URL(stripped.replace(/[?&]$/, ""));
      return parsed.protocol === "https:" ? parsed.toString() : null;
    } catch {
      return null;
    }
  }

  private staticHeaders(row: InstalledConnector): Record<string, string> {
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(row.credentialHeaders ?? {})) {
      if (typeof value !== "string" || /\$\{credential:/.test(value)) continue;
      headers[key] = value;
    }
    return headers;
  }

  private async withDshHome<T>(run: () => Promise<T> | T): Promise<T> {
    const previous = process.env.DSH_HOME;
    process.env.DSH_HOME = this.home;
    try {
      return await run();
    } finally {
      if (previous === undefined) delete process.env.DSH_HOME;
      else process.env.DSH_HOME = previous;
    }
  }

  /**
   * Poll the armory session until it completes, then persist the bearer token
   * so the Runtime can reconnect with a static Authorization header.
   */
  private watchAuthorization(
    id: string,
    serverName: string,
    serverUrl: string,
    sessionId: string,
  ): void {
    const deadline = Date.now() + 8 * 60_000;
    const timer = setInterval(() => {
      const fresh = this.installed().connectors.find(
        (item) => item.id === id,
      );
      if (
        fresh === undefined ||
        fresh.authorizationSessionId !== sessionId ||
        Date.now() > deadline
      ) {
        clearInterval(timer);
        return;
      }
      void this.completeIfAuthorized(fresh).then((status) => {
        if (status === "authorized") clearInterval(timer);
      });
    }, 3_000);
    if (typeof timer.unref === "function") timer.unref();
  }

  private async completeIfAuthorized(
    row: InstalledConnector,
  ): Promise<"authorized" | "pending" | "unavailable"> {
    const sessionId = row.authorizationSessionId;
    const module = await this.armory();
    if (module === null || typeof sessionId !== "string") return "unavailable";
    const status = await this.withDshHome(() =>
      module.authorizationStatus(sessionId),
    );
    if (!status.ok || status.status !== "authorized") {
      return status.status === "pending" ? "pending" : "unavailable";
    }
    const serverUrl = this.effectiveUrl(row);
    if (serverUrl === null) return "unavailable";
    const token = await this.withDshHome(() =>
      module.ensureAccessToken(serverUrl),
    );
    if (!token.ok || token.accessToken === "") return "unavailable";
    const ref = `COREAGENT_OAUTH_${row.serverName
      .replace(/[^A-Za-z0-9]/g, "_")
      .toUpperCase()}`;
    try {
      this.writeCredential(ref, token.accessToken);
    } catch {
      return "unavailable";
    }
    const installed = this.installed();
    this.save({
      version: 1,
      connectors: installed.connectors.map((item) => {
        if (item.id !== row.id) return item;
        const {
          oauthCredentialKey: _oauthKey,
          authorizeOnActivate: _authorize,
          authorizationSessionId: _sessionId,
          authorizationStartedAt: _startedAt,
          authorizationUrl: _url,
          ...rest
        } = item;
        return {
          ...rest,
          hostOAuth: false,
          credentialRef: ref,
          credentialHeaders: {
            Authorization: `Bearer \${credential:${ref}}`,
          },
          credentialVersion: Date.now(),
        };
      }),
    });
    this.liveOAuthSessions.delete(row.id);
    return "authorized";
  }

  saveCredential(
    id: string,
    value: string,
  ): ConnectorCredentialResult {
    const installed = this.migrateInstalled(this.installed());
    const row = installed.connectors.find((item) => item.id === id);
    const entry = this.bundled().entries.find((item) => item.id === id);
    if (row === undefined || entry === undefined) {
      return {
        ok: false,
        id,
        message: "该连接器尚未添加",
        credentialConfigured: false,
        state: "not-installed",
      };
    }
    const spec = credentialSpecFor(entry, entry.auth);
    if (entry.auth !== "token" || spec === null) {
      return {
        ok: false,
        id,
        message: "该连接器不接受令牌凭据",
        credentialConfigured: false,
        state: row.authMode === "token" ? "failed" : "authorization-required",
      };
    }
    try {
      this.writeCredential(spec.ref, value);
    } catch (error) {
      return {
        ok: false,
        id,
        message: error instanceof Error ? error.message : String(error),
        credentialConfigured: false,
        state: "failed",
      };
    }
    this.save({
      version: 1,
      connectors: installed.connectors.map((item) =>
        item.id === id
          ? {
              ...item,
              url: normalizeCredentialTemplate(entry.url),
              credentialRef: spec.ref,
              credentialVersion: Date.now(),
              ...(spec.location === "header" && spec.headerName !== null
                ? {
                    credentialHeaders: {
                      [spec.headerName]: `${spec.headerPrefix ?? ""}\${credential:${spec.ref}}`,
                    },
                  }
                : {}),
            }
          : item,
      ),
    });
    const current = this.list().entries.find((item) => item.id === id);
    return {
      ok: true,
      id,
      message:
        current?.state === "ready"
          ? `${row.name} 已连接`
          : `${row.name} 的凭据已安全保存，正在等待 Runtime 确认连接`,
      credentialConfigured: true,
      state: current?.state ?? "connecting",
    };
  }

  remove(id: string): InstallConnectorResult {
    const installed = this.installed();
    const row = installed.connectors.find((item) => item.id === id);
    if (!row) {
      return {
        ok: false,
        id,
        serverName: null,
        phase: "failed",
        authorizationUrl: null,
        message: "该连接器尚未安装",
      };
    }
    this.save({
      version: 1,
      connectors: installed.connectors.filter((item) => item.id !== id),
    });
    this.liveOAuthSessions.delete(id);
    return {
      ok: true,
      id,
      serverName: row.serverName,
      phase: "configured",
      authorizationUrl: null,
      message: `${row.name} 已移除`,
    };
  }

  addCustom(input: {
    name: string;
    description: string;
    serverName: string;
    url: string;
  }): InstallConnectorResult {
    if (!NAME.test(input.serverName)) {
      return {
        ok: false,
        id: null,
        serverName: null,
        phase: "failed",
        authorizationUrl: null,
        message: "服务标识只能包含字母、数字、下划线和连字符",
      };
    }
    const installed = this.installed();
    if (
      installed.connectors.some(
        (row) => row.serverName === input.serverName,
      )
    ) {
      return {
        ok: false,
        id: null,
        serverName: null,
        phase: "failed",
        authorizationUrl: null,
        message: `服务标识 ${input.serverName} 已被占用`,
      };
    }
    const id = `custom-${input.serverName}`;
    this.save({
      version: 1,
      connectors: [
        ...installed.connectors,
        {
          id,
          name: input.name,
          description: input.description,
          serverName: input.serverName,
          transport: "streamable-http",
          url: input.url,
          authMode: "custom",
          examples: [],
          installedAt: new Date().toISOString(),
        },
      ],
    });
    return {
      ok: true,
      id,
      serverName: input.serverName,
      phase: "configured",
      authorizationUrl: null,
      message: `${input.name} 已添加，请确认服务端授权`,
    };
  }
}
