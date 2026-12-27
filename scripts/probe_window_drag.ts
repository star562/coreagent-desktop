import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Smoke check for the window drag fix: drag surfaces are marked with
// data-window-drag (never html[data-platform], which stalls the harness boot).
// Verify the markers land, the computed -webkit-app-region is draggable on the
// caption rows, and scrolling does not leave stale no-drag boxes behind.

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-drag-"));
const home = process.env.CORECONA_TEST_HOME?.trim() || join(base, "CoreAgent-Dev");
const userData = join(base, "electron-user-data");
mkdirSync(join(home, "workspace"), { recursive: true });
mkdirSync(userData, { recursive: true });

const electronPath = createRequire(
  join(appRoot, "apps", "desktop", "package.json"),
)("electron") as string;

const app = await electron.launch({
  executablePath: electronPath,
  args: [`--user-data-dir=${userData}`, join(appRoot, "apps", "desktop")],
  cwd: appRoot,
  env: { ...process.env, CORECONA_HOME: home, CORECONA_CAPTURE: "1" },
  timeout: 60_000,
});
app.process().stderr?.on("data", (chunk) => process.stderr.write(chunk));
app.process().stdout?.on("data", (chunk) => process.stdout.write(chunk));

const results: Record<string, unknown> = { home };

try {
  const page = await app.firstWindow({ timeout: 60_000 });
  console.error("[probe] first window acquired");
  page.on("console", (message) =>
    console.error(`[renderer:${message.type()}] ${message.text()}`),
  );
  page.on("pageerror", (error) =>
    console.error(`[renderer:error] ${error.message}`),
  );
  await page.waitForFunction(
    () =>
      location.protocol.startsWith("http") &&
      document.title === "CoreAgent" &&
      !document.body.innerText.includes("正在启动 CoreAgent"),
    undefined,
    { timeout: 540_000 },
  );
  console.error("[probe] harness ready");
  // tsx/esbuild keeps helper names by injecting `__name`; Playwright evaluates
  // callbacks in the page realm, where that transform helper does not exist.
  await page.evaluate("globalThis.__name = target => target");
  await page
    .waitForSelector("[data-window-drag]", { timeout: 60_000 })
    .catch(() => console.error("[probe] no drag surface appeared"));
  await page.waitForTimeout(1_500);

  results.markers = await page.evaluate(() => {
    const root = document.documentElement;
    return {
      platform: root.dataset.platform ?? null,
      coreagentPlatform: root.dataset.coreagentPlatform ?? null,
      windowsTitlebar: root.hasAttribute("data-windows-titlebar"),
      titlebarHeight: root.style.getPropertyValue("--dsh-windows-titlebar-height"),
      macosChromeStyle: Boolean(
        document.getElementById("coreagent-macos-chrome-style"),
      ),
      darkTheme: document.body.hasAttribute("data-ds-dark-theme"),
    };
  });

  results.dragSurfaces = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-window-drag]")).map((node) => {
      const el = node as HTMLElement;
      const rect = el.getBoundingClientRect();
      const control = el.querySelector("button, a, [role='button']");
      return {
        tag: el.tagName,
        cls: String(el.className).slice(0, 60),
        region: getComputedStyle(el).webkitAppRegion,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        controlRegion: control
          ? getComputedStyle(control).webkitAppRegion
          : null,
      };
    }),
  );

  // The sidebar caption row used to start 32px below the window edge because
  // a positive margin pushed it under the traffic lights. It must now reach
  // y=0 while the brand stays centered where it was.
  results.sidebarDragGeometry = await page.evaluate(() => {
    const regionOf = (element: Element) =>
      getComputedStyle(element)
        .getPropertyValue("-webkit-app-region")
        .trim() ||
      (getComputedStyle(element) as CSSStyleDeclaration & {
        webkitAppRegion?: string;
      }).webkitAppRegion ||
      "none";
    const host = document.querySelector(
      '[data-window-drag="true"]:has([data-coreagent-brand="sidebar-name"])',
    );
    const mark = document.querySelector(
      '[data-coreagent-brand="sidebar-mark"]',
    );
    if (!host || !mark) return { available: false };
    const rect = host.getBoundingClientRect();
    const markRect = mark.getBoundingClientRect();
    const control = host.querySelector("button, a, [role='button']");
    return {
      available: true,
      className: String(host.className).trim().slice(0, 80),
      top: Math.round(rect.top * 10) / 10,
      bottom: Math.round(rect.bottom * 10) / 10,
      left: Math.round(rect.left * 10) / 10,
      right: Math.round(rect.right * 10) / 10,
      height: Math.round(rect.height * 10) / 10,
      logoCenterY:
        Math.round((markRect.top + markRect.height / 2) * 10) / 10,
      region: regionOf(host),
      controlRegion: control ? regionOf(control) : null,
    };
  });

  results.topLayerProbe = await page.evaluate(() => {
    const regionOf = (element: Element) =>
      getComputedStyle(element)
        .getPropertyValue("-webkit-app-region")
        .trim() ||
      (getComputedStyle(element) as CSSStyleDeclaration & {
        webkitAppRegion?: string;
      }).webkitAppRegion ||
      "none";
    const attr = (element: Element, name: string) =>
      element.hasAttribute(name) ? element.getAttribute(name) : null;
    const label = (element: Element) => {
      const html = element as HTMLElement;
      return `${element.tagName.toLowerCase()}${html.id ? `#${html.id}` : ""}${
        typeof html.className === "string" && html.className.trim()
          ? `.${html.className.trim().split(/\s+/).join(".")}`
          : ""
      }`;
    };
    const describe = (element: Element) => {
      const html = element as HTMLElement;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const dragHost = element.closest("[data-window-drag]");
      return {
        element: label(element),
        region: regionOf(element),
        pointerEvents: style.pointerEvents,
        position: style.position,
        zIndex: style.zIndex,
        display: style.display,
        visibility: style.visibility,
        opacity: style.opacity,
        rect: {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
        windowDrag: attr(element, "data-window-drag"),
        dragControls: attr(element, "data-window-drag-controls"),
        dragExclude: attr(element, "data-window-drag-exclude"),
        dragHost: dragHost ? label(dragHost) : null,
        dragHostRegion: dragHost ? regionOf(dragHost) : null,
        interactive: element.matches(
          "button, a, input, select, textarea, summary, [contenteditable='true'], [role='button'], [role='link'], [role='tab'], [role='menuitem'], [role='switch'], [role='checkbox'], [role='option'], [role='combobox'], [role='textbox']",
        ),
        text: (html.innerText ?? "").trim().replace(/\s+/g, " ").slice(0, 60),
      };
    };

    const xs = [
      20, 80, 140, 220, 268, 290, 360, 480, 620, 760, 900, 1040,
      1180, 1320, innerWidth - 160, innerWidth - 80,
    ].filter((x) => x >= 0 && x < innerWidth);
    const ys = [8, 20, 32, 42, 54, 68].filter((y) => y < innerHeight);
    const points = ys.flatMap((y) =>
      xs.map((x) => {
        const top = document.elementFromPoint(x, y);
        const stack = document
          .elementsFromPoint(x, y)
          .slice(0, 6)
          .map(describe);
        return {
          x,
          y,
          top: top ? describe(top) : null,
          stack,
        };
      }),
    );

    const topHundred = Array.from(document.querySelectorAll("body *")).filter(
      (element) => {
        const rect = element.getBoundingClientRect();
        if (rect.width < 30 || rect.height < 20) return false;
        if (rect.bottom <= 0 || rect.top >= 100) return false;
        if (rect.right <= 0 || rect.left >= innerWidth) return false;
        const style = getComputedStyle(element);
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          Number(style.opacity) !== 0
        );
      },
    );
    const explicitNoDrag = topHundred
      .filter((element) => regionOf(element) === "no-drag")
      .slice(0, 100)
      .map(describe);
    const explicitDrag = topHundred
      .filter((element) => regionOf(element) === "drag")
      .slice(0, 100)
      .map(describe);

    return {
      viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      points,
      explicitNoDrag,
      explicitDrag,
    };
  });

  results.harnessHealth = await page.evaluate(() => ({
    sidebarNavButtons: document.querySelectorAll("nav button, nav a").length,
    composer: Boolean(document.querySelector("[data-composer-card]")),
  }));

  results.scrollDragRefresh = await page.evaluate(async () => {
    const regionOf = (element: Element) =>
      getComputedStyle(element)
        .getPropertyValue("-webkit-app-region")
        .trim() || "none";
    const scrollers = Array.from(document.querySelectorAll("*")).filter(
      (element) =>
        element.scrollHeight > element.clientHeight + 60 &&
        element.clientHeight > 200,
    );
    const scroller = scrollers.sort(
      (a, b) => b.scrollHeight - b.clientHeight - (a.scrollHeight - a.clientHeight),
    )[0];
    if (!scroller) return { available: false };

    const recalled: string[] = [];
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.attributeName !== "data-window-drag-recall") continue;
        const target = mutation.target as HTMLElement;
        if (target.hasAttribute("data-window-drag-recall")) {
          recalled.push(
            `${target.tagName.toLowerCase()}.${String(target.className)
              .trim()
              .split(/\s+/)
              .join(".")}`,
          );
        }
      }
    });
    observer.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-window-drag-recall"],
    });

    const before = scroller.scrollTop;
    scroller.scrollTop = before + 120;
    await new Promise((resolve) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    observer.disconnect();

    const hosts = Array.from(document.querySelectorAll("[data-window-drag]"));
    const topHosts = hosts
      .filter((host) => host.getBoundingClientRect().top < 60)
      .map((host) => {
        const rect = host.getBoundingClientRect();
        const control = host.querySelector("button, a, [role='button']");
        return {
          tag: host.tagName,
          cls: String(host.className).trim().slice(0, 60),
          region: regionOf(host),
          top: Math.round(rect.top),
          height: Math.round(rect.height),
          controlRegion: control ? regionOf(control) : null,
        };
      });

    return {
      available: true,
      scroller: `${scroller.tagName.toLowerCase()}#${scroller.id}.${String(
        scroller.className,
      )
        .trim()
        .split(/\s+/)
        .join(".")}`,
      scrolledBy: scroller.scrollTop - before,
      recalled,
      topHosts,
    };
  });

  type ProbePoint = {
    x: number;
    y: number;
    top: {
      element: string;
      region: string;
      dragHostRegion: string | null;
      interactive: boolean;
    } | null;
  };
  const geometry = results.sidebarDragGeometry as {
    available: boolean;
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    height?: number;
    logoCenterY?: number;
    region?: string;
    controlRegion?: string | null;
  };
  const points =
    (results.topLayerProbe as { points?: ProbePoint[] }).points ?? [];
  const failures: string[] = [];
  const check = (condition: boolean, message: string) => {
    if (!condition) failures.push(message);
  };

  check(geometry.available, "sidebar drag host was not found");
  if (geometry.available) {
    check(
      Math.abs(geometry.top ?? 99) <= 1,
      `sidebar drag host top is ${geometry.top}, expected 0`,
    );
    check(
      Math.abs((geometry.bottom ?? 0) - 92) <= 2,
      `sidebar drag host bottom is ${geometry.bottom}, expected 92`,
    );
    check(
      Math.abs((geometry.logoCenterY ?? 0) - 62) <= 2,
      `brand logo center is ${geometry.logoCenterY}, expected 62`,
    );
    check(
      geometry.region === "drag",
      `sidebar drag host region is ${geometry.region}, expected drag`,
    );
    if (geometry.controlRegion != null) {
      check(
        geometry.controlRegion === "no-drag",
        `sidebar drag-row control region is ${geometry.controlRegion}, expected no-drag`,
      );
    }
  }

  const draggable = (point: ProbePoint) => {
    const top = point.top;
    if (!top) return false;
    if (top.region === "drag") return true;
    return top.region !== "no-drag" && top.dragHostRegion === "drag";
  };
  const at = (x: number, y: number) =>
    points.find((point) => point.x === x && point.y === y);

  // Sidebar caption strip: the previously dead band under the traffic lights
  // must hit the drag host across the sidebar width.
  const sidebarXs = [80, 140, 220, 268].filter(
    (x) => geometry.available && x > (geometry.left ?? 0) && x < (geometry.right ?? 0),
  );
  let sidebarChecks = 0;
  for (const y of [8, 20]) {
    for (const x of sidebarXs) {
      const point = at(x, y);
      check(
        point ? draggable(point) : false,
        `sidebar point (${x}, ${y}) is not draggable: ${
          point?.top?.element ?? "no element"
        } region=${point?.top?.region ?? "?"} dragHost=${
          point?.top?.dragHostRegion ?? "?"
        }`,
      );
      sidebarChecks += 1;
    }
  }
  check(sidebarChecks >= 8, `only ${sidebarChecks} sidebar drag points sampled`);

  // The main header right of the sidebar must stay draggable.
  const headerXs = [290, 360, 480, 620, 760].filter((x) =>
    points.some((point) => point.x === x),
  );
  let headerChecks = 0;
  for (const y of [8, 20]) {
    for (const x of headerXs) {
      const point = at(x, y);
      check(
        point ? draggable(point) : false,
        `header point (${x}, ${y}) is not draggable: ${
          point?.top?.element ?? "no element"
        } region=${point?.top?.region ?? "?"} dragHost=${
          point?.top?.dragHostRegion ?? "?"
        }`,
      );
      headerChecks += 1;
    }
  }
  check(headerChecks >= 10, `only ${headerChecks} header drag points sampled`);

  results.assertions = { passed: failures.length === 0, failures };
  if (failures.length > 0) {
    throw new Error(`window drag probe failed:\n- ${failures.join("\n- ")}`);
  }

  await page.screenshot({ path: join(appRoot, ".tmp", "window-drag.png") });
} finally {
  writeFileSync(
    join(appRoot, ".tmp", "probe-window-drag.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
