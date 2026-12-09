import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ConnectorCatalogService } from "../apps/desktop/electron/connector-catalog.js";

const homes: string[] = [];
function makeHome() {
  const home = mkdtempSync(join(tmpdir(), "coreagent-connector-test-"));
  homes.push(home);
  return home;
}

afterEach(() => {
  for (const home of homes.splice(0)) {
    rmSync(home, { recursive: true, force: true });
  }
});

function writeStatus(home: string, connectors: Record<string, unknown>) {
  const dir = join(home, "coreagent");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(
    join(dir, "connector-status.json"),
    JSON.stringify({
      updatedAt: new Date().toISOString(),
      connectors,
    }),
    { mode: 0o600 },
  );
}

describe("connector catalog", () => {
  it("does not claim a connector is connected without a runtime report", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("lexiang");
    const entry = catalog.list().entries.find((row) => row.id === "lexiang");
    expect(entry?.installed).toBe(true);
    expect(entry?.state).toBe("authorization-required");
  });

  it("surfaces the provider authorization URL without claiming a connection", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("lexiang");
    writeStatus(home, {
      lexiang: {
        state: "connecting",
        error: null,
        authorizationPhase: "waiting-browser",
        authorizationUrl: "https://auth.example.com/oauth/start",
      },
    });
    const entry = catalog.list().entries.find((row) => row.id === "lexiang");
    expect(entry?.state).toBe("authorization-required");
    expect(entry?.authorizationPhase).toBe("waiting-browser");
    expect(entry?.authorizationUrl).toBe(
      "https://auth.example.com/oauth/start",
    );
  });

  it("surfaces a real failure diagnostic from the runtime", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("lexiang");
    writeStatus(home, {
      lexiang: {
        state: "failed",
        error: "HTTP 401 unauthorized",
        tools: 0,
      },
    });
    const entry = catalog.list().entries.find((row) => row.id === "lexiang");
    expect(entry?.state).toBe("failed");
    expect(entry?.lastError).toContain("401");
  });

  it("ignores a stale status file from a stopped runtime", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("lexiang");
    const dir = join(home, "coreagent");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(
      join(dir, "connector-status.json"),
      JSON.stringify({
        updatedAt: new Date(Date.now() - 30 * 60_000).toISOString(),
        connectors: { lexiang: { state: "connected", error: null } },
      }),
      { mode: 0o600 },
    );
    const entry = catalog.list().entries.find((row) => row.id === "lexiang");
    // The stale "connected" report is discarded. An OAuth connector with a
    // pending authorization marker is waiting for the provider, not connected.
    expect(entry?.state).toBe("authorization-required");
  });

  it("keeps custom MCP servers in the catalog", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    const created = catalog.addCustom({
      name: "内部知识库",
      description: "内部资料",
      serverName: "internal-kb",
      url: "https://mcp.example.com/mcp",
    });
    expect(created.ok).toBe(true);
    const entry = catalog
      .list()
      .entries.find((row) => row.serverName === "internal-kb");
    expect(entry?.name).toBe("内部知识库");
  });

  it("does not treat the MCP endpoint origin as an OAuth login page", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    const entry = catalog
      .list()
      .entries.find((row) => row.id === "135ai-editor");
    expect(entry?.requiresAuthorization).toBe(true);
    expect(entry?.loginUrl).toBeNull();
    expect(entry?.providerActionUrl).toBeNull();
  });

  it("returns no URL when the provider has no standard OAuth discovery", async () => {
    const home = makeHome();
    const armoryDir = join(
      home,
      "profiles",
      "coreagent-p0",
      "node_modules",
      "dsh-armory",
      "lib",
    );
    mkdirSync(armoryDir, { recursive: true });
    writeFileSync(
      join(armoryDir, "mcp-oauth.js"),
      [
        "export async function beginAuthorization() {",
        "  return { ok: false, error: '没有 OAuth 元数据', manualTokenOnly: true };",
        "}",
        "export function authorizationStatus() {",
        "  return { ok: false, status: 'failed', error: 'unavailable' };",
        "}",
      ].join("\n"),
      { mode: 0o600 },
    );
    const catalog = new ConnectorCatalogService(home);
    catalog.install("135ai-editor");
    const result = await catalog.beginOAuth("135ai-editor");
    expect(result.ok).toBe(false);
    expect(result.authorizationUrl).toBeNull();
    expect(result.message).toContain("没有 OAuth 元数据");
    expect(result.message).toContain("没有提供标准 OAuth 授权页");
  });

  it("discovers a real consent URL for a token-declared connector", async () => {
    const home = makeHome();
    const armoryDir = join(
      home,
      "profiles",
      "coreagent-p0",
      "node_modules",
      "dsh-armory",
      "lib",
    );
    mkdirSync(armoryDir, { recursive: true });
    writeFileSync(
      join(armoryDir, "mcp-oauth.js"),
      [
        "export async function beginAuthorization() {",
        "  return {",
        "    ok: true,",
        "    sessionId: 'oauth-session',",
        "    authorizeUrl: 'https://auth.example.com/consent?state=real',",
        "    mode: 'loopback',",
        "    error: ''",
        "  };",
        "}",
        "export function authorizationStatus() {",
        "  return { ok: true, status: 'pending', error: '' };",
        "}",
        "export async function ensureAccessToken() {",
        "  return { ok: false, accessToken: '', error: 'pending' };",
        "}",
      ].join("\n"),
      { mode: 0o600 },
    );
    const catalog = new ConnectorCatalogService(home);
    catalog.install("ima-mcp");
    const result = await catalog.beginOAuth("ima-mcp");
    expect(result.ok).toBe(true);
    expect(result.authorizationUrl).toBe(
      "https://auth.example.com/consent?state=real",
    );
    const persisted = JSON.parse(
      readFileSync(join(home, "coreagent", "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{
        id: string;
        hostOAuth?: boolean;
        authorizationUrl?: string;
      }>;
    };
    const row = persisted.connectors.find((item) => item.id === "ima-mcp");
    expect(row?.hostOAuth).toBe(true);
    expect(row?.authorizationUrl).toBe(
      "https://auth.example.com/consent?state=real",
    );
    // A fallback session that is alive in this process keeps its own consent
    // URL; migration must not strip it or hand the flow to the host.
    const entry = catalog.list().entries.find((item) => item.id === "ima-mcp");
    expect(entry?.authorizationMode).toBe("oauth");
    expect(entry?.authorizationUrl).toBe(
      "https://auth.example.com/consent?state=real",
    );
    const stillPersisted = JSON.parse(
      readFileSync(join(home, "coreagent", "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{
        id: string;
        hostOAuth?: boolean;
        authorizationSessionId?: string;
      }>;
    };
    const liveRow = stillPersisted.connectors.find(
      (item) => item.id === "ima-mcp",
    );
    expect(liveRow?.hostOAuth).toBe(true);
    expect(liveRow?.authorizationSessionId).toBe("oauth-session");
  });

  it("migrates stale electron OAuth markers off a token-only connector", () => {
    const home = makeHome();
    const dir = join(home, "coreagent");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(
      join(dir, "connectors.json"),
      JSON.stringify({
        version: 1,
        connectors: [
          {
            id: "ima-mcp",
            name: "IMA",
            description: "",
            serverName: "ima-mcp",
            transport: "streamable-http",
            url: null,
            authMode: "token",
            examples: [],
            installedAt: new Date().toISOString(),
            hostOAuth: true,
            authorizationSessionId: "oauth-session",
            authorizationUrl: "https://auth.example.com/consent",
          },
        ],
      }),
      { mode: 0o600 },
    );
    const catalog = new ConnectorCatalogService(home);
    const entry = catalog.list().entries.find((row) => row.id === "ima-mcp");
    // The persisted electron session is dead (no live process owns it), so the
    // connector reverts to its catalog-declared token mode and the stale
    // consent URL is never surfaced again.
    expect(entry?.authorizationMode).toBe("token");
    expect(entry?.state).toBe("authorization-required");
    expect(entry?.authorizationUrl).toBeNull();
    const persisted = JSON.parse(
      readFileSync(join(dir, "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{
        hostOAuth?: boolean;
        authorizationSessionId?: string;
        authorizationUrl?: string;
      }>;
    };
    expect(persisted.connectors[0]?.hostOAuth).toBeUndefined();
    expect(persisted.connectors[0]?.authorizationSessionId).toBeUndefined();
    expect(persisted.connectors[0]?.authorizationUrl).toBeUndefined();
  });

  it("re-arms a stale OAuth connector for host authorization and clears electron markers", () => {
    const home = makeHome();
    const dir = join(home, "coreagent");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(
      join(dir, "connectors.json"),
      JSON.stringify({
        version: 1,
        connectors: [
          {
            id: "bazhuayu",
            name: "八爪鱼",
            description: "",
            serverName: "bazhuayu",
            transport: "streamable-http",
            url: "https://mcp.bazhuayu.com",
            authMode: "oauth",
            examples: [],
            installedAt: new Date().toISOString(),
            authorizeOnActivate: false,
            authorizationSessionId: "dead-electron-session",
            authorizationStartedAt: new Date().toISOString(),
            hostOAuth: true,
            authorizationUrl:
              "https://identity.bazhuayu.com/connect/authorize?client_id=electron",
          },
        ],
      }),
      { mode: 0o600 },
    );
    writeStatus(home, {
      bazhuayu: {
        state: "waiting-authorization",
        error: null,
        authorizationPhase: "waiting-browser",
        authorizationUrl:
          "https://identity.bazhuayu.com/connect/authorize?client_id=host",
      },
    });
    const catalog = new ConnectorCatalogService(home);
    const entry = catalog.list().entries.find((row) => row.id === "bazhuayu");
    // The host consent URL wins over the dead electron session's URL.
    expect(entry?.authorizationUrl).toBe(
      "https://identity.bazhuayu.com/connect/authorize?client_id=host",
    );
    expect(entry?.state).toBe("authorization-required");
    expect(entry?.authorizationSupported).toBe(true);
    const persisted = JSON.parse(
      readFileSync(join(dir, "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{
        oauthCredentialKey?: string;
        authorizeOnActivate?: boolean;
        hostOAuth?: boolean;
        authorizationSessionId?: string;
        authorizationUrl?: string;
        authorizationStartedAt?: string;
      }>;
    };
    const row = persisted.connectors[0]!;
    expect(row.oauthCredentialKey).toBe("mcp-client/coreagent-bazhuayu");
    expect(row.authorizeOnActivate).toBe(true);
    expect(row.hostOAuth).toBeUndefined();
    expect(row.authorizationSessionId).toBeUndefined();
    expect(row.authorizationUrl).toBeUndefined();
    expect(row.authorizationStartedAt).toBeUndefined();
  });

  it("re-arms an OAuth connector that was never given a host credential key", () => {
    const home = makeHome();
    const dir = join(home, "coreagent");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(
      join(dir, "connectors.json"),
      JSON.stringify({
        version: 1,
        connectors: [
          {
            id: "135ai-editor",
            name: "135AI 排版",
            description: "",
            serverName: "135ai-editor",
            transport: "streamable-http",
            url: "https://www.135editor.com/ai_html_mcp/mcp",
            authMode: "oauth",
            examples: [],
            installedAt: new Date().toISOString(),
            authorizeOnActivate: false,
          },
        ],
      }),
      { mode: 0o600 },
    );
    const catalog = new ConnectorCatalogService(home);
    catalog.list();
    const persisted = JSON.parse(
      readFileSync(join(dir, "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{
        oauthCredentialKey?: string;
        authorizeOnActivate?: boolean;
      }>;
    };
    expect(persisted.connectors[0]?.oauthCredentialKey).toBe(
      "mcp-client/coreagent-135ai-editor",
    );
    expect(persisted.connectors[0]?.authorizeOnActivate).toBe(true);
  });

  it("does not re-arm a healthy host OAuth connector on every list", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("lexiang");
    const dir = join(home, "coreagent");
    const path = join(dir, "connectors.json");
    // Simulate the Runtime consuming the one-shot marker after authorization.
    const consumed = JSON.parse(readFileSync(path, "utf8")) as {
      connectors: Array<{ id: string; authorizeOnActivate?: boolean }>;
    };
    delete consumed.connectors[0]!.authorizeOnActivate;
    writeFileSync(path, JSON.stringify(consumed), { mode: 0o600 });
    writeStatus(home, {
      lexiang: { state: "connected", error: null, tools: 3 },
    });
    const entry = catalog.list().entries.find((row) => row.id === "lexiang");
    expect(entry?.state).toBe("ready");
    expect(entry?.authorizationUrl).toBeNull();
    const after = JSON.parse(readFileSync(path, "utf8")) as {
      connectors: Array<{ authorizeOnActivate?: boolean }>;
    };
    expect(after.connectors[0]?.authorizeOnActivate).toBeUndefined();
  });

  it("nulls the authorization URL once the host reports a ready connection", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("lexiang");
    writeStatus(home, {
      lexiang: {
        state: "connected",
        error: null,
        authorizationPhase: "authorized",
        authorizationUrl: "https://auth.example.com/oauth/start",
      },
    });
    const entry = catalog.list().entries.find((row) => row.id === "lexiang");
    expect(entry?.state).toBe("ready");
    expect(entry?.authorizationUrl).toBeNull();
  });

  it("reports the runtime native OAuth capability from a fresh status file", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    expect(catalog.hostOAuthSupported()).toBeNull();
    const dir = join(home, "coreagent");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const write = (value: Record<string, unknown>) =>
      writeFileSync(
        join(dir, "connector-status.json"),
        JSON.stringify({ updatedAt: new Date().toISOString(), ...value }),
        { mode: 0o600 },
      );
    write({ oauthSupported: true, connectors: {} });
    expect(catalog.hostOAuthSupported()).toBe(true);
    write({ oauthSupported: false, connectors: {} });
    expect(catalog.hostOAuthSupported()).toBe(false);
    write({ connectors: {} });
    expect(catalog.hostOAuthSupported()).toBeNull();
    writeFileSync(
      join(dir, "connector-status.json"),
      JSON.stringify({
        updatedAt: new Date(Date.now() - 30 * 60_000).toISOString(),
        oauthSupported: true,
        connectors: {},
      }),
      { mode: 0o600 },
    );
    expect(catalog.hostOAuthSupported()).toBeNull();
  });

  it("distinguishes a configured connector from a connected one", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("notion");
    const entry = catalog.list().entries.find((row) => row.id === "notion");
    expect(entry?.installed).toBe(true);
    expect(entry?.state).toBe("authorization-required");
    expect(entry?.authorizationPhase).toBeNull();
    expect(entry?.authorizationMode).toBe("oauth");
    expect(entry?.providerActionUrl).toBeNull();
  });

  it("keeps catalog order after install and can re-arm OAuth authorization", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    const before = catalog
      .list()
      .entries.filter((entry) => !entry.installed)
      .slice(0, 2)
      .map((entry) => entry.id);
    expect(before).toHaveLength(2);

    catalog.install(before[1]!);
    const after = catalog
      .list()
      .entries.filter((entry) => entry.installed)
      .map((entry) => entry.id);
    expect(after).toEqual([before[1]]);

    const result = catalog.authorize(before[1]!);
    expect(result.ok).toBe(true);
    const persisted = JSON.parse(
      readFileSync(join(home, "coreagent", "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{ id: string; authorizeOnActivate?: boolean }>;
    };
    expect(
      persisted.connectors.find((row) => row.id === before[1])
        ?.authorizeOnActivate,
    ).toBe(true);
  });

  it("re-arms authorization when an installed OAuth connector is installed again", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    const oauthEntry = catalog
      .list()
      .entries.find(
        (entry) => entry.authMode === "oauth" && entry.state === "not-installed",
      );
    expect(oauthEntry).toBeDefined();

    catalog.install(oauthEntry!.id);
    const installed = catalog
      .list()
      .entries.filter((entry) => entry.installed)
      .map((entry) => entry.id);
    expect(installed).toEqual([oauthEntry!.id]);

    const persistedPath = join(home, "coreagent", "connectors.json");
    const before = JSON.parse(readFileSync(persistedPath, "utf8")) as {
      connectors: Array<{ id: string; authorizeOnActivate?: boolean }>;
    };
    const current = before.connectors.find((row) => row.id === oauthEntry!.id);
    expect(current).toBeDefined();
    current!.authorizeOnActivate = false;
    writeFileSync(persistedPath, JSON.stringify(before), { mode: 0o600 });

    const result = catalog.install(oauthEntry!.id);
    expect(result.ok).toBe(true);
    expect(result.phase).toBe("authorization-required");
    expect(result.message).toContain("重新申请");

    const after = JSON.parse(readFileSync(persistedPath, "utf8")) as {
      connectors: Array<{ id: string; authorizeOnActivate?: boolean }>;
    };
    expect(after.connectors.map((row) => row.id)).toEqual([oauthEntry!.id]);
    expect(after.connectors[0]?.authorizeOnActivate).toBe(true);
  });

  it("migrates stale OAuth markers for token-only connectors", () => {
    const home = makeHome();
    const dir = join(home, "coreagent");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(
      join(dir, "connectors.json"),
      JSON.stringify({
        version: 1,
        connectors: [
          {
            id: "ima-mcp",
            name: "IMA",
            description: "",
            serverName: "ima-mcp",
            transport: "streamable-http",
            url: null,
            authMode: "oauth",
            examples: [],
            installedAt: new Date().toISOString(),
            oauthCredentialKey: "mcp-client/coreagent-ima-mcp",
            authorizeOnActivate: true,
          },
        ],
      }),
      { mode: 0o600 },
    );
    const catalog = new ConnectorCatalogService(home);
    const entry = catalog.list().entries.find((row) => row.id === "ima-mcp");
    expect(entry?.authMode).toBe("token");
    const persisted = JSON.parse(
      readFileSync(join(dir, "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{
        authMode?: string;
        oauthCredentialKey?: string;
        authorizeOnActivate?: boolean;
      }>;
    };
    expect(persisted.connectors[0]?.oauthCredentialKey).toBeUndefined();
    expect(persisted.connectors[0]?.authorizeOnActivate).toBeUndefined();
  });

  it("clears a stale provider homepage persisted as an authorization URL", () => {
    const home = makeHome();
    const dir = join(home, "coreagent");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(
      join(dir, "connectors.json"),
      JSON.stringify({
        version: 1,
        connectors: [
          {
            id: "135ai-editor",
            name: "135AI 排版",
            description: "",
            serverName: "135ai-editor",
            transport: "streamable-http",
            url: "https://www.135editor.com/ai_html_mcp/mcp",
            authMode: "oauth",
            examples: [],
            installedAt: new Date().toISOString(),
            hostOAuth: true,
            authorizationUrl: "https://www.135editor.com",
          },
        ],
      }),
      { mode: 0o600 },
    );
    const catalog = new ConnectorCatalogService(home);
    const entry = catalog
      .list()
      .entries.find((row) => row.id === "135ai-editor");
    expect(entry?.authorizationUrl).toBeNull();
    const persisted = JSON.parse(
      readFileSync(join(dir, "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{
        authorizationUrl?: string;
        authorizationStartedAt?: string;
        hostOAuth?: boolean;
      }>;
    };
    expect(persisted.connectors[0]?.authorizationUrl).toBeUndefined();
    expect(persisted.connectors[0]?.authorizationStartedAt).toBeUndefined();
    expect(persisted.connectors[0]?.hostOAuth).toBeUndefined();
  });

  it("normalizes a URL token and requires it before reporting installed", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("baidu-maps");
    const entry = catalog
      .list()
      .entries.find((row) => row.id === "baidu-maps");
    expect(entry?.credential?.ref).toBe("BAIDU_MAP_AK");
    expect(entry?.credential?.configured).toBe(false);
    expect(entry?.state).toBe("authorization-required");
    expect(entry?.lastError).toBeNull();

    const persisted = JSON.parse(
      readFileSync(join(home, "coreagent", "connectors.json"), "utf8"),
    ) as { connectors: Array<{ url?: string }> };
    expect(persisted.connectors[0]?.url).toBe(
      "https://mcp.map.baidu.com/mcp?ak=${credential:BAIDU_MAP_AK}",
    );
  });

  it("stores IMA credentials securely and injects a bearer header", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("ima-mcp");
    const result = catalog.saveCredential("ima-mcp", "ima-test-token");
    expect(result.ok).toBe(true);
    expect(result.credentialConfigured).toBe(true);

    const credentialsPath = join(home, ".credentials.yaml");
    const text = readFileSync(credentialsPath, "utf8");
    expect(text).toContain("IMA_ACCESS_TOKEN: ima-test-token");
    expect(readFileSync(credentialsPath).length).toBeGreaterThan(0);

    const entry = catalog
      .list()
      .entries.find((row) => row.id === "ima-mcp");
    expect(entry?.credential?.configured).toBe(true);
    expect(entry?.state).toBe("connecting");
    const persisted = JSON.parse(
      readFileSync(join(home, "coreagent", "connectors.json"), "utf8"),
    ) as {
      connectors: Array<{
        credentialVersion?: number;
        credentialHeaders?: Record<string, string>;
      }>;
    };
    expect(persisted.connectors[0]?.credentialVersion).toBeTypeOf("number");
    expect(persisted.connectors[0]?.credentialHeaders).toEqual({
      Authorization: "Bearer ${credential:IMA_ACCESS_TOKEN}",
    });
  });

  it("preserves unrelated credentials when adding another token", () => {
    const home = makeHome();
    writeFileSync(
      join(home, ".credentials.yaml"),
      "version: 1\nrefs:\n  EXISTING_TOKEN: keep-me\nrecords: {}\n",
      { mode: 0o600 },
    );
    const catalog = new ConnectorCatalogService(home);
    catalog.install("ima-mcp");
    catalog.saveCredential("ima-mcp", "ima-new-token");
    const text = readFileSync(join(home, ".credentials.yaml"), "utf8");
    expect(text).toContain("EXISTING_TOKEN: keep-me");
    expect(text).toContain("IMA_ACCESS_TOKEN: ima-new-token");
  });

  it("never claims readiness solely because a credential was written", () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("ima-mcp");
    catalog.saveCredential("ima-mcp", "ima-test-token");
    writeStatus(home, {
      "ima-mcp": {
        state: "waiting-credentials",
        error: "authorization required",
      },
    });
    const entry = catalog
      .list()
      .entries.find((row) => row.id === "ima-mcp");
    expect(entry?.state).not.toBe("ready");
  });
});
