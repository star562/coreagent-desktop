import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = join(import.meta.dirname, "..");
const read = (...parts: string[]) =>
  readFileSync(join(appRoot, ...parts), "utf8");

describe("local model auto configuration", () => {
  it("wires the bridge, IPC handler, and discovery/write implementation", () => {
    const contracts = read("packages", "contracts", "src", "index.ts");
    expect(contracts).toContain("ConfigureLocalModelRequest");
    expect(contracts).toContain("configureLocalModel(");
    const preload = read("apps", "desktop", "electron", "preload.cts");
    expect(preload).toContain('"coreagent:model:configure-local"');
    const main = read("apps", "desktop", "electron", "main.ts");
    expect(main).toContain('"coreagent:model:configure-local"');
    const controller = read("apps", "desktop", "electron", "controller.ts");
    expect(controller).toContain("/models");
    expect(controller).toContain("contextWindow");
    expect(controller).toContain("reasoningEfforts");
  });

  it("exposes the settings card and no longer renders the extra model-groups button", () => {
    const brand = read("plugins", "coreagent-runtime", "client", "brand.js");
    expect(brand).toContain('id: "local-model"');
    expect(brand).toContain("自动探测并保存");
    expect(brand).not.toContain("ca-model-groups-button");
    expect(brand).not.toContain("coreagent-open-model-groups");
  });
});
