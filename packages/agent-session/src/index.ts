import {
  ClientSideConnection,
  PROTOCOL_VERSION,
  ndJsonStream,
  type RequestPermissionRequest,
  type RequestPermissionResponse,
  type SessionNotification,
  type SessionUpdate,
} from "@agentclientprotocol/sdk";
import type {
  AgentModelSettings,
  AgentPermissionRequest,
  AgentTask,
  AgentTaskEvent,
  AgentTaskStatus,
  AgentToolCall,
  SaveAgentModelSettings,
  StartAgentTask,
} from "@coreagent/contracts";
import {
  AgentTaskSchema,
  SaveAgentModelSettingsSchema,
  StartAgentTaskSchema,
} from "@coreagent/contracts";
import {
  buildRuntimeChildSearchPath,
  createIsolatedRuntimeEnvironment,
  isPathWithin,
  type CoreAgentPaths,
} from "@coreagent/path-policy";
import {
  redactRuntimeText,
  resolveLocalDshEntry,
  resolveLocalNodeBinary,
} from "@coreagent/runtime-supervisor";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { EventEmitter } from "node:events";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { Readable, Writable } from "node:stream";
import { parseDocument } from "yaml";

const PROFILE_NAME = "coreagent-agent";
const PROFILE_BUNDLES = ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-acp-app"];
const STORE_FILE = "agent-tasks.json";
const SETTINGS_FILE = "settings.yaml";
const CREDENTIALS_FILE = ".credentials.yaml";
const AGENT_PROVIDER = "deepseek-official" as const;
const AGENT_MODEL = "deepseek-v4-flash";
const AGENT_CREDENTIAL_REF = "DEEPSEEK_API_KEY";
const MAX_TASKS = 40;
const MAX_DETAIL_LENGTH = 8_000;
const HANDSHAKE_TIMEOUT_MS = 25_000;
const SESSION_TIMEOUT_MS = 30_000;
const PERMISSION_TIMEOUT_MS = 10 * 60_000;

interface AgentSessionOptions {
  appRoot: string;
  paths: CoreAgentPaths;
  workspace: string;
}

interface AgentLaunchCommand {
  binary: string;
  binaryPath: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
}

interface AgentBridge {
  child: ChildProcessWithoutNullStreams;
  connection: ClientSideConnection;
  stderr: string[];
  closing: boolean;
}

interface PendingPermission {
  taskId: string;
  permissionId: string;
  resolve: (response: RequestPermissionResponse) => void;
  timer: NodeJS.Timeout;
}

type TextChunkUpdate = Extract<
  SessionUpdate,
  { sessionUpdate: "agent_message_chunk" | "agent_thought_chunk" }
>;

const CANCELLED_PERMISSION: RequestPermissionResponse = {
  outcome: {
    outcome: "cancelled",
  },
};

function selectedPermission(optionId: string): RequestPermissionResponse {
  return {
    outcome: {
      outcome: "selected",
      optionId,
    },
  };
}

function now(): string {
  return new Date().toISOString();
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise((resolvePromise, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${timeoutMs}ms`)),
      timeoutMs,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolvePromise(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function cloneTask(task: AgentTask): AgentTask {
  return {
    ...task,
    usage: task.usage === null ? null : { ...task.usage },
    toolCalls: task.toolCalls.map((tool) => ({ ...tool })),
    permissions: task.permissions.map((permission) => ({
      ...permission,
      options: permission.options.map((option) => ({ ...option })),
    })),
  };
}

function detailText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  let text: string;
  try {
    text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  } catch {
    text = String(value);
  }
  const clean = redactRuntimeText(text);
  return clean.length > MAX_DETAIL_LENGTH
    ? `${clean.slice(0, MAX_DETAIL_LENGTH)}\n...`
    : clean;
}

function contentText(update: TextChunkUpdate): string | null {
  const content = update.content;
  if (content.type === "text") return content.text;
  if (content.type === "resource_link") return `\n[${content.name}](${content.uri})\n`;
  return null;
}

function terminalTaskStatus(task: AgentTask): boolean {
  return (
    task.status === "completed" ||
    task.status === "failed" ||
    task.status === "cancelled"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readYamlDocument(path: string, label: string) {
  let text = "";
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw new Error(`${label}无法读取`);
    }
  }
  const document = parseDocument(text);
  if (document.errors.length > 0) {
    throw new Error(`${label}格式无法解析`);
  }
  const value = document.toJS() as unknown;
  if (value !== null && !isRecord(value)) {
    throw new Error(`${label}必须是键值文档`);
  }
  return document;
}

function writeYamlDocument(path: string, document: ReturnType<typeof parseDocument>): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, document.toString(), { mode: 0o600 });
  renameSync(temporary, path);
  chmodSync(path, 0o600);
}

function envFileHasCredential(path: string): boolean {
  try {
    return readFileSync(path, "utf8")
      .split(/\r?\n/)
      .some((line) => /^\s*DEEPSEEK_API_KEY\s*=\s*\S+/.test(line));
  } catch {
    return false;
  }
}

export function composeAgentPrompt(
  task: Pick<AgentTask, "mode" | "prompt">,
): string {
  const goal = task.prompt.trim();
  if (task.mode === "计划") {
    return [
      "计划模式：请制定可执行计划，说明步骤、所需工具与预期产物。",
      "当前只做规划，不要修改文件，也不要调用任何会产生外部副作用的工具。",
      "如需了解现状，可以进行最小范围的只读检查。",
      "",
      "用户目标：",
      goal,
    ].join("\n");
  }
  if (task.mode === "问答") {
    return [
      "问答模式：请直接回答用户问题。",
      "不要修改工作空间中的文件，也不要调用任何会产生副作用的工具。",
      "如问题需要事实核验，可以进行最小范围的只读查询。",
      "",
      "用户问题：",
      goal,
    ].join("\n");
  }
  return [
    "执行模式：请实际推进并完成任务，完成必要的检查与验证。",
    "最后用简洁中文说明完成结果、产物位置和仍存在的风险。",
    "",
    "用户目标：",
    goal,
  ].join("\n");
}

export function prepareCoreAgentAgentProfile(
  options: Pick<AgentSessionOptions, "appRoot" | "paths">,
): string {
  const profileDir = join(options.paths.profiles, PROFILE_NAME);
  mkdirSync(profileDir, { recursive: true, mode: 0o700 });
  const manifestPath = join(profileDir, "package.json");
  writeFileSync(
    manifestPath,
    `${JSON.stringify(
      {
        name: `coreagent-profile-${PROFILE_NAME}`,
        private: true,
        dsh: {
          profile: {
            bundles: PROFILE_BUNDLES,
          },
        },
      },
      null,
      2,
    )}\n`,
    { mode: 0o600 },
  );
  chmodSync(manifestPath, 0o600);
  const patchPath = join(profileDir, "cordis.patch.yml");
  writeFileSync(
    patchPath,
    [
      "- id: acp",
      "  config:",
      `    provider: ${AGENT_PROVIDER}`,
      `    model: ${AGENT_MODEL}`,
      "",
    ].join("\n"),
    { mode: 0o600 },
  );
  chmodSync(patchPath, 0o600);
  return profileDir;
}

export function buildAgentLaunch(
  options: AgentSessionOptions,
  platform: NodeJS.Platform = process.platform,
): AgentLaunchCommand {
  const binaryPath = resolveLocalDshEntry(options.appRoot);
  const binary = resolveLocalNodeBinary(options.appRoot, platform);
  const env = createIsolatedRuntimeEnvironment(options.paths);
  // Mirror buildRuntimeLaunch: keep the pinned pnpm first, preserve the host
  // Node/npm environment, and use bundled Node only as the final fallback.
  const pathKey =
    Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
  env[pathKey] = buildRuntimeChildSearchPath({
    basePath: env[pathKey],
    pnpmBin: join(options.appRoot, "vendor", "pnpm", "bin"),
    bundledNodeBin: dirname(binary),
    platform,
  });
  return {
    binary,
    binaryPath,
    args: [binaryPath, "--profile", PROFILE_NAME],
    cwd: options.workspace,
    env,
  };
}

export class AgentSessionManager extends EventEmitter {
  private readonly options: AgentSessionOptions;
  private readonly tasks = new Map<string, AgentTask>();
  private readonly taskBySession = new Map<string, string>();
  private readonly pendingPermissions = new Map<string, PendingPermission>();
  private readonly cancelledTasks = new Set<string>();
  private readonly runningPrompts = new Map<string, Promise<void>>();
  private bridge: AgentBridge | null = null;
  private bridgePromise: Promise<AgentBridge> | null = null;
  private sequence = 0;
  private persistTimer: NodeJS.Timeout | null = null;
  private shuttingDown = false;
  private readonly storePath: string;
  private readonly settingsPath: string;
  private readonly credentialsPath: string;

  constructor(options: AgentSessionOptions) {
    super();
    this.options = {
      ...options,
      appRoot: resolve(options.appRoot),
      workspace: resolve(options.workspace),
    };
    this.storePath = join(options.paths.data, STORE_FILE);
    this.settingsPath = join(options.paths.root, SETTINGS_FILE);
    this.credentialsPath = join(options.paths.root, CREDENTIALS_FILE);
    this.loadTasks();
  }

  getModelSettings(): AgentModelSettings {
    let baseUrl: string | null = null;
    const settings = readYamlDocument(
      this.settingsPath,
      "本机模型设置文件",
    ).toJS() as unknown;
    if (isRecord(settings) && isRecord(settings["llm-deepseek"])) {
      const configuredBaseUrl = settings["llm-deepseek"].baseURL;
      if (typeof configuredBaseUrl === "string" && configuredBaseUrl.trim() !== "") {
        baseUrl = configuredBaseUrl.trim();
      }
    }

    const credentials = readYamlDocument(
      this.credentialsPath,
      "本机凭据文件",
    ).toJS() as unknown;
    const managedKeyConfigured =
      isRecord(credentials) &&
      isRecord(credentials.refs) &&
      typeof credentials.refs[AGENT_CREDENTIAL_REF] === "string" &&
      credentials.refs[AGENT_CREDENTIAL_REF].trim() !== "";
    const apiKeyConfigured =
      managedKeyConfigured ||
      envFileHasCredential(join(this.options.paths.root, ".env")) ||
      envFileHasCredential(join(this.options.workspace, ".env"));

    return {
      provider: AGENT_PROVIDER,
      model: AGENT_MODEL,
      baseUrl,
      apiKeyConfigured,
    };
  }

  saveModelSettings(input: SaveAgentModelSettings): AgentModelSettings {
    const request = SaveAgentModelSettingsSchema.parse(input);
    if (request.baseUrl !== null || existsSync(this.settingsPath)) {
      const settingsDocument = readYamlDocument(
        this.settingsPath,
        "本机模型设置文件",
      );
      if (request.baseUrl === null) {
        settingsDocument.deleteIn(["llm-deepseek", "baseURL"]);
      } else {
        settingsDocument.setIn(["llm-deepseek", "baseURL"], request.baseUrl);
      }
      writeYamlDocument(this.settingsPath, settingsDocument);
    }

    if (request.apiKey !== null && request.apiKey !== "") {
      const credentialsDocument = readYamlDocument(
        this.credentialsPath,
        "本机凭据文件",
      );
      if (credentialsDocument.get("version") === undefined) {
        credentialsDocument.set("version", 1);
      }
      credentialsDocument.setIn(
        ["refs", AGENT_CREDENTIAL_REF],
        request.apiKey,
      );
      writeYamlDocument(this.credentialsPath, credentialsDocument);
    }

    return this.getModelSettings();
  }

  listTasks(): AgentTask[] {
    return [...this.tasks.values()]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map(cloneTask);
  }

  async startTask(input: StartAgentTask): Promise<AgentTask> {
    const request = StartAgentTaskSchema.parse(input);
    const existing = this.tasks.get(request.id);
    if (existing !== undefined && !terminalTaskStatus(existing)) {
      throw new Error("该任务仍在执行");
    }

    const workspace = resolve(request.workspace);
    if (!isAbsolute(request.workspace) || !isPathWithin(workspace, this.options.paths.workspace)) {
      throw new Error("任务工作空间不在 CoreAgent 允许的目录内");
    }
    mkdirSync(workspace, { recursive: true, mode: 0o700 });

    const createdAt = now();
    const task: AgentTask = {
      id: request.id,
      sessionId: null,
      prompt: request.prompt,
      mode: request.mode,
      workspace,
      status: "queued",
      answer: "",
      thought: "",
      error: null,
      createdAt,
      updatedAt: createdAt,
      startedAt: null,
      completedAt: null,
      usage: null,
      toolCalls: [],
      permissions: [],
    };
    this.cancelledTasks.delete(task.id);
    this.tasks.set(task.id, task);
    this.trimTasks();
    this.emitTask(task);

    try {
      const bridge = await this.ensureBridge();
      const session = await withTimeout(
        bridge.connection.newSession({
          cwd: workspace,
          mcpServers: [],
        }),
        SESSION_TIMEOUT_MS,
        "智能体会话创建",
      );
      task.sessionId = session.sessionId;
      this.taskBySession.set(session.sessionId, task.id);

      if (this.cancelledTasks.has(task.id)) {
        task.status = "cancelled";
        task.completedAt = now();
        this.emitTask(task);
        await this.closeSession(bridge, session.sessionId);
        return cloneTask(task);
      }

      task.status = "running";
      task.startedAt = now();
      this.emitTask(task);
      const prompt = this.runPrompt(bridge, task);
      this.runningPrompts.set(task.id, prompt);
      void prompt.finally(() => this.runningPrompts.delete(task.id));
      return cloneTask(task);
    } catch (error) {
      this.failTask(task, this.errorText(error, bridgeErrorTail(this.bridge)));
      return cloneTask(task);
    }
  }

  async cancelTask(taskId: string): Promise<AgentTask> {
    const task = this.requireTask(taskId);
    if (terminalTaskStatus(task)) return cloneTask(task);
    this.cancelledTasks.add(task.id);
    this.resolveTaskPermissions(task.id, "任务已取消");
    task.status = "cancelled";
    task.completedAt = now();
    task.error = null;
    this.emitTask(task);
    const sessionId = task.sessionId;
    const bridge = this.bridge;
    if (sessionId !== null && bridge !== null) {
      await bridge.connection.cancel({ sessionId }).catch(() => undefined);
      void this.closeSession(bridge, sessionId);
    }
    return cloneTask(task);
  }

  async respondToPermission(
    taskId: string,
    permissionId: string,
    optionId: string,
  ): Promise<AgentTask> {
    const task = this.requireTask(taskId);
    const permission = task.permissions.find((item) => item.id === permissionId);
    if (permission === undefined) throw new Error("权限请求不存在");
    if (permission.resolvedAt !== null) throw new Error("权限请求已处理");
    const option = permission.options.find((item) => item.id === optionId);
    if (option === undefined) throw new Error("权限选项无效");
    const pending = this.pendingPermissions.get(permissionId);
    if (pending === undefined) throw new Error("权限请求已失效");

    clearTimeout(pending.timer);
    this.pendingPermissions.delete(permissionId);
    permission.resolvedAt = now();
    permission.resolution = option.label;
    if (task.status === "waiting_approval") task.status = "running";
    pending.resolve(selectedPermission(optionId));
    this.emitTask(task);
    return cloneTask(task);
  }

  async shutdown(): Promise<void> {
    if (this.shuttingDown) return;
    this.shuttingDown = true;
    const reason = "应用已退出，任务未执行完成";
    for (const task of this.tasks.values()) {
      if (!terminalTaskStatus(task)) {
        task.status = "failed";
        task.error = reason;
        task.completedAt = now();
        task.updatedAt = task.completedAt;
      }
      this.resolveTaskPermissions(task.id, "cancelled");
    }
    this.persistNow();

    const bridge = this.bridge;
    if (bridge !== null) {
      bridge.closing = true;
      const activeSessions = [...this.taskBySession.keys()];
      await Promise.all(
        activeSessions.map((sessionId) => this.closeSession(bridge, sessionId)),
      );
      bridge.child.kill("SIGTERM");
      await Promise.race([
        new Promise<void>((resolveExit) => bridge.child.once("exit", () => resolveExit())),
        new Promise<void>((resolveTimeout) =>
          setTimeout(() => {
            bridge.child.kill("SIGKILL");
            resolveTimeout();
          }, 5_000),
        ),
      ]);
    }
    this.bridge = null;
  }

  private async ensureBridge(): Promise<AgentBridge> {
    if (this.shuttingDown) throw new Error("智能体客户端正在关闭");
    if (this.bridge !== null && !this.bridge.connection.signal.aborted) return this.bridge;
    if (this.bridgePromise !== null) return this.bridgePromise;
    this.bridgePromise = this.startBridge().finally(() => {
      this.bridgePromise = null;
    });
    return this.bridgePromise;
  }

  private async startBridge(): Promise<AgentBridge> {
    prepareCoreAgentAgentProfile(this.options);
    const launch = buildAgentLaunch(this.options);
    const child = spawn(launch.binary, launch.args, {
      cwd: launch.cwd,
      env: launch.env,
      stdio: ["pipe", "pipe", "pipe"],
    });
    const bridge: AgentBridge = {
      child,
      connection: null as unknown as ClientSideConnection,
      stderr: [],
      closing: false,
    };
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      for (const line of chunk.split(/\r?\n/)) {
        if (line.trim() === "") continue;
        bridge.stderr.push(redactRuntimeText(line));
        if (bridge.stderr.length > 80) bridge.stderr.shift();
      }
    });

    const stream = ndJsonStream(
      Writable.toWeb(child.stdin) as WritableStream<Uint8Array>,
      Readable.toWeb(child.stdout) as ReadableStream<Uint8Array>,
    );
    bridge.connection = new ClientSideConnection(
      () => ({
        requestPermission: (params) => this.handlePermissionRequest(params),
        sessionUpdate: (params) => this.handleSessionNotification(params),
      }),
      stream,
    );
    this.bridge = bridge;

    child.once("exit", (code, signal) => {
      void this.handleBridgeExit(bridge, code, signal);
    });
    child.once("error", (error) => {
      void this.handleBridgeExit(bridge, null, null, error);
    });

    try {
      const initialized = await withTimeout(
        bridge.connection.initialize({
          protocolVersion: PROTOCOL_VERSION,
          clientCapabilities: {
            fs: {
              readTextFile: false,
              writeTextFile: false,
            },
            terminal: false,
          },
          clientInfo: {
            name: "coreagent-desktop",
            title: "CoreAgent",
            version: "0.0.4-rc.1",
          },
        }),
        HANDSHAKE_TIMEOUT_MS,
        "智能体 ACP 初始化",
      );
      if (initialized.protocolVersion !== PROTOCOL_VERSION) {
        throw new Error(
          `智能体 ACP 版本不兼容：${initialized.protocolVersion}，预期 ${PROTOCOL_VERSION}`,
        );
      }
      return bridge;
    } catch (error) {
      bridge.closing = true;
      this.bridge = null;
      child.kill("SIGTERM");
      throw new Error(this.errorText(error, bridge.stderr));
    }
  }

  private async runPrompt(bridge: AgentBridge, task: AgentTask): Promise<void> {
    const sessionId = task.sessionId;
    if (sessionId === null) return;
    try {
      const response = await bridge.connection.prompt({
        sessionId,
        prompt: [{ type: "text", text: composeAgentPrompt(task) }],
      });
      if (this.tasks.get(task.id) !== task || terminalTaskStatus(task)) {
        await this.closeSession(bridge, sessionId);
        return;
      }
      if (response.stopReason === "cancelled") {
        task.status = "cancelled";
      } else if (response.stopReason === "refusal") {
        task.status = "failed";
        task.error = "模型拒绝了此请求";
      } else if (
        response.stopReason === "end_turn" ||
        response.stopReason === "max_tokens" ||
        response.stopReason === "max_turn_requests"
      ) {
        task.status = "completed";
      } else {
        task.status = "failed";
        task.error = `任务以未知原因结束：${String(response.stopReason)}`;
      }
    } catch (error) {
      if (!terminalTaskStatus(task)) {
        task.status = "failed";
        task.error = this.errorText(error, bridgeErrorTail(bridge));
      }
    } finally {
      task.completedAt = now();
      this.emitTask(task);
      await this.closeSession(bridge, sessionId);
    }
  }

  private async handleSessionNotification(params: SessionNotification): Promise<void> {
    const taskId = this.taskBySession.get(params.sessionId);
    if (taskId === undefined) return;
    const task = this.tasks.get(taskId);
    if (task === undefined) return;
    const update = params.update;

    switch (update.sessionUpdate) {
      case "agent_message_chunk": {
        const text = contentText(update);
        if (text !== null) task.answer += text;
        break;
      }
      case "agent_thought_chunk": {
        const text = contentText(update);
        if (text !== null) task.thought += text;
        break;
      }
      case "tool_call": {
        this.upsertToolCall(task, {
          id: update.toolCallId,
          title: update.title,
          name: update.name ?? null,
          kind: update.kind ?? null,
          status: update.status ?? "pending",
          input: detailText(update.rawInput),
          output: detailText(update.rawOutput ?? update.content),
          updatedAt: now(),
        });
        break;
      }
      case "tool_call_update": {
        const existing = task.toolCalls.find((tool) => tool.id === update.toolCallId);
        this.upsertToolCall(task, {
          id: update.toolCallId,
          title: update.title ?? existing?.title ?? "工具调用",
          name: update.name ?? existing?.name ?? null,
          kind: update.kind ?? existing?.kind ?? null,
          status: update.status ?? existing?.status ?? "in_progress",
          input: detailText(update.rawInput) ?? existing?.input ?? null,
          output:
            detailText(update.rawOutput ?? update.content) ?? existing?.output ?? null,
          updatedAt: now(),
        });
        break;
      }
      case "usage_update": {
        task.usage = {
          used: update.used,
          size: update.size,
          cost: update.cost?.amount ?? null,
          currency: update.cost?.currency ?? null,
        };
        break;
      }
      default:
        return;
    }
    this.emitTask(task);
  }

  private async handlePermissionRequest(
    params: RequestPermissionRequest,
  ): Promise<RequestPermissionResponse> {
    const taskId = this.taskBySession.get(params.sessionId);
    if (taskId === undefined || this.cancelledTasks.has(taskId)) {
      return CANCELLED_PERMISSION;
    }
    const task = this.tasks.get(taskId);
    if (task === undefined) return CANCELLED_PERMISSION;

    const permission: AgentPermissionRequest = {
      id: crypto.randomUUID(),
      title: params.toolCall.title ?? "工具需要访问权限",
      toolCallId: params.toolCall.toolCallId,
      options: params.options.map((option) => ({
        id: option.optionId,
        label: option.name,
        kind: option.kind,
      })),
      requestedAt: now(),
      resolvedAt: null,
      resolution: null,
    };
    task.permissions.push(permission);
    task.status = "waiting_approval";
    this.emitTask(task);

    return new Promise<RequestPermissionResponse>((resolvePermission) => {
      const timer = setTimeout(() => {
        this.pendingPermissions.delete(permission.id);
        permission.resolvedAt = now();
        permission.resolution = "等待超时";
        if (task.status === "waiting_approval") task.status = "running";
        this.emitTask(task);
        resolvePermission(CANCELLED_PERMISSION);
      }, PERMISSION_TIMEOUT_MS);
      this.pendingPermissions.set(permission.id, {
        taskId,
        permissionId: permission.id,
        resolve: (response) => {
          if (response.outcome.outcome === "cancelled") {
            permission.resolvedAt ??= now();
            permission.resolution ??= "已取消";
          }
          resolvePermission(response);
        },
        timer,
      });
    });
  }

  private async handleBridgeExit(
    bridge: AgentBridge,
    code: number | null,
    signal: NodeJS.Signals | null,
    error?: Error,
  ): Promise<void> {
    if (this.bridge !== bridge) return;
    this.bridge = null;
    const tail = bridgeErrorTail(bridge);
    const reason =
      error?.message ??
      (bridge.closing
        ? "智能体连接已关闭"
        : `智能体进程意外退出（code=${String(code)}, signal=${String(signal)}）`);
    for (const task of this.tasks.values()) {
      if (!terminalTaskStatus(task)) {
        task.status = "failed";
        task.error = this.errorText(reason, tail);
        task.completedAt = now();
        this.emitTask(task);
      }
    }
    this.resolveTaskPermissions(undefined, "cancelled");
  }

  private upsertToolCall(task: AgentTask, toolCall: AgentToolCall): void {
    const index = task.toolCalls.findIndex((tool) => tool.id === toolCall.id);
    if (index === -1) task.toolCalls.push(toolCall);
    else task.toolCalls[index] = toolCall;
  }

  private resolveTaskPermissions(taskId: string | undefined, resolution: string): void {
    for (const [id, pending] of this.pendingPermissions) {
      if (taskId !== undefined && pending.taskId !== taskId) continue;
      clearTimeout(pending.timer);
      this.pendingPermissions.delete(id);
      const task = this.tasks.get(pending.taskId);
      const permission = task?.permissions.find((item) => item.id === pending.permissionId);
      if (permission !== undefined && permission.resolvedAt === null) {
        permission.resolvedAt = now();
        permission.resolution = resolution;
      }
      pending.resolve(CANCELLED_PERMISSION);
    }
  }

  private async closeSession(bridge: AgentBridge, sessionId: string): Promise<void> {
    this.taskBySession.delete(sessionId);
    await withTimeout(
      bridge.connection.closeSession({ sessionId }),
      8_000,
      "智能体会话关闭",
    ).catch(() => undefined);
  }

  private failTask(task: AgentTask, error: string): void {
    task.status = "failed";
    task.error = error;
    task.completedAt = now();
    this.resolveTaskPermissions(task.id, "会话失败");
    this.emitTask(task);
  }

  private requireTask(taskId: string): AgentTask {
    const task = this.tasks.get(taskId);
    if (task === undefined) throw new Error("任务不存在");
    return task;
  }

  private emitTask(task: AgentTask, status?: AgentTaskStatus): void {
    if (status !== undefined) task.status = status;
    task.updatedAt = now();
    this.tasks.set(task.id, task);
    const event: AgentTaskEvent = {
      sequence: this.sequence++,
      at: task.updatedAt,
      task: cloneTask(task),
    };
    this.emit("task-event", event);
    this.schedulePersist();
  }

  private trimTasks(): void {
    const ordered = [...this.tasks.values()].sort((left, right) =>
      right.createdAt.localeCompare(left.createdAt),
    );
    for (const task of ordered.slice(MAX_TASKS)) {
      if (!terminalTaskStatus(task)) continue;
      this.tasks.delete(task.id);
    }
  }

  private loadTasks(): void {
    try {
      const parsed = JSON.parse(readFileSync(this.storePath, "utf8")) as unknown;
      if (!Array.isArray(parsed)) return;
      for (const candidate of parsed.slice(0, MAX_TASKS)) {
        const parsed = AgentTaskSchema.safeParse(candidate);
        if (!parsed.success) continue;
        const task = parsed.data;
        if (!terminalTaskStatus(task)) {
          task.status = "failed";
          task.error = "应用上次退出时任务未执行完成，可重新发起";
          task.completedAt = now();
          task.updatedAt = task.completedAt;
        }
        this.tasks.set(task.id, task);
      }
      this.persistNow();
    } catch {
      // A missing or malformed local task store starts empty.
    }
  }

  private schedulePersist(): void {
    if (this.persistTimer !== null) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistNow();
    }, 250);
  }

  private persistNow(): void {
    if (this.persistTimer !== null) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    mkdirSync(dirname(this.storePath), { recursive: true, mode: 0o700 });
    const temporary = `${this.storePath}.tmp`;
    writeFileSync(
      temporary,
      `${JSON.stringify(this.listTasks(), null, 2)}\n`,
      { mode: 0o600 },
    );
    renameSync(temporary, this.storePath);
    chmodSync(this.storePath, 0o600);
  }

  private errorText(error: unknown, stderr: string[] = []): string {
    const message = error instanceof Error ? error.message : String(error);
    const tail = stderr.slice(-6).join("\n");
    return redactRuntimeText(
      tail === "" ? message : `${message}\n${tail}`,
    ).slice(0, 4_000);
  }
}

function bridgeErrorTail(bridge: AgentBridge | null): string[] {
  return bridge?.stderr ?? [];
}
