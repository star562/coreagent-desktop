import { createRequire } from "node:module";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  _electron as electron,
  type Locator,
  type Page,
  type Request,
} from "playwright-core";

const appRoot = join(import.meta.dirname, "..");
const outputDir = join(appRoot, ".tmp");
const requestSafeMode = process.env.CORECONA_SAFE_MODE === "1";
const captureSafeMode =
  requestSafeMode || process.env.CORECONA_EXPECT_SAFE_MODE === "1";
const expectedWindowTitle = captureSafeMode
  ? "CoreAgent - 安全模式"
  : "CoreAgent";
const screenshotPrefix = captureSafeMode ? "coreagent-safe" : "coreagent";
const keepTempHome = process.env.CORECONA_KEEP_TEMP === "1";
const marketInstallPackage =
  process.env.CORECONA_TEST_MARKET_INSTALL?.trim() ?? "";
const marketDetailPackage =
  process.env.CORECONA_TEST_MARKET_DETAIL?.trim() ?? "";
const skipFreeModels =
  process.env.CORECONA_SKIP_FREE_MODELS === "1";
const skipModelReminder =
  process.env.CORECONA_SKIP_MODEL_REMINDER === "1";
const actionOnly = process.env.CORECONA_CAPTURE_ACTION_ONLY === "1";
const expertSummonSmoke =
  process.env.CORECONA_EXPERT_SUMMON_SMOKE === "1";
const requestedTestHome = process.env.CORECONA_TEST_HOME?.trim() ?? "";
const tempHome =
  requestedTestHome === ""
    ? mkdtempSync(join(tmpdir(), "coreagent-dsh-ui-"))
    : dirname(requestedTestHome);
const coreAgentHome =
  requestedTestHome === "" ? join(tempHome, "CoreAgent-Dev") : requestedTestHome;
const electronUserData = join(tempHome, "electron-user-data");
mkdirSync(outputDir, { recursive: true });
mkdirSync(join(coreAgentHome, "workspace"), { recursive: true });
mkdirSync(electronUserData, { recursive: true });
if (process.env.CORECONA_TEST_AGENT_PRESET) {
  writeFileSync(
    join(coreAgentHome, "settings.yaml"),
    `agent-preset-registry:\n  selectedDefault: ${process.env.CORECONA_TEST_AGENT_PRESET}\n`,
    { mode: 0o600 },
  );
}

const requireFromDesktop = createRequire(
  join(appRoot, "apps", "desktop", "package.json"),
);
const packagedExecutable = process.env.CORECONA_APP_EXECUTABLE;
const executablePath =
  packagedExecutable ||
  (process.env.CORECONA_ELECTRON_BINARY?.trim() ||
    (requireFromDesktop("electron") as string));
const launchArgs = packagedExecutable
  ? [
      `--user-data-dir=${electronUserData}`,
      ...(requestSafeMode ? ["--safe-mode"] : []),
    ]
  : [
      `--user-data-dir=${electronUserData}`,
      join(appRoot, "apps", "desktop"),
      ...(requestSafeMode ? ["--safe-mode"] : []),
    ];
let shutdownExpected = false;

function launchElectron() {
  const electronApp = electron.launch({
    executablePath,
    args: launchArgs,
    cwd: packagedExecutable ? dirname(packagedExecutable) : appRoot,
    env: {
      ...process.env,
      CORECONA_HOME: coreAgentHome,
      CORECONA_CAPTURE: "1",
    },
    timeout: 45_000,
  });
  void electronApp.then((application) => {
    application.process().stderr?.on("data", (chunk) => {
      process.stderr.write(chunk);
    });
    application.process().stdout?.on("data", (chunk) => {
      process.stdout.write(chunk);
    });
  });
  return electronApp;
}

let electronApp = await launchElectron();

function screenshotPath(name: string): string {
  return join(outputDir, `${screenshotPrefix}-${name}.png`);
}

async function clickTransient(locator: Locator): Promise<boolean> {
  return locator
    .evaluate((element) => {
      if (!(element instanceof HTMLElement)) return false;
      element.click();
      return true;
    })
    .catch(() => false);
}

async function openSkillAddMenu(
  page: Page,
  trigger: Locator,
): Promise<Locator> {
  const menu = page.locator('[data-skill-add-menu="open"]');
  if (!(await menu.isVisible().catch(() => false))) {
    await trigger.click();
  }
  await menu.waitFor({ state: "visible", timeout: 10_000 });
  return menu;
}

async function dismissModelReminderIfVisible(page: Page): Promise<void> {
  const reminder = page.locator('[data-coreagent-model-reminder="true"]');
  if (!(await reminder.isVisible().catch(() => false))) return;
  const later = reminder.getByRole("button", {
    name: "稍后配置",
    exact: true,
  });
  if (await later.isVisible().catch(() => false)) {
    await later.click();
    await reminder.waitFor({ state: "hidden", timeout: 10_000 });
  }
}

async function settleAfterHarnessReload(page: Page): Promise<void> {
  await page.waitForTimeout(1_800);
  await prepareInitialWindow(page);
  await page
    .locator('[data-coreagent-model-reminder="true"]')
    .waitFor({ state: "visible", timeout: 5_000 })
    .catch(() => undefined);
  await dismissModelReminderIfVisible(page);
}

async function waitForHarnessPage(page: Page): Promise<void> {
  await page
    .waitForFunction(
      ({ title, safe }: { title: string; safe: boolean }) =>
        document.title === title &&
        location.protocol.startsWith("http") &&
        (!safe || document.body.innerText.includes("安全模式")),
      { title: expectedWindowTitle, safe: captureSafeMode },
      { timeout: 45_000 },
    )
    .catch(async () => {
      await settleAfterHarnessReload(page);
    });
}

async function waitForInstallTerminal(
  page: Page,
  rootSelector: string,
  resultSelector: string,
  beforeOrigin: string,
): Promise<{ kind: "outcome"; tone: string | null; text: string } | { kind: "reload" }> {
  const handle = await page.waitForFunction(
    ({
      root,
      resultSelector,
      origin,
    }: {
      root: string;
      resultSelector: string;
      origin: string;
    }) => {
      if (window.location.origin !== origin) {
        return { kind: "reload" as const };
      }
      const result = document
        .querySelector(root)
        ?.querySelector(resultSelector);
      if (!(result instanceof HTMLElement)) return false;
      return {
        kind: "outcome" as const,
        tone: result.getAttribute("data-tone"),
        text: result.innerText,
      };
    },
    { root: rootSelector, resultSelector, origin: beforeOrigin },
    { timeout: 180_000 },
  );
  return await handle.jsonValue();
}

function isExpectedShutdownFailure(request: Request): boolean {
  if (!shutdownExpected) return false;
  const failure = request.failure()?.errorText ?? "";
  try {
    return (
      new URL(request.url()).pathname === "/plugins/events" &&
      (failure === "net::ERR_INCOMPLETE_CHUNKED_ENCODING" ||
        failure === "net::ERR_ABORTED" ||
        failure === "net::ERR_CONNECTION_RESET")
    );
  } catch {
    return false;
  }
}

function isExpectedShutdownConsole(message: string): boolean {
  return (
    shutdownExpected &&
    message.includes("Failed to load resource") &&
    (message.includes("net::ERR_INCOMPLETE_CHUNKED_ENCODING") ||
      message.includes("net::ERR_ABORTED") ||
      message.includes("net::ERR_CONNECTION_RESET"))
  );
}

function observePage(page: Page) {
  page.on("console", (message) => {
    if (isExpectedShutdownConsole(message.text())) {
      console.log(
        "[renderer:shutdown] runtime event console closed during app shutdown",
      );
      return;
    }
    console.log(`[renderer:${message.type()}] ${message.text()}`);
  });
  page.on("pageerror", (error) => {
    console.error(`[renderer:error] ${error.message}`);
  });
  page.on("requestfailed", (request) => {
    if (isExpectedShutdownFailure(request)) {
      console.log(
        `[renderer:shutdown] runtime event stream closed during app shutdown: ${request.url()}`,
      );
      return;
    }
    console.error(
      `[renderer:requestfailed] ${request.failure()?.errorText ?? "unknown"} ${request.url()}`,
    );
  });
}

async function prepareInitialWindow(page: Page) {
  await page.waitForSelector("body", { timeout: 30_000 });
  await page.waitForFunction(
    ({ title, safe }: { title: string; safe: boolean }) =>
      document.title === title &&
      location.protocol.startsWith("http") &&
      document.body.innerText.trim().length > 20 &&
      !document.body.innerText.includes("正在启动 CoreAgent") &&
      (safe ||
        !document.body.innerText.includes("安全模式")),
    { title: expectedWindowTitle, safe: captureSafeMode },
    { timeout: 660_000 },
  );

  if (
    !captureSafeMode &&
    (await page
      .getByText("安全模式", { exact: false })
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    throw new Error(
      "CoreAgent unexpectedly fell back to safe mode; check bundle digests and compatibility.",
    );
  }

  const welcomeNotice = await page
    .getByText("内测声明", { exact: true })
    .isVisible()
    .catch(() => false);
  if (welcomeNotice) {
    throw new Error("DSH internal-test welcome notice should be suppressed");
  }
}

async function assertNoDeepSeekLogin(page: Page) {
  const text = await page.locator("body").innerText();
  if (
    /登录\s*DeepSeek|DeepSeek\s*登录|获取\s*API\s*Key|登录后获取\s*API/i.test(
      text,
    )
  ) {
    throw new Error("DeepSeek login or API-key acquisition entry is visible");
  }
}

async function assertModelReminder(page: Page) {
  const reminder = page.locator('[data-coreagent-model-reminder="true"]');
  await reminder.waitFor({ state: "visible", timeout: 20_000 });
  await reminder
    .getByRole("heading", { name: "尚未配置可用模型", exact: true })
    .waitFor({ state: "visible", timeout: 10_000 });
  await assertNoDeepSeekLogin(page);
  await reminder.getByRole("button", { name: "稍后配置", exact: true }).click();
  await reminder.waitFor({ state: "hidden", timeout: 10_000 });
}

async function assertNoModelReminder(page: Page) {
  await page.waitForTimeout(1_800);
  if (
    await page
      .locator('[data-coreagent-model-reminder="true"]')
      .isVisible()
      .catch(() => false)
  ) {
    throw new Error("Model reminder reappeared after a model was configured");
  }
}

async function openSettings(page: Page) {
  const directTrigger = page.getByRole("button", {
    name: "设置",
    exact: true,
  });
  if (await directTrigger.isVisible().catch(() => false)) {
    await directTrigger.click();
    await page
      .getByRole("button", { name: "通用设置", exact: true })
      .waitFor({ state: "visible", timeout: 15_000 });
    return;
  }

  const accountMenu = page.getByRole("button", {
    name: "账号菜单",
    exact: true,
  });
  await accountMenu.waitFor({ state: "visible", timeout: 15_000 });
  await accountMenu.click();

  const menuItem = page
    .getByRole("menuitem")
    .filter({ hasText: /^设置/ })
    .first();
  await menuItem.waitFor({ state: "visible", timeout: 10_000 });
  await menuItem.click();
  await page
    .getByRole("button", { name: "通用设置", exact: true })
    .waitFor({ state: "visible", timeout: 15_000 });
}

async function openNativeFreeModelsSettings(page: Page) {
  const nativePage = page.locator(".ofm_root");
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    if (await nativePage.isVisible().catch(() => false)) {
      return nativePage;
    }

    const settingsShell = page.getByRole("button", {
      name: "通用设置",
      exact: true,
    });
    if (!(await settingsShell.isVisible().catch(() => false))) {
      await openSettings(page).catch(() => undefined);
    }

    const nativeLabel = page.getByText("Our Free Model", {
      exact: true,
    }).first();
    if (await nativeLabel.isVisible().catch(() => false)) {
      const nativeButton = nativeLabel.locator("xpath=ancestor::button[1]");
      if (await nativeButton.isVisible().catch(() => false)) {
        await clickTransient(nativeButton);
      } else {
        await clickTransient(nativeLabel);
      }
    }
    await page.waitForTimeout(250);
  }
  throw new Error("Native Our Free Model settings page did not become stable");
}

async function assertWindowIdentity(page: Page) {
  const readIdentity = () =>
    page.evaluate(() => ({
      title: document.title,
      url: location.href,
      body: document.body.innerText,
      brandCount: document.querySelectorAll("[data-coreagent-brand]").length,
    }));
  if (!captureSafeMode) {
    await page
      .waitForFunction(
        () =>
          document.body.innerText.includes("CoreAgent") &&
          document.querySelectorAll("[data-coreagent-brand]").length >= 2,
        { timeout: 15_000 },
      )
      .catch(() => undefined);
  }
  const identity = await readIdentity();
  if (identity.title !== expectedWindowTitle) {
    throw new Error(`Unexpected window title: ${identity.title}`);
  }
  if (identity.url.includes("token=")) {
    throw new Error("Runtime authentication token remained in the window URL");
  }
  if (identity.body.includes("内测声明")) {
    throw new Error("DSH internal-test welcome notice is visible");
  }
  if (captureSafeMode) {
    if (identity.brandCount !== 0) {
      throw new Error("CoreAgent plugin brand loaded in safe mode");
    }
    return;
  }
  if (!identity.body.includes("CoreAgent") || identity.brandCount < 2) {
    throw new Error(
      `CoreAgent brand did not render through DSH slots: ${JSON.stringify({
        title: identity.title,
        url: identity.url,
        brandCount: identity.brandCount,
        body: identity.body.slice(0, 1_600),
      })}`,
    );
  }
  await page.locator('[data-coreagent-brand="sidebar-mark"]').waitFor({
    state: "visible",
    timeout: 10_000,
  });
  await page.locator('[data-coreagent-brand="hero-mark"]').waitFor({
    state: "visible",
    timeout: 10_000,
  });
  const titlebarGap = await page.evaluate(() => {
    const mark = document
      .querySelector('[data-coreagent-brand="sidebar-mark"]')
      ?.getBoundingClientRect();
    const logoRow = document
      .querySelector('[data-coreagent-brand="sidebar-mark"]')
      ?.closest('[data-window-drag="true"]')
      ?.getBoundingClientRect();
    return {
      platform: document.documentElement.dataset.coreagentPlatform ?? null,
      markTop: mark?.top ?? 0,
      markBottom: mark?.bottom ?? 0,
      rowTop: logoRow?.top ?? 0,
      rowBottom: logoRow?.bottom ?? 0,
    };
  });
  if (titlebarGap.platform === "darwin") {
    if (titlebarGap.markTop < 40 || titlebarGap.markBottom > 92) {
      throw new Error(
        `CoreAgent sidebar logo overlaps macOS titlebar controls: ${JSON.stringify(titlebarGap)}`,
      );
    }
  } else if (process.platform === "darwin") {
    throw new Error(
      `macOS platform marker was not applied to the sidebar: ${JSON.stringify(titlebarGap)}`,
    );
  }
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const layout = await page.evaluate(() => ({
    bodyScrollWidth: document.body.scrollWidth,
    bodyClientWidth: document.body.clientWidth,
    rootScrollWidth: document.documentElement.scrollWidth,
    rootClientWidth: document.documentElement.clientWidth,
    capabilitiesScrollWidth:
      document.querySelector(".ca-page-scroll")?.scrollWidth ?? 0,
    capabilitiesClientWidth:
      document.querySelector(".ca-page-scroll")?.clientWidth ?? 0,
  }));
  if (
    layout.bodyScrollWidth > layout.bodyClientWidth ||
    layout.rootScrollWidth > layout.rootClientWidth ||
    layout.capabilitiesScrollWidth > layout.capabilitiesClientWidth
  ) {
    throw new Error(`${label} has horizontal overflow: ${JSON.stringify(layout)}`);
  }
}

async function assertComposerUsable(page: Page, label: string) {
  const composer = page.locator(
    '[data-composer-input][role="textbox"][contenteditable="true"]',
  ).first();
  await composer.waitFor({
    state: "visible",
    timeout: 15_000,
  });

  let chooserOpened = false;
  const onFileChooser = () => {
    chooserOpened = true;
  };
  page.once("filechooser", onFileChooser);
  try {
    await composer.click();
    await page.keyboard.type("CoreAgent composer verification");
    const text = (await composer.textContent()) ?? "";
    if (!text.includes("CoreAgent composer verification")) {
      throw new Error(`${label} composer did not accept keyboard input`);
    }
    if (chooserOpened) {
      throw new Error(
        `${label} composer click opened a file chooser instead of focusing the editor`,
      );
    }
    await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
    await page.keyboard.press("Backspace");
  } finally {
    page.off("filechooser", onFileChooser);
  }
}

async function assertSimplifiedNavigation(page: Page) {
  const more = page.locator(
    'nav button[aria-haspopup="menu"][aria-label="更多"]',
  );
  if (await more.isVisible().catch(() => false)) {
    throw new Error("Redundant More navigation is still visible");
  }
  if (
    await page
      .getByText("能力中心", { exact: true })
      .isVisible()
      .catch(() => false)
  ) {
    throw new Error("Hidden capabilities entry is still visible");
  }
  if ((await page.locator('[data-coreagent-quick-tasks="true"]').count()) > 0) {
    throw new Error("Quick task shortcuts should not be mounted on a new session");
  }

  const visiblePluginEntries = await page
    .locator('nav button[aria-label="插件"], nav button[aria-label="Plugins"]')
    .evaluateAll(
      (elements) =>
        elements.filter(
          (element) => getComputedStyle(element).display !== "none",
        ).length,
    );
  if (visiblePluginEntries !== 1) {
    throw new Error(
      `Expected one merged plugin entry, got ${visiblePluginEntries}`,
    );
  }
  const visibleMarketLabel = await page
    .locator('nav button[aria-label="插件市场"], nav button[aria-label="Plugin Market"]')
    .evaluateAll(
      (elements) =>
        elements.filter(
          (element) => getComputedStyle(element).display !== "none",
        ).length,
    );
  if (visibleMarketLabel !== 0) {
    throw new Error("Separate plugin market navigation entry is still visible");
  }

  // Expert/skill/connector selection now lives in the native composer "+"
  // menu. Keep the floating trigger and the old hero chips off the page.
  if ((await page.locator('[data-asset-menu-trigger="true"]').count()) > 0) {
    throw new Error("Floating composer asset trigger should not be mounted");
  }
  if ((await page.locator("[data-coreagent-composer-menu]").count()) > 0) {
    throw new Error("Floating composer asset menu should not be mounted");
  }
  if ((await page.locator("[data-hero-asset-trigger]").count()) > 0) {
    throw new Error("Hero-row asset chips should stay off the new-session page");
  }
}

async function openSidebarPanel(
  page: Page,
  id: string,
  selector: string,
) {
  const panel = page.locator(selector);
  if (await panel.isVisible().catch(() => false)) return panel;

  const icon = page
    .locator(`[data-coreagent-panel-icon="${id}"]`)
    .first();
  await icon.waitFor({ state: "visible", timeout: 10_000 });
  await icon.locator("xpath=ancestor::button[1]").click();
  await panel.waitFor({ state: "visible", timeout: 10_000 });
  return panel;
}

async function waitForMarketTerminalState(page: Page) {
  await page
    .locator(
      '[data-market-state="error"], [data-market-state="empty"], [data-market-plugin]',
    )
    .first()
    .waitFor({ state: "visible", timeout: 30_000 });
}

async function waitForSkillsTerminalState(page: Page) {
  await page
    .locator(
      '[data-skills-state="error"], [data-skills-state="empty"], [data-skills-state="no-session"], [data-dsh-skill]',
    )
    .first()
    .waitFor({ state: "visible", timeout: 20_000 });
}

async function assertSkillMarketDialog(page: Page) {
  const trigger = page.locator('[data-skill-add-trigger="true"]').first();
  await trigger.waitFor({ state: "visible", timeout: 10_000 });
  const menu = await openSkillAddMenu(page, trigger);
  const browse = menu.getByRole("menuitem", {
    name: /^从 SkillHub 查找/,
  });
  if (!(await clickTransient(browse))) {
    throw new Error("Unable to open the SkillHub market from the add menu");
  }

  const dialog = page.locator("[data-coreagent-skill-market]");
  await dialog.waitFor({ state: "visible", timeout: 10_000 });
  await dialog
    .locator("[data-skill-market-count]")
    .waitFor({ state: "visible", timeout: 10_000 });
  await dialog
    .locator("[data-skill-market-entry]")
    .first()
    .waitFor({ state: "visible", timeout: 35_000 });
  const initialMarketCount = await dialog
    .locator("[data-skill-market-entry]")
    .count();
  if (initialMarketCount < 12) {
    throw new Error(
      `Skill market featured list is too sparse: ${initialMarketCount}`,
    );
  }
  const glassMaterial = await dialog
    .locator(".ca-skill-market-dialog")
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        backdrop: style.backdropFilter || style.webkitBackdropFilter,
        radius: Number.parseFloat(style.borderTopLeftRadius),
      };
    });
  if (!glassMaterial.backdrop.includes("blur")) {
    throw new Error("Skill market dialog is missing its glass blur material");
  }
  if (glassMaterial.radius < 12) {
    throw new Error(
      `Skill market dialog radius is too tight: ${glassMaterial.radius}px`,
    );
  }
  const marketColumns = await dialog
    .locator(".ca-skill-market-dialog")
    .evaluate((element) => {
      const grid = element.querySelector(".ca-skill-market-grid");
      if (grid === null) return 0;
      return getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    });
  if (marketColumns < 3) {
    throw new Error(
      `Skill market card grid is too sparse: ${marketColumns} columns`,
    );
  }
  const firstTitle = dialog
    .locator(".ca-skill-market-card-title")
    .first();
  await firstTitle.waitFor({ state: "visible", timeout: 10_000 });
  const titleStyle = await firstTitle.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      clamp: style.webkitLineClamp,
      whiteSpace: style.whiteSpace,
    };
  });
  if (titleStyle.clamp !== "2" || titleStyle.whiteSpace === "nowrap") {
    throw new Error("Skill market titles do not allow two-line wrapping");
  }
  if (
    (await dialog.locator("[data-skill-market-entry]").count()) !==
    initialMarketCount
  ) {
    throw new Error("Skill market result count changed during glass check");
  }
  await assertNoHorizontalOverflow(page, "skill market glass");
  const search = page.getByLabel("搜索技能市场", { exact: true });
  await search.waitFor({ state: "visible", timeout: 10_000 });
  await search.fill("ppt");
  await page
    .waitForFunction(
      (previousCount: number) => {
        const dialog = document.querySelector("[data-coreagent-skill-market]");
        if (dialog?.getAttribute("data-coreagent-skill-market") !== "ready") {
          return false;
        }
        const count = dialog.querySelector("[data-skill-market-count]");
        const countValue = Number.parseInt(
          (count?.textContent ?? "").replace(/\D+/g, ""),
          10,
        );
        if (!Number.isFinite(countValue) || countValue === previousCount) {
          return false;
        }
        return Array.from(
          dialog.querySelectorAll(".ca-skill-market-card-title"),
        ).some((title) =>
          /ppt/.test((title.textContent ?? "").toLowerCase()),
        );
      },
      initialMarketCount,
      { timeout: 35_000 },
    )
    .catch(() => undefined);
  if (
    (await dialog.getAttribute("data-coreagent-skill-market")) === "error"
  ) {
    throw new Error(`Skill market search failed: ${await dialog.innerText()}`);
  }
  const searchedTitles = await dialog
    .locator(".ca-skill-market-card-title")
    .allInnerTexts();
  if (
    searchedTitles.length === initialMarketCount ||
    !searchedTitles.some((title) => title.toLowerCase().includes("ppt"))
  ) {
    throw new Error(
      `Skill market search did not return the typed query: ${searchedTitles.slice(0, 6).join(", ")}`,
    );
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: screenshotPath("skill-market-search") });
  console.log(screenshotPath("skill-market-search"));

  const entries = dialog.locator('[data-skill-market-entry][data-source="skillhub"]');
  const entry = entries.first();
  const install = entry.getByRole("button", { name: /下载|重试/ });
  await install.click();
  await entry.locator('[data-state="installed"]').waitFor({
    state: "visible",
    timeout: 70_000,
  });

  await assertNoHorizontalOverflow(page, "skill market 1440x940");
  await page.screenshot({ path: screenshotPath("skill-market") });
  console.log(screenshotPath("skill-market"));
  await dialog.getByRole("button", { name: "关闭", exact: true }).click();
  await dialog.waitFor({ state: "hidden", timeout: 10_000 });
}

async function assertPluginMarketPage(page: Page) {
  await openSettings(page);
  const settingsPluginEntries = page
    .locator('[data-shortcut-modal="settings"] nav button')
    .filter({ visible: true })
    .filter({ hasText: /^插件管理$/ });
  const settingsPluginEntryCount = await settingsPluginEntries.count();
  if (settingsPluginEntryCount !== 0) {
    throw new Error(
      `Expected no plugin-management entry in Settings, found ${settingsPluginEntryCount}`,
    );
  }
  const searchSection = page.getByRole("button", {
    name: "搜索引擎",
    exact: true,
  });
  await searchSection.waitFor({ state: "visible", timeout: 15_000 });
  await searchSection.click();
  await page
    .locator(".ca-settings-search")
    .waitFor({ state: "visible", timeout: 15_000 });
  await page.screenshot({ path: screenshotPath("settings-search") });
  console.log(screenshotPath("settings-search"));
  const closeSettings = page.getByRole("button", {
    name: "关闭",
    exact: true,
  });
  if (await closeSettings.isVisible().catch(() => false)) {
    await closeSettings.click();
  }

  const pluginNav = page
    .locator('nav button[aria-label="插件"], nav button[aria-label="Plugins"]')
    .filter({ visible: true })
    .first();
  await pluginNav.waitFor({ state: "visible", timeout: 10_000 });
  await pluginNav.click();
  const panel = page.locator('[data-coreagent-plugin-page="true"]');
  await panel.waitFor({ state: "visible", timeout: 20_000 });
  // Every discover card must expose a usable primary action. Built-in
  // packages render a disabled "provided" corner button instead of nothing,
  // so scanning a dense community list never hits an action-less card.
  const discoverTab = page
    .getByRole("tab", { name: "发现", exact: true })
    .filter({ visible: true })
    .first();
  if (await discoverTab.isVisible().catch(() => false)) {
    await discoverTab.click();
    const discoverCards = panel.locator("[data-market-plugin]");
    await discoverCards.first().waitFor({ state: "visible", timeout: 60_000 });
    const cardCount = await discoverCards.count();
    const actionCount = await panel
      .locator("[data-market-install-corner]")
      .count();
    if (cardCount === 0 || actionCount !== cardCount) {
      throw new Error(
        `Expected an install action on every discover card, found ${actionCount} for ${cardCount} cards`,
      );
    }
  }
  await assertNoHorizontalOverflow(page, "plugin market 1440x940");
  const installedTab = panel
    .getByRole("tab", { name: "已安装", exact: true })
    .first();
  await installedTab.waitFor({ state: "visible", timeout: 10_000 });
  await installedTab.click();
  await page
    .locator(
      '[data-plugin-scope="global"], [data-installed-plugin], [data-market-state="installed-empty"]',
    )
    .first()
    .waitFor({ state: "visible", timeout: 30_000 });
  await page.screenshot({ path: screenshotPath("plugin-installed") });
  console.log(screenshotPath("plugin-installed"));
  if (
    await panel
      .getByRole("tab", { name: "模板", exact: true })
      .count()
  ) {
    throw new Error("Redundant plugin Templates tab is still visible");
  }
  await panel
    .getByRole("tab", { name: "发现", exact: true })
    .click();
  await page.locator("[data-market-plugin], [data-market-state]").first().waitFor({
    state: "visible",
    timeout: 30_000,
  });
  const marketSearch = page.getByLabel("搜索插件市场", { exact: true });
  // Verify the market-source selector lists the bundled official index and the
  // community (awesome-dsh-plugin) index, and that a custom source can be added.
  const sourceTrigger = page.locator(".ca-source-trigger").first();
  await sourceTrigger.click();
  const communityOption = page
    .locator(".ca-source-option")
    .filter({ hasText: "社区市场" })
    .first();
  await communityOption.waitFor({ state: "visible", timeout: 10_000 });
  await page.screenshot({ path: screenshotPath("plugin-sources") });
  console.log(screenshotPath("plugin-sources"));
  await page.locator(".ca-source-manage").click();
  const sourceUrlInput = page.locator('.ca-source-add input[type="url"]');
  await sourceUrlInput.waitFor({ state: "visible", timeout: 10_000 });
  await sourceUrlInput.fill("https://example.invalid/index.json");
  await page.locator('.ca-source-add-actions .ca-ghost-button').filter({ hasText: "取消" }).click();
  await sourceTrigger.click();
  await page.locator(".ca-source-popover").waitFor({ state: "hidden", timeout: 10_000 });

  await page
    .getByLabel("搜索插件市场", { exact: true })
    .fill("qqzzxxjjvv");
  const marketTerminal = page
    .locator('[data-market-state="empty"], [data-market-state="error"]')
    .first();
  try {
    await marketTerminal.waitFor({ state: "visible", timeout: 30_000 });
  } catch (reason) {
    const runtimeGone = await page
      .locator("[data-market-state]")
      .count()
      .then((count) => count === 0)
      .catch(() => true);
    if (!runtimeGone) throw reason;
    await settleAfterHarnessReload(page);
    const refreshedPanel = page.locator('[data-coreagent-plugin-page="true"]');
    await refreshedPanel.waitFor({ state: "visible", timeout: 30_000 });
    await refreshedPanel
      .getByRole("tab", { name: "发现", exact: true })
      .click();
    await page
      .getByLabel("搜索插件市场", { exact: true })
      .fill("qqzzxxjjvv");
    await page
      .locator('[data-market-state="empty"], [data-market-state="error"]')
      .first()
      .waitFor({ state: "visible", timeout: 30_000 });
  }
  if (
    await page
      .locator('[data-market-state="error"]')
      .isVisible()
      .catch(() => false)
  ) {
    console.log("[plugin-catalogue] network unavailable; skipping search/sort assertions");
    await page.screenshot({ path: screenshotPath("plugin-market") });
    console.log(screenshotPath("plugin-market"));
    return;
  }
  await page
    .getByLabel("搜索插件市场", { exact: true })
    .fill("dsh");
  await page.locator("[data-market-plugin]").first().waitFor({
    state: "visible",
    timeout: 30_000,
  });
  const starsSort = page.getByRole("button", {
    name: "星标最多",
    exact: true,
  });
  if ((await starsSort.getAttribute("aria-pressed")) !== "true") {
    throw new Error("Plugin market did not default to GitHub stars");
  }
  await page
    .locator("[data-market-plugin] .ca-card-meta")
    .filter({ hasText: "↓" })
    .first()
    .waitFor({ state: "visible", timeout: 20_000 });

  await starsSort.waitFor({ state: "visible", timeout: 10_000 });
  try {
    await page
      .locator("[data-market-plugin] .ca-card-stars")
      .first()
      .waitFor({ state: "visible", timeout: 12_000 });
  } catch {
    // GitHub star enrichment is a network enhancement; the catalog itself and
    // its default star-first ordering are still verified above.
    console.log("[plugin-market] GitHub star enrichment unavailable");
  }
  await starsSort.click();
  // Stars and registry downloads are asynchronous enrichments. Wait for the
  // sorted order to settle instead of sampling during the enrichment pass.
  await page.waitForTimeout(2_000);
  const starValues = await page
    .locator("[data-market-plugin] .ca-card-stars")
    .evaluateAll((elements) =>
      elements.slice(0, 8).map((element) => element.textContent ?? ""),
    );
  const parseStar = (value: string): number => {
    const text = value.replace(/[^\d.km]/gi, "");
    const number = Number.parseFloat(text);
    if (!Number.isFinite(number)) return 0;
    if (/m$/i.test(text)) return number * 1_000_000;
    if (/k$/i.test(text)) return number * 1_000;
    return number;
  };
  const descending = starValues
    .map(parseStar)
    .every((value, index, values) => index === 0 || values[index - 1]! >= value);
  if (starValues.length > 0 && !descending) {
    throw new Error(
      `Plugin market star sort is not descending: ${starValues.join(", ")}`,
    );
  }

  const results = page.locator("[data-market-plugin]");

  if (marketDetailPackage !== "") {
    await marketSearch.fill(marketDetailPackage);
    await waitForMarketTerminalState(page);
    const detailCard = page
      .locator(`[data-market-plugin="${marketDetailPackage}"]`)
      .first();
    await detailCard.waitFor({ state: "visible", timeout: 20_000 });
    await detailCard.locator("[data-market-open]").click();
    await page
      .locator(`[data-coreagent-market-detail="${marketDetailPackage}"]`)
      .waitFor({ state: "visible", timeout: 10_000 });
    const previewHeading = page
      .locator(".ca-detail-section h2")
      .filter({ hasText: /^界面预览$/ });
    await previewHeading.waitFor({ state: "visible", timeout: 30_000 });
    const previews = page.locator(".ca-plugin-preview");
    await previews.first().waitFor({ state: "visible", timeout: 10_000 });
    await previews.first().scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => {
        const image = document.querySelector(".ca-plugin-preview img");
        return (
          image instanceof HTMLImageElement &&
          image.complete &&
          image.naturalWidth > 0
        );
      },
      { timeout: 20_000 },
    );
    const loadedImages = await previews.evaluateAll((elements) =>
      elements.filter((element) => {
        const image = element.querySelector("img");
        return (
          image instanceof HTMLImageElement &&
          image.complete &&
          image.naturalWidth > 0
        );
      }).length,
    );
    if (loadedImages === 0) {
      throw new Error(
        `Plugin detail preview images did not load for ${marketDetailPackage}`,
      );
    }
    await page.screenshot({ path: screenshotPath("plugin-detail") });
    console.log(screenshotPath("plugin-detail"));
    await previews.first().click();
    const lightbox = page.locator(".ca-image-lightbox");
    await lightbox.waitFor({ state: "visible", timeout: 10_000 });
    await page.screenshot({ path: screenshotPath("plugin-preview") });
    console.log(screenshotPath("plugin-preview"));
    await lightbox.click({ position: { x: 10, y: 10 } });
    await lightbox.waitFor({ state: "hidden", timeout: 10_000 });
    console.log(
      `[plugin-detail] ${marketDetailPackage}: ${loadedImages} loaded preview image(s)`,
    );
    await page
      .getByRole("button", { name: "返回插件市场", exact: true })
      .click();
  } else if ((await results.count()) > 0) {
    await results.first().locator("[data-market-open]").click();
    await page
      .locator('[data-coreagent-market-detail]')
      .waitFor({ state: "visible", timeout: 10_000 });
    const installButton = page.getByRole("button", {
      name: /^(安装|更新到此版本)$/,
    }).first();
    if (await installButton.isVisible().catch(() => false)) {
      await installButton.click();
      const dialog = page.locator("[data-coreagent-install-dialog]");
      await dialog.waitFor({ state: "visible", timeout: 10_000 });
      await dialog.getByRole("button", { name: "取消", exact: true }).click();
      await dialog.waitFor({ state: "hidden", timeout: 10_000 });
    }
    await page
      .getByRole("button", { name: "返回插件市场", exact: true })
      .click();
  }

  if (marketInstallPackage !== "") {
    await page
      .getByLabel("搜索插件市场", { exact: true })
      .fill(marketInstallPackage);
    await waitForMarketTerminalState(page);
    const targetCard = page
      .locator(`[data-market-plugin="${marketInstallPackage}"]`)
      .first();
    await targetCard.waitFor({ state: "visible", timeout: 20_000 });
    await targetCard.locator("[data-market-open]").click();
    await page
      .locator("[data-coreagent-market-detail]")
      .waitFor({ state: "visible", timeout: 10_000 });
    const installButton = page.getByRole("button", {
      name: /^(安装|更新到此版本)$/,
    }).first();
    await installButton.waitFor({ state: "visible", timeout: 10_000 });
    await installButton.click();
    const dialog = page.locator("[data-coreagent-install-dialog]");
    await dialog.waitFor({ state: "visible", timeout: 10_000 });
    const beforeOrigin = new URL(page.url()).origin;
    await dialog
      .getByRole("button", { name: "确认安装", exact: true })
      .click();
    const terminal = await waitForInstallTerminal(
      page,
      `[data-coreagent-install-dialog="${marketInstallPackage}"]`,
      ".ca-dialog-result",
      beforeOrigin,
    );
    if (terminal.kind === "reload") {
      await settleAfterHarnessReload(page);
      await page
        .locator('[data-coreagent-plugin-page="true"]')
        .waitFor({ state: "visible", timeout: 30_000 });
      await waitForMarketTerminalState(page);
    } else if (terminal.tone !== "success") {
      throw new Error(`Plugin market install failed: ${terminal.text}`);
    }
    const profileRoot = join(coreAgentHome, "profiles", "coreagent-p0");
    const installedManifest = join(
      profileRoot,
      "node_modules",
      ...marketInstallPackage.split("/"),
      "package.json",
    );
    if (!existsSync(installedManifest)) {
      throw new Error(
        `Plugin install was announced but package files are missing: ${installedManifest}`,
      );
    }
    const profilePackage = JSON.parse(
      readFileSync(join(profileRoot, "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };
    if (profilePackage.dependencies?.[marketInstallPackage] === undefined) {
      throw new Error(
        `Plugin ${marketInstallPackage} is missing from the Profile dependencies`,
      );
    }
    console.log(
      `[plugin-install]\n${
        terminal.kind === "reload"
          ? "安装后通过受控 Runtime 重启生效"
          : terminal.text
      }\n` +
        `profile=${marketInstallPackage}@${profilePackage.dependencies[marketInstallPackage]}`,
    );
    await page.screenshot({ path: screenshotPath("plugin-installed") });
    console.log(screenshotPath("plugin-installed"));
    await page.waitForTimeout(1_000);
    if (new URL(page.url()).origin !== beforeOrigin) {
      await settleAfterHarnessReload(page);
    }
    if (
      terminal.kind === "outcome" &&
      (await dialog.isVisible().catch(() => false))
    ) {
      await dialog
        .getByRole("button", { name: "完成", exact: true })
        .click();
      await dialog.waitFor({ state: "hidden", timeout: 10_000 });
    }
    await settleAfterHarnessReload(page);
    if (
      !(await page
        .locator('[data-coreagent-plugin-page="true"]')
        .isVisible()
        .catch(() => false))
    ) {
      await page
        .getByRole("tab", { name: "发现", exact: true })
        .first()
        .click();
    }
    await page
      .getByLabel("搜索插件市场", { exact: true })
      .fill(marketInstallPackage);
    await waitForMarketTerminalState(page);
    const installedCard = page
      .locator(`[data-market-plugin="${marketInstallPackage}"]`)
      .first();
    await installedCard.waitFor({ state: "visible", timeout: 20_000 });
    const installedMarker = installedCard.locator(
      '.ca-card-status[data-installed="true"]',
    );
    await installedMarker.waitFor({ state: "visible", timeout: 10_000 });
    if ((await installedMarker.innerText()).trim() !== "已安装") {
      throw new Error(
        `Installed plugin card is missing its marker: ${await installedCard.innerText()}`,
      );
    }
  }

  await page.screenshot({ path: screenshotPath("plugin-market-light") });
  console.log(screenshotPath("plugin-market-light"));
  await setTheme(page, "深色");
  await assertNoHorizontalOverflow(page, "plugin market dark 1440x940");
  await page.screenshot({ path: screenshotPath("plugin-market-dark") });
  console.log(screenshotPath("plugin-market-dark"));
  await setTheme(page, "浅色");
  if (!(await panel.isVisible().catch(() => false))) {
    await page
      .locator('nav button[aria-label="插件"], nav button[aria-label="Plugins"]')
      .filter({ visible: true })
      .first()
      .click();
    await page
      .getByRole("tab", { name: "发现", exact: true })
      .first()
      .click();
  }
}

async function assertSkillsPage(page: Page) {
  const panel = await openSidebarPanel(
    page,
    "coreagent-skills",
    '[data-coreagent-page="coreagent-skills"]',
  );
  await assertNoHorizontalOverflow(page, "skills 1440x940");
  await waitForSkillsTerminalState(page);
  const onlineFeatured = page.locator('[data-skill-online-featured="true"]');
  await onlineFeatured.waitFor({ state: "visible", timeout: 35_000 });
  const onlineCount = await onlineFeatured
    .locator("[data-skill-online-entry]")
    .count();
  if (onlineCount < 4) {
    throw new Error(`Skills page online featured list is sparse: ${onlineCount}`);
  }
  await assertNoHorizontalOverflow(page, "skills online featured");
  await page.getByLabel("搜索技能", { exact: true }).fill("skill");
  await waitForSkillsTerminalState(page);
  await assertSkillMarketDialog(page);

  // One "添加技能" control owns browse, upload and conversational creation.
  const addMenu = page.locator('[data-skill-add-menu="open"]');
  const addTrigger = panel.locator('[data-skill-add-trigger="true"]').first();
  await addTrigger.waitFor({ state: "visible", timeout: 10_000 });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await addTrigger.click();
    if (
      await addMenu
        .waitFor({ state: "visible", timeout: 4_000 })
        .then(() => true)
        .catch(() => false)
    ) {
      break;
    }
    await page.waitForTimeout(400);
  }
  await addMenu.waitFor({ state: "visible", timeout: 10_000 });
  const createMenuItem = addMenu
    .getByRole("menuitem", { name: /通过对话创建/ })
  await createMenuItem.waitFor({ state: "visible", timeout: 10_000 });
  if (!(await clickTransient(createMenuItem))) {
    throw new Error("Unable to activate the conversational skill creator");
  }
  await addMenu.waitFor({ state: "hidden", timeout: 10_000 });
  await page.waitForFunction(
    () => {
      const composer = document.querySelector(
        '[data-composer-input][role="textbox"][contenteditable="true"]',
      );
      return (
        composer?.textContent?.includes("/skills-create") &&
        composer.textContent.includes(
          "先询问名称、用途、适用场景、执行步骤、输出要求和图标主题",
        )
      );
    },
    { timeout: 15_000 },
  );
  await page
    .evaluate(() => {
      const input = document.querySelector(
        '[data-composer-input][role="textbox"][contenteditable="true"]',
      );
      if (input instanceof HTMLElement) {
        input.textContent = "";
        input.dispatchEvent(new InputEvent("input", { bubbles: true }));
      }
    })
    .catch(() => undefined);
  await waitForHarnessPage(page);
  await openSidebarPanel(
    page,
    "coreagent-skills",
    '[data-coreagent-page="coreagent-skills"]',
  );
  await waitForSkillsTerminalState(page);

  const cards = page.locator("[data-dsh-skill]");
  await page.getByLabel("搜索技能", { exact: true }).fill("");
  if ((await cards.count()) > 0) {
    const firstCard = cards.first();
    await firstCard.scrollIntoViewIfNeeded();
    await firstCard.click();
    if (
      !(await page
        .locator("[data-coreagent-skill-detail]")
        .isVisible()
        .catch(() => false))
    ) {
      // The panel can re-render once while installed-skill state settles.
      await page.waitForTimeout(600);
      await firstCard.click();
    }
    await page
      .locator("[data-coreagent-skill-detail]")
      .waitFor({ state: "visible", timeout: 10_000 });
    const useButton = page.locator(".ca-action-button").first();
    if (!(await useButton.isDisabled())) {
      await useButton.click();
      await page
        .locator('[data-tone="success"]')
        .filter({ hasText: "已创建技能草稿" })
        .waitFor({ state: "visible", timeout: 10_000 });
    }
    // Starting the draft intentionally closes the detail view and moves the
    // current session. Return through the sidebar instead of relying on a
    // stale detail-page button after that navigation.
    await openSidebarPanel(
      page,
      "coreagent-skills",
      '[data-coreagent-page="coreagent-skills"]',
    );
    await waitForSkillsTerminalState(page);
    await page
      .locator("[data-coreagent-skill-detail]")
      .waitFor({ state: "hidden", timeout: 15_000 });
  }

  const createdSkillName = `capture-${Date.now().toString(36)}`;
  let created: {
    ok: boolean;
    message: string;
    path: string | null;
  } | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      created = await page.evaluate(
        async ({ name }: { name: string }) => {
          const bridge = (
            window as unknown as {
              coreagent?: {
                createSkill(request: Record<string, unknown>): Promise<{
                  ok: boolean;
                  message: string;
                  path: string | null;
                }>;
              };
            }
          ).coreagent;
          if (!bridge) throw new Error("CoreAgent bridge is unavailable");
          return await bridge.createSkill({
            name,
            description: "验证 CoreAgent 技能创建、图标元数据与 DSH 注册表刷新链路。",
            whenToUse: "桌面端自动化验收时使用。",
            instructions: "检查输入信息，输出验证结论、证据和剩余风险。",
            modelInvocable: true,
            userInvocable: true,
            icon: "engineering",
            color: "violet",
          });
        },
        { name: createdSkillName },
      );
      break;
    } catch (reason) {
      if (attempt === 4) throw reason;
      await page.waitForLoadState("domcontentloaded").catch(() => undefined);
      await page.waitForTimeout(1_500);
    }
  }
  if (created === null) {
    throw new Error("Skill creation through desktop bridge did not run");
  }
  if (!created.ok) {
    throw new Error(`Skill creation through desktop bridge failed: ${created.message}`);
  }

  const addSkill = page.locator(".ca-add-menu-trigger").first();
  await addSkill.waitFor({ state: "visible", timeout: 15_000 });
  const skillsAddMenu = await openSkillAddMenu(page, addSkill);
  for (const label of ["从 SkillHub 查找", "上传技能", "通过对话创建"]) {
    await skillsAddMenu
      .getByRole("menuitem", { name: new RegExp(`^${label}`) })
      .waitFor({ state: "visible", timeout: 10_000 });
  }
  const browseMenuItem = skillsAddMenu.getByRole("menuitem", {
    name: /^从 SkillHub 查找/,
  });
  if (!(await clickTransient(browseMenuItem))) {
    throw new Error("Unable to activate the skill browse menu item");
  }
  await page
    .locator("[data-coreagent-skill-market]")
    .waitFor({ state: "visible", timeout: 10_000 });
  const closeSkillMarket = page
    .locator("[data-coreagent-skill-market]")
    .getByRole("button", { name: "关闭", exact: true });
  await closeSkillMarket.evaluate((element) => {
    if (element instanceof HTMLElement) element.click();
  });
  await page
    .locator("[data-coreagent-skill-market]")
    .waitFor({ state: "hidden", timeout: 10_000 });

  const uploadMenu = await openSkillAddMenu(page, addSkill);
  await uploadMenu
    .getByRole("menuitem", { name: /^上传技能/ })
    .click();
  const importDialog = page.locator("[data-coreagent-skill-import-dialog]");
  await importDialog.waitFor({ state: "visible", timeout: 10_000 });
  await importDialog
    .getByRole("button")
    .filter({ hasText: "文件夹根目录或一级子目录中需要包含 SKILL.md" })
    .waitFor({ state: "visible", timeout: 10_000 });
  await importDialog
    .getByRole("button")
    .filter({ hasText: "支持单个 SKILL.md 或不超过 20 MB 的 ZIP 技能包" })
    .waitFor({ state: "visible", timeout: 10_000 });
  await importDialog
    .getByRole("button", { name: "取消", exact: true })
    .click();
  await importDialog.waitFor({ state: "hidden", timeout: 10_000 });

  const createMenu = await openSkillAddMenu(page, addSkill);
  const createItem = createMenu
    .getByRole("menuitem", { name: /^通过对话创建/ })
  await createItem.waitFor({ state: "visible", timeout: 10_000 });
  if (!(await clickTransient(createItem))) {
    throw new Error("Unable to activate the conversational skill creator");
  }
  const createDialog = page.locator("[data-coreagent-skill-create-dialog]");
  if (await createDialog.isVisible().catch(() => false)) {
    throw new Error(
      "Skills add menu should use skills-create conversation, not the structured dialog",
    );
  }
  await page
    .getByText("skills-create", { exact: false })
    .first()
    .waitFor({ state: "visible", timeout: 10_000 });
  await page.screenshot({ path: screenshotPath("skills-add-conversation") });
  console.log(screenshotPath("skills-add-conversation"));
  if (!(await panel.isVisible().catch(() => false))) {
    await openSidebarPanel(
      page,
      "coreagent-skills",
      '[data-coreagent-page="coreagent-skills"]',
    );
  }

  const pageAddTrigger = page
    .locator('[data-skill-add-trigger="true"]')
    .first();
  await pageAddTrigger.waitFor({ state: "visible", timeout: 10_000 });
  await pageAddTrigger.click();
  await skillsAddMenu.waitFor({ state: "visible", timeout: 10_000 });
  for (const label of ["从 SkillHub 查找", "上传技能", "通过对话创建"]) {
    await skillsAddMenu
      .getByRole("menuitem", { name: new RegExp(`^${label}`) })
      .waitFor({ state: "visible", timeout: 10_000 });
  }
  await pageAddTrigger.click();
  await skillsAddMenu.waitFor({ state: "hidden", timeout: 10_000 });

  await waitForSkillsTerminalState(page);
  await page.getByLabel("搜索技能", { exact: true }).fill(createdSkillName);
  await waitForSkillsTerminalState(page);
  const createdSkillCard = page
    .locator(`[data-dsh-skill="${createdSkillName}"]`)
    .first();
  await createdSkillCard.waitFor({ state: "visible", timeout: 15_000 });
  await createdSkillCard
    .locator(".ca-collection-icon svg")
    .waitFor({ state: "visible", timeout: 5_000 });
  await createdSkillCard
    .locator('.ca-skill-card-plus[data-installed="true"]')
    .waitFor({ state: "visible", timeout: 5_000 });
  await createdSkillCard.scrollIntoViewIfNeeded();
  await page.screenshot({ path: screenshotPath("skills-created") });
  console.log(screenshotPath("skills-created"));

  await page.getByLabel("搜索技能", { exact: true }).fill("");
  await waitForSkillsTerminalState(page);
  await page
    .locator('[data-skill-online-featured="true"]')
    .waitFor({ state: "visible", timeout: 35_000 })
    .catch(() => undefined);
  const createSkillCard = page.locator('[data-dsh-skill="skills-create"]').first();
  await createSkillCard.waitFor({ state: "visible", timeout: 15_000 });
  await page.screenshot({ path: screenshotPath("skills-light") });
  console.log(screenshotPath("skills-light"));
  await setTheme(page, "深色");
  await assertNoHorizontalOverflow(page, "skills dark 1440x940");
  await page.screenshot({ path: screenshotPath("skills-dark") });
  console.log(screenshotPath("skills-dark"));
  await setTheme(page, "浅色");
  if (!(await panel.isVisible().catch(() => false))) {
    await openSidebarPanel(
      page,
      "coreagent-skills",
      '[data-coreagent-page="coreagent-skills"]',
    );
  }
}

async function assertDirectoryPages(page: Page) {
  const experts = await openSidebarPanel(
    page,
    "coreagent-experts",
    '[data-coreagent-directory="expert"]',
  );
  await experts
    .locator("[data-directory-entry]")
    .first()
    .waitFor({ state: "visible", timeout: 55_000 });
  const expertCount = await experts.locator("[data-directory-entry]").count();
  if (expertCount < 20) {
    throw new Error(`Expert directory is sparse: ${expertCount}`);
  }
  await assertNoHorizontalOverflow(page, "experts 1440x940");
  const firstExpertBefore = await experts
    .locator("[data-directory-entry] strong")
    .first()
    .innerText();
  await page.getByLabel("搜索专家", { exact: true }).fill("产品");
  await page.waitForTimeout(600);
  const filteredExperts = await experts.locator("[data-directory-entry]").count();
  const visibleExpertNames = await experts
    .locator("[data-directory-entry] strong")
    .allTextContents();
  if (
    filteredExperts === 0 ||
    visibleExpertNames.length === 0 ||
    visibleExpertNames[0] === firstExpertBefore
  ) {
    throw new Error(
      `Expert search did not update results: ${filteredExperts}/${expertCount}`,
    );
  }
  await page.getByLabel("搜索专家", { exact: true }).fill("");
  await page.screenshot({ path: screenshotPath("experts") });
  console.log(screenshotPath("experts"));

  if (expertSummonSmoke) {
    const expert = experts.locator("[data-directory-entry]").first();
    await expert.locator(".ca-directory-card-main").click();
    const addExpert = page.getByRole("button", {
      name: "添加专家",
      exact: true,
    });
    await addExpert.waitFor({ state: "visible", timeout: 10_000 });
    await addExpert.click();
    const summon = page.getByRole("button", {
      name: "召唤专家",
      exact: true,
    });
    // This exercises the exact install -> summon race reported by the user.
    await summon.waitFor({ state: "visible", timeout: 20_000 });
    await summon.click();
    await page
      .locator(
        '[data-composer-input][role="textbox"][contenteditable="true"]',
      )
      .first()
      .waitFor({ state: "visible", timeout: 20_000 });
    const failure = page.getByText(/无法召唤|Failed to fetch|session\/create failed/);
    if (await failure.isVisible().catch(() => false)) {
      throw new Error(
        `Expert summon failed after install: ${await failure.innerText()}`,
      );
    }
    await page.screenshot({ path: screenshotPath("expert-summon") });
    console.log(screenshotPath("expert-summon"));
    await openSidebarPanel(
      page,
      "coreagent-experts",
      '[data-coreagent-directory="expert"]',
    );
  }

  const connectors = await openSidebarPanel(
    page,
    "coreagent-connectors",
    '[data-coreagent-directory="connector"]',
  );
  await connectors
    .locator("[data-directory-entry]")
    .first()
    .waitFor({ state: "visible", timeout: 30_000 });
  const connectorCount = await connectors
    .locator("[data-directory-entry]")
    .count();
  if (connectorCount < 10) {
    throw new Error(`Connector directory is sparse: ${connectorCount}`);
  }
  await assertNoHorizontalOverflow(page, "connectors 1440x940");
  await connectors
    .getByRole("button", { name: "自定义 MCP", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "添加自定义 MCP", exact: true })
    .waitFor({ state: "visible", timeout: 10_000 });
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await page.screenshot({ path: screenshotPath("connectors") });
  console.log(screenshotPath("connectors"));
}

async function assertAutomationPanel(page: Page) {
  const automation = page
    .getByRole("button", { name: "自动化任务", exact: true })
    .first();
  await automation.waitFor({ state: "visible", timeout: 15_000 });
  await automation.click();
  await page
    .getByRole("heading", { name: "自动化任务", exact: true })
    .first()
    .waitFor({ state: "visible", timeout: 15_000 });
  await assertNoHorizontalOverflow(page, "automation 1440x940");
  await page
    .getByRole("button", { name: "选择创建方式", exact: true })
    .click();
  await page
    .getByRole("menuitem", { name: "在会话中创建", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      document
        .querySelector(
          '[data-composer-input][role="textbox"][contenteditable="true"]',
        )
        ?.textContent?.includes("请根据需求创建一个自动化任务"),
    { timeout: 15_000 },
  );
  await page.screenshot({
    path: screenshotPath("automation-conversation"),
  });
  console.log(screenshotPath("automation-conversation"));

  const composer = page.locator(
    '[data-composer-input][role="textbox"][contenteditable="true"]',
  ).first();
  await composer.click();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
  await page.keyboard.press("Backspace");
}

async function assertArmoryPage(page: Page) {
  const entry = page
    .locator("nav button")
    .filter({ hasText: "专家·技能·连接器" })
    .first();
  await entry.waitFor({ state: "visible", timeout: 15_000 });
  await entry.click();
  const board = page.locator(".dsh-mcp-page").first();
  await board.waitFor({ state: "visible", timeout: 30_000 });
  await assertNoHorizontalOverflow(page, "armory 1440x940");
  const tabs = await board.locator('[role="tab"]').allTextContents();
  for (const expected of ["MCP", "Skill", "专家", "市场"]) {
    if (!tabs.some((label) => label.includes(expected))) {
      throw new Error(
        `Armory page is missing ${expected} tab: ${tabs.join(", ")}`,
      );
    }
  }
  if (
    await board
      .locator(".dsh-mcp-star")
      .first()
      .isVisible()
      .catch(() => false)
  ) {
    throw new Error("Armory GitHub star CTA should stay hidden");
  }
  await page.screenshot({ path: screenshotPath("armory") });
  console.log(screenshotPath("armory"));
}

function readPersistedSettings(): string {
  const profileName = captureSafeMode ? "coreagent-safe" : "coreagent-p0";
  const paths = [
    join(coreAgentHome, "profiles", profileName, "cordis.patch.yml"),
    join(coreAgentHome, "cordis.patch.yml"),
    join(coreAgentHome, "settings.yaml"),
    join(coreAgentHome, "settings.yaml.imported"),
  ];
  return paths
    .filter((path) => existsSync(path))
    .map((path) => `--- ${path} ---\n${readFileSync(path, "utf8")}`)
    .join("\n");
}

async function waitForModelSave(
  page: Page,
  modelId: string,
  displayName: string,
) {
  // 0.3.0 removed the "已保存" role=status toast from the model editor.
  // The persisted Profile Patch is the source of truth: poll it while the
  // editor applies the change, and keep UI diagnostics for failures.
  const deadline = Date.now() + 20_000;
  let settingsText = readPersistedSettings();
  while (
    Date.now() < deadline &&
    (!settingsText.includes(modelId) || !settingsText.includes(displayName))
  ) {
    await page.waitForTimeout(300);
    settingsText = readPersistedSettings();
  }
  if (!settingsText.includes(modelId) || !settingsText.includes(displayName)) {
    await page
      .screenshot({ path: screenshotPath("model-save-failure") })
      .catch(() => undefined);
    const diagnostics = await page.evaluate(() => ({
      alerts: Array.from(document.querySelectorAll('[role="alert"]')).map(
        (element) => element.textContent?.trim() ?? "",
      ),
      statuses: Array.from(document.querySelectorAll('[role="status"]')).map(
        (element) => element.textContent?.trim() ?? "",
      ),
      inputs: Array.from(document.querySelectorAll("input,textarea")).map(
        (element) => ({
          label: element.getAttribute("aria-label")?.trim() ?? "",
          placeholder: element.getAttribute("placeholder")?.trim() ?? "",
          value: /key|密钥/i.test(
            (element.getAttribute("aria-label") ?? "") +
              (element.getAttribute("placeholder") ?? ""),
          )
            ? "(masked)"
            : ((element as HTMLInputElement).value ?? "").slice(0, 60),
          visible: (element as HTMLElement).offsetParent !== null,
        }),
      ),
      buttons: Array.from(document.querySelectorAll("button")).map(
        (element) => ({
          name:
            element.getAttribute("aria-label")?.trim() ||
            element.textContent?.trim() ||
            "",
          disabled: element.hasAttribute("disabled"),
        }),
      ),
    }));
    throw new Error(
      `DSH model save did not persist within 20s\n` +
        `UI diagnostics: ${JSON.stringify(diagnostics)}\n` +
        `Persisted settings: ${readPersistedSettings()}`,
    );
  }
  console.log(`[model-settings]\n${settingsText}`);
}

async function setTheme(page: Page, label: "浅色" | "深色") {
  await openSettings(page);
  await page.getByRole("button", { name: "通用设置", exact: true }).click();
  await page.getByRole("button", { name: label, exact: true }).click();
  const closeSettings = page.getByRole("button", { name: "关闭", exact: true });
  if (await closeSettings.isVisible().catch(() => false)) {
    await closeSettings.click();
  }
  await page.waitForTimeout(500);
}

async function openCustomModelEditor(page: Page) {
  await openSettings(page);
  const modelsButton = page.getByRole("button", {
    name: "模型",
    exact: true,
  });
  const modelsHint = page.getByText(/填入各提供商的 API 密钥/u).first();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await modelsButton.click();
    if (
      await modelsHint
        .waitFor({ state: "visible", timeout: 4_000 })
        .then(() => true, () => false)
    ) {
      break;
    }
  }
  await modelsHint.waitFor({ state: "visible", timeout: 10_000 });

  const modelId = page
    .getByLabel("模型 ID 1")
    .filter({ visible: true })
    .first();
  const findCustomized = () =>
    page.locator("summary").filter({ hasText: "自定义设置" }).first();
  const clickCustomized = async () => {
    const customized = findCustomized();
    if (!(await customized.isVisible().catch(() => false))) return false;
    return clickTransient(customized);
  };
  const waitForCustomized = async () => {
    const deadline = Date.now() + 45_000;
    while (Date.now() < deadline) {
      if (await modelId.isVisible().catch(() => false)) return;
      await clickCustomized();
      await page.waitForTimeout(200);
      const addModel = page.getByRole("button", {
        name: "添加模型",
        exact: true,
      }).filter({ visible: true }).first();
      if (await addModel.isVisible().catch(() => false)) {
        await clickTransient(addModel);
      }
      if (await modelId.isVisible().catch(() => false)) return;
      await page.waitForTimeout(250);
    }
    throw new Error("DSH custom model settings did not stabilize for editing");
  };
  const revealModelRow = async () => {
    if (await modelId.isVisible().catch(() => false)) return true;
    if (!(await clickCustomized())) return false;
    const addModel = page.getByRole("button", {
      name: "添加模型",
      exact: true,
    }).filter({ visible: true }).first();
    if (await addModel.isVisible().catch(() => false)) {
      await clickTransient(addModel);
    }
    await modelId.waitFor({ state: "visible", timeout: 15_000 });
    return true;
  };
  if (await revealModelRow()) {
    return;
  }

  const editProvider = page
    .getByRole("button", { name: /^编辑\s/u })
    .first();
  if (await editProvider.waitFor({ state: "visible", timeout: 15_000 }).then(
    () => true,
    () => false,
  )) {
    const deadline = Date.now() + 15_000;
    while (
      (await editProvider.isDisabled().catch(() => true)) &&
      Date.now() < deadline
    ) {
      await page.waitForTimeout(100);
    }
    await editProvider.click();
    await waitForCustomized();
    await modelId.waitFor({ state: "visible", timeout: 15_000 });
    return;
  }

  const addProvider = page.getByRole("button", {
    name: "添加模型提供商",
    exact: true,
  });
  if (await addProvider.isVisible().catch(() => false)) {
    await addProvider.click();
  }
  if (await revealModelRow()) {
    return;
  }

  const customApi = page.getByText("自定义模型 API", { exact: true }).first();
  if (await customApi.isVisible().catch(() => false)) {
    await customApi.click();
    await page
      .getByRole("button", { name: "添加模型", exact: true })
      .filter({ visible: true })
      .first()
      .click();
  }

  try {
    await modelId.waitFor({ state: "visible", timeout: 15_000 });
  } catch (error) {
    await page.screenshot({ path: screenshotPath("models-error") });
    const body = await page.locator("body").innerText();
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${body.slice(0, 5_000)}`,
    );
  }
}

async function fillEmptyModelRow(
  page: Page,
  modelIdValue: string,
  displayNameValue: string,
) {
  for (let index = 1; index <= 30; index += 1) {
    const modelId = page
      .getByLabel(`模型 ID ${index}`, { exact: true })
      .filter({ visible: true })
      .first();
    if (!(await modelId.isVisible().catch(() => false))) continue;
    if ((await modelId.inputValue()).trim() !== "") continue;
    const displayName = page.getByLabel(`显示名称 ${index}`, {
      exact: true,
    }).filter({ visible: true }).first();
    await displayName.waitFor({ state: "visible", timeout: 5_000 });
    await modelId.fill(modelIdValue);
    await displayName.fill(displayNameValue);
    return index;
  }
  throw new Error("DSH model editor has no empty model row to fill");
}

async function findPersistedModelRow(
  page: Page,
  modelIdValue: string,
  displayNameValue: string,
) {
  for (let index = 1; index <= 30; index += 1) {
    const modelId = page
      .getByLabel(`模型 ID ${index}`, { exact: true })
      .filter({ visible: true })
      .first();
    if (!(await modelId.isVisible().catch(() => false))) {
      // 0.3.0 renders saved rows collapsed as "模型选项 N" toggles; expand
      // the row before reading its inputs.
      const rowToggle = page.getByRole("button", {
        name: `模型选项 ${index}`,
        exact: true,
      }).filter({ visible: true }).first();
      if (!(await rowToggle.isVisible().catch(() => false))) continue;
      await clickTransient(rowToggle);
      await page.waitForTimeout(200);
      if (!(await modelId.isVisible().catch(() => false))) continue;
    }
    if ((await modelId.inputValue()) !== modelIdValue) continue;
    const displayName = page.getByLabel(`显示名称 ${index}`, {
      exact: true,
    }).filter({ visible: true }).first();
    return {
      id: await modelId.inputValue(),
      name: await displayName.inputValue(),
    };
  }
  return null;
}

async function assertFreeModelsSettings(page: Page) {
  await openSettings(page);
  if (
    await page
      .getByRole("button", { name: "免费模型", exact: true })
      .isVisible()
      .catch(() => false)
  ) {
    throw new Error("CoreAgent custom free-model settings entry is still visible");
  }

  const profileRoot = join(coreAgentHome, "profiles", "coreagent-p0");
  const profilePackage = JSON.parse(
    readFileSync(join(profileRoot, "package.json"), "utf8"),
  ) as {
    dependencies?: Record<string, string>;
    dsh?: { profile?: { bundles?: string[] } };
  };
  const freeModelPackage = "@ebony-vinyl/dsh-our-free-model";
  if (profilePackage.dependencies?.[freeModelPackage] !== "3.1.5") {
    throw new Error(
      "Our Free Model is not installed by default in the managed Profile",
    );
  }
  if (!profilePackage.dsh?.profile?.bundles?.includes(freeModelPackage)) {
    throw new Error("Our Free Model package is installed but not enabled");
  }
  const freeModelManifest = JSON.parse(
    readFileSync(
      join(profileRoot, "node_modules", ...freeModelPackage.split("/"), "package.json"),
      "utf8",
    ),
  ) as { name?: string; version?: string; dsh?: { bundle?: unknown } };
  if (
    freeModelManifest.name !== freeModelPackage ||
    freeModelManifest.version !== "3.1.5" ||
    freeModelManifest.dsh?.bundle === undefined
  ) {
    throw new Error("Default Our Free Model package manifest failed verification");
  }

  const nativePage = await openNativeFreeModelsSettings(page);
  await nativePage.waitFor({ state: "visible", timeout: 30_000 });
  await dismissModelReminderIfVisible(page);
  await page
    .getByText("Our Free Model", { exact: true })
    .first()
    .waitFor({ state: "visible", timeout: 30_000 });
  // 0.3.0 renders the settings section shell before the bundle's own page
  // finishes loading; give the native content a bounded chance to appear.
  await page
    .waitForFunction(
      () => {
        const root = document.querySelector(".ofm_root");
        return (
          root !== null &&
          root.textContent !== null &&
          !root.textContent.includes("正在加载")
        );
      },
      { timeout: 30_000 },
    )
    .catch(() => undefined);
  const disclaimer = page.getByRole("button", {
    name: "我已阅读并了解",
    exact: true,
  });
  if (
    await disclaimer
      .waitFor({ state: "visible", timeout: 4_000 })
      .then(() => true)
      .catch(() => false)
  ) {
    await disclaimer.click();
    await disclaimer.waitFor({ state: "hidden", timeout: 10_000 });
  }
  const announcement = page.getByRole("button", {
    name: /^(稍后再说|Later)$/,
  });
  if (
    await announcement
      .waitFor({ state: "visible", timeout: 4_000 })
      .then(() => true)
      .catch(() => false)
  ) {
    await announcement.click();
    await announcement
      .waitFor({ state: "hidden", timeout: 10_000 })
      .catch(() => undefined);
  }
  await assertNoHorizontalOverflow(page, "Our Free Model native 1440x940");
  await page.screenshot({ path: screenshotPath("free-models-native") });
  console.log(screenshotPath("free-models-native"));

  // 0.3.0's settings dialog close control is icon-only; the labelled "关闭"
  // button now belongs to the inert dialog underneath. Escape closes the
  // topmost settings dialog without touching the background board.
  await page.keyboard.press("Escape");
  const closed = await nativePage
    .waitFor({ state: "hidden", timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  if (!closed) {
    const closeSettings = page.getByRole("button", { name: "关闭", exact: true });
    if (await closeSettings.isVisible().catch(() => false)) {
      await clickTransient(closeSettings);
    }
  }
}

try {
  const page = await electronApp.firstWindow({ timeout: 45_000 });
  observePage(page);

  await prepareInitialWindow(page);
  await assertWindowIdentity(page);
  await assertNoDeepSeekLogin(page);
  if (captureSafeMode || skipModelReminder) {
    await assertNoModelReminder(page);
  } else if (!skipFreeModels) {
    await page.waitForTimeout(2_500);
    await dismissModelReminderIfVisible(page);
  } else {
    await assertModelReminder(page);
  }
  await assertNoHorizontalOverflow(page, "1440x940");
  await assertComposerUsable(page, "1440x940");
  if (!captureSafeMode) {
    await assertSimplifiedNavigation(page);
  }
  if (!actionOnly) {
    await page.screenshot({ path: screenshotPath("home-light") });
    console.log(screenshotPath("home-light"));
  }

  const lightLogo = captureSafeMode
    ? null
    : await page
        .locator('[data-coreagent-brand="sidebar-mark"]')
        .getAttribute("src");
  await setTheme(page, "深色");
  await page.waitForFunction(
    () => document.body.hasAttribute("data-ds-dark-theme"),
    { timeout: 10_000 },
  );
  const darkLogo = captureSafeMode
    ? null
    : await page
        .locator('[data-coreagent-brand="sidebar-mark"]')
        .getAttribute("src");
  if (
    !captureSafeMode &&
    (lightLogo === null || darkLogo === null || lightLogo === darkLogo)
  ) {
    throw new Error("CoreAgent logo did not switch with the DSH color theme");
  }
  if (!actionOnly) {
    await page.screenshot({ path: screenshotPath("home-dark") });
    console.log(screenshotPath("home-dark"));
  }

  await setTheme(page, "浅色");
  await page.waitForFunction(
    () => !document.body.hasAttribute("data-ds-dark-theme"),
    { timeout: 10_000 },
  );

  if (!captureSafeMode) {
    if (!actionOnly) {
      await assertAutomationPanel(page);
      await assertPluginMarketPage(page);
      await assertArmoryPage(page);
    }
    if (!skipFreeModels && !actionOnly) {
      await assertFreeModelsSettings(page);
    }
  }

  // Safe mode boots the official base+web bundles with an empty profile; the
  // 0.3.0 model editor has no preconfigured provider to edit there. The
  // managed-profile model persistence checks below run in normal mode only.
  if (!captureSafeMode) {
    await openCustomModelEditor(page);

    await fillEmptyModelRow(page, "deepseek-chat", "DeepSeek Chat");
    await page.waitForTimeout(300);
    await page.screenshot({ path: screenshotPath("models") });
    console.log(screenshotPath("models"));

    const closeModelSettings = page.getByRole("button", { name: "关闭", exact: true });
    if (await closeModelSettings.isVisible().catch(() => false)) {
      await closeModelSettings.click();
    }
    await page.waitForTimeout(300);
  }

  await electronApp.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setSize(1080, 720);
  });
  await page.setViewportSize({ width: 1080, height: 720 });
  await page.waitForTimeout(500);
  await assertNoHorizontalOverflow(page, "1080x720");
  await page.screenshot({ path: screenshotPath("home-1080") });
  console.log(screenshotPath("home-1080"));

  if (!captureSafeMode) {
    await page
      .locator('nav button[aria-label="插件"], nav button[aria-label="Plugins"]')
      .filter({ visible: true })
      .first()
      .click();
    await page
      .getByRole("tab", { name: "发现", exact: true })
      .first()
      .click();
    await waitForMarketTerminalState(page);
    await assertNoHorizontalOverflow(page, "plugin market 1080x720");
    await page.screenshot({ path: screenshotPath("plugin-market-1080") });
    console.log(screenshotPath("plugin-market-1080"));

    await page
      .locator("nav button")
      .filter({ hasText: "专家·技能·连接器" })
      .first()
      .click();
    await page
      .locator(".dsh-mcp-page")
      .first()
      .waitFor({ state: "visible", timeout: 30_000 });
    await assertNoHorizontalOverflow(page, "armory 1080x720");
    await page.screenshot({ path: screenshotPath("armory-1080") });
    console.log(screenshotPath("armory-1080"));
  }

  const persistedModelId = `coreagent-ui-${Date.now()}`;
  const persistedDisplayName = `CoreAgent UI ${Date.now()}`;
  if (!captureSafeMode) {
  await openCustomModelEditor(page);
  await fillEmptyModelRow(page, persistedModelId, persistedDisplayName);
  // 0.3.0 validates credentials before applying a provider edit. Use an
  // obvious dummy value in the disposable capture profile; it never ships.
  const apiKeyInput = page.getByLabel(/^(API key|API 密钥)$/).first();
  if (await apiKeyInput.isVisible().catch(() => false)) {
    const currentKey = await apiKeyInput.inputValue().catch(() => "");
    if (currentKey.trim() === "") {
      await apiKeyInput.fill("sk-coreagent-ui-verification-dummy");
    }
    console.log("[model-save] API key input filled");
  } else {
    console.log("[model-save] API key input not visible");
  }
  // 0.3.0 blocks the whole provider save while any model row is empty
  // (red required-field border). The editor stabilization loop may have
  // added more than one blank row; drop every blank row except the filled one.
  for (let pass = 0; pass < 10; pass += 1) {
    let removed = false;
    for (let index = 1; index <= 30; index += 1) {
      const rowId = page
        .getByLabel(`模型 ID ${index}`, { exact: true })
        .filter({ visible: true })
        .first();
      if (!(await rowId.isVisible().catch(() => false))) continue;
      if ((await rowId.inputValue().catch(() => "")).trim() !== "") continue;
      const removeRow = page.getByRole("button", {
        name: `删除模型 ${index}`,
        exact: true,
      }).filter({ visible: true }).first();
      if (await removeRow.isVisible().catch(() => false)) {
        await clickTransient(removeRow);
        removed = true;
        break;
      }
    }
    if (!removed) break;
    await page.waitForTimeout(200);
  }
  const saveModel = page.getByRole("button", { name: "保存", exact: true });
  await saveModel.waitFor({ state: "visible", timeout: 10_000 });
  const saveDeadline = Date.now() + 10_000;
  while (
    !(await saveModel.isEnabled().catch(() => false)) &&
    Date.now() < saveDeadline
  ) {
    await page.waitForTimeout(200);
  }
  if (!(await saveModel.isEnabled().catch(() => false))) {
    throw new Error("DSH model save stayed disabled after filling the empty row");
  }
  await saveModel.click();
  await waitForModelSave(page, persistedModelId, persistedDisplayName);
  await page.keyboard.press("Escape");
  const settingsGone = await page
    .getByRole("button", { name: "通用设置", exact: true })
    .waitFor({ state: "hidden", timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  if (!settingsGone) {
    const closeSettings = page.getByRole("button", { name: "关闭", exact: true });
    if (await closeSettings.isVisible().catch(() => false)) {
      await clickTransient(closeSettings);
    }
  }
  }

  shutdownExpected = true;
  await electronApp.close();
  shutdownExpected = false;
  electronApp = await launchElectron();
  const relaunchedPage = await electronApp.firstWindow({ timeout: 45_000 });
  observePage(relaunchedPage);
  await prepareInitialWindow(relaunchedPage);
  await assertWindowIdentity(relaunchedPage);
  await assertNoDeepSeekLogin(relaunchedPage);
  if (!captureSafeMode) {
    await assertNoModelReminder(relaunchedPage);
  }
  await assertComposerUsable(relaunchedPage, "relaunch");
  if (!captureSafeMode) {
    await openCustomModelEditor(relaunchedPage);

    const persisted = await findPersistedModelRow(
      relaunchedPage,
      persistedModelId,
      persistedDisplayName,
    );
    if (
      persisted?.id !== persistedModelId ||
      persisted?.name !== persistedDisplayName
    ) {
      throw new Error(
        `DSH model settings did not persist: ${JSON.stringify(persisted)}\n` +
          readPersistedSettings(),
      );
    }
    await relaunchedPage.screenshot({
      path: screenshotPath("models-persisted"),
    });
    console.log(screenshotPath("models-persisted"));
  }
} finally {
  shutdownExpected = true;
  await electronApp.close().catch(() => undefined);
  shutdownExpected = false;
  if (keepTempHome) {
    console.log(`[capture-temp] ${tempHome}`);
  } else if (requestedTestHome === "") {
    rmSync(tempHome, { recursive: true, force: true });
  }
}
