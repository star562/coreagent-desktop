import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const bridgeRoot = join(repoRoot, "plugins", "dsh-agent-bridge");

describe("vendored Agents Anywhere agent bridge", () => {
  it("ships the pinned prebuilt package with its plugin patch", () => {
    const manifest = JSON.parse(
      readFileSync(join(bridgeRoot, "package.json"), "utf8"),
    ) as { name: string; version: string; dsh?: { bundle?: { patch?: string } } };
    expect(manifest.name).toBe("@agents-anywhere/dsh-agent-bridge");
    expect(manifest.version).toBe("1.2.1");
    expect(manifest.dsh?.bundle?.patch).toBe("./cordis.patch.yml");

    const patch = readFileSync(join(bridgeRoot, "cordis.patch.yml"), "utf8");
    expect(patch).toContain("id: agents-anywhere-agent-bridge");
    expect(patch).toContain("name: '@agents-anywhere/dsh-agent-bridge'");

    for (const file of ["lib/index.js", "lib/panel.js", "lib/connector.js"]) {
      expect(existsSync(join(bridgeRoot, file))).toBe(true);
    }
  });

  it("declares the DSH 0.3.x peer line and records its dependency closure", () => {
    const manifest = JSON.parse(
      readFileSync(join(bridgeRoot, "package.json"), "utf8"),
    ) as {
      engines?: { dsh?: string };
      peerDependencies?: Record<string, string>;
    };
    expect(manifest.engines?.dsh).toBe(">=0.2.2-rc.1");
    expect(manifest.peerDependencies?.["@deepseek-ai/dsh-typert-protocol"]).toContain(
      ">=0.3.0-0",
    );

    const vendor = JSON.parse(
      readFileSync(join(bridgeRoot, ".vendor-source.json"), "utf8"),
    ) as { source: string; packages: string[] };
    expect(vendor.source).toBe(
      "npm:@agents-anywhere/dsh-agent-bridge@1.2.1",
    );
    expect(vendor.packages).toContain("node_modules/meshcall");
    for (const entry of vendor.packages) {
      expect(entry.startsWith("node_modules/")).toBe(true);
    }
  });

  it("defaults Agents Anywhere to the left sidebar and registers its sidebar entry", () => {
    const logBundle = readFileSync(
      join(bridgeRoot, "lib", "log-ChSimiGI.js"),
      "utf8",
    );
    expect(logBundle).toContain(
      [
        "const DEFAULT_PLACEMENT_SETTINGS = {",
        "\tsidebar: true,",
        "\tconversation: false,",
        "\tversion: 3",
        "};",
      ].join("\n"),
    );

    const panel = readFileSync(join(bridgeRoot, "lib", "panel.js"), "utf8");
    expect(panel).toContain('slots.inject("sidebar.panellist"');
    expect(panel).toContain("const Glyph = components.Glyph;");
    expect(panel).toContain("}, Glyph));");
    expect(panel).toContain("current.sidebar && components.Glyph !== void 0");
    expect(panel).toContain('t("display.sidebarLabel")');
    expect(panel).toContain('t("display.sidebarDesc")');
    expect(panel).toContain('update("sidebar", next)');
    expect(panel).not.toContain("conversation.view");
    expect(panel).not.toContain('t("display.conversationLabel")');
    expect(panel).not.toContain('t("display.conversationDesc")');
    expect(panel).not.toContain('update("conversation", next)');
    expect(panel).toContain(
      "record.conversation === false && record.version === 3",
    );
  });

  it("migrates the legacy default placement and rejects unsupported versions", () => {
    const host = readFileSync(join(bridgeRoot, "lib", "index.js"), "utf8");
    const start = host.indexOf("function parsePlacementSettings(");
    const end = host.indexOf("\nconst placementStore =", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);

    const parse = new Function(
      `${host.slice(start, end)}\nreturn parsePlacementSettings;`,
    )() as (
      value: unknown,
      base: { sidebar: boolean; conversation: boolean; version: number },
    ) => { sidebar: boolean; conversation: boolean; version: number };
    const defaults = { sidebar: true, conversation: false, version: 3 };

    expect(parse({ sidebar: false, conversation: true }, defaults)).toEqual({
      sidebar: true,
      conversation: false,
      version: 3,
    });
    expect(parse({ sidebar: false, conversation: false }, defaults)).toEqual({
      sidebar: true,
      conversation: false,
      version: 3,
    });
    expect(
      parse(
        { sidebar: false, conversation: true, version: 2 },
        defaults,
      ),
    ).toEqual({ sidebar: true, conversation: false, version: 3 });
    expect(parse({}, defaults)).toEqual(defaults);
    expect(() =>
      parse({ version: 4, sidebar: true, conversation: false }, defaults),
    ).toThrow("Invalid placement settings: version must be 1, 2, or 3");
  });

  it("rejects cloud expires_at stamps that are already in the past", () => {
    const connector = readFileSync(
      join(bridgeRoot, "lib", "connector.js"),
      "utf8",
    );
    const start = connector.indexOf("function expiryIso(");
    const end = connector.indexOf("function parseUser(", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);

    const expiryIso = new Function(
      `const asRecord$3 = (value) => typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};\n${connector.slice(start, end)}\nreturn expiryIso;`,
    )() as (body: unknown, nowMs: number) => string | undefined;
    const now = Date.parse("2026-12-27T06:00:00.000Z");

    // The v3 cloud currently stamps expires_at from a skewed clock while
    // expires_in stays correct; the device flow must follow expires_in.
    expect(
      expiryIso(
        { expires_at: "2026-12-26T14:11:41.000Z", expires_in: 600 },
        now,
      ),
    ).toBe(new Date(now + 600_000).toISOString());
    expect(expiryIso({ expires_at: "2026-12-26T14:11:41.000Z" }, now)).toBe(
      new Date(now + 600_000).toISOString(),
    );
    expect(
      expiryIso({ expires_at: "2026-12-27T06:10:00.000Z", expires_in: 600 }, now),
    ).toBe("2026-12-27T06:10:00.000Z");
    expect(expiryIso({ expires_in: 300 }, now)).toBe(
      new Date(now + 300_000).toISOString(),
    );
    expect(expiryIso({}, now)).toBeUndefined();

    const vendor = readFileSync(
      join(repoRoot, "scripts", "vendor_dsh_agent_bridge.mjs"),
      "utf8",
    );
    expect(vendor).toContain('"lib/connector.js"');
    expect(vendor).toContain("fromExpiresIn");
  });

  it("pins the bundled connector and drops hot-update controls", () => {
    const host = readFileSync(join(bridgeRoot, "lib", "index.js"), "utf8");
    expect(host).toContain("const semverCmp = -1;");
    expect(host).toContain("this.enableAutoUpdate = false;");
    expect(host).not.toContain("update: this.updater.snapshot(");

    const vendor = readFileSync(
      join(repoRoot, "scripts", "vendor_dsh_agent_bridge.mjs"),
      "utf8",
    );
    expect(vendor).toContain("const semverCmp = -1;");
    expect(vendor).toContain("this.enableAutoUpdate = false;");
  });
});
