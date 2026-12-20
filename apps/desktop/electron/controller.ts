import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import type {
  ActionResult,
  ActivityItem,
  AgentModelSettings,
  AgentTask,
  AgentTaskEvent,
  CreateSkillRequest,
  DashboardSnapshot,
  HarnessBundleInstallRequest,
  HarnessBundleInstallResult,
  HarnessReloadResult,
  IsolationReport,
  SaveAgentModelSettings,
  SkillMarketEntry,
  SkillMarketInstallRequest,
  SkillMarketSearchRequest,
  SkillMutationResult,
  PluginStars,
  StartAgentTask,
  WorkspaceFilePreview,
  WorkspaceIndex,
  AddCustomConnectorRequest,
  SaveConnectorCredentialRequest,
  ConnectorCatalog,
  ConnectorAssetResult,
  ConnectorCredentialResult,
  CompleteConnectorOAuthRequest,
  ConfigureLocalModelRequest,
  ConfigureLocalModelResult,
  ExpertCatalog,
  InstallConnectorResult,
  InstallExpertResult,
  PluginRecoveryReport,
} from "@coreagent/contracts";
import { AgentSessionManager } from "@coreagent/agent-session";
import { ConnectorGateway, ConnectorRegistry } from "@coreagent/connector-gateway";
import {
  assertIsolatedHome,
  changedProtectedFiles,
  discoverDshHomes,
  fingerprintHomes,
  listInheritedDshEnvironmentKeys,
  resolveCoreAgentPaths,
  type CoreAgentFlavor,
  type ProtectedFileFingerprint,
} from "@coreagent/path-policy";
import {
  CORE_AGENT_PROFILE_NAME,
  DEFAULT_FREE_SEARCH_BUNDLE,
  DEFAULT_FREE_MODEL_BUNDLE,
  PROFILE_PEER_OVERRIDES,
  RESIDENT_BUNDLES,
  RuntimeSupervisor,
  prepareCoreAgentProfile,
} from "@coreagent/runtime-supervisor";
import {
  buildWorkspaceIndex,
  readWorkspaceFilePreview,
} from "@coreagent/workspace-index";
import { SkillLibrary } from "./skill-library.js";
import { SkillMarketService } from "./skill-market.js";
import { NpmPopularityService } from "./npm-popularity.js";
import { GithubStarsService } from "./github-stars.js";
import { ExpertCatalogService } from "./expert-catalog.js";
import { ConnectorCatalogService } from "./connector-catalog.js";
import { RemoteImageCache } from "./remote-image-cache.js";
import {
  installProfileBundle,
  profileBundleIsInstalled,
  recordResidentCompatibility,
  repairProfileBundleCompatibility,
  repairCoreAgentProfileCompatibility,
  repairAllPinnedBundlePeerLinks,
  seedBundledPnpmStore,
  syncProfilePeerDependencies,
  OFFICIAL_PLUGIN_MARKET_BUNDLE,
} from "./profile-installer.js";
import {
  detectPluginRecovery,
  disableProfileBundle,
  installedBundleVersion,
  isThirdPartyPackageName,
  removeProfileBundle,
} from "./plugin-recovery.js";
import { PluginCatalogServer } from "./plugin-catalog-server.js";

interface ProtectedBaseline {
  before: Map<string, ProtectedFileFingerprint[]>;
  after: Map<string, ProtectedFileFingerprint[]> | null;
  changed: string[];
}

export interface DesktopControllerOptions {
  allowUnverifiedDsh?: boolean;
  flavor?: CoreAgentFlavor;
}

export class DesktopController {
  private readonly appRoot: string;
  private readonly paths;
  private readonly dshHomes: string[];
  private readonly runtime: RuntimeSupervisor;
  private readonly connectors: ConnectorGateway;
  private readonly agents: AgentSessionManager;
  private readonly skillLibrary: SkillLibrary;
  private readonly skillMarket: SkillMarketService;
  private readonly npmPopularity: NpmPopularityService;
  private readonly githubStars: GithubStarsService;
  private readonly expertCatalog: ExpertCatalogService;
  private readonly connectorCatalog: ConnectorCatalogService;
  private readonly remoteImages: RemoteImageCache;
  private readonly pluginCatalogServer: PluginCatalogServer;
  private readonly appVersion: string;
  private readonly agentEventListeners = new Set<(event: AgentTaskEvent) => void>();
  private readonly announcedAgentTasks = new Set<string>();
  private readonly activity: ActivityItem[] = [];
  private baseline: ProtectedBaseline;
  private lastPluginRecovery: PluginRecoveryReport | null = null;
  private readonly removedEnvironmentKeys: string[];

  constructor(
    appRoot: string,
    options: DesktopControllerOptions = {},
  ) {
    this.appRoot = resolve(appRoot);
    const manifest = JSON.parse(
      readFileSync(join(this.appRoot, "package.json"), "utf8"),
    ) as { version?: unknown };
    this.appVersion =
      typeof manifest.version === "string" && manifest.version !== ""
        ? manifest.version
        : "0.0.3";
    this.paths = resolveCoreAgentPaths({ flavor: options.flavor ?? "dev" });
    this.dshHomes = discoverDshHomes();
    assertIsolatedHome(this.paths.root, this.dshHomes);
    this.ensureDirectories();
    this.skillLibrary = new SkillLibrary(this.paths.root);
    this.skillMarket = new SkillMarketService(this.skillLibrary);
    this.npmPopularity = new NpmPopularityService();
    this.githubStars = new GithubStarsService();
    this.expertCatalog = new ExpertCatalogService(
      this.paths.root,
      fetch,
      join(this.appRoot, "plugins", "coreagent-runtime", "assets", "experts", "avatars"),
    );
    this.connectorCatalog = new ConnectorCatalogService(
      this.paths.root,
      join(this.appRoot, "plugins", "coreagent-runtime", "assets", "connectors"),
    );
    this.remoteImages = new RemoteImageCache(this.paths.root);
    this.pluginCatalogServer = new PluginCatalogServer();
    this.removedEnvironmentKeys = listInheritedDshEnvironmentKeys();
    this.runtime = new RuntimeSupervisor({
      appRoot: this.appRoot,
      paths: this.paths,
      workspace: this.paths.workspace,
      allowUnverifiedDsh: options.allowUnverifiedDsh,
    });
    this.agents = new AgentSessionManager({
      appRoot: this.appRoot,
      paths: this.paths,
      workspace: this.paths.workspace,
    });
    this.agents.on("task-event", (event: AgentTaskEvent) => {
      for (const listener of this.agentEventListeners) listener(event);
      this.recordAgentActivity(event);
    });
    this.runtime.on("log", (line: string) => {
      if (process.env.CORECONA_CAPTURE === "1") {
        console.error(`[runtime] ${line}`);
      }
      if (line.includes("ready on")) {
        this.addActivity("success", "私有 Runtime 已就绪", line.replace("[runtime] ", ""));
      }
    });

    const registry = new ConnectorRegistry();
    registry.register({
      id: "system-info",
      name: "System Info",
      command: process.execPath,
      args: [join(this.appRoot, "connectors", "system-info", "dist", "index.js")],
      cwd: this.connectorWorkspace("system-info"),
      env: this.connectorEnvironment(),
      permissions: ["system.read"],
      allowedTools: ["read_system_summary", "simulate_crash", "simulate_hang", "read_protected_file"],
      startupTimeoutMs: 10_000,
      requestTimeoutMs: 5_000,
      healthIntervalMs: 5_000,
      maxConsecutiveFailures: 3,
      breakerCooldownMs: 30_000,
      autoRestart: true,
    });
    this.connectors = new ConnectorGateway(registry);

    this.baseline = {
      before: fingerprintHomes(this.dshHomes),
      after: null,
      changed: [],
    };
    this.addActivity("neutral", "隔离边界已建立", this.paths.root);
  }

  async startRuntime(safeMode = false): Promise<ActionResult> {
    this.baseline = {
      before: fingerprintHomes(this.dshHomes),
      after: null,
      changed: [],
    };
    // Never silently replace a failed branded runtime with the unbranded DSH
    // safe profile. A visible CoreAgent error is safer than shipping a window
    // that looks like a different product and hides the real failure.
    const attempts = [safeMode];
    let lastError: unknown = null;

    for (const [index, attemptSafeMode] of attempts.entries()) {
      try {
        if (!attemptSafeMode) {
          prepareCoreAgentProfile({
            appRoot: this.appRoot,
            paths: this.paths,
            workspace: this.paths.workspace,
          });
          try {
            const storeSeed = await seedBundledPnpmStore(
              this.appRoot,
              this.paths.root,
            );
            if (storeSeed.seeded) {
              this.addActivity(
                "success",
                "离线依赖缓存已就绪",
                `预置 ${storeSeed.files} 个依赖文件，首次安装无需联网下载`,
              );
            }
          } catch (error) {
            this.addActivity(
              "warning",
              "离线依赖缓存预置未完成",
              `${errorMessage(error)}；插件安装将回退到在线下载。`,
            );
          }
          const startupRepair = repairCoreAgentProfileCompatibility(
            this.paths.root,
          );
          if (startupRepair.patched.length > 0) {
            this.addActivity(
              "success",
              "插件兼容性检查已完成",
              startupRepair.patched.join("、"),
            );
          }
          for (const failure of startupRepair.failed) {
            this.addActivity(
              "warning",
              "插件兼容性检查未完成",
              `${failure.id}：${failure.message}`,
            );
          }
          const startupLedger = recordResidentCompatibility(this.paths.root);
          for (const message of startupLedger.drift) {
            this.addActivity(
              "warning",
              "内部兼容基线发生变化",
              message,
            );
          }
          if (
            !profileBundleIsInstalled(
              this.paths.root,
              OFFICIAL_PLUGIN_MARKET_BUNDLE,
              DEFAULT_FREE_MODEL_BUNDLE.runtimeVersion,
              CORE_AGENT_PROFILE_NAME,
            )
          ) {
            try {
              await installProfileBundle({
                appRoot: this.appRoot,
                coreAgentHome: this.paths.root,
                profileName: CORE_AGENT_PROFILE_NAME,
                request: {
                  name: OFFICIAL_PLUGIN_MARKET_BUNDLE,
                  version: DEFAULT_FREE_MODEL_BUNDLE.runtimeVersion,
                  timeoutMs: DEFAULT_FREE_MODEL_BUNDLE.timeoutMs,
                },
              });
              this.addActivity(
                "success",
                "官方插件索引服务已启用",
                `${OFFICIAL_PLUGIN_MARKET_BUNDLE}@${DEFAULT_FREE_MODEL_BUNDLE.runtimeVersion}`,
              );
              // Keep the official provider immediately before CoreAgent so the
              // CoreAgent patch can reliably override its market indexes.
              prepareCoreAgentProfile({
                appRoot: this.appRoot,
                paths: this.paths,
                workspace: this.paths.workspace,
              });
            } catch (error) {
              // A failed optional bundle must not block startup; the market
              // page reports the actionable error and retries installation.
              this.addActivity(
                "warning",
                "插件索引服务安装未完成",
                `${errorMessage(error)}；请检查网络后重试。`,
              );
            }
          }
          if (
            !profileBundleIsInstalled(
              this.paths.root,
              DEFAULT_FREE_MODEL_BUNDLE.name,
              DEFAULT_FREE_MODEL_BUNDLE.version,
              CORE_AGENT_PROFILE_NAME,
            )
          ) {
            try {
              await installProfileBundle({
                appRoot: this.appRoot,
                coreAgentHome: this.paths.root,
                profileName: CORE_AGENT_PROFILE_NAME,
                request: {
                  name: DEFAULT_FREE_MODEL_BUNDLE.name,
                  version: DEFAULT_FREE_MODEL_BUNDLE.version,
                  compatibilityOverride:
                    DEFAULT_FREE_MODEL_BUNDLE.runtimeVersion,
                  timeoutMs: DEFAULT_FREE_MODEL_BUNDLE.timeoutMs,
                },
              });
              this.addActivity(
                "success",
                "Our Free Model 已默认安装",
                `${DEFAULT_FREE_MODEL_BUNDLE.name}@${DEFAULT_FREE_MODEL_BUNDLE.version}`,
              );
            } catch (error) {
              this.addActivity(
                "warning",
                "Our Free Model 默认安装未完成",
                `${errorMessage(error)}；可在设置中稍后重试。`,
              );
            }
          }
          if (
            !profileBundleIsInstalled(
              this.paths.root,
              DEFAULT_FREE_SEARCH_BUNDLE.name,
              DEFAULT_FREE_SEARCH_BUNDLE.version,
              CORE_AGENT_PROFILE_NAME,
            )
          ) {
            try {
              await installProfileBundle({
                appRoot: this.appRoot,
                coreAgentHome: this.paths.root,
                profileName: CORE_AGENT_PROFILE_NAME,
                request: {
                  name: DEFAULT_FREE_SEARCH_BUNDLE.name,
                  version: DEFAULT_FREE_SEARCH_BUNDLE.version,
                  compatibilityOverride:
                    DEFAULT_FREE_SEARCH_BUNDLE.runtimeVersion,
                  timeoutMs: DEFAULT_FREE_SEARCH_BUNDLE.timeoutMs,
                },
              });
              this.addActivity(
                "success",
                "免费搜索已默认安装",
                `${DEFAULT_FREE_SEARCH_BUNDLE.name}@${DEFAULT_FREE_SEARCH_BUNDLE.version}`,
              );
            } catch (error) {
              this.addActivity(
                "warning",
                "免费搜索默认安装未完成",
                `${errorMessage(error)}；可在设置中稍后重试。`,
              );
            }
          }
          try {
            const peerSync = await syncProfilePeerDependencies({
              appRoot: this.appRoot,
              coreAgentHome: this.paths.root,
              profileName: CORE_AGENT_PROFILE_NAME,
            });
            if (peerSync.synced) {
              this.addActivity("success", "社区插件依赖已对齐", peerSync.message);
            }
          } catch (error) {
            this.addActivity(
              "warning",
              "社区插件依赖对齐未完成",
              `${errorMessage(error)}；可稍后重启应用重试。`,
            );
          }
          for (const bundle of RESIDENT_BUNDLES) {
            if (
              bundle.name === DEFAULT_FREE_MODEL_BUNDLE.name ||
              bundle.name === DEFAULT_FREE_SEARCH_BUNDLE.name ||
              profileBundleIsInstalled(
                this.paths.root,
                bundle.name,
                bundle.version,
                CORE_AGENT_PROFILE_NAME,
              )
            ) {
              continue;
            }
            const label =
              bundle.name === "dsh-armory" ? "专家与技能面板" : "连接服务";
            try {
              await installProfileBundle({
                appRoot: this.appRoot,
                coreAgentHome: this.paths.root,
                profileName: CORE_AGENT_PROFILE_NAME,
                request: {
                  name: bundle.name,
                  version: bundle.version,
                  compatibilityOverride: bundle.runtimeVersion,
                  timeoutMs: bundle.timeoutMs,
                },
              });
              this.addActivity(
                "success",
                `${label}已准备`,
                `${bundle.name}@${bundle.version}`,
              );
            } catch (error) {
              this.addActivity(
                "warning",
                `${label}准备未完成`,
                `${bundle.name}@${bundle.version}：${errorMessage(error)}`,
              );
            }
          }
          const peerLinks = repairAllPinnedBundlePeerLinks(
            this.appRoot,
            this.paths.root,
          );
          if (peerLinks.repaired.length > 0) {
            this.addActivity(
              "success",
              "常驻插件依赖已校准",
              `${peerLinks.repaired.length} 个 pnpm 依赖链接已指向 DSH 基线`,
            );
          }
          for (const failure of peerLinks.failed) {
            this.addActivity(
              "warning",
              "常驻插件依赖校准未完成",
              `${failure.path}：${failure.message}`,
            );
          }
          for (const missing of peerLinks.missing) {
            this.addActivity(
              "warning",
              "常驻插件兼容依赖缺失",
              missing,
            );
          }
          const repaired = repairProfileBundleCompatibility(this.paths.root);
          if (repaired.patched.length > 0) {
            this.addActivity(
              "success",
              "社区插件兼容修复已完成",
              repaired.patched.join("、"),
            );
          }
          for (const failure of repaired.failed) {
            this.addActivity(
              "warning",
              "社区插件兼容修复未应用",
              `${failure.id}：${failure.message}`,
            );
          }
          const residentLedger = recordResidentCompatibility(this.paths.root);
          for (const message of residentLedger.drift) {
            this.addActivity(
              "warning",
              "内部兼容基线发生变化",
              message,
            );
          }
        }
        const status = await this.runtime.start({ safeMode: attemptSafeMode });
        this.lastPluginRecovery = null;
        this.baseline.after = fingerprintHomes(this.dshHomes);
        this.baseline.changed = changedProtectedFiles(
          this.baseline.before,
          this.baseline.after,
        );
        this.addActivity(
          status.safeMode ? "warning" : "success",
          status.safeMode ? "Runtime 已进入安全模式" : "Runtime 启动完成",
          `PID ${status.pid ?? "-"} · 端口 ${status.port ?? "-"} · ${status.bundles.length} 层 Bundle`,
        );
        if (status.compatibility?.status === "unverified-override") {
          this.addActivity(
            "warning",
            "开发环境绕过 DSH 兼容闸门",
            "当前版本未完成官方扩展契约复核，禁止用于发布",
          );
        }
        return this.result(
          true,
          status.safeMode ? "私有 Runtime 已进入安全模式" : "私有 Runtime 已启动",
        );
      } catch (error) {
        lastError = error;
        await this.runtime.stop().catch(() => undefined);
      }
    }

    const failureLogs = this.runtime.statusSnapshot().logs;
    this.addActivity(
      "danger",
      "Runtime 启动失败",
      `${errorMessage(lastError)}\n${failureLogs.slice(-40).join("\n")}`,
    );
    try {
      await this.capturePluginRecovery(failureLogs, errorMessage(lastError), safeMode);
    } catch {
      // Recovery detection is best-effort and must never mask the startup error.
    }
    return this.result(false, errorMessage(lastError));
  }

  private protectedPluginNames(): string[] {
    return [
      ...RESIDENT_BUNDLES.map((bundle) => bundle.name),
      "@coreagent/runtime-bundle",
      "@agents-anywhere/dsh-bridge-next",
    ];
  }

  private async capturePluginRecovery(
    logs: string[],
    fallbackCause: string,
    safeMode: boolean,
  ): Promise<void> {
    const profileDir = join(this.paths.profiles, CORE_AGENT_PROFILE_NAME);
    let cause: string | null = fallbackCause;
    let candidates: PluginRecoveryReport["candidates"] = [];
    let evidence = logs.slice(-40);
    if (!safeMode) {
      const detection = await detectPluginRecovery({
        profileDir,
        logs,
        protectedPlugins: this.protectedPluginNames(),
        readLatestLogs: () => this.runtime.statusSnapshot().logs,
      });
      cause = detection.cause ?? fallbackCause;
      evidence = detection.logs.slice(-40);
      candidates = detection.plugins.map((name) => {
        const version = installedBundleVersion(profileDir, name);
        return { name, version, installed: version !== null };
      });
    }
    this.lastPluginRecovery = { available: true, cause, candidates, logs: evidence, safeMode };
  }

  getPluginRecovery(): PluginRecoveryReport {
    return (
      this.lastPluginRecovery ?? {
        available: false,
        cause: null,
        candidates: [],
        logs: [],
        safeMode: this.getRuntimeSafeMode(),
      }
    );
  }

  async disableRecoveryPlugin(name: string): Promise<ActionResult> {
    if (!isThirdPartyPackageName(name) || this.protectedPluginNames().includes(name)) {
      return this.result(false, "该插件受保护，无法禁用");
    }
    const profileDir = join(this.paths.profiles, CORE_AGENT_PROFILE_NAME);
    if (!disableProfileBundle(profileDir, name)) {
      return this.result(false, "未找到可禁用的插件");
    }
    this.addActivity("warning", "插件已禁用", `${name} 已从启动列表移除，可随时重新启用`);
    return this.startRuntime(false);
  }

  async removeRecoveryPlugin(name: string): Promise<ActionResult> {
    if (!isThirdPartyPackageName(name) || this.protectedPluginNames().includes(name)) {
      return this.result(false, "该插件受保护，无法移除");
    }
    const profileDir = join(this.paths.profiles, CORE_AGENT_PROFILE_NAME);
    const removal = await removeProfileBundle(profileDir, name);
    if (!removal.removed) {
      return this.result(false, "未找到可移除的插件");
    }
    this.addActivity("warning", "插件已移除", `${name} 已从 Profile 移除`);
    return this.startRuntime(false);
  }

  async retryPluginRecovery(): Promise<ActionResult> {
    return this.startRuntime(false);
  }

  async enterSafeMode(): Promise<ActionResult> {
    return this.startRuntime(true);
  }

  async stopRuntime(): Promise<ActionResult> {
    try {
      await this.runtime.stop();
      this.addActivity("neutral", "Runtime 已停止", "私有 Profile 保留在 CoreAgent Home");
      return this.result(true, "Runtime 已停止");
    } catch (error) {
      return this.result(false, errorMessage(error));
    }
  }

  async restartRuntime(): Promise<ActionResult> {
    try {
      await this.connectors.shutdown();
      // A plugin install/update runs `pnpm add`, which keeps the old lockfile and
      // can leave stale DSH internal peers in the virtual store. The full startup
      // path aligns those before launching; the restart path must do the same or
      // the Runtime crashes at import time and only an app reopen recovers it.
      await this.alignProfileForRestart();
      await this.runtime.restart();
      const status = await this.runtime.status();
      this.addActivity(
        status.safeMode ? "warning" : "success",
        status.safeMode ? "安全模式 Runtime 已重启" : "Runtime 已重启",
        status.safeMode
          ? "第三方扩展保持禁用，Connector 需要重新连接"
          : "Connector 需要重新连接",
      );
      return this.result(true, status.safeMode ? "安全模式 Runtime 已重启" : "Runtime 已重启");
    } catch (error) {
      this.addActivity("danger", "Runtime 重启失败", errorMessage(error));
      return this.result(false, errorMessage(error));
    }
  }

  /**
   * Re-run the dependency alignment and compatibility repairs that the full
   * startup performs, so a controlled restart after a plugin update self-heals
   * instead of leaving the Runtime stopped. syncProfilePeerDependencies has a
   * no-drift fast path, so this stays cheap when nothing changed. Repair failures
   * are logged but never abort the restart: sync restores the previous tree on
   * failure, and the Runtime can still attempt to start with it.
   */
  private async alignProfileForRestart(): Promise<void> {
    try {
      const peerSync = await syncProfilePeerDependencies({
        appRoot: this.appRoot,
        coreAgentHome: this.paths.root,
        profileName: CORE_AGENT_PROFILE_NAME,
      });
      if (peerSync.synced) {
        this.addActivity("success", "社区插件依赖已对齐", peerSync.message);
      }
    } catch (error) {
      this.addActivity(
        "warning",
        "社区插件依赖对齐未完成",
        `${errorMessage(error)}；将尝试用现有依赖启动。`,
      );
    }
    const peerLinks = repairAllPinnedBundlePeerLinks(
      this.appRoot,
      this.paths.root,
    );
    if (peerLinks.repaired.length > 0) {
      this.addActivity(
        "success",
        "常驻插件依赖已校准",
        `${peerLinks.repaired.length} 个 pnpm 依赖链接已指向 DSH 基线`,
      );
    }
    for (const failure of peerLinks.failed) {
      this.addActivity(
        "warning",
        "常驻插件依赖校准未完成",
        `${failure.path}：${failure.message}`,
      );
    }
    const repaired = repairProfileBundleCompatibility(this.paths.root);
    if (repaired.patched.length > 0) {
      this.addActivity(
        "success",
        "社区插件兼容修复已完成",
        repaired.patched.join("、"),
      );
    }
    for (const failure of repaired.failed) {
      this.addActivity(
        "warning",
        "社区插件兼容修复未应用",
        `${failure.id}：${failure.message}`,
      );
    }
  }

  private marketRepair: Promise<ActionResult> | null = null;

  repairPluginMarket(): Promise<ActionResult> {
    if (this.marketRepair === null) {
      this.marketRepair = this.runPluginMarketRepair().finally(() => {
        this.marketRepair = null;
      });
    }
    return this.marketRepair;
  }

  /**
   * Probe an OpenAI-compatible local endpoint and write a complete, correct
   * provider model entry (context window / output budget / reasoning) into the
   * active profile patch, plus its credential reference. This prevents the
   * class of misconfiguration where contextWindow/maxTokens disagree with the
   * server and every switch or turn truncates.
   */
  async configureLocalModel(
    request: ConfigureLocalModelRequest,
  ): Promise<ConfigureLocalModelResult> {
    let baseURL: URL;
    try {
      baseURL = new URL(String(request.baseURL ?? "").trim());
    } catch {
      throw new Error("本地模型地址无效，请填写 http(s)://host:port/v1");
    }
    if (
      baseURL.protocol !== "http:" &&
      baseURL.protocol !== "https:"
    ) {
      throw new Error("本地模型地址只支持 http/https");
    }
    const answer = await fetch(
      `${baseURL.toString().replace(/\/+$/, "")}/models`,
      {
        headers: {
          authorization: `Bearer ${String(request.key ?? "").trim()}`,
        },
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!answer.ok) {
      throw new Error(`探测失败：GET /models 返回 HTTP ${answer.status}`);
    }
    const payload = (await answer.json()) as {
      data?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(payload.data) ? payload.data : [];
    if (rows.length === 0) throw new Error("探测失败：/models 没有返回可用模型");
    const wanted = String(request.model ?? "").trim();
    const meta =
      (wanted === ""
        ? undefined
        : rows.find((row) => String(row.id ?? "") === wanted)) ?? rows[0];
    const modelId = String(meta?.id ?? "").trim();
    if (modelId === "") throw new Error("探测失败：模型缺少 id");
    const contextWindow = Math.max(
      1024,
      Math.floor(
        Number(meta?.context_length ?? meta?.max_model_len ?? 131_072),
      ) || 131_072,
    );
    const maxTokens = Math.max(
      512,
      Math.min(
        32_768,
        Math.floor(Number(meta?.max_output_tokens ?? 32_768)) ||
          32_768,
      ),
    );
    const reasoningInfo = meta?.reasoning as
      | { thinks?: boolean; default?: string; efforts?: string[] }
      | undefined;
    const reasoning =
      reasoningInfo?.thinks === true
        ? String(reasoningInfo.default ?? "high")
        : undefined;
    const efforts: Record<string, string> = {};
    if (reasoningInfo?.thinks === true) {
      for (const effort of reasoningInfo.efforts ?? []) {
        efforts[String(effort)] = String(effort);
      }
      if (Object.keys(efforts).length === 0) {
        for (const effort of ["low", "medium", "high"]) efforts[effort] = effort;
      }
    }
    const host = baseURL.hostname.replace(/[^a-zA-Z0-9]+/g, "-");
    const route = String(request.route ?? host ?? "local")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!/^[a-z][a-z0-9-]*$/.test(route)) {
      throw new Error("供应商名称需以字母开头，仅含小写字母、数字、连字符");
    }
    const apiKeyEnv = `${route.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}_API_KEY`;
    const input = Array.isArray(meta?.input_modalities)
      ? (meta.input_modalities as string[])
          .filter((m) => m === "text" || m === "image")
      : ["text"];
    const profilePatch = join(
      this.paths.profiles,
      "coreagent-p0",
      "cordis.patch.yml",
    );
    if (!existsSync(profilePatch)) throw new Error("Profile patch 不存在");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    copyFileSync(profilePatch, `${profilePatch}.bak-${stamp}`);
    const requireYaml = createRequire(
      join(this.appRoot, "packages", "runtime-supervisor", "package.json"),
    );
    const YAML = requireYaml("yaml") as typeof import("yaml");
    const doc = YAML.parseDocument(readFileSync(profilePatch, "utf8"));
    const rowsNode = doc.contents as import("yaml").YAMLSeq | null;
    if (rowsNode === null || !Array.isArray((rowsNode as { items?: unknown[] }).items)) {
      throw new Error("Profile patch 结构无效");
    }
    const findRow = (id: string) =>
      (rowsNode.items as Array<import("yaml").YAMLMap>).find(
        (row) => row?.get?.("id") === id,
      );
    let llm = findRow("llm-pi-ai");
    if (llm === undefined) {
      const created = doc.createNode({
        id: "llm-pi-ai",
        name: "@deepseek-ai/dsh-llm-pi-ai",
        config: { providers: {} },
      }) as import("yaml").YAMLMap;
      rowsNode.items.push(created);
      llm = created;
    }
    const provider = {
      baseURL: baseURL.toString().replace(/\/+$/, ""),
      apiKeyEnv,
      api: "openai-completions",
      models: [
        {
          id: modelId,
          name: modelId,
          contextWindow,
          maxTokens,
          input: input.length > 0 ? input : ["text"],
          ...(reasoning === undefined ? {} : { reasoning }),
          ...(Object.keys(efforts).length === 0
            ? {}
            : { reasoningEfforts: efforts }),
        },
      ],
    };
    const plain = (node: unknown) =>
      node !== null &&
      typeof node === "object" &&
      "toJS" in node &&
      typeof (node as { toJS?: unknown }).toJS === "function"
        ? (node as { toJS: (document: unknown) => unknown }).toJS(doc)
        : node;
    const currentConfig = (plain(llm.get("config")) ?? {}) as {
      providers?: Record<string, unknown>;
    } & Record<string, unknown>;
    const currentProviders = (plain(currentConfig.providers) ?? {}) as Record<
      string,
      unknown
    >;
    llm.set("config", {
      ...currentConfig,
      providers: {
        ...currentProviders,
        [route]: provider,
      },
    });
    writeFileSync(profilePatch, doc.toString(), { mode: 0o600 });
    chmodSync(profilePatch, 0o600);

    const credentials = join(this.paths.root, ".credentials.yaml");
    if (existsSync(credentials)) {
      copyFileSync(credentials, `${credentials}.bak-${stamp}`);
      const lines = readFileSync(credentials, "utf8").split("\n");
      const value = JSON.stringify(String(request.key ?? "").trim());
      let replaced = false;
      for (let i = 0; i < lines.length; i += 1) {
        if (lines[i]?.trim().startsWith(`${apiKeyEnv}:`)) {
          lines[i] = `  ${apiKeyEnv}: ${value}`;
          replaced = true;
        }
      }
      if (!replaced) {
        const refs = lines.findIndex((line) => line.trim() === "refs:");
        if (refs < 0) throw new Error("凭据文件缺少 refs 段");
        lines.splice(refs + 1, 0, `  ${apiKeyEnv}: ${value}`);
      }
      writeFileSync(credentials, lines.join("\n"), { mode: 0o600 });
      chmodSync(credentials, 0o600);
    }
    return {
      provider: route,
      model: modelId,
      contextWindow,
      maxTokens,
      ...(reasoning === undefined ? {} : { reasoning }),
      ...(Object.keys(efforts).length === 0
        ? {}
        : { reasoningEfforts: efforts }),
    };
  }

  private async runPluginMarketRepair(): Promise<ActionResult> {
    try {
      if (
        !profileBundleIsInstalled(
          this.paths.root,
          OFFICIAL_PLUGIN_MARKET_BUNDLE,
          DEFAULT_FREE_MODEL_BUNDLE.runtimeVersion,
          CORE_AGENT_PROFILE_NAME,
        )
      ) {
        await installProfileBundle({
          appRoot: this.appRoot,
          coreAgentHome: this.paths.root,
          profileName: CORE_AGENT_PROFILE_NAME,
          request: {
            name: OFFICIAL_PLUGIN_MARKET_BUNDLE,
            version: DEFAULT_FREE_MODEL_BUNDLE.runtimeVersion,
            timeoutMs: DEFAULT_FREE_MODEL_BUNDLE.timeoutMs,
          },
        });
        prepareCoreAgentProfile({
          appRoot: this.appRoot,
          paths: this.paths,
          workspace: this.paths.workspace,
        });
      }
      const restarted = await this.restartRuntime();
      if (!restarted.ok) return restarted;
      this.addActivity(
        "success",
        "插件索引服务已修复",
        "目录将在重试后重新读取",
      );
      return this.result(true, "插件索引服务已修复");
    } catch (error) {
      this.addActivity(
        "warning",
        "插件索引服务修复未完成",
        errorMessage(error),
      );
      return this.result(false, errorMessage(error));
    }
  }

  async startConnector(id: string): Promise<ActionResult> {
    try {
      const status = await this.connectors.start(id);
      this.addActivity(
        "success",
        `${status.name} 已连接`,
        `${status.tools.length} 个工具 · 独立进程 ${status.pid ?? "-"}`,
      );
      return this.result(true, `${status.name} 已连接`);
    } catch (error) {
      this.addActivity("danger", "Connector 连接失败", errorMessage(error));
      return this.result(false, errorMessage(error));
    }
  }

  async crashConnector(id: string): Promise<ActionResult> {
    try {
      const status = await this.connectors.crash(id);
      this.addActivity(
        "warning",
        `${status.name} 进程被强制终止`,
        "主 Runtime 保持运行，健康检查与熔断器接管",
      );
      return this.result(true, "已注入 Connector 崩溃");
    } catch (error) {
      this.addActivity("warning", "Connector 崩溃注入返回异常", errorMessage(error));
      return this.result(false, errorMessage(error));
    }
  }

  async restartConnector(id: string): Promise<ActionResult> {
    try {
      const status = await this.connectors.restart(id);
      this.addActivity("success", `${status.name} 已重启`, `PID ${status.pid ?? "-"}`);
      return this.result(true, `${status.name} 已重启`);
    } catch (error) {
      this.addActivity("danger", "Connector 重启失败", errorMessage(error));
      return this.result(false, errorMessage(error));
    }
  }

  async stopConnector(id: string): Promise<ActionResult> {
    try {
      await this.connectors.stop(id);
      this.addActivity("neutral", "Connector 已停止", id);
      return this.result(true, "Connector 已停止");
    } catch (error) {
      return this.result(false, errorMessage(error));
    }
  }

  async refreshIsolation(): Promise<ActionResult> {
    this.baseline.after = fingerprintHomes(this.dshHomes);
    this.baseline.changed = changedProtectedFiles(
      this.baseline.before,
      this.baseline.after,
    );
    this.addActivity(
      this.baseline.changed.length === 0 ? "success" : "danger",
      "隔离基线已复核",
      `${this.protectedFileCount()} 个受保护文件`,
    );
    return this.result(
      this.baseline.changed.length === 0,
      this.baseline.changed.length === 0 ? "受保护文件未变化" : "检测到受保护文件变化",
    );
  }

  importSkill(sourcePath: string): SkillMutationResult {
    const result = this.skillLibrary.import(sourcePath);
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "技能已导入" : "技能导入未完成",
      result.message,
    );
    return result;
  }

  createSkill(request: CreateSkillRequest): SkillMutationResult {
    const result = this.skillLibrary.create(request);
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "技能已创建" : "技能创建未完成",
      result.message,
    );
    return result;
  }

  listSkillMetadata() {
    return this.skillLibrary.listMetadata();
  }

  searchSkillMarket(
    request: SkillMarketSearchRequest,
  ): Promise<SkillMarketEntry[]> {
    return this.skillMarket.search(request).then((entries) => {
      this.skillLibrary.rememberMarketCatalogue(entries);
      return entries;
    });
  }

  async installSkillFromMarket(
    request: SkillMarketInstallRequest,
  ): Promise<SkillMutationResult> {
    let result = await this.skillMarket.install(request);
    if (result.ok && typeof result.name === "string") {
      try {
        const catalogue = await this.skillMarket.search({
          query: request.name,
          source: request.source,
        });
        const candidate = catalogue.find(
          (entry) =>
            (request.source === "skillhub" &&
              entry.owner === request.owner &&
              entry.slug === request.slug) ||
            (request.source === "clawhub" &&
              entry.owner === request.owner &&
              entry.slug === request.slug) ||
            (request.source === "skillsh" &&
              entry.repository === request.repository &&
              entry.skillId === request.skillId),
        );
        if (candidate !== undefined) {
          this.skillLibrary.rememberMarketEntry(result.name, candidate);
          result = {
            ...result,
            message: `${result.name} 已安装，已保存来源与图标信息`,
          };
        }
      } catch {
        // The skill install itself is complete. A later market refresh can
        // restore optional presentation metadata without blocking the user.
      }
    }
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "技能已安装" : "技能安装未完成",
      result.ok ? `${request.name} 已写入本地技能目录` : result.message,
    );
    return result;
  }

  getPluginPopularity(packageNames: string[]) {
    return this.npmPopularity.get(packageNames);
  }

  getPluginStars(repositories: string[]): Promise<PluginStars[]> {
    return this.githubStars.get(repositories);
  }

  listExperts(): Promise<ExpertCatalog> {
    return this.expertCatalog.list();
  }

  async installExpert(id: string): Promise<InstallExpertResult> {
    let result = await this.expertCatalog.install(id);
    if (result.ok && result.id !== null) {
      // The Host writes experts.json before the Runtime watcher has validated
      // the persona file. Wait until the Runtime marks the expert ready so the
      // renderer cannot offer "召唤" during that gap. Experts are summoned via a
      // session persona attachment, never a mode preset.
      const deadline = Date.now() + 12_000;
      while (Date.now() < deadline) {
        const catalog = await this.expertCatalog.list();
        const entry = catalog.entries.find((row) => row.id === result.id);
        if (entry?.state === "ready" && entry.verified === true) break;
        if (entry?.state === "failed") {
          result = {
            ...result,
            ok: false,
            message: entry.lastError ?? "专家人设在 Runtime 中加载失败",
          };
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (result.ok) {
        const catalog = await this.expertCatalog.list();
        const entry = catalog.entries.find((row) => row.id === result.id);
        if (entry?.state !== "ready" || entry.verified !== true) {
          result = {
            ...result,
            ok: false,
            message:
              "专家已下载，但 Runtime 尚未确认人设可用。请稍后重试。",
          };
        } else {
          result = {
            ...result,
            message: `${entry.name} 已安装并生效，可以开始召唤`,
          };
        }
      }
    }
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "专家已添加" : "专家添加未完成",
      result.message,
    );
    return result;
  }

  removeExpert(id: string): InstallExpertResult {
    const result = this.expertCatalog.remove(id);
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "专家已移除" : "专家移除未完成",
      result.message,
    );
    return result;
  }

  listConnectorCatalog(): ConnectorCatalog {
    return this.connectorCatalog.list();
  }

  async installConnector(id: string): Promise<InstallConnectorResult> {
    let result = this.connectorCatalog.install(id);
    if (result.ok && result.id !== null) {
      const entry = this.connectorCatalog
        .list()
        .entries.find((row) => row.id === result.id);
      if (entry !== undefined && entry.state !== "ready") {
        if (entry.authMode === "oauth") {
          // The Runtime owns OAuth. install() armed the one-shot marker, so
          // wait for the host consent URL instead of starting a second,
          // competing electron armory flow.
          result = await this.waitForConnectorAuthorization(
            result,
            entry.name,
            entry,
          );
        } else if (entry.authMode !== "public") {
          const oauth = await this.connectorCatalog.beginOAuth(result.id);
          result = oauth.ok
            ? oauth
            : this.tokenFallbackResult(result, entry, oauth);
        }
      } else if (result.ok) {
        result = {
          ...result,
          phase: entry?.state === "ready" ? "connected" : "configured",
        };
      }
    }
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "连接器已添加" : "连接器添加未完成",
      result.message,
    );
    return result;
  }

  async authorizeConnector(id: string): Promise<InstallConnectorResult> {
    const entry = this.connectorCatalog
      .list()
      .entries.find((row) => row.id === id);
    let result: InstallConnectorResult;
    if (entry !== undefined && entry.authMode === "oauth") {
      const armed = this.connectorCatalog.authorize(id);
      result = armed.ok
        ? await this.waitForConnectorAuthorization(armed, entry.name, entry)
        : armed;
    } else if (entry !== undefined && entry.authMode !== "public") {
      result = await this.connectorCatalog.beginOAuth(id);
      if (!result.ok) {
        result = this.tokenFallbackResult(result, entry, result);
      }
    } else {
      result = this.connectorCatalog.authorize(id);
    }
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "正在重新授权" : "重新授权未开始",
      result.message,
    );
    return result;
  }

  /**
   * Token-only providers (e.g. Tencent ima) do not publish a standard OAuth
   * consent page, so the local discovery flow cannot produce an authorize URL.
   * Instead of leaving the user on a bare form, open the provider's own web
   * console where they can sign in and copy the access token, then keep the
   * credential form available. This is honest about the token-based connection
   * rather than passing a marketing login page off as an authorization page.
   */
  private tokenFallbackResult(
    base: InstallConnectorResult,
    entry: { authMode: string; credential?: { documentationUrl?: string | null } | null; name?: string },
    oauth: InstallConnectorResult,
  ): InstallConnectorResult {
    const consoleUrl =
      entry.authMode === "token" &&
      typeof entry.credential?.documentationUrl === "string" &&
      entry.credential.documentationUrl.startsWith("https://")
        ? entry.credential.documentationUrl
        : null;
    if (consoleUrl === null) {
      return {
        ...base,
        phase: "authorization-required",
        authorizationUrl: oauth.authorizationUrl,
        message: oauth.message,
      };
    }
    return {
      ...base,
      phase: "authorization-required",
      authorizationUrl: consoleUrl,
      message: `${entry.name ?? base.id ?? "该连接器"} 使用访问令牌连接，已打开官方网页端；请登录后复制访问令牌，粘贴到下方完成连接。`,
    };
  }

  async connectorOAuthProgress(id: string): Promise<InstallConnectorResult> {
    return this.connectorCatalog.oauthProgress(id);
  }

  async completeConnectorOAuth(
    request: CompleteConnectorOAuthRequest,
  ): Promise<InstallConnectorResult> {
    const result = await this.connectorCatalog.completeOAuthCallback(
      request.id,
      request.callbackUrl,
    );
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "连接器授权完成" : "连接器授权未完成",
      result.message,
    );
    return result;
  }

  private async waitForConnectorAuthorization(
    initial: InstallConnectorResult,
    name: string,
    entry: {
      authMode: string;
      credential?: { documentationUrl?: string | null } | null;
      name?: string;
    },
  ): Promise<InstallConnectorResult> {
    const id = initial.id;
    if (id === null) return initial;
    const deadline = Date.now() + 25_000;
    const capabilityGrace = Date.now() + 4_000;
    let sawAuthorizationPhase = false;
    let observedPhase: string | null = null;
    let observedError: string | null = null;
    while (Date.now() < deadline) {
      const current = this.connectorCatalog
        .list()
        .entries.find((row) => row.id === id);
      const phase = current?.authorizationPhase ?? null;
      if (phase !== null) sawAuthorizationPhase = true;
      observedPhase = phase;
      observedError =
        current?.authorizationError ?? current?.lastError ?? null;
      // The host cannot drive OAuth when it explicitly reports no native
      // support, or (older Runtime without the flag) it never published an
      // authorization phase and the connection already failed with a bare
      // 401. In that case fall back to the vendored armory client.
      const supported = this.connectorCatalog.hostOAuthSupported();
      const hostCannotAuthorize =
        !sawAuthorizationPhase &&
        (supported === false ||
          (supported === null && current?.state === "failed"));
      if (hostCannotAuthorize && Date.now() > capabilityGrace) break;
      const authorizationUrl =
        typeof current?.authorizationUrl === "string" &&
        current.authorizationUrl.startsWith("https://")
          ? current.authorizationUrl
          : null;
      if (authorizationUrl !== null) {
        return {
          ...initial,
          phase: "authorization-required",
          authorizationUrl,
          message: `${name} 已添加，正在打开服务方官方授权页`,
        };
      }
      if (phase === "authorized" || current?.state === "ready") {
        return {
          ...initial,
          phase: "authorized",
          authorizationUrl: null,
          message: `${name} 已添加并完成授权`,
        };
      }
      if (
        !hostCannotAuthorize &&
        (phase === "failed" || current?.state === "failed")
      ) {
        return {
          ...initial,
          phase: "failed",
          authorizationUrl: null,
          message:
            current?.authorizationError ??
            current?.lastError ??
            `${name} 已添加，但服务方未提供标准 OAuth 授权页；请改用访问令牌`,
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!sawAuthorizationPhase) {
      // A Runtime that reports native OAuth keeps ownership even when the
      // consent URL is slower than the wait window (slow provider DCR); the
      // UI watcher opens the URL once it appears. Only a Runtime without
      // native support falls back to the vendored armory client.
      if (this.connectorCatalog.hostOAuthSupported() !== true) {
        const oauth = await this.connectorCatalog.beginOAuth(id);
        return oauth.ok
          ? oauth
          : this.tokenFallbackResult(initial, entry, oauth);
      }
    }
    // The host is driving OAuth but has not produced a consent URL within the
    // wait window. Leave it to the UI watcher, which opens the URL as soon as
    // the Runtime writes it; starting an electron flow here would compete.
    return {
      ...initial,
      phase: "authorization-required",
      authorizationUrl: null,
      message: `${name} 已添加，Runtime 正在向服务方申请官方授权页${
        observedPhase === null ? "" : `（阶段：${observedPhase}）`
      }${observedError === null ? "" : `：${observedError}`}`,
    };
  }

  removeConnector(id: string): InstallConnectorResult {
    const result = this.connectorCatalog.remove(id);
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "连接器已移除" : "连接器移除未完成",
      result.message,
    );
    return result;
  }

  saveConnectorCredential(
    request: SaveConnectorCredentialRequest,
  ): ConnectorCredentialResult {
    const result = this.connectorCatalog.saveCredential(
      request.id,
      request.value,
    );
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "连接器凭据已保存" : "连接器凭据保存未完成",
      result.message,
    );
    return result;
  }

  addCustomConnector(
    request: AddCustomConnectorRequest,
  ): InstallConnectorResult {
    const result = this.connectorCatalog.addCustom(request);
    this.addActivity(
      result.ok ? "success" : "warning",
      result.ok ? "自定义连接器已添加" : "自定义连接器添加未完成",
      result.message,
    );
    return result;
  }

  cacheRemoteImage(url: string) {
    return this.remoteImages.get(url);
  }

  readConnectorAsset(value: string): ConnectorAssetResult {
    const match = /^(?:asset:)?connector\/([A-Za-z0-9._-]+)$/.exec(value);
    if (match === null) {
      return { ok: false, dataUrl: null, message: "连接器图标路径无效" };
    }
    const base64 = this.connectorCatalog.asset(`icons/${match[1]}`);
    if (base64 === null) {
      return { ok: false, dataUrl: null, message: "连接器图标不存在" };
    }
    const type = match[1]!.toLowerCase().endsWith(".svg")
      ? "image/svg+xml"
      : match[1]!.toLowerCase().endsWith(".webp")
        ? "image/webp"
        : match[1]!.toLowerCase().endsWith(".jpg") ||
            match[1]!.toLowerCase().endsWith(".jpeg")
          ? "image/jpeg"
          : "image/png";
    return {
      ok: true,
      dataUrl: `data:${type};base64,${base64}`,
      message: null,
    };
  }

  readExpertAvatar(value: string): ConnectorAssetResult {
    const match = /^(?:asset:)?expert\/([A-Za-z0-9._-]+)$/.exec(value);
    if (match === null) {
      return { ok: false, dataUrl: null, message: "专家头像路径无效" };
    }
    const path = join(
      this.appRoot,
      "plugins",
      "coreagent-runtime",
      "assets",
      "experts",
      "avatars",
      match[1]!,
    );
    try {
      const base64 = readFileSync(path).toString("base64");
      const type = match[1]!.toLowerCase().endsWith(".webp")
        ? "image/webp"
        : match[1]!.toLowerCase().endsWith(".jpg") ||
            match[1]!.toLowerCase().endsWith(".jpeg")
          ? "image/jpeg"
          : "image/png";
      return {
        ok: true,
        dataUrl: `data:${type};base64,${base64}`,
        message: null,
      };
    } catch {
      return { ok: false, dataUrl: null, message: "专家头像不存在" };
    }
  }

  listAgentTasks(): AgentTask[] {
    return this.agents.listTasks();
  }

  getAgentModelSettings(): AgentModelSettings {
    return this.agents.getModelSettings();
  }

  getHarnessAuthenticatedUrl(): string | null {
    return this.runtime.getAuthenticatedUrl();
  }

  getRuntimeStatusSnapshot() {
    return this.runtime.statusSnapshot();
  }

  getRuntimeSafeMode(): boolean {
    return this.runtime.getSafeMode();
  }

  getRuntimeCompatibility() {
    return this.runtime.getCompatibility();
  }

  saveAgentModelSettings(
    settings: SaveAgentModelSettings,
  ): AgentModelSettings {
    return this.agents.saveModelSettings(settings);
  }

  startAgentTask(request: StartAgentTask): Promise<AgentTask> {
    return this.agents.startTask(request);
  }

  cancelAgentTask(taskId: string): Promise<AgentTask> {
    return this.agents.cancelTask(taskId);
  }

  respondAgentPermission(
    taskId: string,
    permissionId: string,
    optionId: string,
  ): Promise<AgentTask> {
    return this.agents.respondToPermission(taskId, permissionId, optionId);
  }

  getWorkspaceIndex(): WorkspaceIndex {
    return buildWorkspaceIndex(this.paths.workspace);
  }

  getWorkspaceFilePreview(path: string): WorkspaceFilePreview {
    return readWorkspaceFilePreview(this.paths.workspace, path);
  }

  subscribeAgentEvents(listener: (event: AgentTaskEvent) => void): () => void {
    this.agentEventListeners.add(listener);
    return () => this.agentEventListeners.delete(listener);
  }

  async waitForProfileBundle(
    name: string,
    version: string,
    timeoutMs = 300_000,
  ): Promise<HarnessReloadResult> {
    const profileDir = join(this.paths.profiles, "coreagent-p0");
    const profileManifest = join(profileDir, "package.json");
    const bundleManifest = join(
      profileDir,
      "node_modules",
      ...name.split("/"),
      "package.json",
    );
    const deadline = Date.now() + timeoutMs;
    let stableChecks = 0;

    while (Date.now() < deadline) {
      if (profileBundleIsReady(profileManifest, bundleManifest, name, version)) {
        stableChecks += 1;
        if (stableChecks >= 2) {
          this.addActivity(
            "success",
            "插件已写入 Profile",
            `${name}@${version}；准备通过受控 Runtime 重启加载`,
          );
          return {
            ok: true,
            message: `${name}@${version} 已写入 Profile，可以重启 Runtime 生效`,
          };
        }
      } else {
        stableChecks = 0;
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 400));
    }

    return {
      ok: false,
      message: `等待 ${name}@${version} 写入 Profile 超时`,
    };
  }

  async installProfileBundle(
    request: HarnessBundleInstallRequest,
  ): Promise<HarnessBundleInstallResult> {
    const installed = await installProfileBundle({
      appRoot: this.appRoot,
      coreAgentHome: this.paths.root,
      request,
    });
    this.addActivity(
      "success",
      "插件安装并复核完成",
      `${installed.name}@${installed.version}；安装脚本已禁用`,
    );
    return installed;
  }

  async snapshot(): Promise<DashboardSnapshot> {
    const runtime = await this.runtime.status();
    return {
      appVersion: this.appVersion,
      generatedAt: new Date().toISOString(),
      runtime,
      residentBundles: residentBundleStatuses(
        this.paths.profiles,
        runtime.version ?? DEFAULT_FREE_MODEL_BUNDLE.runtimeVersion,
      ),
      connectors: this.connectors.statuses(),
      isolation: this.isolationReport(),
      activity: [...this.activity].slice(-18).reverse(),
    };
  }

  async getPluginCatalogIndexUrl(): Promise<string | null> {
    try {
      return (await this.pluginCatalogServer.start()).url;
    } catch (error) {
      this.addActivity(
        "warning",
        "内置插件目录不可用",
        `${errorMessage(error)}；将回退到远程插件目录。`,
      );
      return null;
    }
  }

  async shutdown(): Promise<void> {
    await this.agents.shutdown();
    await this.connectors.shutdown();
    await this.runtime.stop();
    await this.pluginCatalogServer.close();
  }

  private ensureDirectories(): void {
    for (const path of [
      this.paths.root,
      this.paths.runtime,
      this.paths.profiles,
      this.paths.data,
      this.paths.logs,
      this.paths.connectors,
      this.paths.workspace,
      this.paths.secrets,
    ]) {
      mkdirSync(path, { recursive: true, mode: 0o700 });
    }
  }

  private connectorWorkspace(id: string): string {
    const path = join(this.paths.connectors, id, "workspace");
    if (!existsSync(path)) mkdirSync(path, { recursive: true, mode: 0o700 });
    return path;
  }

  private connectorEnvironment(): Record<string, string> {
    return Object.fromEntries(
      Object.entries({
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      TMPDIR: process.env.TMPDIR,
      LANG: process.env.LANG,
      CORECONA_HOME: this.paths.root,
      DSH_HOME: this.paths.root,
      // process.execPath is the Electron binary; without this flag the
      // connector spawns a second app instance and the single-instance
      // lock kills it before the stdio handshake completes.
      ELECTRON_RUN_AS_NODE: "1",
      }).filter((entry): entry is [string, string] => entry[1] !== undefined),
    );
  }

  private protectedFileCount(): number {
    return [...this.baseline.before.values()].reduce(
      (total, files) => total + files.length,
      0,
    );
  }

  private isolationReport(): IsolationReport {
    const runtimeSafe = this.baseline.changed.length === 0;
    return {
      safe: runtimeSafe,
      coreAgentHome: this.paths.root,
      existingDshHomes: this.dshHomes,
      protectedFilesChecked: this.protectedFileCount(),
      protectedFilesChanged: this.baseline.changed,
      environmentKeysRemoved: this.removedEnvironmentKeys,
      checks: [
        {
          id: "home-fence",
          label: "Home 边界",
          detail:
            this.dshHomes.length === 0
              ? "未发现现有 DSH Home"
              : `${this.dshHomes.length} 个现有 Home 与 CoreAgent 根目录无交集`,
          state: "pass",
        },
        {
          id: "local-launcher",
          label: "本地启动器",
          detail: "仅从项目 node_modules 解析 DSH，不使用 PATH",
          state: "pass",
        },
        {
          id: "environment",
          label: "环境清洗",
          detail:
            this.removedEnvironmentKeys.length === 0
              ? "无继承的 DSH 环境变量；凭据类变量已清空"
              : `已移除 ${this.removedEnvironmentKeys.join(", ")} 与凭据类变量`,
          state: "pass",
        },
        {
          id: "protected-files",
          label: "DSH 控制文件",
          detail:
            this.baseline.after === null
              ? "等待启动 Runtime 后执行前后指纹比对"
              : this.baseline.changed.length === 0
                ? `${this.protectedFileCount()} 个文件哈希与 mtime 未变化`
                : `${this.baseline.changed.length} 个文件发生变化`,
          state:
            this.baseline.after === null
              ? "pending"
              : this.baseline.changed.length === 0
                ? "pass"
                : "fail",
        },
        {
          id: "connector-process",
          label: "Connector 隔离",
          detail: "独立 PID、独立工作目录、请求超时与熔断器",
          state: "pass",
        },
      ],
    };
  }

  private addActivity(
    tone: ActivityItem["tone"],
    title: string,
    detail: string,
  ): void {
    this.activity.push({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      tone,
      title,
      detail,
    });
    if (this.activity.length > 50) this.activity.shift();
  }

  private recordAgentActivity(event: AgentTaskEvent): void {
    if (
      event.task.status !== "completed" &&
      event.task.status !== "failed" &&
      event.task.status !== "cancelled"
    ) {
      return;
    }
    if (this.announcedAgentTasks.has(event.task.id)) return;
    this.announcedAgentTasks.add(event.task.id);
    const tone =
      event.task.status === "completed"
        ? "success"
        : event.task.status === "cancelled"
          ? "neutral"
          : "danger";
    const title =
      event.task.status === "completed"
        ? "智能体任务完成"
        : event.task.status === "cancelled"
          ? "智能体任务已取消"
          : "智能体任务失败";
    this.addActivity(
      tone,
      title,
      event.task.error ?? event.task.prompt.slice(0, 120),
    );
  }

  private async result(ok: boolean, message: string): Promise<ActionResult> {
    return {
      ok,
      message,
      snapshot: await this.snapshot(),
    };
  }
}

function profileBundleIsReady(
  profileManifestPath: string,
  bundleManifestPath: string,
  name: string,
  version: string,
): boolean {
  try {
    const profile = JSON.parse(
      readFileSync(profileManifestPath, "utf8"),
    ) as {
      dependencies?: Record<string, unknown>;
      dsh?: { profile?: { bundles?: unknown } };
    };
    const bundle = JSON.parse(
      readFileSync(bundleManifestPath, "utf8"),
    ) as {
      name?: unknown;
      version?: unknown;
      dsh?: { bundle?: unknown };
    };
    const bundles = profile.dsh?.profile?.bundles;
    return (
      profile.dependencies?.[name] !== undefined &&
      Array.isArray(bundles) &&
      bundles.includes(name) &&
      bundle.name === name &&
      bundle.version === version &&
      bundle.dsh?.bundle !== undefined
    );
  } catch {
    return false;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function residentBundleStatuses(
  profilesRoot: string,
  dshVersion: string,
): DashboardSnapshot["residentBundles"] {
  const profileManifest = join(
    profilesRoot,
    CORE_AGENT_PROFILE_NAME,
    "package.json",
  );
  return RESIDENT_BUNDLES.map((bundle) => {
    const bundleManifest = join(
      profilesRoot,
      CORE_AGENT_PROFILE_NAME,
      "node_modules",
      ...bundle.name.split("/"),
      "package.json",
    );
    if (!profileBundleIsReady(profileManifest, bundleManifest, bundle.name, bundle.version)) {
      try {
        const installed = JSON.parse(
          readFileSync(bundleManifest, "utf8"),
        ) as { version?: unknown };
        if (typeof installed.version === "string") {
          return {
            name: bundle.name,
            version: installed.version,
            dshVersion: bundle.runtimeVersion,
            status: "version-mismatch",
            detail: `固定版本 ${bundle.version}，当前 ${installed.version}`,
          };
        }
      } catch {
        // Report the missing state below.
      }
      return {
        name: bundle.name,
        version: bundle.version,
        dshVersion: bundle.runtimeVersion,
        status: "missing",
        detail: dshVersion === bundle.runtimeVersion
          ? "尚未写入当前 Profile"
          : `当前 DSH ${dshVersion} 与固定基线 ${bundle.runtimeVersion} 不一致`,
      };
    }
    return {
      name: bundle.name,
      version: bundle.version,
      dshVersion: bundle.runtimeVersion,
      status: "ready",
      detail: "版本、入口与启用状态均通过校验",
    };
  });
}
