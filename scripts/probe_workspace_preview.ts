import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron, type Page } from "playwright-core";

const appRoot = join(import.meta.dirname, "..");
const base = mkdtempSync(join(tmpdir(), "coreagent-workspace-preview-"));
const home =
  process.env.CORECONA_TEST_HOME?.trim() ||
  join(process.env.HOME ?? "", "Library", "Application Support", "CoreAgent-Dev");
const userData = join(base, "electron-user-data");
mkdirSync(userData, { recursive: true });

const packagedExecutable = process.env.CORECONA_APP_EXECUTABLE?.trim();
const executable =
  packagedExecutable ||
  process.env.CORECONA_ELECTRON_BINARY?.trim() ||
  (createRequire(
    join(appRoot, "apps", "desktop", "package.json"),
  )("electron") as string);
const launchArgs = packagedExecutable
  ? [`--user-data-dir=${userData}`]
  : [`--user-data-dir=${userData}`, join(appRoot, "apps", "desktop")];
const app = await electron.launch({
  executablePath: executable,
  args: launchArgs,
  cwd: packagedExecutable ? join(appRoot, "apps", "desktop") : appRoot,
  env: {
    ...process.env,
    CORECONA_HOME: home,
    CORECONA_CAPTURE: "1",
  },
  timeout: 120_000,
});
app.process().stderr?.on("data", (chunk) => process.stderr.write(chunk));
app.process().stdout?.on("data", (chunk) => process.stdout.write(chunk));

const results: Record<string, unknown> = { home };

async function openFilesPage(page: Page): Promise<void> {
  const panelOpen = page.locator("[data-sidebar-right-open]").first();
  if (!(await panelOpen.isVisible().catch(() => false))) {
    const openTrigger = page
      .locator("[data-sidebar-right-expand], [data-sidebar-right-toggle]")
      .first();
    await openTrigger.click();
    await panelOpen.waitFor({ state: "visible", timeout: 10_000 });
  }
  const filesTab = page
    .locator("[data-sidebar-right-tab]")
    .filter({ hasText: "工作区文件" })
    .first();
  if (await filesTab.isVisible().catch(() => false)) {
    await filesTab.click();
    if (
      await page
        .locator("[data-files-page]")
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      return;
    }
  }
  let filesGuide = page
    .locator('[data-sidebar-right-guide-entry="files"]')
    .first();
  if (!(await filesGuide.isVisible().catch(() => false))) {
    const newTab = page.getByRole("button", {
      name: "新标签页",
      exact: true,
    });
    if (await newTab.isVisible().catch(() => false)) {
      await newTab.click();
    }
    filesGuide = page
      .locator('[data-sidebar-right-guide-entry="files"]')
      .first();
  }
  await filesGuide.click();
  await page
    .locator("[data-files-page]")
    .first()
    .waitFor({ state: "visible", timeout: 20_000 });
}

async function openWorkspaceFile(page: Page, filename: string): Promise<void> {
  await openFilesPage(page);
  const folder = page
    .locator('[data-files-entry="directory"]')
    .filter({ hasText: "office-samples" })
    .first();
  await folder.waitFor({ state: "visible", timeout: 20_000 });
  const button = folder.locator("button").first();
  if ((await button.getAttribute("aria-expanded")) !== "true") {
    await button.click();
  }
  const row = page
    .locator(`[data-files-entry="file"][data-files-path$="/${filename}"]`)
    .first();
  await row.waitFor({ state: "visible", timeout: 20_000 });
  results[`${filename}:row`] = await row.evaluate((element) => ({
    text: (element.textContent ?? "").trim(),
    html: element.innerHTML.slice(0, 500),
  }));
  const action = row.locator("button, [aria-disabled]").first();
  await action.click();
}

async function waitPreview(
  page: Page,
  filename: string,
  kind: "office" | "excel" | "html",
): Promise<void> {
  await page.waitForFunction(
    ({ name, expected }: { name: string; expected: string }) => {
      const failure = document.querySelector("[data-textpreview-failed]");
      const tab = [...document.querySelectorAll("[data-sidebar-right-tab]")]
        .find((element) => (element.textContent ?? "").includes(name));
      const loaded =
        expected === "office"
          ? document.querySelectorAll("[data-pdf-page]").length > 0
          : expected === "excel"
            ? document.querySelector("[data-excel-preview]") !== null
            : document.querySelector("[data-html-preview]") !== null;
      return Boolean(tab) && (loaded || failure !== null);
    },
    { name: filename, expected: kind },
    { timeout: 180_000 },
  );
  results[`${filename}:preview`] = await page.evaluate(() => ({
    renderer:
      document
        .querySelector("[data-document-preview]")
        ?.getAttribute("data-document-preview") ?? null,
    failed:
      document
        .querySelector("[data-textpreview-failed]")
        ?.getAttribute("data-textpreview-failed") ?? null,
    text:
      document
        .querySelector("[data-textpreview-body], [data-sidebar-right-tab]")
        ?.textContent?.trim()
        .slice(0, 500) ?? null,
    pdfPages: document.querySelectorAll("[data-pdf-page]").length,
    excel: document.querySelector("[data-excel-preview]") !== null,
    html: document.querySelector("[data-html-preview]") !== null,
  }));
}

try {
  const page = await app.firstWindow({ timeout: 120_000 });
  page.on("pageerror", (error) =>
    console.error(`[renderer:error] ${error.message}`),
  );
  await page.waitForFunction(
    () =>
      document.title === "CoreAgent" &&
      !document.body.innerText.includes("正在启动 CoreAgent"),
    undefined,
    { timeout: 300_000 },
  );
  await page.waitForTimeout(2_000);
  await openFilesPage(page);
  results.filesPage = await page.evaluate(() => ({
    root: document
      .querySelector("[data-files-root]")
      ?.getAttribute("data-files-root") ?? null,
    entries: Array.from(document.querySelectorAll("[data-files-entry]")).map(
      (entry) => ({
        kind: entry.getAttribute("data-files-entry"),
        path: entry.getAttribute("data-files-path"),
      }),
    ),
  }));

  await openWorkspaceFile(page, "CoreAgent-Office-Smoke.docx");
  await waitPreview(page, "CoreAgent-Office-Smoke.docx", "office");
  await page.screenshot({
    path: join(appRoot, ".tmp", "workspace-preview-docx.png"),
  });

  await openWorkspaceFile(page, "CoreAgent-Office-Smoke.pptx");
  await waitPreview(page, "CoreAgent-Office-Smoke.pptx", "office");
  await page.screenshot({
    path: join(appRoot, ".tmp", "workspace-preview-pptx.png"),
  });

  await openWorkspaceFile(page, "CoreAgent-Office-Smoke.xlsx");
  await waitPreview(page, "CoreAgent-Office-Smoke.xlsx", "excel");
  await page.screenshot({
    path: join(appRoot, ".tmp", "workspace-preview-xlsx.png"),
  });

  await openWorkspaceFile(page, "preview.html");
  await waitPreview(page, "preview.html", "html");
  await page.screenshot({
    path: join(appRoot, ".tmp", "workspace-preview-html.png"),
  });
} finally {
  mkdirSync(join(appRoot, ".tmp"), { recursive: true });
  writeFileSync(
    join(appRoot, ".tmp", "probe-workspace-preview.json"),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  console.log(JSON.stringify(results, null, 2));
  await app.close();
}
