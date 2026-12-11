import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Verify model default handling: new session shows the saved default (not a
// stale pinned model), and picking a model in the composer pane persists it
// as the default in the profile patch (agentDefaultModel.saveSelection).

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-model-"));
const home =
  process.env.CORECONA_TEST_HOME?.trim() ||
  join(process.env.HOME ?? "", "Library", "Application Support", "CoreAgent");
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

const savedDefault = () => {
  const p = join(home, "profiles", "coreagent-p0", "cordis.patch.yml");
  let text = "";
  try {
    text = readFileSync(p, "utf8");
  } catch {
    return null;
  }
  const lines = text.split("\n");
  let inblock = false;
  for (const ln of lines) {
    if (ln.startsWith("- id: agent-default-model")) inblock = true;
    else if (ln.startsWith("- id: ") || ln.startsWith("- insert:")) inblock = false;
    if (inblock && ln.trim().startsWith("model:")) return ln.trim().slice(7);
  }
  return null;
};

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

const results: Record<string, unknown> = { home, savedDefaultBefore: savedDefault() };
try {
  const page = await app.firstWindow({ timeout: 60_000 });
  page.on("pageerror", (e) => console.error(`[renderer:error] ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("[coreagent]")) {
      console.error(`[renderer:${m.type()}] ${m.text().slice(0, 200)}`);
    }
  });
  await page.waitForFunction(
    () =>
      location.protocol.startsWith("http") &&
      document.title === "CoreAgent" &&
      !document.body.innerText.includes("正在启动 CoreAgent"),
    undefined,
    { timeout: 240_000 },
  );
  await page.waitForTimeout(Number(process.env.CORECONA_SETTLE_MS ?? 2_500));

  const trigger = page
    .locator('[data-composer-card] button[aria-haspopup="menu"]')
    .last();
  results.composerLabel = (await trigger.textContent().catch(() => null))?.trim();
  await trigger.click();
  await page.waitForTimeout(900);
  const pane = page.locator('[data-model-menu-pane="coreagent-provider-models"]');
  results.paneVisible = await pane.isVisible().catch(() => false);
  results.menuText = await page
    .locator("[data-model-menu]")
    .innerText()
    .catch(() => null);
  if (results.paneVisible) {
    const row = pane.locator(".ca-provider-models-list button").nth(1);
    results.picked = (await row.textContent().catch(() => null))?.trim().slice(0, 60);
    if (process.env.CORECONA_PROBE_READONLY === "1") {
      await page.keyboard.press("Escape");
    } else {
      await row.click();
      await page.waitForTimeout(2_000);
    }
  } else {
    const row = page.locator("[data-model-menu] button").nth(1);
    results.picked = (await row.textContent().catch(() => null))?.trim().slice(0, 60);
    if (process.env.CORECONA_PROBE_READONLY !== "1") {
      await row.click();
      await page.waitForTimeout(3_000);
    } else {
      await page.keyboard.press("Escape");
    }
  }
  results.savedDefaultAfter = savedDefault();
  results.groupsOverlay = await (async () => {
    const btn = page.locator('button[aria-label="模型分组"]');
    if ((await btn.count()) === 0) return { present: false };
    await btn.click();
    await page.waitForTimeout(900);
    const titles = await page
      .locator(".ca-model-groups-title")
      .allTextContents()
      .catch(() => []);
    const modelCount = await page
      .locator(".ca-model-groups-list button")
      .count()
      .catch(() => 0);
    await page.keyboard.press("Escape");
    const close = page.locator('.ca-model-groups-head button[aria-label="关闭"]');
    if ((await close.count()) > 0) await close.click().catch(() => undefined);
    return { present: true, titles, modelCount };
  })();
  await page.screenshot({ path: join(appRoot, ".tmp", "model-default.png") });
} finally {
  mkdirSync(join(appRoot, ".tmp"), { recursive: true });
  writeFileSync(
    join(appRoot, ".tmp", "probe-model-default.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
