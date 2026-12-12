import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Disprove/confirm "after using model A a session cannot switch models":
// run one turn on a cloud model, then switch to another model in the SAME
// session and report whether the switch lands or errors.

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-switch-"));
const home =
  process.env.CORECONA_TEST_HOME?.trim() ||
  join(process.env.HOME ?? "", "Library", "Application Support", "CoreAgent");
const userData = join(base, "electron-user-data");
mkdirSync(join(home, "workspace"), { recursive: true });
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

const results: Record<string, unknown> = { home };
const pick = async (page: import("playwright-core").Page, name: string) => {
  await page.locator('button[aria-label="模型分组"]').click();
  await page.waitForTimeout(700);
  const row = page
    .locator(".ca-model-groups-list button", { hasText: name })
    .first();
  const found = (await row.count()) > 0;
  if (found) await row.click();
  await page.waitForTimeout(1_200);
  return found;
};
const label = (page: import("playwright-core").Page) =>
  page
    .locator('[data-composer-card] button[aria-haspopup="menu"]')
    .last()
    .textContent()
    .then((t) => (t ?? "").trim())
    .catch(() => null);

try {
  const page = await app.firstWindow({ timeout: 60_000 });
  await page.waitForFunction(
    () =>
      location.protocol.startsWith("http") &&
      document.title === "CoreAgent" &&
      !document.body.innerText.includes("正在启动 CoreAgent"),
    undefined,
    { timeout: 240_000 },
  );
  await page.waitForTimeout(3_000);

  results.pickA = await pick(page, "DeepSeek V4.1 Flash 1017");
  results.labelA = await label(page);
  const input = page.locator('[data-composer-input][role="textbox"]').first();
  await input.click();
  await page.keyboard.type("回复两个字：收到", { delay: 20 });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(25_000);
  results.turnError = await page.evaluate(() =>
    (document.body.innerText.match(/本轮运行失败[^\n]{0,120}/g) ?? []).slice(0, 2),
  );

  results.pickB = await pick(page, "local/Qwen4-35B-A3B-4bit");
  results.labelB = await label(page);
  const input2 = page.locator('[data-composer-input][role="textbox"]').first();
  await input2.click();
  await page.keyboard.type("回复两个字：收到", { delay: 20 });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(25_000);
  results.localTurnError = await page.evaluate(() =>
    (document.body.innerText.match(/本轮运行失败[^\n]{0,120}|已达到输出 token 上限[^\n]{0,120}/g) ?? []).slice(0, 2),
  );
  results.switchError = await page.evaluate(() =>
    (document.body.innerText.match(/Cannot switch[^\n]{0,160}|本轮运行失败[^\n]{0,120}/g) ?? []).slice(0, 2),
  );
  await page.screenshot({ path: join(appRoot, ".tmp", "switch-model.png") });
} finally {
  mkdirSync(join(appRoot, ".tmp"), { recursive: true });
  writeFileSync(
    join(appRoot, ".tmp", "probe-switch-model.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
