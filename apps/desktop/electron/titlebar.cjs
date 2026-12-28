/**
 * Desktop window chrome shared with the harness UI.
 *
 * The harness marks its caption surfaces (sidebar logo row, dockkit tab
 * strip, conversation header) with data-window-drag in markup. We paint
 * -webkit-app-region ourselves instead of setting html[data-platform]:
 * that attribute flips the harness into desktop mode, where the shortcuts
 * module demands a native keyboard bridge (window.dshDesktop.keyboard) and
 * the whole client boot stalls without it. Staying in web mode keeps the
 * DOM keyboard adapter and every harness service intact.
 *
 * Windows additionally reserves the caption row through
 * --dsh-windows-titlebar-height and draws native caption buttons via
 * titleBarOverlay; the fixed drag strip stops where those buttons begin.
 *
 * CommonJS .cjs on purpose: the repo is "type": "module", so Node reads .js
 * as ESM and the main process imports this file through CJS interop. The
 * sandboxed preload loader cannot resolve any relative require at runtime,
 * so scripts/bundle_preload.mjs inlines this module into preload.cjs.
 */

"use strict";

const WINDOWS_TITLEBAR_HEIGHT = 40;

const DRAG_REGION_ID = "coreagent-windows-drag-region";
const TITLEBAR_STYLE_ID = "coreagent-windows-titlebar-style";
const MACOS_CHROME_STYLE_ID = "coreagent-macos-chrome-style";
const MODAL_OPEN_ATTRIBUTE = "data-coreagent-modal-open";

/** Controls inside a real drag row, plus explicit opt-outs. A page-wide rule
 * lets scrolled-away buttons keep a no-drag box over the caption row, because
 * Chromium does not clip app-regions to a scrollport. */
const CAPTION_CONTROL_SELECTOR = [
  "button",
  "a",
  "input",
  "select",
  "textarea",
  "summary",
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="option"]',
  '[role="combobox"]',
  '[role="textbox"]',
].join(", ");

const DRAG_HOST_SELECTOR =
  "[data-window-drag], [data-window-drag-controls]";
const EXPLICIT_NO_DRAG_SELECTOR =
  "[data-window-drag-exclude], [data-dsh-no-drag], [data-coreagent-no-drag]";
const RECALL_ATTRIBUTE = "data-window-drag-recall";

/** Harness reserves the caption row from this marker plus the CSS variable.
 * @param {Document} document */
function markWindowsTitlebar(document) {
  const apply = (root) => {
    root.dataset.windowsTitlebar = "";
    root.style.setProperty(
      "--dsh-windows-titlebar-height",
      `${WINDOWS_TITLEBAR_HEIGHT}px`,
    );
  };
  const root = document.documentElement;
  if (root) {
    apply(root);
    return;
  }
  const observer = new MutationObserver(() => {
    const created = document.documentElement;
    if (!created) return;
    observer.disconnect();
    apply(created);
  });
  observer.observe(document, { childList: true });
}

function windowsTitlebarCss() {
  return `
    ${dragSurfaceCss()}
    #${DRAG_REGION_ID} {
      position: fixed;
      z-index: 0;
      top: 0;
      left: 0;
      right: calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, calc(100vw - 140px)));
      height: ${WINDOWS_TITLEBAR_HEIGHT}px;
      background: transparent;
      pointer-events: none;
      user-select: none;
      -webkit-app-region: drag;
    }
    [data-windows-titlebar] [data-sidebar-toggle],
    [data-windows-titlebar] [data-sidebar-opener] {
      -webkit-app-region: no-drag !important;
    }
    /* DSH 0.3 collapses the Windows sidebar to a zero-width strip and hides
       the panel/workspace/footer regions (only two caption buttons remain).
       CoreAgent's users expect the macOS-style 56px icon rail. Keep the
       upstream grid tracks (so an open right sidebar keeps its width) and
       let the 56px sidebar column overflow into the center track while the
       center column reserves the same 56px through its inline margin. */
    [data-windows-titlebar]
      .pI_x6G_frame[data-sidebar-collapsed] {
      --dsh-windows-sidebar-width: 56px !important;
    }
    [data-windows-titlebar]
      .pI_x6G_frame[data-sidebar-collapsed]
      .pI_x6G_sidebarCol {
      width: 56px !important;
      position: relative;
      z-index: 5;
    }
    [data-windows-titlebar]
      .pI_x6G_frame[data-sidebar-collapsed]
      .pI_x6G_centerCol {
      margin-left: 56px;
    }
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed {
      padding: 8px 10px 6px !important;
    }
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed .hHd-Xa_logoRow {
      height: 36px !important;
      margin-bottom: 12px !important;
      padding: 0 !important;
      justify-content: flex-start !important;
      overflow: visible !important;
    }
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed .hHd-Xa_toggle,
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed .hHd-Xa_newSession {
      position: static !important;
      top: auto !important;
      left: auto !important;
      transform: none !important;
      width: 36px !important;
      height: 36px !important;
      margin: 0 !important;
    }
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed .hHd-Xa_newSessionRow {
      margin: 0 0 12px !important;
    }
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed .hHd-Xa_panelList,
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed .hHd-Xa_regionArea,
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed .hHd-Xa_footArea {
      display: flex !important;
    }
    [data-windows-titlebar] .hHd-Xa_root.hHd-Xa_collapsed .hHd-Xa_panelList {
      flex-direction: column;
      gap: 12px;
      margin: 0 0 12px;
    }
    ${captionNoDragCss()}
    html[${MODAL_OPEN_ATTRIBUTE}] #${DRAG_REGION_ID} {
      display: none !important;
    }
  `;
}

/** Drag rules for the harness caption surfaces, platform-neutral so they
 * apply while the harness stays in web mode. */
function captionNoDragCss() {
  return `
    :is(${DRAG_HOST_SELECTOR}) :is(${CAPTION_CONTROL_SELECTOR}),
    ${EXPLICIT_NO_DRAG_SELECTOR} {
      -webkit-app-region: no-drag !important;
    }
  `;
}

function dragSurfaceCss() {
  return `
    [data-window-drag] {
      -webkit-app-region: drag;
    }
    ${captionNoDragCss()}
    html[${MODAL_OPEN_ATTRIBUTE}] [data-window-drag] {
      -webkit-app-region: no-drag !important;
    }
  `;
}

/**
 * Chromium keeps a sticky `-webkit-app-region` box in scroll coordinates.
 * After a drag row sticks, native hit-testing can drift away from the painted
 * header until a resize rebuilds every region. Toggling the harness recall
 * attribute on the row rebuilds it once scrolling settles.
 * @param {Document} document
 * @param {(callback: () => void) => number} [scheduleFrame]
 * @param {(handle: number) => void} [cancelFrame]
 */
function installScrollDragRegionRefresh(
  document,
  scheduleFrame,
  cancelFrame,
) {
  const view = document.defaultView;
  const schedule =
    scheduleFrame ??
    ((callback) =>
      view ? view.requestAnimationFrame(callback) : setTimeout(callback, 16));
  const cancel =
    cancelFrame ??
    ((handle) => {
      if (view) view.cancelAnimationFrame(handle);
      else clearTimeout(handle);
    });

  let outerFrame;
  let innerFrame;
  const pending = new Set();

  const recall = () => {
    innerFrame = undefined;
    const batch = [];
    for (const element of pending) {
      if (element.isConnected === false) continue;
      batch.push(element);
    }
    pending.clear();
    for (const element of batch) element.setAttribute(RECALL_ATTRIBUTE, "");
    schedule(() => {
      for (const element of batch) element.removeAttribute(RECALL_ATTRIBUTE);
    });
  };

  const onScroll = (event) => {
    const scroller = asFrameTarget(event.target);
    if (scroller === undefined) return;
    const hosts = dragHosts(scroller);
    if (hosts.length === 0) return;
    for (const host of hosts) pending.add(host);
    if (outerFrame !== undefined) cancel(outerFrame);
    if (innerFrame !== undefined) cancel(innerFrame);
    innerFrame = undefined;
    outerFrame = schedule(() => {
      outerFrame = undefined;
      innerFrame = schedule(recall);
    });
  };

  document.addEventListener("scroll", onScroll, true);
  return () => {
    document.removeEventListener("scroll", onScroll, true);
    if (outerFrame !== undefined) cancel(outerFrame);
    if (innerFrame !== undefined) cancel(innerFrame);
    for (const element of pending) element.removeAttribute(RECALL_ATTRIBUTE);
    pending.clear();
  };
}

function dragHosts(scroller) {
  const hosts = [];
  if (scroller.hasAttribute("data-window-drag")) hosts.push(scroller);
  for (const node of scroller.querySelectorAll("[data-window-drag]")) {
    hosts.push(node);
  }
  return hosts;
}

function asFrameTarget(value) {
  if (value === null || typeof value !== "object") return undefined;
  if (
    typeof value.hasAttribute !== "function" ||
    typeof value.querySelectorAll !== "function"
  ) {
    return undefined;
  }
  return value;
}

/** macOS: hiddenInset keeps the native traffic lights; the harness caption
 * rows become the drag surface. An open dialog releases them so its buttons
 * stay clickable even when it reaches the top edge.
 * @param {Document} document */
function installMacosDragRegion(document) {
  const install = () => {
    if (!document.body || document.getElementById(MACOS_CHROME_STYLE_ID)) {
      return;
    }
    const style = document.createElement("style");
    style.id = MACOS_CHROME_STYLE_ID;
    style.textContent = dragSurfaceCss();
    document.head.appendChild(style);
    trackModals(document);
    installScrollRefreshOnce(document);
  };
  install();
  if (!document.body) {
    document.addEventListener("DOMContentLoaded", install, { once: true });
  }
}

/** @param {Document} document
 * @param {{ invoke: (channel: string, ...args: unknown[]) => Promise<unknown> }} bridge */
function installWindowsTitlebar(document, bridge) {
  markWindowsTitlebar(document);
  const install = () => {
    if (!document.body) return;
    if (!document.getElementById(TITLEBAR_STYLE_ID)) {
      const style = document.createElement("style");
      style.id = TITLEBAR_STYLE_ID;
      style.textContent = windowsTitlebarCss();
      document.head.appendChild(style);
    }
    if (!document.getElementById(DRAG_REGION_ID)) {
      const dragRegion = document.createElement("div");
      dragRegion.id = DRAG_REGION_ID;
      dragRegion.setAttribute("aria-hidden", "true");
      // Chromium merges -webkit-app-region regions in layout order, not by
      // z-index. Appending this fixed drag layer at the end of <body> would
      // re-paint the drag rect over earlier no-drag controls (the Windows
      // sidebar collapse button sits at the same top-left spot) and swallow
      // their clicks. Prepending keeps it behind the app tree so the buttons
      // inside the sidebar can punch their own no-drag holes.
      document.body.insertBefore(dragRegion, document.body.firstChild);
    }
    trackModals(document);
    installScrollRefreshOnce(document);
    syncTheme(document, bridge);
    const themeObserver = new MutationObserver(() =>
      syncTheme(document, bridge),
    );
    themeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["data-ds-dark-theme", "class", "style"],
    });
    document.defaultView
      ?.matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", () => syncTheme(document, bridge));
  };
  if (document.body) install();
  else document.addEventListener("DOMContentLoaded", install, { once: true });
}

const scrollRefreshInstalled = new WeakSet();

/** @param {Document} document */
function installScrollRefreshOnce(document) {
  if (scrollRefreshInstalled.has(document)) return;
  scrollRefreshInstalled.add(document);
  installScrollDragRegionRefresh(document);
}

/** @param {Document} document */
function trackModals(document) {
  // Only semantic dialog markers count: class-name guesses match permanent
  // elements and would release the drag area for good.
  const modalSelector =
    'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]';
  const update = () => {
    const hasModal = Array.from(
      document.querySelectorAll(modalSelector),
    ).some((el) => {
      if (el.offsetWidth === 0 || el.offsetHeight === 0) return false;
      const style = document.defaultView?.getComputedStyle(el);
      return (
        style !== undefined &&
        style.visibility !== "hidden" &&
        style.opacity !== "0"
      );
    });
    document.documentElement.toggleAttribute(MODAL_OPEN_ATTRIBUTE, hasModal);
  };
  // Streaming output mutates the DOM continuously; check at most once a frame.
  let scheduled = false;
  const scheduleUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    document.defaultView?.requestAnimationFrame(() => {
      scheduled = false;
      update();
    });
  };
  const observer = new MutationObserver(scheduleUpdate);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "open",
      "style",
      "class",
      "hidden",
      "aria-hidden",
      "aria-modal",
      "role",
    ],
  });
  update();
}

/** @param {Document} document
 * @param {{ invoke: (channel: string, ...args: unknown[]) => Promise<unknown> }} bridge */
function syncTheme(document, bridge) {
  const isDark = documentIsDark(document);
  void bridge
    .invoke("coreagent:titlebar:set-theme", isDark)
    .catch((error) => {
      console.warn("[coreagent-titlebar] theme sync failed", error);
    });
}

/** @param {Document} document */
function documentIsDark(document) {
  if (document.body.hasAttribute("data-ds-dark-theme")) return true;
  const color =
    document.defaultView?.getComputedStyle(document.body).backgroundColor ??
    "";
  const channels = color.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  if (!channels || channels.length < 3 || channels.some(Number.isNaN)) {
    return (
      document.defaultView?.matchMedia("(prefers-color-scheme: dark)")
        .matches ?? false
    );
  }
  const [red = 255, green = 255, blue = 255] = channels;
  return red * 0.2126 + green * 0.7152 + blue * 0.0722 < 128;
}

exports.WINDOWS_TITLEBAR_HEIGHT = WINDOWS_TITLEBAR_HEIGHT;
exports.markWindowsTitlebar = markWindowsTitlebar;
exports.windowsTitlebarCss = windowsTitlebarCss;
exports.dragSurfaceCss = dragSurfaceCss;
exports.installMacosDragRegion = installMacosDragRegion;
exports.installWindowsTitlebar = installWindowsTitlebar;
exports.installScrollDragRegionRefresh = installScrollDragRegionRefresh;
exports.documentIsDark = documentIsDark;
