import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// End-to-end check of Settings > 本地模型: probe /v1/models, write provider
// config + credential, reload runtime, and verify the profile patch result.

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-localcfg-"));
const home = process.env.CORECONA_TEST_HOME?.trim() || join(base, "CoreAgent-Dev");
const userData = join(base, "electron-user-data");
mkdirSync(join(home, "workspace"), { recursive: true });
mkdirSync(userData, { recursive: true });
const executable = createRequire(
  join(appRoot, "apps", "desktop", "package.json"),
)("electron") as string;

const app = await electron.launch({
  executablePath: executable,
  args: [`--user-data-dir=${userData}`, join(appRoot, "apps", "desktop")],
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
  await page.waitForFunction(
    () =>
      location.protocol.startsWith("http") &&
      document.title === "CoreAgent" &&
      !document.body.innerText.includes("正在启动 CoreAgent"),
    undefined,
    { timeout: 240_000 },
  );
  await page.waitForTimeout(2_500);
  await page.locator('button[aria-label="设置"], button:has-text("设置")').last().click();
  await page.waitForTimeout(1_000);
  await page.getByText("本地模型", { exact: true }).first().click();
  await page.waitForTimeout(800);
  await page
    .locator('input[placeholder="http://192.168.31.223:8000/v1"]')
    .fill("http://192.168.31.223:8000/v1");
  const keyInput = page.locator('input[type="password"]').last();
  await keyInput.fill("1234");
  await page.getByRole("button", { name: "自动探测并保存" }).click();
  await page.waitForTimeout(20_000);
  results.uiText = await page.evaluate(() =>
    (document.body.innerText.match(/已自动配置[^\n]*|配置失败[^\n]*/g) ?? []).slice(0, 3),
  );
  const patch = join(home, "profiles", "coreagent-p0", "cordis.patch.yml");
  results.patch = await page.evaluate(
    async ({ path }) => {
      void path;
      return null;
    },
    { path: patch },
  );
  results.patchText = readFileSync(patch, "utf8")
    .split("\n")
    .filter((line) => /splash|contextWindow|maxTokens|reasoning/.test(line))
    .slice(0, 20);
} finally {
  mkdirSync(join(appRoot, ".tmp"), { recursive: true });
  writeFileSync(
    join(appRoot, ".tmp", "probe-local-model-config.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
