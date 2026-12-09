import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  WINDOWS_TITLEBAR_HEIGHT,
  documentIsDark,
  dragSurfaceCss,
  markWindowsTitlebar,
  windowsTitlebarCss,
} from "../apps/desktop/dist-electron/titlebar.cjs";

const appRoot = join(import.meta.dirname, "..");
const read = (...parts: string[]) =>
  readFileSync(join(appRoot, ...parts), "utf8");

describe("window titlebar markers", () => {
  it("reserves the Windows caption row through the harness variable", () => {
    const calls: Array<[string, string]> = [];
    const root = {
      dataset: {} as Record<string, string>,
      style: {
        setProperty: (name: string, value: string) => calls.push([name, value]),
      },
    };
    const doc = { documentElement: root } as unknown as Document;
    markWindowsTitlebar(doc);
    expect(root.dataset.windowsTitlebar).toBe("");
    expect(calls).toContainEqual([
      "--dsh-windows-titlebar-height",
      `${WINDOWS_TITLEBAR_HEIGHT}px`,
    ]);
  });

  it("paints a drag strip that stops at the native caption buttons", () => {
    const css = windowsTitlebarCss();
    expect(css).toContain("-webkit-app-region: drag");
    expect(css).toContain("env(titlebar-area-width");
    expect(css).toContain(`height: ${WINDOWS_TITLEBAR_HEIGHT}px`);
    expect(css).toContain("pointer-events: none");
    // An open dialog releases the strip instead of trapping its buttons.
    expect(css).toContain("html[data-coreagent-modal-open]");
    expect(css).toContain("display: none !important");
  });

  it("drags the harness caption surfaces without flipping desktop mode", () => {
    const css = dragSurfaceCss();
    expect(css).toContain("[data-window-drag] {");
    expect(css).toContain("-webkit-app-region: drag");
    // Controls keep their pointer path, page-wide (no scrollport clipping).
    expect(css).toContain("-webkit-app-region: no-drag !important");
    expect(css).toContain("button");
    expect(css).toContain('[role="menuitem"]');
    // An open dialog releases the caption rows.
    expect(css).toContain(
      "html[data-coreagent-modal-open] [data-window-drag]",
    );
    // Desktop mode would stall the harness boot on the keyboard bridge.
    expect(css).not.toContain("data-platform");
  });
});

describe("caption theme detection", () => {
  const view = (backgroundColor: string, systemDark = false) => ({
    getComputedStyle: () => ({ backgroundColor }),
    matchMedia: () => ({ matches: systemDark, addEventListener: () => {} }),
  });

  it("honors the harness dark marker first", () => {
    const doc = {
      body: { hasAttribute: (name: string) => name === "data-ds-dark-theme" },
      defaultView: view("rgb(255, 255, 255)"),
    } as unknown as Document;
    expect(documentIsDark(doc)).toBe(true);
  });

  it("falls back to the painted background luminance", () => {
    const dark = {
      body: { hasAttribute: () => false },
      defaultView: view("rgb(20, 20, 22)"),
    } as unknown as Document;
    const light = {
      body: { hasAttribute: () => false },
      defaultView: view("rgb(248, 248, 246)"),
    } as unknown as Document;
    expect(documentIsDark(dark)).toBe(true);
    expect(documentIsDark(light)).toBe(false);
  });

  it("uses the system scheme when the body paints nothing", () => {
    const doc = {
      body: { hasAttribute: () => false },
      defaultView: view("", true),
    } as unknown as Document;
    expect(documentIsDark(doc)).toBe(true);
  });
});

describe("window chrome wiring", () => {
  it("installs drag chrome from preload on both platforms", () => {
    const preload = read("apps", "desktop", "electron", "preload.cts");
    expect(preload).toContain("installWindowsTitlebar");
    expect(preload).toContain("installMacosDragRegion");
    expect(preload).not.toContain("applyDesktopPlatform");
    const config = read("apps", "desktop", "tsconfig.preload.json");
    expect(config).toContain('"allowJs": true');
    const titlebar = read("apps", "desktop", "electron", "titlebar.cjs");
    expect(titlebar).toContain("exports.installMacosDragRegion");
    // Sandboxed preload cannot require relative files at runtime.
    const desktopPkg = read("apps", "desktop", "package.json");
    expect(desktopPkg).toContain("bundle_preload.mjs");
  });

  it("draws native Windows caption buttons and syncs theme and fullscreen", () => {
    const main = read("apps", "desktop", "electron", "main.ts");
    expect(main).toContain("titleBarOverlay");
    expect(main).toContain('titleBarStyle: "hidden" as const');
    expect(main).toContain('titleBarStyle: "hiddenInset" as const');
    expect(main).toContain("coreagent:titlebar:set-theme");
    expect(main).toContain("setTitleBarOverlay");
    // html[data-platform] flips the harness into desktop mode; keep web mode.
    expect(main).not.toContain("dataset.platform = platform");
    const preload = read("apps", "desktop", "electron", "preload.cts");
    expect(preload).not.toContain("dataset.platform");
  });
});
