import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = join(import.meta.dirname, "..");
const read = (...parts: string[]) =>
  readFileSync(join(appRoot, ...parts), "utf8");

describe("plugin market self-repair wiring", () => {
  it("exposes repairPluginMarket from contract to client retry", () => {
    expect(read("packages", "contracts", "src", "index.ts")).toContain(
      "repairPluginMarket(): Promise<ActionResult>;",
    );
    expect(read("apps", "desktop", "electron", "preload.cts")).toContain(
      'repairPluginMarket: () => invoke("coreagent:plugin:market-repair")',
    );
    expect(read("apps", "desktop", "electron", "main.ts")).toContain(
      'handle("coreagent:plugin:market-repair"',
    );
    const controller = read("apps", "desktop", "electron", "controller.ts");
    expect(controller).toContain("repairPluginMarket(): Promise<ActionResult>");
    expect(controller).toContain("runPluginMarketRepair");
    const client = read(
      "plugins",
      "coreagent-runtime",
      "client",
      "brand.js",
    );
    expect(client).toContain("bridge?.repairPluginMarket");
    expect(client).toContain("修复中");
  });
});
