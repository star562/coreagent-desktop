import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { InstallConnectorResult } from "@coreagent/contracts";
import { ConnectorCatalogService } from "../apps/desktop/electron/connector-catalog.js";
import { DesktopController } from "../apps/desktop/electron/controller.js";

const homes: string[] = [];
function makeHome() {
  const home = mkdtempSync(join(tmpdir(), "coreagent-oauth-flow-"));
  homes.push(home);
  return home;
}

afterEach(() => {
  for (const home of homes.splice(0)) {
    rmSync(home, { recursive: true, force: true });
  }
});

function writeStatus(
  home: string,
  connectors: Record<string, unknown>,
  oauthSupported?: boolean,
) {
  const dir = join(home, "coreagent");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(
    join(dir, "connector-status.json"),
    JSON.stringify({
      updatedAt: new Date().toISOString(),
      ...(oauthSupported === undefined ? {} : { oauthSupported }),
      connectors,
    }),
    { mode: 0o600 },
  );
}

function readInstalled(home: string) {
  return JSON.parse(
    readFileSync(join(home, "coreagent", "connectors.json"), "utf8"),
  ) as {
    connectors: Array<{
      id: string;
      oauthCredentialKey?: string;
      authorizeOnActivate?: boolean;
      hostOAuth?: boolean;
      authorizationSessionId?: string;
      authorizationUrl?: string;
    }>;
  };
}

/**
 * The controller methods under test only depend on `connectorCatalog` and
 * `addActivity`, so borrow them onto a lightweight receiver instead of running
 * the full desktop constructor (which touches real DSH homes and supervisors).
 */
function makeController(catalog: ConnectorCatalogService) {
  const controller = Object.create(DesktopController.prototype) as {
    connectorCatalog: ConnectorCatalogService;
    addActivity: (...args: unknown[]) => void;
    installConnector: (id: string) => Promise<InstallConnectorResult>;
    authorizeConnector: (id: string) => Promise<InstallConnectorResult>;
  };
  controller.connectorCatalog = catalog;
  controller.addActivity = () => {};
  return controller;
}

function writeArmoryModule(home: string, source: string[]) {
  const dir = join(
    home,
    "profiles",
    "coreagent-p0",
    "node_modules",
    "dsh-armory",
    "lib",
  );
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "mcp-oauth.js"), source.join("\n"), { mode: 0o600 });
}

describe("connector oauth single flow", () => {
  it("install uses the host consent URL and never starts an electron session", async () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    writeStatus(
      home,
      {
        lexiang: {
          state: "waiting-authorization",
          error: null,
          authorizationPhase: "waiting-browser",
          authorizationUrl:
            "https://auth.lexiang.example.com/consent?client_id=host",
        },
      },
      true,
    );
    const controller = makeController(catalog);
    const result = await controller.installConnector("lexiang");
    expect(result.ok).toBe(true);
    expect(result.phase).toBe("authorization-required");
    expect(result.authorizationUrl).toBe(
      "https://auth.lexiang.example.com/consent?client_id=host",
    );
    const row = readInstalled(home).connectors.find(
      (item) => item.id === "lexiang",
    )!;
    expect(row.oauthCredentialKey).toBe("mcp-client/coreagent-lexiang");
    expect(row.authorizeOnActivate).toBe(true);
    expect(row.hostOAuth).toBeUndefined();
    expect(row.authorizationSessionId).toBeUndefined();
    expect(row.authorizationUrl).toBeUndefined();
  });

  it("authorize re-arms the host flow without an electron session", async () => {
    const home = makeHome();
    const catalog = new ConnectorCatalogService(home);
    catalog.install("lexiang");
    writeStatus(
      home,
      {
        lexiang: {
          state: "waiting-authorization",
          error: null,
          authorizationPhase: "waiting-browser",
          authorizationUrl:
            "https://auth.lexiang.example.com/consent?retry=1",
        },
      },
      true,
    );
    const controller = makeController(catalog);
    const result = await controller.authorizeConnector("lexiang");
    expect(result.ok).toBe(true);
    expect(result.authorizationUrl).toBe(
      "https://auth.lexiang.example.com/consent?retry=1",
    );
    const row = readInstalled(home).connectors.find(
      (item) => item.id === "lexiang",
    )!;
    expect(row.authorizeOnActivate).toBe(true);
    expect(row.oauthCredentialKey).toBe("mcp-client/coreagent-lexiang");
    expect(row.hostOAuth).toBeUndefined();
    expect(row.authorizationSessionId).toBeUndefined();
  });

  it("falls back to the electron armory client when the runtime has no native OAuth", async () => {
    const home = makeHome();
    writeArmoryModule(home, [
      "export async function beginAuthorization() {",
      "  return {",
      "    ok: true,",
      "    sessionId: 'oauth-session',",
      "    authorizeUrl: 'https://auth.example.com/consent?state=fallback',",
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
    ]);
    const catalog = new ConnectorCatalogService(home);
    writeStatus(
      home,
      { lexiang: { state: "failed", error: "HTTP 401 unauthorized" } },
      false,
    );
    const controller = makeController(catalog);
    const result = await controller.installConnector("lexiang");
    expect(result.ok).toBe(true);
    expect(result.authorizationUrl).toBe(
      "https://auth.example.com/consent?state=fallback",
    );
    const row = readInstalled(home).connectors.find(
      (item) => item.id === "lexiang",
    )!;
    expect(row.hostOAuth).toBe(true);
    expect(row.authorizationSessionId).toBe("oauth-session");
  });

  it("keeps the token connector path opening the provider console", async () => {
    const home = makeHome();
    writeArmoryModule(home, [
      "export async function beginAuthorization() {",
      "  return { ok: false, error: '没有 OAuth 元数据', manualTokenOnly: true };",
      "}",
      "export function authorizationStatus() {",
      "  return { ok: false, status: 'failed', error: 'unavailable' };",
      "}",
    ]);
    const catalog = new ConnectorCatalogService(home);
    const controller = makeController(catalog);
    const result = await controller.installConnector("ima-mcp");
    expect(result.ok).toBe(true);
    expect(result.phase).toBe("authorization-required");
    expect(result.authorizationUrl).toBe("https://ima.qq.com/");
    expect(result.message).toContain("访问令牌");
    const row = readInstalled(home).connectors.find(
      (item) => item.id === "ima-mcp",
    )!;
    expect(row.hostOAuth).toBeUndefined();
    expect(row.authorizationSessionId).toBeUndefined();
  });
});
