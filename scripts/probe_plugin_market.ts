import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Live check of the plugin discover page against the INSTALLED app and the
// real production profile: opens 插件 -> 发现 and reports whether the market
// index loads (community results) or fails (error banner), plus a screenshot.

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-market-"));
const home =
  process.env.CORECONA_TEST_HOME?.trim() ||
  join(process.env.HOME ?? "", "Library", "Application Support", "CoreAgent");
const userData = join(base, "electron-user-data");
mkdirSync(userData, { recursive: true });

const executable =
  process.env.CORECONA_APP_EXECUTABLE?.trim() ||
  "/Applications/CoreAgent.app/Contents/MacOS/CoreAgent";

const app = await electron.launch({
  executablePath: executable,
  args: [`--user-data-dir=${userData}`],
  cwd: appRoot,
  env: { ...process.env, CORECONA_HOME: home, CORECONA_CAPTURE: "1" },
  timeout: 60_000,
});
app.process().stderr?.on("data", (c) => process.stderr.write(c));
app.process().stdout?.on("data", (c) => process.stdout.write(c));

const results: Record<string, unknown> = { home, executable };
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

  await page.locator('nav button:has-text("插件"), button[aria-label="插件"]').first().click();
  await page.waitForTimeout(1_500);
  await page.locator('button:has-text("发现")').first().click();

  const loaded = await page
    .waitForFunction(
      () =>
        Boolean(document.querySelector('[data-market-state="error"]')) ||
        document.body.innerText.includes("社区插件"),
      undefined,
      { timeout: 45_000 },
    )
    .then(() => true)
    .catch(() => false);
  await page.waitForTimeout(1_500);

  results.market = await page.evaluate(() => ({
    settled: true,
    error:
      document.querySelector('[data-market-state="error"]')?.textContent?.trim() ??
      null,
    hasResults: document.body.innerText.includes("社区插件"),
    cards: document.querySelectorAll(".ca-plugin-card, [data-plugin-card]").length,
    source:
      document.querySelector("select")?.selectedOptions?.[0]?.textContent?.trim() ??
      null,
  }));
  results.loaded = loaded;
  await page.screenshot({ path: join(appRoot, ".tmp", "plugin-market.png") });
} finally {
  mkdirSync(join(appRoot, ".tmp"), { recursive: true });
  writeFileSync(
    join(appRoot, ".tmp", "probe-plugin-market.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
