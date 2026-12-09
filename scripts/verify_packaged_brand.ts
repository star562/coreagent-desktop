import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { _electron as electron } from "playwright-core";

const executable = process.env.CORECONA_APP_EXECUTABLE?.trim();
if (!executable) throw new Error("CORECONA_APP_EXECUTABLE is required");

const root = mkdtempSync(join(tmpdir(), "coreagent-packaged-brand-"));
const home = join(root, "CoreAgent");
const userData = join(root, "electron-user-data");
mkdirSync(join(home, "workspace"), { recursive: true });
mkdirSync(userData, { recursive: true });

const application = await electron.launch({
  executablePath: executable,
  args: [`--user-data-dir=${userData}`],
  cwd: dirname(executable),
  env: { ...process.env, CORECONA_HOME: home, CORECONA_CAPTURE: "1" },
  timeout: 60_000,
});

try {
  const page = await application.firstWindow({ timeout: 60_000 });
  await page.waitForSelector("body", { timeout: 30_000 });
  await page
    .waitForFunction(
      () =>
        document.title === "CoreAgent" &&
        !document.body.innerText.includes("正在启动 CoreAgent"),
      undefined,
      { timeout: 180_000 },
    )
    .catch(() => undefined);

  const identity = await page.evaluate(() => ({
    title: document.title,
    url: location.href,
    brandCount: document.querySelectorAll("[data-coreagent-brand]").length,
    body: document.body.innerText.slice(0, 2_000),
    html: document.body.innerHTML.slice(0, 1_000),
    bodyLength: document.body.innerText.trim().length,
    nav: Array.from(document.querySelectorAll("nav button, nav a"))
      .map((node) => (node.textContent ?? "").trim())
      .filter(Boolean),
  }));

  const settingsTrigger = page
    .locator('button[aria-label="设置"], button[aria-label="Settings"]')
    .first();
  let settingsText = "";
  if (await settingsTrigger.isVisible().catch(() => false)) {
    await settingsTrigger.click();
    await page.waitForTimeout(1_500);
    settingsText = await page.locator("body").innerText();
  }

  const leakedBrand =
    /DeepSeek Harness|DSH Harness|deepseek\s+HARNESS/i.test(identity.body) ||
    /DeepSeek Harness|DSH Harness|deepseek\s+HARNESS/i.test(settingsText);
  console.log(
    JSON.stringify(
      {
        title: identity.title,
        brandCount: identity.brandCount,
        urlHasToken: identity.url.includes("token="),
        leakedBrand,
        nav: identity.nav,
        bodyLength: identity.bodyLength,
        html: identity.html,
        body: identity.body,
        hasFreeModelSetting: /Our Free Model/.test(settingsText),
        settingsText: settingsText.slice(0, 1_500),
      },
      null,
      2,
    ),
  );

  if (
    identity.title !== "CoreAgent" ||
    identity.brandCount < 2 ||
    leakedBrand ||
    identity.url.includes("token=") ||
    !/Our Free Model/.test(settingsText)
  ) {
    process.exitCode = 1;
  }
} finally {
  await application.close();
}
