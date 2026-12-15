import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright-core";

// Live check of the plugin discover page: verifies the bundled loopback
// catalogue, initial load time, and a real text search.

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-market-"));
const home =
  process.env.CORECONA_TEST_HOME?.trim() ||
  join(
    process.env.HOME ?? "",
    "Library",
    "Application Support",
    process.env.CORECONA_APP_EXECUTABLE ? "CoreAgent" : "CoreAgent-Dev",
  );
const userData = join(base, "electron-user-data");
mkdirSync(userData, { recursive: true });

const packagedExecutable = process.env.CORECONA_APP_EXECUTABLE?.trim();
const electronBinary = process.env.CORECONA_ELECTRON_BINARY?.trim();
const requireFromDesktop = createRequire(
  join(appRoot, "apps", "desktop", "package.json"),
);
const executable =
  packagedExecutable ||
  electronBinary ||
  String(requireFromDesktop("electron"));
const args = packagedExecutable
  ? [`--user-data-dir=${userData}`]
  : [`--user-data-dir=${userData}`, join(appRoot, "apps", "desktop")];

const app = await electron.launch({
  executablePath: executable,
  args,
  cwd: packagedExecutable ? join(appRoot, "apps", "desktop") : appRoot,
  env: { ...process.env, CORECONA_HOME: home, CORECONA_CAPTURE: "1" },
  timeout: 120_000,
});
app.process().stderr?.on("data", (c) => process.stderr.write(c));
app.process().stdout?.on("data", (c) => process.stdout.write(c));

const results: Record<string, unknown> = { home, executable };
try {
  const page = await app.firstWindow({ timeout: 120_000 });
  page.on("pageerror", (e) => console.error(`[renderer:error] ${e.message}`));
  await page.waitForFunction(
    () =>
      location.protocol.startsWith("http") &&
      document.title === "CoreAgent" &&
      !document.body.innerText.includes("正在启动 CoreAgent"),
    undefined,
    { timeout: 300_000 },
  );
  await page.waitForTimeout(2_000);

  const catalogUrl = await page.evaluate(async () => {
    const bridge = (
      window as typeof window & {
        coreagent?: {
          getPluginCatalogIndexUrl?: () => Promise<string | null>;
        };
      }
    ).coreagent;
    return (await bridge?.getPluginCatalogIndexUrl?.()) ?? null;
  });
  if (catalogUrl === null) throw new Error("bundled catalogue URL is unavailable");
  const catalogResponse = await fetch(catalogUrl);
  const catalog = (await catalogResponse.json()) as { plugins?: unknown[] };
  results.bundledCatalog = {
    url: catalogUrl,
    status: catalogResponse.status,
    plugins: catalog.plugins?.length ?? 0,
  };

  await page.locator('nav button:has-text("插件"), button[aria-label="插件"]').first().click();
  await page.waitForTimeout(1_500);
  await page.locator('button:has-text("发现")').first().click();

  const loadStartedAt = Date.now();
  const loaded = await page
    .waitForFunction(
      () =>
        Boolean(document.querySelector('[data-market-state="error"]')) ||
        Boolean(document.querySelector("[data-market-plugin]")) ||
        document.body.innerText.includes("社区插件"),
      undefined,
      { timeout: 45_000 },
    )
    .then(() => true)
    .catch(() => false);
  const loadMs = Date.now() - loadStartedAt;
  await page.waitForTimeout(1_500);

  const marketState = await page.evaluate(() => ({
    settled: true,
    error:
      document.querySelector('[data-market-state="error"]')?.textContent?.trim() ??
      null,
    hasResults: document.body.innerText.includes("社区插件"),
    cards: document.querySelectorAll("[data-market-plugin]").length,
    source:
      document.querySelector("select")?.selectedOptions?.[0]?.textContent?.trim() ??
      null,
  }));
  results.market = marketState;
  results.loaded = loaded;
  results.loadMs = loadMs;

  const search = page.getByLabel("搜索插件市场", { exact: true });
  const searchStartedAt = Date.now();
  await search.fill("memory");
  await page
    .locator(
      '[data-market-plugin], [data-market-state="empty"], [data-market-state="error"]',
    )
    .first()
    .waitFor({ state: "visible", timeout: 45_000 });
  await page.waitForFunction(
    () =>
      !document.querySelector('[data-market-state="searching"]') &&
      (Boolean(document.querySelector("[data-market-plugin]")) ||
        Boolean(document.querySelector('[data-market-state="empty"]')) ||
        Boolean(document.querySelector('[data-market-state="error"]'))),
    undefined,
    { timeout: 45_000 },
  );
  const searchMs = Date.now() - searchStartedAt;
  const searchState = await page.evaluate(() => {
    const cards = [...document.querySelectorAll("[data-market-plugin]")];
    return {
      error:
        document.querySelector('[data-market-state="error"]')?.textContent?.trim() ??
        null,
      empty: Boolean(document.querySelector('[data-market-state="empty"]')),
      cards: cards.length,
      sample: cards
        .slice(0, 5)
        .map((card) => card.getAttribute("data-market-plugin")),
    };
  });
  results.search = searchState;
  results.searchMs = searchMs;
  const followupStartedAt = Date.now();
  await search.fill("browser");
  await page.waitForFunction(
    () =>
      !document.querySelector('[data-market-state="searching"]') &&
      (Boolean(document.querySelector('[data-market-plugin]')) ||
        Boolean(document.querySelector('[data-market-state="empty"]')) ||
        Boolean(document.querySelector('[data-market-state="error"]'))),
    undefined,
    { timeout: 45_000 },
  );
  const followupMs = Date.now() - followupStartedAt;
  const followupState = await page.evaluate(() => {
    const cards = [...document.querySelectorAll("[data-market-plugin]")];
    return {
      cards: cards.length,
      sample: cards
        .slice(0, 5)
        .map((card) => card.getAttribute("data-market-plugin")),
    };
  });
  results.followupSearch = followupState;
  results.followupSearchMs = followupMs;
  if (
    !loaded ||
    marketState.error !== null ||
    searchState.error !== null ||
    searchState.empty ||
    searchState.cards === 0 ||
    followupState.cards === 0
  ) {
    throw new Error("plugin catalogue search probe failed");
  }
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
