import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  session,
  shell,
  type IpcMainInvokeEvent,
  type OpenDialogOptions,
} from "electron";
import { appendFileSync, existsSync, readFileSync, statSync, watch } from "node:fs";
import { setDefaultResultOrder } from "node:dns";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  AddCustomConnectorRequestSchema,
  BundleInstallReadinessRequestSchema,
  CompleteConnectorOAuthRequestSchema,
  CreateSkillRequestSchema,
  HarnessBundleInstallRequestSchema,
  SaveConnectorCredentialRequestSchema,
  SaveAgentModelSettingsSchema,
  SkillMarketInstallRequestSchema,
  SkillMarketSearchRequestSchema,
  StartAgentTaskSchema,
  type ActionResult,
  type HarnessLaunchIntent,
  type HarnessReloadResult,
  type HarnessBundleInstallResult,
} from "@coreagent/contracts";
import { DesktopController } from "./controller.js";
import { ExitCoordinator } from "./exit-coordinator.js";
import { bundleInstallErrorCode } from "./profile-installer.js";
import {
  recoverDesktopShellPath,
  setEnvironmentPath,
} from "./shell-environment.js";
import { WINDOWS_TITLEBAR_HEIGHT } from "./titlebar.cjs";
import { startupTrace, traceAsync } from "./startup-trace.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
startupTrace("main:module-loaded", {
  uptimeMs: Math.round(process.uptime() * 1000),
});
// Prefer IPv4 in the Electron main process too; networks with a broken IPv6
// route otherwise stall registry/preflight fetches until timeout.
setDefaultResultOrder("ipv4first");
const appRoot = app.isPackaged
  ? app.getAppPath()
  : join(__dirname, "..", "..", "..");
const bootPage = join(__dirname, "..", "dist-renderer", "harness-boot.html");
const trustedBootPage = pathToFileURL(bootPage);
const requestedSafeMode = process.argv.includes("--safe-mode");
const safeBrowserPermissions = new Set(["clipboard-sanitized-write"]);

app.setName("CoreAgent");
app.setAppUserModelId("ai.coreagent.desktop");

let window: BrowserWindow | null = null;
let controller: DesktopController | null = null;
let creatingWindow = false;
let harnessOrigin: string | null = null;
let harnessReloadInFlight: Promise<void> | null = null;
let harnessPageRefreshInFlight: Promise<void> | null = null;
let profilePatchWatcher: ReturnType<typeof watch> | null = null;
let profilePatchReloadTimer: ReturnType<typeof setTimeout> | null = null;
let profileConnectorFingerprint = "";
let harnessLaunchIntent: HarnessLaunchIntent = {
  panelId: null,
  settingsSection: null,
};
let safeModeActive = requestedSafeMode;
let safeModeNoticeShown = false;
let shellPathReady: Promise<void> | null = null;
let exitCoordinator: ExitCoordinator;

const allowedHarnessPanels = new Set([
  "coreagent-capabilities",
  "coreagent-plugin-market",
  "plugins",
  "coreagent-skills",
  "coreagent-experts",
  "coreagent-connectors",
  "mcp-manager",
]);
const allowedHarnessSettings = new Set([
  "models",
  "our-free-model",
  "free-search",
  "dsh-connect-workbuddy",
  "connect-workbuddy",
  "workbuddy",
  "agents-anywhere-next",
]);

process.on("uncaughtException", (error) => {
  console.error("[main:uncaught]", error);
});
process.on("unhandledRejection", (error) => {
  console.error("[main:unhandled-rejection]", error);
});

function windowTitle(): string {
  return safeModeActive ? "CoreAgent - 安全模式" : "CoreAgent";
}

async function confirmExit(): Promise<boolean> {
  const options = {
    type: "question" as const,
    title: "退出 CoreAgent",
    message: "确定要退出 CoreAgent 吗？",
    detail: "退出后将停止本地 DSH Runtime；正在运行的任务会中断。",
    buttons: ["取消", "退出"],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
  };
  const result =
    window !== null && !window.isDestroyed()
      ? await dialog.showMessageBox(window, options)
      : await dialog.showMessageBox(options);
  return result.response === 1;
}

function createExitCoordinator(): ExitCoordinator {
  return new ExitCoordinator({
    bypassConfirmation:
      process.env.CORECONA_CAPTURE === "1" ||
      process.env.CORECONA_SKIP_EXIT_CONFIRMATION === "1",
    confirm: confirmExit,
    shutdown: async () => {
      await controller?.shutdown();
    },
    quit: () => app.quit(),
    onShutdownError: (error) => {
      console.error("[shutdown:failed]", error);
    },
  });
}

exitCoordinator = createExitCoordinator();

function ensureDesktopShellPath(): Promise<void> {
  const unpackedRoot = appRoot.endsWith(".asar")
    ? `${appRoot}.unpacked`
    : appRoot;
  shellPathReady ??= recoverDesktopShellPath({
    environment: process.env,
    isPackaged: app.isPackaged,
    excludedNpmDirectories: [
      join(unpackedRoot, "vendor", "node", "bin"),
    ],
  })
    .then((resolution) => {
      if (resolution.source === "login-shell" && resolution.path !== undefined) {
        setEnvironmentPath(process.env, resolution.path);
        console.error(
          `[startup:shell-path] 已从 ${resolution.shell ?? "login shell"} 恢复本机 PATH`,
        );
      } else if (
        resolution.source === "windows-node" &&
        resolution.path !== undefined
      ) {
        setEnvironmentPath(process.env, resolution.path);
        console.error("[startup:shell-path] 已补齐 Windows Node.js PATH");
      }
    })
    .catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`[startup:shell-path] 本机 PATH 识别失败：${detail}`);
    });
  return shellPathReady;
}

function isTrustedSender(event: IpcMainInvokeEvent): boolean {
  if (window === null || event.sender !== window.webContents) {
    return false;
  }
  const url = event.senderFrame?.url ?? "";
  if (
    url.startsWith("http://127.0.0.1:5173") ||
    url.startsWith("http://localhost:5173")
  ) {
    return true;
  }
  try {
    const candidate = new URL(url);
    return (
      (candidate.protocol === "file:" &&
        candidate.pathname === trustedBootPage.pathname) ||
      (harnessOrigin !== null && candidate.origin === harnessOrigin)
    );
  } catch {
    return false;
  }
}

function isHarnessUrl(value: string): boolean {
  if (harnessOrigin === null) return false;
  try {
    return new URL(value).origin === harnessOrigin;
  } catch {
    return false;
  }
}

function openExternal(url: string): void {
  if (url.startsWith("http://") || url.startsWith("https://")) {
    if (process.env.CORECONA_TEST_EXTERNAL_LOG) {
      try {
        appendFileSync(process.env.CORECONA_TEST_EXTERNAL_LOG, `${url}\n`);
      } catch {
        // Test diagnostics never affect the real external-open path.
      }
    }
    void shell.openExternal(url);
  }
}

function normalizeHarnessLaunchIntent(
  value: unknown,
): HarnessLaunchIntent {
  const request =
    value !== null && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const panelId =
    typeof request.panelId === "string" &&
    allowedHarnessPanels.has(request.panelId)
      ? request.panelId
      : null;
  const settingsSection =
    typeof request.settingsSection === "string" &&
    allowedHarnessSettings.has(request.settingsSection)
      ? request.settingsSection
      : null;
  return { panelId, settingsSection };
}

async function loadAuthenticatedHarness(): Promise<void> {
  if (controller === null || window === null || window.isDestroyed()) {
    throw new Error("CoreAgent Runtime 尚未初始化");
  }
  const authenticatedUrl = controller.getHarnessAuthenticatedUrl();
  if (authenticatedUrl === null) {
    throw new Error("DSH Runtime 未返回可用地址");
  }
  safeModeActive = controller.getRuntimeSafeMode();
  harnessOrigin = new URL(authenticatedUrl).origin;
  // Never trace the authenticated URL itself: it carries the runtime token.
  startupTrace("harness:load-url:begin", { origin: harnessOrigin });
  await traceAsync("harness:load-url", () => window!.loadURL(authenticatedUrl));
  await window.webContents.executeJavaScript(
    'history.replaceState(null, "", "/")',
  );
  startupTrace("harness:ready", { origin: harnessOrigin });
}

async function reloadHarnessRuntime(): Promise<void> {
  if (controller === null || window === null || window.isDestroyed()) {
    throw new Error("CoreAgent Runtime 尚未初始化");
  }
  const result = await controller.restartRuntime();
  if (!result.ok) {
    throw new Error(result.message);
  }
  await loadAuthenticatedHarness();
}

async function showBootError(message: string): Promise<void> {
  if (window === null || window.isDestroyed()) return;
  const safe = controller?.getRuntimeSafeMode() ?? safeModeActive;
  await window
    .loadFile(bootPage, {
      query: { error: message.slice(0, 4_000), safe: safe ? "1" : "0" },
    })
    .catch(() => undefined);
}

/**
 * Run a recovery action (disable / remove / retry / safe mode). On success the
 * authenticated harness loads; on failure the boot page reloads with the fresh
 * error and re-reads the recovery report, so the user can try another action.
 */
async function runRecoveryAction(
  action: () => Promise<ActionResult>,
): Promise<ActionResult> {
  if (controller === null || window === null || window.isDestroyed()) {
    throw new Error("CoreAgent Runtime 尚未初始化");
  }
  let result: ActionResult;
  try {
    result = await action();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await showBootError(message);
    return { ok: false, message, snapshot: await controller.snapshot() };
  }
  if (!result.ok) {
    await showBootError(result.message);
    return result;
  }
  try {
    await loadAuthenticatedHarness();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await showBootError(`Runtime 重载失败：${message}`);
    return { ok: false, message, snapshot: await controller.snapshot() };
  }
  return result;
}

function requestHarnessReload(value: unknown): HarnessReloadResult {
  if (controller === null || window === null || window.isDestroyed()) {
    return { ok: false, message: "CoreAgent Runtime 尚未初始化" };
  }
  if (harnessReloadInFlight !== null) {
    return { ok: false, message: "Runtime 正在切换，请稍候" };
  }

  harnessLaunchIntent = normalizeHarnessLaunchIntent(value);
  harnessReloadInFlight = new Promise<void>((resolve) => {
    setTimeout(resolve, 250);
  })
    .then(reloadHarnessRuntime)
    .catch(async (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[harness:reload:failed]", message);
      if (window !== null && !window.isDestroyed()) {
        await window
          .loadFile(bootPage, {
            query: {
              error: `Runtime 重载失败：${message}`.slice(0, 4_000),
              safe: safeModeActive ? "1" : "0",
            },
          })
          .catch(() => undefined);
      }
    })
    .finally(() => {
      harnessReloadInFlight = null;
    });

  return { ok: true, message: "Runtime 正在重启，完成后会自动返回当前功能页" };
}

function requestHarnessPageRefresh(value: unknown): HarnessReloadResult {
  if (controller === null || window === null || window.isDestroyed()) {
    return { ok: false, message: "CoreAgent Runtime 尚未初始化" };
  }
  if (harnessReloadInFlight !== null || harnessPageRefreshInFlight !== null) {
    return { ok: false, message: "页面正在刷新，请稍候" };
  }

  harnessLaunchIntent = normalizeHarnessLaunchIntent(value);
  harnessPageRefreshInFlight = new Promise<void>((resolve) => {
    setTimeout(resolve, 350);
  })
    .then(loadAuthenticatedHarness)
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[harness:refresh:failed]", message);
    })
    .finally(() => {
      harnessPageRefreshInFlight = null;
    });

  return { ok: true, message: "正在刷新技能目录" };
}

/**
 * DSH Connectors writes `mcp-server-*` rows to the profile patch and reports
 * `restart-required` because production disables HMR. Watch the same file and
 * perform one controlled Runtime restart after the write settles, mirroring a
 * manual restart from 设置 → 运行状态.
 */
function startProfilePatchWatcher(): void {
  stopProfilePatchWatcher();
  if (controller === null) return;
  const path = controller.getProfilePatchPath();
  // Only connector rows need a controlled restart in production; model or
  // market edits apply live and must not reload the page while the user edits.
  const readFingerprint = (): string => {
    try {
      const text = readFileSync(path, "utf8");
      return text
        .split("\n")
        .filter((line: string) =>
          /dsh-mcp-client|mcp-server-|serverName:|mcpServers|^\s*- id: mcp-/.test(
            line,
          ),
        )
        .join("\n");
    } catch {
      return "";
    }
  };
  profileConnectorFingerprint = readFingerprint();
  const schedule = (): void => {
    const next = readFingerprint();
    if (next === "" || next === profileConnectorFingerprint) return;
    profileConnectorFingerprint = next;
    if (profilePatchReloadTimer !== null) clearTimeout(profilePatchReloadTimer);
    profilePatchReloadTimer = setTimeout(() => {
      profilePatchReloadTimer = null;
      if (harnessReloadInFlight !== null) return;
      const reload = requestHarnessReload({
        panelId: "mcp-manager",
        settingsSection: null,
      });
      if (!reload.ok && window !== null && !window.isDestroyed()) {
        console.warn("[profile-patch:reload-skipped]", reload.message);
      }
    }, 1_200);
  };
  try {
    profilePatchWatcher = watch(path, { persistent: false }, () => schedule());
    profilePatchWatcher.on("error", (error) => {
      console.warn("[profile-patch:watch-error]", error);
    });
  } catch {
    // A missing patch file is normal before the first profile write.
  }
}

function stopProfilePatchWatcher(): void {
  if (profilePatchReloadTimer !== null) {
    clearTimeout(profilePatchReloadTimer);
    profilePatchReloadTimer = null;
  }
  try {
    profilePatchWatcher?.close();
  } catch {
    // best effort
  }
  profilePatchWatcher = null;
}

function handle(channel: string, handler: (...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!isTrustedSender(event)) {
      let sender = "unknown";
      try {
        sender = new URL(event.senderFrame?.url ?? "").origin;
      } catch {
        // Keep the diagnostic free of malformed or token-bearing URLs.
      }
      console.warn(`[security] denied IPC ${channel} from ${sender}`);
      throw new Error("Untrusted IPC sender");
    }
    return handler(...args);
  });
}

function registerIpc(target: DesktopController): void {
  handle("coreagent:snapshot", () => target.snapshot());
  handle("coreagent:model:configure-local", (request) =>
    target.configureLocalModel(request as never),
  );
  handle("coreagent:titlebar:set-theme", (isDark) => {
    if (window === null || window.isDestroyed()) return;
    if (process.platform === "win32") {
      window.setTitleBarOverlay({
        color: "#00000000",
        symbolColor: isDark === true ? "#f3f4f6" : "#202124",
        height: WINDOWS_TITLEBAR_HEIGHT,
      });
    }
  });
  handle("coreagent:runtime:start", () => target.startRuntime());
  handle("coreagent:runtime:stop", () => target.stopRuntime());
  handle("coreagent:runtime:restart", () => target.restartRuntime());
  handle("coreagent:recovery:report", () => target.getPluginRecovery());
  handle("coreagent:recovery:disable", (name) =>
    runRecoveryAction(() => target.disableRecoveryPlugin(String(name))),
  );
  handle("coreagent:recovery:remove", (name) =>
    runRecoveryAction(() => target.removeRecoveryPlugin(String(name))),
  );
  handle("coreagent:recovery:retry", () =>
    runRecoveryAction(() => target.retryPluginRecovery()),
  );
  handle("coreagent:recovery:safe-mode", () =>
    runRecoveryAction(() => target.enterSafeMode()),
  );
  handle("coreagent:connector:start", (id) => target.startConnector(String(id)));
  handle("coreagent:connector:crash", (id) => target.crashConnector(String(id)));
  handle("coreagent:connector:restart", (id) => target.restartConnector(String(id)));
  handle("coreagent:connector:stop", (id) => target.stopConnector(String(id)));
  handle("coreagent:isolation:refresh", () => target.refreshIsolation());
  handle("coreagent:agent:list", () => target.listAgentTasks());
  handle("coreagent:agent:model:get", () => target.getAgentModelSettings());
  handle("coreagent:agent:model:save", (settings) =>
    target.saveAgentModelSettings(SaveAgentModelSettingsSchema.parse(settings)),
  );
  handle("coreagent:agent:start", (request) =>
    target.startAgentTask(StartAgentTaskSchema.parse(request)),
  );
  handle("coreagent:agent:cancel", (taskId) => target.cancelAgentTask(String(taskId)));
  handle(
    "coreagent:agent:permission",
    (taskId, permissionId, optionId) =>
      target.respondAgentPermission(
        String(taskId),
        String(permissionId),
        String(optionId),
      ),
  );
  handle("coreagent:workspace:index", () => target.getWorkspaceIndex());
  handle("coreagent:workspace:preview", (path) =>
    target.getWorkspaceFilePreview(String(path)),
  );
  handle("coreagent:skill:import", async (source) => {
    const folder = source === "folder";
    const options: OpenDialogOptions = {
      title: folder ? "选择技能文件夹" : "选择技能文件",
      buttonLabel: folder ? "导入技能" : "选择",
      properties: folder ? ["openDirectory", "createDirectory"] : ["openFile"],
      filters: folder
        ? undefined
        : [
            {
              name: "DSH 技能",
              extensions: ["md", "zip"],
            },
          ],
    };
    const selection = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);
    const sourcePath = selection.filePaths[0];
    if (selection.canceled || sourcePath === undefined) {
      return {
        ok: false,
        canceled: true,
        name: null,
        path: null,
        message: "已取消选择",
      };
    }
    return target.importSkill(sourcePath);
  });
  handle("coreagent:skill:create", (request) =>
    target.createSkill(CreateSkillRequestSchema.parse(request)),
  );
  handle("coreagent:skill:metadata", () => target.listSkillMetadata());
  handle("coreagent:skill:market:search", (request) =>
    target.searchSkillMarket(
      SkillMarketSearchRequestSchema.parse(request),
    ),
  );
  handle("coreagent:skill:market:install", (request) =>
    target.installSkillFromMarket(
      SkillMarketInstallRequestSchema.parse(request),
    ),
  );
  handle("coreagent:plugin:market-repair", () =>
    target.repairPluginMarket(),
  );
  handle("coreagent:plugin:catalog-index", () =>
    target.getPluginCatalogIndexUrl(),
  );
  handle("coreagent:plugin:popularity", (packageNames) => {
    if (
      !Array.isArray(packageNames) ||
      packageNames.length > 250 ||
      packageNames.some((name) => typeof name !== "string")
    ) {
      throw new Error("插件热度请求格式无效");
    }
    return target.getPluginPopularity(packageNames);
  });
  handle("coreagent:plugin:stars", (repositories) => {
    if (
      !Array.isArray(repositories) ||
      repositories.length > 100 ||
      repositories.some((value) => typeof value !== "string")
    ) {
      throw new Error("插件星标请求格式无效");
    }
    return target.getPluginStars(repositories);
  });
  handle("coreagent:expert:list", () => target.listExperts());
  handle("coreagent:expert:install", (id) =>
    target.installExpert(String(id)),
  );
  handle("coreagent:expert:remove", (id) => target.removeExpert(String(id)));
  handle("coreagent:connector-catalog:list", () =>
    target.listConnectorCatalog(),
  );
  handle("coreagent:connector-catalog:install", (id) =>
    target.installConnector(String(id)),
  );
  handle("coreagent:connector-catalog:authorize", (id) =>
    target.authorizeConnector(String(id)),
  );
  handle("coreagent:connector-catalog:remove", (id) =>
    target.removeConnector(String(id)),
  );
  handle("coreagent:connector-catalog:custom", (request) =>
    target.addCustomConnector(
      AddCustomConnectorRequestSchema.parse(request),
    ),
  );
  handle("coreagent:connector-catalog:credential", (request) =>
    target.saveConnectorCredential(
      SaveConnectorCredentialRequestSchema.parse(request),
    ),
  );
  handle("coreagent:connector-catalog:oauth-complete", (request) =>
    target.completeConnectorOAuth(
      CompleteConnectorOAuthRequestSchema.parse(request),
    ),
  );
  handle("coreagent:assets:remote-image", (request) =>
    target.cacheRemoteImage(String(request)),
  );
  handle("coreagent:assets:connector-icon", (request) =>
    target.readConnectorAsset(String(request)),
  );
  handle("coreagent:assets:expert-avatar", (request) =>
    target.readExpertAvatar(String(request)),
  );
  handle("coreagent:harness:reload", (request) =>
    requestHarnessReload(request),
  );
  handle("coreagent:harness:refresh", (request) =>
    requestHarnessPageRefresh(request),
  );
  handle("coreagent:harness:launch-intent", () => {
    const intent = harnessLaunchIntent;
    harnessLaunchIntent = { panelId: null, settingsSection: null };
    return intent;
  });
  handle("coreagent:harness:wait-bundle", (request) => {
    const parsed = BundleInstallReadinessRequestSchema.parse(request);
    return target.waitForProfileBundle(
      parsed.name,
      parsed.version,
      parsed.timeoutMs,
    );
  });
  handle("coreagent:harness:install-bundle", async (request) => {
    if (safeModeActive) {
      throw new Error("安全模式不会加载第三方插件，请先退出安全模式。");
    }
    const parsed = HarnessBundleInstallRequestSchema.parse(request);
    let installed: HarnessBundleInstallResult;
    try {
      installed = await target.installProfileBundle(parsed);
    } catch (error) {
      // Surface a structured, friendly failure (version conflict / not published)
      // so the client can block with a clear dialog instead of a raw pnpm stack.
      // The installer already rolled back the Profile; the Runtime keeps running.
      return {
        ok: false,
        name: parsed.name,
        version: parsed.version,
        message: error instanceof Error ? error.message : String(error),
        reloadScheduled: false,
        errorCode: bundleInstallErrorCode(error),
      };
    }
    const reload = requestHarnessReload({
      panelId: parsed.panelId,
      settingsSection: parsed.settingsSection,
    });
    if (!reload.ok) {
      return {
        ...installed,
        reloadScheduled: false,
        message: `${installed.message} ${reload.message}`,
      };
    }
    return {
      ...installed,
      reloadScheduled: true,
      message: `${installed.message} ${reload.message}`,
    };
  });
  handle("coreagent:external:open", (url) => {
    let target: URL;
    try {
      target = new URL(String(url));
    } catch {
      return { ok: false, message: "授权地址格式无效" };
    }
    if (target.protocol !== "https:" && target.protocol !== "http:") {
      return { ok: false, message: "只允许打开 HTTP/HTTPS 地址" };
    }
    // Return only after the OS accepts the URL. Reporting success while the
    // shell rejects it leaves the UI showing a dead authorization state.
    void shell.openExternal(target.toString()).catch((error: unknown) => {
      console.error("[external:open-failed]", target.toString(), error);
    });
    return { ok: true, message: "已提交系统浏览器打开" };
  });
  target.subscribeAgentEvents((event) => {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send("coreagent:agent:event", event);
    }
  });
}

function configureSessionPermissions(): void {
  session.defaultSession.setPermissionCheckHandler(
    (_webContents, permission, requestingOrigin) =>
      safeBrowserPermissions.has(permission) &&
      isHarnessUrl(requestingOrigin),
  );
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback, details) => {
      const allowed =
        safeBrowserPermissions.has(permission) &&
        isHarnessUrl(details.requestingUrl);
      if (!allowed) {
        console.warn(`[security] denied browser permission: ${permission}`);
      }
      callback(allowed);
    },
  );
}

async function setDocumentIdentity(target: BrowserWindow): Promise<void> {
  if (target.isDestroyed()) return;
  const title = windowTitle();
  target.setTitle(title);
  await target.webContents
    .executeJavaScript(`
      (() => {
        const title = ${JSON.stringify(title)};
        const platform = ${JSON.stringify(process.platform)};
        const applyTitle = () => {
          if (document.title !== title) document.title = title;
        };
        if (document.documentElement.dataset.coreagentPlatform !== platform) {
          document.documentElement.dataset.coreagentPlatform = platform;
        }
        document.documentElement.toggleAttribute(
          "data-fullscreen",
          ${JSON.stringify(target.isFullScreen())},
        );
        applyTitle();
        if (!document.head) return;
        window.__coreagentTitleObserver?.disconnect();
        const observer = new MutationObserver(applyTitle);
        observer.observe(document.head, {
          childList: true,
          subtree: true,
          characterData: true,
        });
        window.__coreagentTitleObserver = observer;
        applyTitle();
      })();
    `)
    .catch(() => undefined);
}

async function announceSafeMode(): Promise<void> {
  if (!safeModeActive || safeModeNoticeShown || window === null) return;
  safeModeNoticeShown = true;
  if (process.env.CORECONA_CAPTURE === "1") return;
  await dialog.showMessageBox(window, {
    type: "warning",
    title: "CoreAgent 安全模式",
    message: "CoreAgent 已使用安全模式启动",
    detail:
      "仅加载 DSH 基础能力与官方 Web 界面。第三方 Profile Bundle 未加载，可用于排查插件或升级兼容问题。",
    buttons: ["继续使用安全模式"],
    defaultId: 0,
    noLink: true,
  });
}

async function createWindow(): Promise<void> {
  if (window !== null || creatingWindow) return;
  creatingWindow = true;
  startupTrace("window:create:begin");
  const shellPath = ensureDesktopShellPath();
  try {
    window = new BrowserWindow({
      width: 1440,
      height: 940,
      minWidth: 1080,
      minHeight: 720,
      show: false,
      backgroundColor: "#111311",
      title: windowTitle(),
      // macOS keeps the native traffic lights inside the sidebar drag row.
      // Windows has no frame: titleBarOverlay draws native caption buttons
      // over the page, and preload paints the drag strip beside them.
      ...(process.platform === "win32"
        ? {
            titleBarStyle: "hidden" as const,
            titleBarOverlay: {
              color: "#00000000",
              symbolColor: "#202124",
              height: WINDOWS_TITLEBAR_HEIGHT,
            },
            autoHideMenuBar: true,
          }
        : {
            titleBarStyle: "hiddenInset" as const,
            trafficLightPosition: { x: 18, y: 18 },
          }),
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        preload: join(__dirname, "preload.cjs"),
        webSecurity: true,
        allowRunningInsecureContent: false,
        webviewTag: false,
        devTools: !app.isPackaged,
      },
    });
    startupTrace("window:created");

    const devIcon = join(appRoot, "apps", "desktop", "build", "CoreAgent.png");
    if (!app.isPackaged && process.platform === "darwin" && existsSync(devIcon)) {
      app.dock?.setIcon(devIcon);
    }

    window.webContents.setWindowOpenHandler(({ url }) => {
      try {
        const parsed = new URL(url);
        if (
          parsed.origin === harnessOrigin &&
          parsed.pathname === "/coreagent/open-external"
        ) {
          const target = parsed.searchParams.get("url");
          const external = target === null ? null : new URL(target);
          if (
            external !== null &&
            (external.protocol === "https:" || external.protocol === "http:")
          ) {
            openExternal(external.toString());
          }
        } else {
          openExternal(url);
        }
      } catch {
        // Malformed links are ignored instead of being handed to the OS.
      }
      return { action: "deny" };
    });
    window.webContents.on("will-navigate", (event, url) => {
      if (
        url.startsWith("file://") ||
        url === "about:blank" ||
        isHarnessUrl(url)
      ) {
        return;
      }
      event.preventDefault();
      openExternal(url);
    });
    window.webContents.on("will-attach-webview", (event) => {
      event.preventDefault();
      console.warn("[security] blocked webview attachment");
    });
    window.webContents.on("page-title-updated", (event) => {
      event.preventDefault();
      window?.setTitle(windowTitle());
    });
    // Documents get their identity from dom-ready only. did-finish-load used to
    // run the same injected script a second time and loadAuthenticatedHarness()
    // ran it a third time after loadURL resolved; both duplicated main-thread
    // work on the critical startup path.
    window.webContents.on(
      "did-start-navigation",
      (_event, _url, isInPlace, isMainFrame) => {
        if (isMainFrame && !isInPlace) startupTrace("web:navigation:start");
      },
    );
    window.webContents.on("dom-ready", () => {
      startupTrace("web:dom-ready");
      if (window !== null) void setDocumentIdentity(window);
    });
    window.webContents.on("did-finish-load", () => {
      startupTrace("web:did-finish-load");
    });
    window.webContents.on(
      "did-fail-load",
      (_event, errorCode, errorDescription, _validatedUrl, isMainFrame) => {
        startupTrace("web:did-fail-load", {
          errorCode,
          errorDescription,
          isMainFrame,
        });
      },
    );
    window.webContents.on("did-stop-loading", () => {
      startupTrace("web:did-stop-loading");
    });
    window.on("enter-full-screen", () => {
      if (window !== null) void setDocumentIdentity(window);
    });
    window.on("leave-full-screen", () => {
      if (window !== null) void setDocumentIdentity(window);
    });
    window.on("close", (event) => {
      if (!exitCoordinator.shouldIntercept()) return;
      event.preventDefault();
      void exitCoordinator.requestExit();
    });
    if (app.isPackaged) {
      window.webContents.on("before-input-event", (event, input) => {
        const key = input.key.toLowerCase();
        if (
          key === "f12" ||
          (input.control && input.shift && key === "i") ||
          (input.meta && input.alt && key === "i")
        ) {
          event.preventDefault();
        }
      });
    }
    window.once("ready-to-show", () => {
      startupTrace("window:ready-to-show");
      window?.show();
      startupTrace("window:shown");
    });

    await window.loadFile(bootPage, {
      query: { safe: safeModeActive ? "1" : "0" },
    });
    startupTrace("boot-page:loaded");
    await shellPath;

    try {
      controller = new DesktopController(appRoot, {
        allowUnverifiedDsh:
          !app.isPackaged && process.env.CORECONA_ALLOW_UNVERIFIED_DSH === "1",
        flavor: app.isPackaged ? "production" : "dev",
      });
      startupTrace("controller:constructed");
      configureSessionPermissions();
      registerIpc(controller);

      // Armory owns the connector board, so no native page calls list() at
      // startup anymore. Migrate the installed catalog once here to clear
      // stale electron OAuth markers before the runtime activates connectors.
      try {
        controller.listConnectorCatalog();
      } catch (error) {
        console.error("[startup:connector-migration]", error);
      }
      startupTrace("connector-catalog:migrated");

      const result = await traceAsync("controller.startRuntime", () =>
        controller!.startRuntime(requestedSafeMode),
      );
      const authenticatedUrl = controller.getHarnessAuthenticatedUrl();
      if (!result.ok || authenticatedUrl === null) {
        throw new Error(result.message || "DSH Runtime 未返回可用地址");
      }
      await traceAsync("loadAuthenticatedHarness", () =>
        loadAuthenticatedHarness(),
      );
      startProfilePatchWatcher();
      await announceSafeMode();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (controller !== null) {
        const status = controller.getRuntimeStatusSnapshot();
        console.error(
          `[startup:runtime-logs]\n${status.logs.slice(-80).join("\n")}`,
        );
      }
      if (!window.isDestroyed()) {
        await window.loadFile(bootPage, {
          query: {
            error: `${message.slice(0, 3_000)}\n\n${controller
              ?.getRuntimeStatusSnapshot()
              .logs.slice(-40)
              .join("\n") ?? ""}`.slice(0, 4_000),
            safe: safeModeActive ? "1" : "0",
          },
        });
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error("[startup:failed]", message);
    if (window !== null && !window.isDestroyed()) {
      await window
        .loadFile(bootPage, {
          query: {
            error: message.slice(0, 4_000),
            safe: safeModeActive ? "1" : "0",
          },
        })
        .catch(() => undefined);
      window.show();
    } else {
      dialog.showErrorBox("CoreAgent 启动失败", message.slice(0, 2_000));
    }
  } finally {
    creatingWindow = false;
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (window === null) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  });

  app.whenReady().then(() => {
    startupTrace("app:when-ready", {
      uptimeMs: Math.round(process.uptime() * 1000),
    });
    return createWindow();
  }).catch((error: unknown) => {
    const message = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error("[startup:when-ready]", message);
    dialog.showErrorBox("CoreAgent 启动失败", message.slice(0, 2_000));
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });

  app.on("window-all-closed", () => app.quit());

  app.on("will-quit", () => {
    stopProfilePatchWatcher();
  });

  app.on("before-quit", (event) => {
    if (!exitCoordinator.shouldIntercept()) return;
    event.preventDefault();
    void exitCoordinator.requestExit();
  });
}
