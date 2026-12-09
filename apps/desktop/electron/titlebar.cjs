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

/** Controls that keep their pointer path even when they sit under the strip.
 * The rule is page-wide on purpose: Chromium does not clip app-regions to a
 * scrollport, so a scrolled-away button must still subtract its own box. */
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
      z-index: 10;
      top: 0;
      left: 0;
      right: calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, calc(100vw - 140px)));
      height: ${WINDOWS_TITLEBAR_HEIGHT}px;
      background: transparent;
      pointer-events: none;
      user-select: none;
      -webkit-app-region: drag;
    }
    ${CAPTION_CONTROL_SELECTOR} {
      -webkit-app-region: no-drag !important;
    }
    [data-window-drag] :is(${CAPTION_CONTROL_SELECTOR}) {
      -webkit-app-region: no-drag !important;
    }
    html[${MODAL_OPEN_ATTRIBUTE}] #${DRAG_REGION_ID} {
      display: none !important;
    }
  `;
}

/** Drag rules for the harness caption surfaces, platform-neutral so they
 * apply while the harness stays in web mode. */
function dragSurfaceCss() {
  return `
    [data-window-drag] {
      -webkit-app-region: drag;
    }
    ${CAPTION_CONTROL_SELECTOR} {
      -webkit-app-region: no-drag !important;
    }
    [data-window-drag] :is(${CAPTION_CONTROL_SELECTOR}) {
      -webkit-app-region: no-drag !important;
    }
    html[${MODAL_OPEN_ATTRIBUTE}] [data-window-drag] {
      -webkit-app-region: no-drag !important;
    }
  `;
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
      document.body.appendChild(dragRegion);
    }
    trackModals(document);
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
exports.documentIsDark = documentIsDark;
