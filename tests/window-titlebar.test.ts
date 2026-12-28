import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  WINDOWS_TITLEBAR_HEIGHT,
  documentIsDark,
  dragSurfaceCss,
  installScrollDragRegionRefresh,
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
    // The drag strip must sit below app controls and let the Windows sidebar
    // collapse/expand button opt out of native drag hit-testing.
    expect(css).toContain("z-index: 0");
    expect(css).toContain("[data-windows-titlebar] [data-sidebar-toggle]");
    expect(css).toContain("-webkit-app-region: no-drag !important");
    // An open dialog releases the strip instead of trapping its buttons.
    expect(css).toContain("html[data-coreagent-modal-open]");
    expect(css).toContain("display: none !important");
  });

  it("drags the harness caption surfaces without flipping desktop mode", () => {
    const css = dragSurfaceCss();
    expect(css).toContain("[data-window-drag] {");
    expect(css).toContain("-webkit-app-region: drag");
    // Controls only opt out inside a real drag row. A page-wide rule lets
    // scrolled-away buttons punch no-drag holes through the caption row.
    expect(css).toContain(
      ":is([data-window-drag], [data-window-drag-controls]) :is(button",
    );
    expect(css).toContain("[data-window-drag-exclude]");
    expect(css).not.toMatch(/\n\s*button,\n\s*a,/);
    // An open dialog releases the caption rows.
    expect(css).toContain(
      "html[data-coreagent-modal-open] [data-window-drag]",
    );
    // Desktop mode would stall the harness boot on the keyboard bridge.
    expect(css).not.toContain("data-platform");
  });

  it("keeps Windows caption no-drag rules scoped to drag rows", () => {
    const css = windowsTitlebarCss();
    expect(css).toContain(
      ":is([data-window-drag], [data-window-drag-controls]) :is(button",
    );
    expect(css).not.toMatch(/\n\s*button,\n\s*a,/);
  });

  it("restores the 56px Windows collapsed icon rail without hiding icons", () => {
    const css = windowsTitlebarCss();
    expect(css).toContain("--dsh-windows-sidebar-width: 56px !important");
    expect(css).toContain(".pI_x6G_sidebarCol");
    expect(css).toContain("width: 56px !important");
    expect(css).toContain(".pI_x6G_centerCol");
    expect(css).toContain("margin-left: 56px");
    expect(css).toContain(".hHd-Xa_panelList");
    expect(css).toContain("display: flex !important");
    expect(css).toContain(".hHd-Xa_regionArea");
    expect(css).toContain(".hHd-Xa_footArea");
    expect(css).toContain(".hHd-Xa_toggle");
    expect(css).toContain("position: static !important");
    expect(css).not.toContain(
      ".pI_x6G_frame[data-sidebar-collapsed] {\n      grid-template-columns",
    );
  });
});

describe("scroll drag region refresh", () => {
  const dragHost = () => {
    const attrs = new Set<string>();
    return {
      attrs,
      isConnected: true,
      hasAttribute: (name: string) => attrs.has(name),
      setAttribute: (name: string) => {
        attrs.add(name);
      },
      removeAttribute: (name: string) => {
        attrs.delete(name);
      },
      querySelectorAll: () => [] as unknown[],
    };
  };

  const harness = () => {
    const listeners: Array<{
      type: string;
      listener: (event: { target: unknown }) => void;
      capture: boolean;
    }> = [];
    const frames = new Map<number, () => void>();
    let nextHandle = 0;
    const doc = {
      defaultView: undefined,
      addEventListener: (
        type: string,
        listener: (event: { target: unknown }) => void,
        capture: boolean,
      ) => listeners.push({ type, listener, capture }),
      removeEventListener: (
        type: string,
        listener: (event: { target: unknown }) => void,
      ) => {
        const index = listeners.findIndex(
          (entry) => entry.type === type && entry.listener === listener,
        );
        if (index >= 0) listeners.splice(index, 1);
      },
    } as unknown as Document;
    const schedule = (callback: () => void) => {
      const handle = ++nextHandle;
      frames.set(handle, callback);
      return handle;
    };
    const cancel = (handle: number) => {
      frames.delete(handle);
    };
    const flush = () => {
      const batch = [...frames.values()];
      frames.clear();
      for (const callback of batch) callback();
    };
    return { doc, listeners, frames, schedule, cancel, flush };
  };

  it("rebuilds the drag region after scroll settles", () => {
    const { doc, listeners, frames, schedule, cancel, flush } = harness();
    const host = dragHost();
    const scroller = {
      hasAttribute: () => false,
      querySelectorAll: () => [host],
    };
    const cleanup = installScrollDragRegionRefresh(doc, schedule, cancel);
    expect(listeners).toHaveLength(1);
    expect(listeners[0]?.capture).toBe(true);

    listeners[0]?.listener({ target: scroller });
    expect(frames.size).toBe(1);
    expect(host.attrs.has("data-window-drag-recall")).toBe(false);

    flush();
    expect(frames.size).toBe(1);
    expect(host.attrs.has("data-window-drag-recall")).toBe(false);

    flush();
    expect(host.attrs.has("data-window-drag-recall")).toBe(true);
    expect(frames.size).toBe(1);

    flush();
    expect(host.attrs.has("data-window-drag-recall")).toBe(false);

    cleanup();
    expect(listeners).toHaveLength(0);
  });

  it("ignores scrolls without a drag host and cancels pending frames", () => {
    const { doc, listeners, frames, schedule, cancel } = harness();
    const scroller = {
      hasAttribute: () => false,
      querySelectorAll: () => [],
    };
    const cleanup = installScrollDragRegionRefresh(doc, schedule, cancel);
    listeners[0]?.listener({ target: scroller });
    expect(frames.size).toBe(0);

    const host = dragHost();
    const dragScroller = {
      hasAttribute: () => false,
      querySelectorAll: () => [host],
    };
    listeners[0]?.listener({ target: dragScroller });
    expect(frames.size).toBe(1);
    cleanup();
    expect(frames.size).toBe(0);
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
    expect(main).toContain('"data-fullscreen"');
    expect(main).toContain('"enter-full-screen"');
    expect(main).toContain('"leave-full-screen"');
    // html[data-platform] flips the harness into desktop mode; keep web mode.
    expect(main).not.toContain("dataset.platform = platform");
    const preload = read("apps", "desktop", "electron", "preload.cts");
    expect(preload).not.toContain("dataset.platform");
  });

  it("marks the app's own caption rows as drag surfaces", () => {
    const app = read("apps", "desktop", "src", "App.tsx");
    expect(app).toContain('className="sidebar-drag-zone" data-window-drag');
    expect(app).toContain('className="topbar" data-window-drag');
    const styles = read("apps", "desktop", "src", "styles.css");
    expect(styles).not.toMatch(
      /button,\s*\na,\s*\ninput,\s*\ntextarea\s*\{\s*\n\s*-webkit-app-region: no-drag/,
    );
    expect(styles).not.toMatch(
      /\.sidebar\s*\{[^}]*overflow: hidden;\s*\n\s*-webkit-app-region: drag/,
    );
    expect(styles).toContain(
      ".sidebar-drag-zone {\n  flex: 0 0 55px;\n  -webkit-app-region: drag;\n}",
    );
  });

  it("keeps the macOS sidebar drag strip flush with the window top", () => {
    const brand = read("plugins", "coreagent-runtime", "client", "brand.js");
    expect(brand).toMatch(
      /\[data-window-drag="true"\]:has\(\[data-coreagent-brand="sidebar-name"\]\)\s*\{\s*margin-top:\s*-6px;\s*padding-top:\s*40px;\s*padding-bottom:\s*8px;\s*height:\s*92px;\s*box-sizing:\s*border-box;/s,
    );
    expect(brand).toContain(
      '[data-coreagent-brand="sidebar-name"]',
    );
    expect(brand).toMatch(
      /\[data-window-drag="true"\]:has\(\[data-coreagent-brand="sidebar-name"\]\)\s*\[data-coreagent-brand="sidebar-mark"\]\s*\{\s*margin-top:\s*2px;/s,
    );
    // The old rule pushed the drag row down and left the top-left/top-center
    // strip on an undraggable sidebar surface during window drags.
    expect(brand).not.toMatch(
      /\[data-window-drag="true"\]:has\(\[data-coreagent-brand="sidebar-mark"\]\)\s*\{[^}]*margin-top:\s*26px;/s,
    );
    // Never switch the harness into desktop mode; it stalls boot.
    expect(brand).not.toContain("html[data-platform");
  });

  it("keeps the collapsed macOS icon rail at the expanded top rhythm", () => {
    const brand = read("plugins", "coreagent-runtime", "client", "brand.js");
    expect(brand).toMatch(
      /html\[data-coreagent-platform="darwin"\]:not\(\[data-fullscreen\]\)\s+\.hHd-Xa_root\.hHd-Xa_collapsed\s*\{\s*padding-top:\s*48px\s*!important;/s,
    );
    expect(brand).toMatch(
      /html\[data-coreagent-platform="darwin"\]:not\(\[data-fullscreen\]\)\s+\.hHd-Xa_root\.hHd-Xa_collapsed\s+\.hHd-Xa_logoRow\s*\{\s*margin-bottom:\s*8px\s*!important;/s,
    );
    expect(brand).toMatch(
      /html\[data-coreagent-platform="darwin"\]:not\(\[data-fullscreen\]\)\s+\.hHd-Xa_root\.hHd-Xa_collapsed\s+\.hHd-Xa_newSessionRow\s*\{\s*margin-bottom:\s*20px\s*!important;/s,
    );
  });
});
