import { createRequire } from "node:module";
import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Read-only inspection of the live shell: settings nav, composer controls,
// plugin tabs, and connector state. Prints JSON so fixes target real DOM.

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-probe-"));
const home = process.env.CORECONA_TEST_HOME?.trim() || join(base, "CoreAgent-Dev");
const userData = join(base, "electron-user-data");
mkdirSync(join(home, "workspace"), { recursive: true });
mkdirSync(userData, { recursive: true });

const packagedExecutable = process.env.CORECONA_APP_EXECUTABLE?.trim();
const electronPath =
  packagedExecutable ||
  process.env.CORECONA_ELECTRON_BINARY?.trim() ||
  (createRequire(
    join(appRoot, "apps", "desktop", "package.json"),
  )("electron") as string);
const launchArgs = packagedExecutable
  ? [`--user-data-dir=${userData}`]
  : [`--user-data-dir=${userData}`, join(appRoot, "apps", "desktop")];

const app = await electron.launch({
  executablePath: electronPath,
  args: launchArgs,
  cwd: packagedExecutable ? join(appRoot, "apps", "desktop") : appRoot,
  env: { ...process.env, CORECONA_HOME: home, CORECONA_CAPTURE: "1" },
  timeout: 60_000,
});

const results: Record<string, unknown> = { home };
const browserServer = createServer((_request, response) => {
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end("<!doctype html><title>CoreAgent Browser Probe</title><h1>Browser OK</h1>");
});
await new Promise<void>((resolve, reject) => {
  browserServer.once("error", reject);
  browserServer.listen(0, "127.0.0.1", () => resolve());
});
const browserPort = (browserServer.address() as AddressInfo).port;

try {
  const page = await app.firstWindow({ timeout: 60_000 });
  page.on("pageerror", (error) =>
    console.error(`[renderer:error] ${error.message}`),
  );
  await page.waitForFunction(
    () =>
      document.title === "CoreAgent" &&
      !document.body.innerText.includes("正在启动 CoreAgent"),
    undefined,
    { timeout: 540_000 },
  );
  await page.waitForTimeout(3_000);

  results.composer = await page.evaluate(() => {
    const card = document.querySelector("[data-composer-card]");
    return {
      present: Boolean(card),
      buttons: card
        ? Array.from(card.querySelectorAll("button")).map((button) => ({
            label: button.getAttribute("aria-label"),
            title: button.getAttribute("title"),
            text: (button.textContent ?? "").trim().slice(0, 30),
            cls: String(button.className).slice(0, 80),
          }))
        : [],
      coreagentAssets: document.querySelectorAll("[data-coreagent-composer-assets]")
        .length,
      rightSlot: document.querySelectorAll("[data-coreagent-asset]").length,
    };
  });

  results.sidebar = await page.evaluate(() =>
    Array.from(document.querySelectorAll("nav button, nav a")).map((node) => ({
      label: (node.getAttribute("aria-label") ?? node.textContent ?? "").trim(),
      display: getComputedStyle(node).display,
      panelId: node.getAttribute("data-panel-id"),
    })),
  );

  results.hasSettingsTrigger = await page.evaluate(
    () =>
      document.querySelector(
        '[data-shortcut-modal="settings"] button, button[aria-label*="设置"]',
      ) !== null,
  );

  // Open settings via the sidebar trigger and read the nav rows.
  const trigger = page
    .locator('button[aria-label="设置"], button[aria-label="Settings"]')
    .first();
  if (await trigger.isVisible().catch(() => false)) {
    await trigger.click();
    await page.waitForTimeout(1_500);
    results.settingsNav = await page.evaluate(() => {
      const panel = document.querySelector('[data-shortcut-modal="settings"]');
      if (!panel) return { open: false, rows: [] };
      return {
        open: true,
        rows: Array.from(panel.querySelectorAll("nav button, nav a, [role=tab]")).map(
          (node) => ({
            label: (node.getAttribute("aria-label") ?? node.textContent ?? "").trim(),
            display: getComputedStyle(node).display,
          }),
        ),
      };
    });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
  }

  const sidebarToggle = page
    .locator("[data-sidebar-right-toggle], [data-sidebar-right-expand]")
    .first();
  results.rightSidebarTrigger = {
    visible: await sidebarToggle.isVisible().catch(() => false),
    label: await sidebarToggle
      .getAttribute("aria-label")
      .catch(() => null),
  };
  if (await sidebarToggle.isVisible().catch(() => false)) {
    await sidebarToggle.click();
    await page
      .locator("[data-sidebar-right-open]")
      .first()
      .waitFor({ state: "visible", timeout: 10_000 })
      .catch(() => undefined);
    await page.waitForTimeout(800);
    results.rightSidebar = await page.evaluate(() => ({
      open:
        document.querySelector("[data-sidebar-right-open]") !== null,
      guideEntries: Array.from(
        document.querySelectorAll("[data-sidebar-right-guide-entry]"),
      ).map((entry) => ({
        kind: entry.getAttribute("data-sidebar-right-guide-entry"),
        text: (entry.textContent ?? "").trim().slice(0, 120),
      })),
      tabs: Array.from(
        document.querySelectorAll("[data-sidebar-right-tab]"),
      ).map((entry) => ({
        id: entry.getAttribute("data-sidebar-right-tab"),
        text: (entry.textContent ?? "").trim().slice(0, 120),
      })),
    }));
  }

  const browserGuide = page.locator(
    '[data-sidebar-right-guide-entry="browser"]',
  );
  if (await browserGuide.isVisible().catch(() => false)) {
    await browserGuide.click();
    const address = page.getByLabel("输入 HTTP(S) 地址", { exact: true });
    results.browserOpened = await address
      .waitFor({ state: "visible", timeout: 20_000 })
      .then(() => true)
      .catch(() => false);
    if (results.browserOpened === true) {
      await address.fill(`http://127.0.0.1:${browserPort}/`);
      await address.press("Enter");
      await page.waitForFunction(
        (port: number) =>
          [...document.querySelectorAll("iframe")].some((frame) =>
            frame.src.includes(`127.0.0.1:${port}`),
          ),
        browserPort,
        { timeout: 20_000 },
      );
      const frame = page
        .frames()
        .find((candidate) =>
          candidate.url().includes(`127.0.0.1:${browserPort}`),
        );
      results.browserBody = await frame
        ?.locator("body")
        .innerText({ timeout: 10_000 })
        .catch(() => null);
    }
  }

  const newTab = page.getByRole("button", { name: "新标签页", exact: true });
  if (await newTab.isVisible().catch(() => false)) {
    await newTab.click();
    await page
      .locator('[data-sidebar-right-guide-entry="files"]')
      .first()
      .waitFor({ state: "visible", timeout: 20_000 });
  }
  const filesGuide = page.locator(
    '[data-sidebar-right-guide-entry="files"]',
  );
  if (await filesGuide.isVisible().catch(() => false)) {
    await filesGuide.click();
    results.filesOpened = await page
      .locator("[data-files-page]")
      .first()
      .waitFor({ state: "visible", timeout: 20_000 })
      .then(() => true)
      .catch(() => false);
  }
} finally {
  writeFileSync(
    join(appRoot, ".tmp", "probe-ui-state.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await new Promise<void>((resolve) => browserServer.close(() => resolve()));
  await app.close();
}
