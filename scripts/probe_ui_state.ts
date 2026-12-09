import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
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

const electronPath = createRequire(
  join(appRoot, "apps", "desktop", "package.json"),
)("electron") as string;

const app = await electron.launch({
  executablePath: electronPath,
  args: [`--user-data-dir=${userData}`, join(appRoot, "apps", "desktop")],
  cwd: appRoot,
  env: { ...process.env, CORECONA_HOME: home },
  timeout: 60_000,
});

const results: Record<string, unknown> = { home };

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
} finally {
  writeFileSync(
    join(appRoot, ".tmp", "probe-ui-state.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
