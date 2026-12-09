import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Smoke check for the window drag fix: the harness keys its drag surfaces on
// html[data-platform], so verify the marker lands and the computed
// -webkit-app-region actually turns draggable on the sidebar caption rows.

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

  results.harnessHealth = await page.evaluate(() => ({
    sidebarNavButtons: document.querySelectorAll("nav button, nav a").length,
    composer: Boolean(document.querySelector("[data-composer-card]")),
  }));

  await page.screenshot({ path: join(appRoot, ".tmp", "window-drag.png") });
} finally {
  writeFileSync(
    join(appRoot, ".tmp", "probe-window-drag.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
