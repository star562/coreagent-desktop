import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const appRoot = fileURLToPath(new URL("..", import.meta.url));

describe("workspace preview and sidebar browser wiring", () => {
  it("keeps files and browser in the native right sidebar", () => {
    const source = readFileSync(
      `${appRoot}plugins/coreagent-runtime/client/brand.js`,
      "utf8",
    );
    expect(source).not.toContain('name: "sidebar.footer.action"');
    expect(source).not.toContain('"data-sidebar-tab-action": kind');
  });

  it("enables the shipped desktop browser entry for the branded profile", () => {
    const patch = readFileSync(
      `${appRoot}plugins/coreagent-runtime/cordis.patch.yml`,
      "utf8",
    );
    expect(patch).toMatch(
      /- id: ui-sidebar-browser\s+disabled: false/u,
    );
  });

  it("declares the browser patch target without adding a sidebar footer slot", () => {
    const manifest = JSON.parse(
      readFileSync(`${appRoot}compatibility/manifest.json`, "utf8"),
    ) as { patchTargets: string[]; slots: string[] };
    expect(manifest.patchTargets).toContain("ui-sidebar-browser");
    expect(manifest.slots).not.toContain("sidebar.footer.action");
  });
});
