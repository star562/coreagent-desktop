import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Live-verify plugin uninstall (ERR_PNPM_UNEXPECTED_STORE regression): open
// 插件 -> 已安装, uninstall one installed bundle, confirm, report outcome.

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-uninstall-"));
const home =
  process.env.CORECONA_TEST_HOME?.trim() ||
  join(process.env.HOME ?? "", "Library", "Application Support", "CoreAgent-Dev");
const userData = join(base, "electron-user-data");
mkdirSync(join(home, "workspace"), { recursive: true });
mkdirSync(userData, { recursive: true });

const devMode = process.env.CORECONA_DEV !== "0";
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
  await page.locator('nav button:has-text("插件"), button[aria-label="插件"]').first().click();
  await page.waitForTimeout(1_200);
  // Install one community bundle first so the installed tab has a target.
  await page.locator('button:has-text("发现")').first().click();
  await page
    .waitForSelector("button:has-text('安装')", { timeout: 45_000 })
    .catch(() => undefined);
  const installBtn = page.locator("button:has-text('安装')").first();
  if ((await installBtn.count()) > 0) {
    await installBtn.click();
    await page.waitForTimeout(20_000);
  }
  await page.locator('button:has-text("已安装")').first().click();
  await page.waitForTimeout(2_000);
  await page.screenshot({ path: join(appRoot, ".tmp", "plugin-installed-tab.png") });

  results.installedText = await page.evaluate(() =>
    (document.body.innerText.match(/dsh-[a-z-]+|@[\w-]+\/[\w-]+/g) ?? []).slice(0, 12),
  );
  const uninstall = page.locator('button:has-text("卸载")').first();
  results.hasUninstall = (await uninstall.count()) > 0;
  if (results.hasUninstall) {
    await uninstall.click();
    await page.waitForTimeout(900);
    const confirm = page
      .locator("[role='dialog'] button:has-text('卸载'), [role='dialog'] button:has-text('确认')")
      .first();
    if ((await confirm.count()) > 0) await confirm.click();
    await page.waitForTimeout(12_000);
    results.outcome = await page.evaluate(() => ({
      failed: document.body.innerText.includes("卸载失败"),
      storeError: document.body.innerText.includes("ERR_PNPM_UNEXPECTED_STORE"),
      snippet:
        (document.body.innerText.match(/卸载[^\n]{0,120}/g) ?? []).slice(0, 4),
    }));
    await page.screenshot({ path: join(appRoot, ".tmp", "plugin-uninstall.png") });
  }
} finally {
  mkdirSync(join(appRoot, ".tmp"), { recursive: true });
  writeFileSync(
    join(appRoot, ".tmp", "probe-plugin-uninstall.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
