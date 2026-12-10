import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Reproduce "new session cannot be deleted": create a session, right-click its
// sidebar row, dump the context menu / hover actions, attempt delete, report.

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-sessdel-"));
const home =
  process.env.CORECONA_TEST_HOME?.trim() ||
  join(process.env.HOME ?? "", "Library", "Application Support", "CoreAgent-Dev");
const userData = join(base, "electron-user-data");
mkdirSync(join(home, "workspace"), { recursive: true });
mkdirSync(userData, { recursive: true });

const devMode = process.env.CORECONA_DEV === "1";
const executable = devMode
  ? (createRequire(join(appRoot, "apps", "desktop", "package.json"))(
      "electron",
    ) as string)
  : process.env.CORECONA_APP_EXECUTABLE?.trim() ||
    "/Applications/CoreAgent.app/Contents/MacOS/CoreAgent";

const app = await electron.launch({
  executablePath: executable,
  args: devMode
    ? [`--user-data-dir=${userData}`, join(appRoot, "apps", "desktop")]
    : [`--user-data-dir=${userData}`],
  cwd: appRoot,
  env: {
    ...process.env,
    CORECONA_HOME: home,
    CORECONA_CAPTURE: "1",
    CORECONA_ALLOW_UNVERIFIED_DSH: "1",
  },
  timeout: 60_000,
});
app.process().stderr?.on("data", (c) => process.stderr.write(c));

const results: Record<string, unknown> = { home };
try {
  const page = await app.firstWindow({ timeout: 60_000 });
  page.on("pageerror", (e) => console.error(`[renderer:error] ${e.message}`));
  await page.waitForFunction(
    () =>
      location.protocol.startsWith("http") &&
      document.title === "CoreAgent" &&
      !document.body.innerText.includes("正在启动 CoreAgent"),
    undefined,
    { timeout: 240_000 },
  );
  await page.waitForTimeout(2_000);

  await page.locator('button:has-text("新会话")').first().click();
  await page.waitForTimeout(2_000);
  // Create a second session so the first one is non-active: archiving the
  // active blank session makes the app auto-create a fresh placeholder.
  await page.locator('button:has-text("新会话")').first().click();
  await page.waitForTimeout(2_000);

  results.rowCandidates = await page.evaluate(() => {
    const sel = [
      "[data-session-id]",
      "[data-session-row]",
      "[data-session-item]",
      "nav li",
      "nav [role='button']",
    ];
    return sel.map((s) => ({ sel: s, count: document.querySelectorAll(s).length }));
  });

  results.domDump = await page.evaluate(() => ({
    sessionEls: Array.from(
      document.querySelectorAll("[class*='session'], [data-session], [class*='Session']"),
    )
      .slice(0, 12)
      .map((e) => ({
        tag: e.tagName,
        cls: String(e.className).slice(0, 70),
        attrs: Array.from(e.attributes).map((a) => a.name).join(","),
        text: (e.textContent ?? "").trim().slice(0, 40),
      })),
    sidebarText: Array.from(document.querySelectorAll("aside, [class*='sidebar']"))
      .slice(0, 3)
      .map((e) => (e.textContent ?? "").trim().slice(0, 200)),
  }));
  await page.screenshot({ path: join(appRoot, ".tmp", "session-sidebar.png") });

  results.removal = await (async () => {
    const before = await page.locator('[data-row-key^="session:"]').count();
    const row = page.locator("[class*='sessionRow']").first();
    const beforeId = await row.getAttribute("data-row-key");
    await row.click({ button: "right" });
    await page.waitForTimeout(600);
    const menu = page.locator(".ca-session-menu");
    const menuVisible = await menu.isVisible().catch(() => false);
    const itemText = menuVisible
      ? await menu.locator("button").first().textContent()
      : null;
    if (menuVisible) {
      if (process.env.CORECONA_PROBE_READONLY === "1") {
        await page.keyboard.press("Escape");
      } else {
        await menu.locator("button").first().click();
        await page.waitForTimeout(1_800);
      }
    }
    const after = await page.locator('[data-row-key^="session:"]').count();
    const afterId = await page
      .locator("[class*='sessionRow']")
      .first()
      .getAttribute("data-row-key")
      .catch(() => null);
    return { before, menuVisible, itemText, after, beforeId, afterId, replaced: beforeId !== afterId };
  })();
  await page.screenshot({ path: join(appRoot, ".tmp", "session-after-removal.png") });

  results.ellipsisMenu = await (async () => {
    await page
      .locator("[class*='sessionRow']:has([class*='rowActions'])")
      .first()
      .hover();
    await page.waitForTimeout(400);
    const trigger = page
      .locator("[class*='sessionRow'] [class*='rowActions'] button")
      .first();
    if ((await trigger.count()) === 0) return { present: false };
    await trigger.click();
    await page.waitForTimeout(800);
    const items = await page.evaluate(() =>
      Array.from(document.querySelectorAll("[role='menuitem']")).map((n) =>
        (n.textContent ?? "").trim().slice(0, 40),
      ),
    );
    await page.keyboard.press("Escape");
    return { present: true, items };
  })();

  const row = page
    .locator("[class*='sessionRow']")
    .first();
  const rowCount = await row.count();
  results.rowFound = rowCount > 0;
  if (rowCount > 0) {
    await row.click({ button: "right" });
    await page.waitForTimeout(900);
    results.contextMenu = await page.evaluate(() =>
      Array.from(document.querySelectorAll("[role='menu'], [role='menuitem']")).map(
        (n) => (n.textContent ?? "").trim().slice(0, 60),
      ),
    );
    await page.screenshot({ path: join(appRoot, ".tmp", "session-context.png") });
    const del = page.locator("[role='menuitem']:has-text('删除')").first();
    if ((await del.count()) > 0) {
      results.deleteDisabled = await del.isDisabled().catch(() => null);
      await del.click().catch((e) => console.error(`[delete-click] ${e.message}`));
      await page.waitForTimeout(1_500);
      results.afterDelete = await page.evaluate(() => ({
        rows: document.querySelectorAll("[data-row-key]").length,
        dialog: document.querySelector("[role='dialog']")?.textContent?.trim().slice(0, 120) ?? null,
        toast: document.querySelector("[role='status'], [role='alert']")?.textContent?.trim().slice(0, 120) ?? null,
      }));
      await page.screenshot({ path: join(appRoot, ".tmp", "session-after-delete.png") });
    }
  }
} finally {
  mkdirSync(join(appRoot, ".tmp"), { recursive: true });
  writeFileSync(
    join(appRoot, ".tmp", "probe-session-delete.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
