import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Activity,
  ArrowUp,
  BarChart3,
  Bot,
  BriefcaseBusiness,
  Cable,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleDot,
  Clock3,
  Copy,
  Cpu,
  Database,
  FileText,
  Folder,
  FolderOpen,
  Gauge,
  History,
  Home,
  KeyRound,
  Layers3,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Unplug,
  User,
  WandSparkles,
  X,
  Zap,
} from "lucide-react";
import type {
  ActionResult,
  ActivityItem,
  AgentModelSettings,
  AgentPermissionRequest,
  AgentTask,
  AgentTaskEvent,
  AgentTaskMode,
  AgentTaskStatus,
  AgentToolCall,
  ConnectorStatus,
  DashboardSnapshot,
  IsolationCheck,
  RuntimeStatus,
  WorkspaceEntry,
  WorkspaceFilePreview,
  WorkspaceIndex,
} from "@coreagent/contracts";

type ActionKey =
  | "start-runtime"
  | "stop-runtime"
  | "restart-runtime"
  | "refresh-isolation"
  | `start-connector:${string}`
  | `crash-connector:${string}`
  | `restart-connector:${string}`
  | `stop-connector:${string}`;

type PageId =
  | "home"
  | "tasks"
  | "workspace"
  | "skills"
  | "connectors"
  | "runtime";

type TaskMode = AgentTaskMode;

interface WorkbenchTask extends AgentTask {
  title: string;
}

const pageMeta: Record<PageId, { title: string; eyebrow: string }> = {
  home: { title: "工作台", eyebrow: "本地智能工作空间" },
  tasks: { title: "任务", eyebrow: "任务与执行记录" },
  workspace: { title: "工作空间", eyebrow: "文件与上下文" },
  skills: { title: "专家与技能", eyebrow: "能力中心" },
  connectors: { title: "连接器", eyebrow: "外部工具" },
  runtime: { title: "运行状态", eyebrow: "系统诊断" },
};

const primaryNavigation = [
  { id: "home", label: "首页", icon: Home },
  { id: "tasks", label: "任务", icon: ListChecks },
  { id: "workspace", label: "工作空间", icon: FolderOpen },
  { id: "skills", label: "专家与技能", icon: Sparkles },
  { id: "connectors", label: "连接器", icon: Cable },
] as const;

const starterPrompts = [
  {
    icon: FileText,
    label: "整理项目周报",
    prompt: "整理本周项目进展，生成包含风险与下周计划的周报",
  },
  {
    icon: BarChart3,
    label: "分析表格",
    prompt: "分析我提供的数据表，提炼关键指标、异常与可视化建议",
  },
  {
    icon: Sparkles,
    label: "制作演示文稿",
    prompt: "根据项目资料制作一份结构清晰、适合管理层汇报的演示文稿",
  },
  {
    icon: Search,
    label: "调研竞品",
    prompt: "调研三个主要竞品的产品、定价与市场动态，并输出对比简报",
  },
] as const;

const workflows = [
  {
    icon: BriefcaseBusiness,
    title: "项目周报",
    detail: "汇总进展、风险与下周计划",
    tone: "mint",
    prompt: "整理本周项目进展，生成包含风险与下周计划的周报",
  },
  {
    icon: BarChart3,
    title: "数据洞察",
    detail: "分析表格并生成结论与图表",
    tone: "blue",
    prompt: "分析我提供的数据表，提炼关键指标、异常与可视化建议",
  },
  {
    icon: FileText,
    title: "汇报材料",
    detail: "从资料到结构化演示文稿",
    tone: "orange",
    prompt: "根据资料制作一份结构清晰、适合管理层汇报的演示文稿",
  },
  {
    icon: Search,
    title: "竞品调研",
    detail: "检索信息并形成对比简报",
    tone: "violet",
    prompt: "调研目标竞品的产品、定价与市场动态，输出对比简报",
  },
] as const;

const capabilities = [
  {
    icon: FolderOpen,
    title: "文件与目录",
    detail: "读取、整理与生成本地文件",
    tone: "mint",
  },
  {
    icon: BarChart3,
    title: "数据分析",
    detail: "清洗表格、提炼指标与图表",
    tone: "blue",
  },
  {
    icon: FileText,
    title: "文档演示",
    detail: "报告、方案与演示文稿",
    tone: "orange",
  },
  {
    icon: WandSparkles,
    title: "研究检索",
    detail: "网页调研与资料汇总",
    tone: "violet",
  },
] as const;

const defaultModelSettings: AgentModelSettings = {
  provider: "deepseek-official",
  model: "deepseek-v4-flash",
  baseUrl: null,
  apiKeyConfigured: false,
};

const runtimeLabels: Record<RuntimeStatus["state"], string> = {
  idle: "待机",
  starting: "启动中",
  running: "运行中",
  stopping: "停止中",
  stopped: "已停止",
  error: "异常",
};

const connectorLabels: Record<ConnectorStatus["state"], string> = {
  idle: "未连接",
  starting: "连接中",
  running: "已连接",
  restarting: "恢复中",
  cooldown: "熔断",
  stopped: "已停止",
  error: "异常",
};

const taskStatusLabels: Record<AgentTaskStatus, string> = {
  queued: "排队中",
  running: "运行中",
  waiting_approval: "等待授权",
  completed: "已完成",
  failed: "失败",
  cancelled: "已取消",
};

const activeTaskStatuses = new Set<AgentTaskStatus>([
  "queued",
  "running",
  "waiting_approval",
]);

const toolStatusLabels: Record<AgentToolCall["status"], string> = {
  pending: "等待",
  in_progress: "执行中",
  completed: "完成",
  failed: "失败",
};

function toWorkbenchTask(task: AgentTask): WorkbenchTask {
  return {
    ...task,
    title: task.prompt.length > 34 ? `${task.prompt.slice(0, 34)}…` : task.prompt,
  };
}

function isActiveTask(task: WorkbenchTask): boolean {
  return activeTaskStatuses.has(task.status);
}

function taskStatusTone(status: AgentTaskStatus): string {
  if (status === "completed") return "ok";
  if (status === "failed") return "bad";
  if (status === "waiting_approval") return "warn";
  if (status === "cancelled") return "idle";
  return "active";
}

function modelLabel(model: string | null | undefined): string {
  if (model === "deepseek-v4-flash" || model === "deepseek-flash") {
    return "DeepSeek V4 Flash";
  }
  if (model === "deepseek-v4-pro") return "DeepSeek V4 Pro";
  return model?.trim() || "自动模型";
}

function needsModelConfiguration(task: AgentTask): boolean {
  return (
    task.status === "failed" &&
    /no API key|MISSING_CREDENTIAL|DEEPSEEK_API_KEY/i.test(task.error ?? "")
  );
}

function permissionLabel(
  option: AgentPermissionRequest["options"][number],
): string {
  if (option.kind === "allow_once") return "允许一次";
  if (option.kind === "reject_once") return "拒绝";
  if (option.kind === "allow_always") return "允许此工具";
  return "拒绝此工具";
}

function formatTaskTime(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function formatDuration(value: number | null): string {
  if (value === null) return "--";
  const seconds = Math.floor(value / 1000);
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} 分 ${seconds % 60} 秒`;
}

function formatBytes(value: number): string {
  if (value < 1_024) return `${value} B`;
  if (value < 1_024 * 1_024) return `${(value / 1_024).toFixed(1)} KB`;
  if (value < 1_024 * 1_024 * 1_024) {
    return `${(value / (1_024 * 1_024)).toFixed(1)} MB`;
  }
  return `${(value / (1_024 * 1_024 * 1_024)).toFixed(1)} GB`;
}

function formatTime(value: string | null, withDate = false): string {
  if (value === null) return "--";
  return new Intl.DateTimeFormat("zh-CN", {
    ...(withDate ? { month: "2-digit", day: "2-digit" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function stateTone(state: string): "ok" | "warn" | "bad" | "idle" | "active" {
  if (state === "running") return "ok";
  if (state === "starting" || state === "restarting" || state === "stopping") {
    return "active";
  }
  if (state === "cooldown" || state === "error") return "bad";
  if (state === "idle") return "idle";
  return "warn";
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span className="brand-mark-block" />
      <span className="brand-mark-ring" />
    </span>
  );
}

function StatusPill({ state, label }: { state: string; label: string }) {
  return (
    <span className={`status-pill ${stateTone(state)}`}>
      <span className="status-dot" />
      {label}
    </span>
  );
}

function IconButton({
  children,
  onClick,
  disabled,
  busy,
  variant = "quiet",
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: "primary" | "quiet" | "danger";
  title: string;
}) {
  return (
    <button
      aria-label={title}
      className={`icon-button ${variant}`}
      disabled={disabled || busy}
      onClick={onClick}
      title={title}
      type="button"
    >
      {busy ? <LoaderCircle className="spin" size={15} /> : children}
    </button>
  );
}

function Metric({
  label,
  value,
  detail,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone?: "neutral" | "good" | "warn";
}) {
  return (
    <article className={`metric ${tone}`}>
      <span className="metric-icon">{icon}</span>
      <div>
        <span className="metric-label">{label}</span>
        <strong className="metric-value">{value}</strong>
        <span className="metric-detail">{detail}</span>
      </div>
    </article>
  );
}

function RuntimeRow({
  index,
  label,
  value,
  state,
  mono = false,
}: {
  index: string;
  label: string;
  value: string;
  state: "ok" | "pending" | "bad";
  mono?: boolean;
}) {
  return (
    <div className="runtime-row">
      <span className="runtime-index">{index}</span>
      <span className={`runtime-signal ${state}`} />
      <span className="runtime-label">{label}</span>
      <span className={`runtime-value ${mono ? "mono" : ""}`} title={value}>
        {value}
      </span>
    </div>
  );
}

function CheckRow({ check }: { check: IsolationCheck }) {
  return (
    <div className={`check-row ${check.state}`}>
      <span className="check-mark">
        {check.state === "pass" ? (
          <Check size={13} strokeWidth={3} />
        ) : check.state === "fail" ? (
          <CircleAlert size={14} />
        ) : (
          <CircleDot size={14} />
        )}
      </span>
      <div>
        <span className="check-label">{check.label}</span>
        <span className="check-detail">{check.detail}</span>
      </div>
    </div>
  );
}

function ActivityRow({ item }: { item: ActivityItem }) {
  return (
    <div className={`activity-row ${item.tone}`}>
      <span className="activity-time mono">{formatTime(item.at)}</span>
      <span className="activity-pin" />
      <div>
        <span className="activity-title">{item.title}</span>
        <span className="activity-detail">{item.detail}</span>
      </div>
    </div>
  );
}

function TaskToolTrace({ tools }: { tools: AgentToolCall[] }) {
  if (tools.length === 0) return null;
  return (
    <section className="task-trace" aria-label="工具调用">
      <div className="task-trace-heading">
        <span>执行记录</span>
        <small className="mono">{tools.length.toString().padStart(2, "0")}</small>
      </div>
      <div className="task-trace-list">
        {tools.map((tool) => (
          <details className={`task-tool ${tool.status}`} key={tool.id}>
            <summary>
              <span className="task-tool-mark">
                {tool.status === "completed" ? (
                  <Check size={12} strokeWidth={3} />
                ) : tool.status === "failed" ? (
                  <CircleAlert size={13} />
                ) : (
                  <LoaderCircle className="spin" size={12} />
                )}
              </span>
              <span className="task-tool-copy">
                <strong>{tool.title}</strong>
                <small>
                  {tool.name ?? tool.kind ?? "工具"} · {toolStatusLabels[tool.status]}
                </small>
              </span>
              <ChevronRight size={13} />
            </summary>
            {tool.input || tool.output ? (
              <div className="task-tool-detail mono">
                {tool.input ? (
                  <span>
                    <small>输入</small>
                    <pre>{tool.input}</pre>
                  </span>
                ) : null}
                {tool.output ? (
                  <span>
                    <small>输出</small>
                    <pre>{tool.output}</pre>
                  </span>
                ) : null}
              </div>
            ) : null}
          </details>
        ))}
      </div>
    </section>
  );
}

function TaskPermissionCard({
  permission,
  busy,
  onRespond,
}: {
  permission: AgentPermissionRequest;
  busy: boolean;
  onRespond: (permissionId: string, optionId: string) => void;
}) {
  const options = permission.options.filter(
    (option) => option.kind === "allow_once" || option.kind === "reject_once",
  );
  const visibleOptions = options.length > 0 ? options : permission.options;
  return (
    <section className="permission-request-card">
      <span className="permission-request-icon">
        <ShieldCheck size={18} />
      </span>
      <div className="permission-request-copy">
        <small>需要你的确认</small>
        <strong>{permission.title}</strong>
        <p>智能体准备调用本地工具。只有你选择后，操作才会继续。</p>
        <div className="permission-request-options">
          {visibleOptions.map((option) => {
            const reject = option.kind.startsWith("reject");
            return (
              <button
                className={reject ? "reject" : "allow"}
                disabled={busy}
                key={option.id}
                onClick={() => onRespond(permission.id, option.id)}
                type="button"
              >
                {busy ? (
                  <LoaderCircle className="spin" size={13} />
                ) : reject ? (
                  <Square size={12} fill="currentColor" />
                ) : (
                  <Check size={13} strokeWidth={3} />
                )}
                {permissionLabel(option)}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ModelSettingsDialog({
  settings,
  saving,
  onClose,
  onSave,
}: {
  settings: AgentModelSettings;
  saving: boolean;
  onClose: () => void;
  onSave: (apiKey: string, baseUrl: string) => void;
}) {
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl ?? "");
  const canSave =
    apiKey.trim() !== "" ||
    settings.apiKeyConfigured ||
    baseUrl.trim() !== (settings.baseUrl ?? "");

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-label="模型设置"
        aria-modal="true"
        className="model-settings-dialog"
        role="dialog"
      >
        <header className="model-settings-heading">
          <span className="model-settings-icon">
            <Cpu size={19} />
          </span>
          <span>
            <small>智能体连接</small>
            <h2>模型设置</h2>
          </span>
          <button
            aria-label="关闭模型设置"
            className="model-settings-close"
            onClick={onClose}
            type="button"
          >
            <X size={16} />
          </button>
        </header>

        <div className="model-identity-card">
          <span className="model-identity-mark">
            <Bot size={18} />
          </span>
          <span>
            <strong>{modelLabel(settings.model)}</strong>
            <small>DeepSeek 官方 · ACP 本地会话</small>
          </span>
          <span
            className={`model-config-state ${
              settings.apiKeyConfigured ? "ok" : "warn"
            }`}
          >
            {settings.apiKeyConfigured ? "已配置" : "待配置"}
          </span>
        </div>

        <form
          className="model-settings-form"
          onSubmit={(event) => {
            event.preventDefault();
            onSave(apiKey.trim(), baseUrl.trim());
          }}
        >
          <label>
            <span>API Key</span>
            <span className="secret-input">
              <KeyRound size={14} />
              <input
                autoFocus={!settings.apiKeyConfigured}
                autoComplete="off"
                onChange={(event) => setApiKey(event.target.value)}
                placeholder={
                  settings.apiKeyConfigured
                    ? "已保存，留空保持不变"
                    : "sk-..."
                }
                spellCheck={false}
                type="password"
                value={apiKey}
              />
            </span>
            <small>
              密钥写入本机 CoreAgent Home，不会进入任务记录或运行日志。
            </small>
          </label>

          <label>
            <span>API 地址</span>
            <span className="secret-input">
              <Radio size={14} />
              <input
                onChange={(event) => setBaseUrl(event.target.value)}
                placeholder="https://api.deepseek.com/anthropic"
                spellCheck={false}
                type="url"
                value={baseUrl}
              />
            </span>
            <small>
              留空使用 DeepSeek 官方地址，也可以填写本地兼容网关。
            </small>
          </label>

          <div className="model-security-note">
            <ShieldCheck size={15} />
            <span>
              渲染进程只读取“是否已配置”，API Key 不会通过 IPC 返回。
            </span>
          </div>

          <footer className="model-settings-actions">
            <button className="secondary-action" onClick={onClose} type="button">
              取消
            </button>
            <button
              className="primary-action"
              disabled={saving || !canSave}
              type="submit"
            >
              {saving ? (
                <LoaderCircle className="spin" size={14} />
              ) : (
                <Check size={14} />
              )}
              保存设置
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function ConnectorRow({
  connector,
  runAction,
  busyAction,
}: {
  connector: ConnectorStatus;
  runAction: (key: ActionKey) => void;
  busyAction: ActionKey | null;
}) {
  const connected = connector.state === "running";
  return (
    <div className="connector-row">
      <div className="connector-identity">
        <span className="connector-symbol">
          <Cable size={17} />
        </span>
        <span>
          <strong>{connector.name}</strong>
          <small className="mono">{connector.id}</small>
        </span>
      </div>
      <StatusPill state={connector.state} label={connectorLabels[connector.state]} />
      <span className="connector-stat">
        <small>进程</small>
        <strong className="mono">{connector.pid ?? "--"}</strong>
      </span>
      <span className="connector-stat">
        <small>工具</small>
        <strong className="mono">
          {connector.tools.length.toString().padStart(2, "0")}
        </strong>
      </span>
      <span className="connector-stat">
        <small>连续失败</small>
        <strong className="mono">{connector.consecutiveFailures}/3</strong>
      </span>
      <span className="connector-actions">
        {connected ? (
          <>
            <IconButton
              title="模拟连接中断"
              variant="danger"
              busy={busyAction === `crash-connector:${connector.id}`}
              disabled={busyAction !== null}
              onClick={() => runAction(`crash-connector:${connector.id}`)}
            >
              <Zap size={15} />
            </IconButton>
            <IconButton
              title="停止连接器"
              busy={busyAction === `stop-connector:${connector.id}`}
              disabled={busyAction !== null}
              onClick={() => runAction(`stop-connector:${connector.id}`)}
            >
              <Unplug size={15} />
            </IconButton>
          </>
        ) : (
          <>
            <IconButton
              title="启动连接器"
              variant="primary"
              busy={busyAction === `start-connector:${connector.id}`}
              disabled={busyAction !== null}
              onClick={() => runAction(`start-connector:${connector.id}`)}
            >
              <Play size={15} />
            </IconButton>
            <IconButton
              title="重启连接器"
              busy={busyAction === `restart-connector:${connector.id}`}
              disabled={busyAction !== null}
              onClick={() => runAction(`restart-connector:${connector.id}`)}
            >
              <RotateCcw size={15} />
            </IconButton>
          </>
        )}
      </span>
    </div>
  );
}

function WorkspaceRail({
  path,
  connectorCount,
  taskCount,
  agentBusy,
}: {
  path: string;
  connectorCount: number;
  taskCount: number;
  agentBusy: boolean;
}) {
  return (
    <aside className="workbench-rail">
      <section className="rail-section workspace-summary">
        <div className="rail-heading">
          <span>当前工作空间</span>
          <button className="text-icon-button" title="工作空间设置" type="button">
            <Settings2 size={15} />
          </button>
        </div>
        <div className="workspace-folder">
          <span className="workspace-folder-icon">
            <Folder size={18} />
          </span>
          <span>
            <strong>默认空间</strong>
            <small className="mono" title={path}>
              {path}
            </small>
          </span>
        </div>
        <div className="workspace-facts">
          <span>
            <small>任务</small>
            <strong>{taskCount.toString().padStart(2, "0")}</strong>
          </span>
          <span>
            <small>连接器</small>
            <strong>{connectorCount.toString().padStart(2, "0")}</strong>
          </span>
        </div>
      </section>

      <section className="rail-section">
        <div className="rail-heading">
          <span>可用能力</span>
          <span className="rail-note">本地</span>
        </div>
        <div className="capability-list">
          {capabilities.map((item) => {
            const Icon = item.icon;
            return (
              <div className="capability-row" key={item.title}>
                <span className={`capability-icon ${item.tone}`}>
                  <Icon size={15} />
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className={`rail-engine-card ${agentBusy ? "online" : ""}`}>
        <span className="engine-orb">
          <Bot size={19} />
        </span>
        <span>
          <strong>{agentBusy ? "智能体正在工作" : "智能体按需启动"}</strong>
          <small>{agentBusy ? "本地执行 · 数据留在本机" : "创建任务时自动连接"}</small>
        </span>
        <span className="engine-live" />
      </section>
    </aside>
  );
}

function WorkbenchPage({
  draft,
  mode,
  tasks,
  workspacePath,
  connectorCount,
  agentBusy,
  modelSettings,
  composerRef,
  onDraftChange,
  onModeChange,
  onSubmit,
  onOpenModelSettings,
  onOpenPage,
  onOpenTask,
  onUsePrompt,
}: {
  draft: string;
  mode: TaskMode;
  tasks: WorkbenchTask[];
  workspacePath: string;
  connectorCount: number;
  agentBusy: boolean;
  modelSettings: AgentModelSettings | null;
  composerRef: React.RefObject<HTMLTextAreaElement | null>;
  onDraftChange: (value: string) => void;
  onModeChange: (mode: TaskMode) => void;
  onSubmit: () => void;
  onOpenModelSettings: () => void;
  onOpenPage: (page: PageId) => void;
  onOpenTask: (id: string) => void;
  onUsePrompt: (prompt: string) => void;
}) {
  return (
    <div className="workbench-page" data-testid="workbench-home">
      <div className="workbench-layout">
        <div className="workbench-main">
          <section className="welcome-block">
            <span className="welcome-kicker">
              <span className="welcome-spark">
                <Sparkles size={13} />
              </span>
              本地智能工作台
            </span>
            <h1>今天想完成什么？</h1>
            <p>描述目标，选择合适的模式，让智能体规划并执行任务。</p>
          </section>

          <div className="mode-switch" role="tablist" aria-label="任务模式">
            {(["执行", "计划", "问答"] as const).map((item) => (
              <button
                key={item}
                className={mode === item ? "active" : ""}
                onClick={() => onModeChange(item)}
                role="tab"
                aria-selected={mode === item}
                type="button"
              >
                {item === "执行" ? <Zap size={15} /> : null}
                {item === "计划" ? <ListChecks size={15} /> : null}
                {item === "问答" ? <MessageSquare size={15} /> : null}
                {item}
              </button>
            ))}
          </div>

          <section className="composer-shell">
            <div className="prompt-suggestions">
              {starterPrompts.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={() => onUsePrompt(item.prompt)}
                    type="button"
                  >
                    <Icon size={14} />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <form
              className="task-composer"
              onSubmit={(event) => {
                event.preventDefault();
                onSubmit();
              }}
            >
              <textarea
                ref={composerRef}
                aria-label="任务描述"
                value={draft}
                onChange={(event) => onDraftChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    onSubmit();
                  }
                }}
                placeholder="描述你想完成的任务，例如：整理本月销售数据并生成分析报告"
                rows={4}
              />

              <div className="composer-toolbar">
                <div className="composer-tools">
                  <button
                    className="round-tool"
                    title="打开工作空间"
                    onClick={() => onOpenPage("workspace")}
                    type="button"
                  >
                    <Plus size={18} />
                  </button>
                  <button
                    className="chip-tool"
                    onClick={() => onOpenPage("workspace")}
                    type="button"
                  >
                    <Paperclip size={14} />
                    文件
                  </button>
                  <button
                    className="chip-tool"
                    onClick={() => onOpenPage("skills")}
                    type="button"
                  >
                    <WandSparkles size={14} />
                    技能
                  </button>
                </div>
                <div className="composer-submit">
                  <button
                    className={`selector-tool ${
                      modelSettings?.apiKeyConfigured ? "configured" : ""
                    }`}
                    onClick={onOpenModelSettings}
                    type="button"
                  >
                    <Sparkles size={13} />
                    <span>{modelLabel(modelSettings?.model)}</span>
                    <i className="model-ready-dot" />
                    <ChevronDown size={13} />
                  </button>
                  <button
                    aria-label="开始任务"
                    className="send-button"
                    disabled={draft.trim() === ""}
                    title="开始任务"
                    type="submit"
                  >
                    <ArrowUp size={19} strokeWidth={2.4} />
                  </button>
                </div>
              </div>

              <div className="composer-context">
                <button onClick={() => onOpenPage("workspace")} type="button">
                  <FolderOpen size={14} />
                  默认空间
                  <ChevronDown size={12} />
                </button>
                <button type="button">
                  <ShieldCheck size={14} />
                  默认权限
                  <ChevronDown size={12} />
                </button>
                <span className="composer-mode-label">{mode}模式</span>
              </div>
            </form>
          </section>

          <section className="workbench-section">
            <div className="section-heading">
              <span>
                <small>常用工作流</small>
                <h2>从一个场景开始</h2>
              </span>
              <button
                className="text-link"
                onClick={() => onOpenPage("skills")}
                type="button"
              >
                查看全部
                <ChevronRight size={13} />
              </button>
            </div>
            <div className="workflow-grid">
              {workflows.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    className="workflow-card"
                    key={item.title}
                    onClick={() => onUsePrompt(item.prompt)}
                    type="button"
                  >
                    <span className={`workflow-icon ${item.tone}`}>
                      <Icon size={18} />
                    </span>
                    <span className="workflow-copy">
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </span>
                    <ChevronRight size={15} className="workflow-arrow" />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="workbench-section recent-section">
            <div className="section-heading">
              <span>
                <small>最近</small>
                <h2>继续工作</h2>
              </span>
              {tasks.length > 0 ? (
                <button
                  className="text-link"
                  onClick={() => onOpenPage("tasks")}
                  type="button"
                >
                  全部任务
                  <ChevronRight size={13} />
                </button>
              ) : null}
            </div>
            {tasks.length === 0 ? (
              <div className="recent-empty">
                <History size={18} />
                <span>新建的任务会出现在这里</span>
              </div>
            ) : (
              <div className="recent-task-list">
                {tasks.slice(0, 3).map((task) => (
                  <button
                    key={task.id}
                    className="recent-task-row"
                    onClick={() => onOpenTask(task.id)}
                    type="button"
                  >
                    <span className="recent-task-icon">
                      <MessageSquare size={16} />
                    </span>
                    <span className="recent-task-copy">
                      <strong>{task.title}</strong>
                      <small>
                        {task.mode}模式 · {formatTaskTime(task.createdAt)}
                      </small>
                    </span>
                    <span
                      className={`task-status ${taskStatusTone(task.status)}`}
                    >
                      {taskStatusLabels[task.status]}
                    </span>
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <WorkspaceRail
          path={workspacePath}
          connectorCount={connectorCount}
          taskCount={tasks.length}
          agentBusy={agentBusy}
        />
      </div>
    </div>
  );
}

function TasksPage({
  tasks,
  activeTaskId,
  busyTaskId,
  onSelectTask,
  onNewTask,
  onCancelTask,
  onConfigureModel,
  onRespondPermission,
  onRetryTask,
}: {
  tasks: WorkbenchTask[];
  activeTaskId: string | null;
  busyTaskId: string | null;
  onSelectTask: (id: string) => void;
  onNewTask: () => void;
  onCancelTask: (id: string) => void;
  onConfigureModel: () => void;
  onRespondPermission: (
    taskId: string,
    permissionId: string,
    optionId: string,
  ) => void;
  onRetryTask: (task: WorkbenchTask) => void;
}) {
  const activeTask =
    tasks.find((task) => task.id === activeTaskId) ?? tasks[0] ?? null;
  const active = activeTask !== null && isActiveTask(activeTask);
  const unresolvedPermission =
    activeTask && active
      ? (activeTask.permissions.find(
          (permission) => permission.resolvedAt === null,
        ) ?? null)
      : null;
  const taskBusy = activeTask !== null && busyTaskId === activeTask.id;

  return (
    <div className="standard-page" data-testid="tasks-page">
      <div className="page-title-row">
        <span>
          <small className="page-kicker">任务中心</small>
          <h1>所有任务</h1>
          <p>任务、工作空间与执行记录集中在这里。</p>
        </span>
        <button className="primary-action" onClick={onNewTask} type="button">
          <Plus size={16} />
          新建任务
        </button>
      </div>

      <div className="tasks-layout">
        <section className="task-index">
          <div className="index-heading">
            <span>全部任务</span>
            <span>{tasks.length.toString().padStart(2, "0")}</span>
          </div>
          {tasks.length === 0 ? (
            <div className="large-empty-state">
              <MessageSquare size={24} />
              <strong>还没有任务</strong>
              <span>从一个具体目标开始。</span>
              <button onClick={onNewTask} type="button">
                创建第一个任务
              </button>
            </div>
          ) : (
            <div className="task-index-list">
              {tasks.map((task) => (
                <button
                  key={task.id}
                  className={activeTask?.id === task.id ? "active" : ""}
                  onClick={() => onSelectTask(task.id)}
                  type="button"
                >
                  <span
                    className={`task-list-mark ${taskStatusTone(task.status)}`}
                  />
                  <span>
                    <strong>{task.title}</strong>
                    <small>
                      {taskStatusLabels[task.status]} · {formatTaskTime(task.createdAt)}
                    </small>
                  </span>
                  <ChevronRight size={14} />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="task-detail">
          {activeTask === null ? (
            <div className="task-detail-empty">
              <Sparkles size={27} />
              <h2>等待新任务</h2>
              <p>创建任务后，可以在这里查看执行过程与产物。</p>
            </div>
          ) : (
            <>
              <div className="task-detail-heading">
                <span>
                  <span
                    className={`task-status ${taskStatusTone(activeTask.status)}`}
                  >
                    {taskStatusLabels[activeTask.status]}
                  </span>
                  <h2>{activeTask.title}</h2>
                  <p>
                    {activeTask.mode}模式 · {formatTaskTime(activeTask.createdAt)}
                  </p>
                </span>
                <span className="task-detail-actions">
                  {needsModelConfiguration(activeTask) ? (
                    <button
                      className="task-action-button model"
                      onClick={onConfigureModel}
                      type="button"
                    >
                      <KeyRound size={13} />
                      配置模型
                    </button>
                  ) : null}
                  {active ? (
                    <button
                      className="task-action-button cancel"
                      disabled={taskBusy}
                      onClick={() => onCancelTask(activeTask.id)}
                      type="button"
                    >
                      {taskBusy ? (
                        <LoaderCircle className="spin" size={14} />
                      ) : (
                        <Square size={12} fill="currentColor" />
                      )}
                      取消
                    </button>
                  ) : activeTask.status === "failed" ||
                    activeTask.status === "cancelled" ? (
                    <button
                      className="task-action-button retry"
                      disabled={taskBusy}
                      onClick={() => onRetryTask(activeTask)}
                      type="button"
                    >
                      {taskBusy ? (
                        <LoaderCircle className="spin" size={14} />
                      ) : (
                        <RotateCcw size={14} />
                      )}
                      重试
                    </button>
                  ) : (
                    <button
                      className="text-icon-button"
                      title="更多操作"
                      type="button"
                    >
                      <MoreHorizontal size={18} />
                    </button>
                  )}
                </span>
              </div>
              <div className="conversation">
                <div className="message-row user">
                  <span className="message-avatar">
                    <User size={15} />
                  </span>
                  <span className="message-body">
                    <small>你</small>
                    <p>{activeTask.prompt}</p>
                  </span>
                </div>
                <div className="message-row agent">
                  <span className="message-avatar">
                    <Bot size={15} />
                  </span>
                  <span className="message-body">
                    <small>
                      CoreAgent
                      <span className={`agent-inline-state ${taskStatusTone(activeTask.status)}`}>
                        {taskStatusLabels[activeTask.status]}
                      </span>
                    </small>
                    {activeTask.answer ? (
                      <p className="agent-answer">{activeTask.answer}</p>
                    ) : active ? (
                      <p className="agent-working">
                        <LoaderCircle className="spin" size={13} />
                        {activeTask.status === "queued"
                          ? "正在建立本地智能体会话"
                          : activeTask.status === "waiting_approval"
                            ? "等待你确认工具权限"
                            : "正在理解任务并规划执行步骤"}
                      </p>
                    ) : activeTask.status === "failed" ? (
                      <p className="agent-failed">任务未完成，请查看错误信息后重试。</p>
                    ) : activeTask.status === "cancelled" ? (
                      <p className="agent-failed">任务已停止，未继续调用工具。</p>
                    ) : (
                      <p>任务已完成。</p>
                    )}
                  </span>
                </div>
              </div>
              {activeTask.thought ? (
                <details className="task-thought">
                  <summary>
                    <Sparkles size={13} />
                    查看智能体思考过程
                    <ChevronDown size={13} />
                  </summary>
                  <p>{activeTask.thought}</p>
                </details>
              ) : null}
              <TaskToolTrace tools={activeTask.toolCalls} />
              {unresolvedPermission ? (
                <TaskPermissionCard
                  busy={taskBusy}
                  permission={unresolvedPermission}
                  onRespond={(permissionId, optionId) =>
                    onRespondPermission(activeTask.id, permissionId, optionId)
                  }
                />
              ) : null}
              <div
                className={`task-result-panel ${taskStatusTone(activeTask.status)}`}
              >
                {activeTask.status === "completed" ? (
                  <CheckCircle2 size={18} />
                ) : activeTask.status === "failed" ? (
                  <CircleAlert size={18} />
                ) : activeTask.status === "cancelled" ? (
                  <Square size={15} />
                ) : (
                  <LoaderCircle className="spin" size={17} />
                )}
                <span>
                  <strong>
                    {activeTask.status === "completed"
                      ? "任务结果"
                      : activeTask.status === "failed"
                        ? "执行失败"
                        : activeTask.status === "cancelled"
                          ? "任务已取消"
                          : "正在执行"}
                  </strong>
                  <small>
                    {activeTask.error ??
                      (activeTask.usage
                        ? `上下文 ${activeTask.usage.used.toLocaleString()} / ${activeTask.usage.size.toLocaleString()} tokens`
                        : activeTask.status === "completed"
                          ? "结果已保存到本地任务记录"
                          : "执行过程与工具调用会实时显示")}
                  </small>
                </span>
                <span className="result-state">
                  {taskStatusLabels[activeTask.status]}
                </span>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function WorkspaceFilePreviewDialog({
  entry,
  preview,
  loading,
  onClose,
  onCopyPath,
}: {
  entry: WorkspaceEntry;
  preview: WorkspaceFilePreview | null;
  loading: boolean;
  onClose: () => void;
  onCopyPath: (path: string) => void;
}) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const lineCount =
    preview?.content === null || preview?.content === undefined
      ? null
      : preview.content.split(/\r?\n/).length;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-label="文件预览"
        aria-modal="true"
        className="workspace-preview-dialog"
        role="dialog"
      >
        <header className="workspace-preview-heading">
          <span className="workspace-preview-icon">
            <FileText size={18} />
          </span>
          <span>
            <small>只读文件预览</small>
            <h2>{entry.name}</h2>
          </span>
          <button
            aria-label="关闭文件预览"
            autoFocus
            className="model-settings-close"
            onClick={onClose}
            type="button"
          >
            <X size={16} />
          </button>
        </header>

        <div className="workspace-preview-meta">
          <span className="mono" title={entry.path}>
            {entry.path}
          </span>
          <span>{formatBytes(entry.size)}</span>
          <span>{formatTaskTime(entry.modifiedAt)}</span>
          {entry.extension ? (
            <span className="workspace-preview-extension">
              {entry.extension.toUpperCase()}
            </span>
          ) : null}
        </div>

        <div className="workspace-preview-body">
          {loading ? (
            <div className="workspace-preview-empty">
              <LoaderCircle className="spin" size={22} />
              <strong>正在读取文件</strong>
              <span>预览内容只在当前应用内显示。</span>
            </div>
          ) : preview?.kind === "text" ? (
            <div className="workspace-preview-code">
              <div className="workspace-preview-codebar">
                <span>{lineCount ?? 0} 行</span>
                <span className="mono">{preview.extension ?? "text"}</span>
              </div>
              <pre>{preview.content === "" ? "（空文件）" : preview.content}</pre>
            </div>
          ) : (
            <div className="workspace-preview-empty">
              <FileText size={22} />
              <strong>暂不支持这种文件类型的内嵌预览</strong>
              <span>图片、压缩包和二进制文件不会进入文本预览。</span>
            </div>
          )}
        </div>

        <footer className="workspace-preview-footer">
          <span>
            {preview?.truncated
              ? "文件较大，仅显示前 256 KB。"
              : "预览为只读，不会修改工作区文件。"}
          </span>
          <span className="workspace-preview-actions">
            <button
              className="secondary-action"
              onClick={() => onCopyPath(entry.path)}
              type="button"
            >
              <Copy size={14} />
              复制路径
            </button>
            <button className="primary-action" onClick={onClose} type="button">
              完成
            </button>
          </span>
        </footer>
      </section>
    </div>
  );
}

function WorkspacePage({
  workspacePath,
  tasks,
  index,
  loading,
  onRefresh,
  onPreview,
}: {
  workspacePath: string;
  tasks: WorkbenchTask[];
  index: WorkspaceIndex | null;
  loading: boolean;
  onRefresh: () => void;
  onPreview: (entry: WorkspaceEntry) => void;
}) {
  const topLevelEntries =
    index?.entries.filter((entry) => entry.parent === "") ?? [];
  const recentFiles = index?.recentFiles ?? [];

  return (
    <div className="standard-page" data-testid="workspace-page">
      <div className="page-title-row">
        <span>
          <small className="page-kicker">本地优先</small>
          <h1>工作空间</h1>
          <p>工作区文件只在本机建立索引，智能体读取时仍遵循权限边界。</p>
        </span>
        <button
          className="secondary-action"
          disabled={loading}
          onClick={onRefresh}
          type="button"
        >
          {loading ? (
            <LoaderCircle className="spin" size={16} />
          ) : (
            <RefreshCw size={16} />
          )}
          刷新索引
        </button>
      </div>

      <section className="workspace-hero">
        <span className="workspace-hero-icon">
          <Folder size={30} />
        </span>
        <span>
          <small>默认工作空间</small>
          <h2>我的工作台</h2>
          <p className="mono" title={workspacePath}>
            {workspacePath}
          </p>
        </span>
        <span className="workspace-badge">
          <CheckCircle2 size={14} />
          {index?.truncated ? "索引已截断" : "本地索引"}
        </span>
      </section>

      <div className="workspace-stats">
        <article>
          <Clock3 size={18} />
          <span>任务</span>
          <strong>{tasks.length.toString().padStart(2, "0")}</strong>
        </article>
        <article>
          <FileText size={18} />
          <span>文件</span>
          <strong>
            {index === null ? "--" : index.totalFiles.toString().padStart(2, "0")}
          </strong>
        </article>
        <article>
          <Database size={18} />
          <span>空间占用</span>
          <strong>{index === null ? "--" : formatBytes(index.totalBytes)}</strong>
        </article>
      </div>

      <div className="workspace-columns">
        <section className="workspace-file-panel">
          <div className="section-heading compact">
            <span>
              <small>最近文件</small>
              <h2>最近更新</h2>
            </span>
            <span className="workspace-section-count">
              {(index?.totalFiles ?? 0).toString().padStart(2, "0")}
            </span>
          </div>
          {recentFiles.length === 0 ? (
            <div className="workspace-empty">
              <FileText size={20} />
              <strong>{loading ? "正在读取工作区" : "工作区还没有文件"}</strong>
              <span>智能体生成的文件会显示在这里。</span>
            </div>
          ) : (
            <div className="workspace-file-list">
              {recentFiles.map((entry) => (
                <button
                  className="workspace-file-row"
                  key={entry.path}
                  onClick={() => onPreview(entry)}
                  type="button"
                >
                  <span className="workspace-file-icon">
                    <FileText size={16} />
                  </span>
                  <span className="workspace-file-copy">
                    <strong title={entry.name}>{entry.name}</strong>
                    <small className="mono" title={entry.path}>
                      {entry.parent || "."}
                    </small>
                  </span>
                  <span className="workspace-file-meta">
                    <strong>{formatBytes(entry.size)}</strong>
                    <small>{formatTaskTime(entry.modifiedAt)}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="workspace-structure-panel">
          <div className="section-heading compact">
            <span>
              <small>目录</small>
              <h2>空间结构</h2>
            </span>
            {index?.truncated ? (
              <span className="workspace-section-count">部分</span>
            ) : null}
          </div>
          {topLevelEntries.length === 0 ? (
            <div className="workspace-empty compact">
              <Folder size={20} />
              <strong>暂无目录</strong>
              <span>任务产物与参考资料会按目录整理。</span>
            </div>
          ) : (
            topLevelEntries.slice(0, 8).map((entry) => {
              const childCount =
                entry.kind === "directory"
                  ? index?.entries.filter((child) => child.parent === entry.path)
                      .length ?? 0
                  : 0;
              return (
                <div className={`folder-row ${entry.kind}`} key={entry.path}>
                  {entry.kind === "directory" ? (
                    <Folder size={17} />
                  ) : (
                    <FileText size={17} />
                  )}
                  <span title={entry.path}>{entry.name}</span>
                  <small>
                    {entry.kind === "directory"
                      ? `${childCount} 项`
                      : formatBytes(entry.size)}
                  </small>
                </div>
              );
            })
          )}
          <div className="permission-note">
            <ShieldCheck size={20} />
            <span>
              <strong>默认权限</strong>
              <small>文件索引只读；修改与外部操作仍需确认。</small>
            </span>
          </div>
          <div className="permission-note">
            <LockKeyhole size={20} />
            <span>
              <strong>凭据隔离</strong>
              <small>模型密钥与工作区数据分离保存。</small>
            </span>
          </div>
          {index && index.skippedEntries > 0 ? (
            <div className="workspace-index-note">
              已跳过 {index.skippedEntries} 个符号链接、系统文件或超限目录。
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function SkillsPage() {
  return (
    <div className="standard-page" data-testid="skills-page">
      <div className="page-title-row">
        <span>
          <small className="page-kicker">能力中心</small>
          <h1>专家与技能</h1>
          <p>按任务选择专业能力，组合成完整工作流。</p>
        </span>
        <button className="primary-action" type="button">
          <Plus size={16} />
          导入技能
        </button>
      </div>

      <div className="skill-grid">
        {capabilities.map((item) => {
          const Icon = item.icon;
          return (
            <article className="skill-card" key={item.title}>
              <span className={`skill-card-icon ${item.tone}`}>
                <Icon size={22} />
              </span>
              <small className="skill-card-type">内置能力</small>
              <h2>{item.title}</h2>
              <p>{item.detail}</p>
              <div className="skill-card-footer">
                <span>本地运行</span>
                <button title="更多操作" type="button">
                  <MoreHorizontal size={16} />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="expert-strip">
        <span className="expert-mark">
          <Sparkles size={21} />
        </span>
        <span>
          <small>专家模式</small>
          <h2>让多个角色协同完成复杂任务</h2>
          <p>规划、执行、审阅与交付，由不同专业智能体分工完成。</p>
        </span>
        <button className="secondary-action" type="button">
          浏览专家
          <ChevronRight size={14} />
        </button>
      </section>
    </div>
  );
}

function ConnectorsPage({
  connectors,
  runAction,
  busyAction,
}: {
  connectors: ConnectorStatus[];
  runAction: (key: ActionKey) => void;
  busyAction: ActionKey | null;
}) {
  const connectedCount = connectors.filter((item) => item.state === "running").length;
  const toolCount = connectors.reduce((sum, item) => sum + item.tools.length, 0);

  return (
    <div className="standard-page" data-testid="connectors-page">
      <div className="page-title-row">
        <span>
          <small className="page-kicker">外部应用</small>
          <h1>连接器</h1>
          <p>连接本地服务与业务系统，为智能体扩展工具。</p>
        </span>
        <button className="primary-action" type="button">
          <Plus size={16} />
          添加连接器
        </button>
      </div>

      <section className="connectors-surface">
        <div className="connectors-summary">
          <span>
            <Cable size={21} />
            <span>
              <strong>{connectedCount} 个已连接</strong>
              <small>{toolCount} 个工具可用</small>
            </span>
          </span>
          <span className="local-badge">本地进程隔离</span>
        </div>
        <div className="connector-header">
          <span>连接器</span>
          <span>状态</span>
          <span>进程</span>
          <span>工具</span>
          <span>熔断</span>
          <span>操作</span>
        </div>
        <div className="connector-list">
          {connectors.map((connector) => (
            <ConnectorRow
              key={connector.id}
              connector={connector}
              runAction={runAction}
              busyAction={busyAction}
            />
          ))}
        </div>
        <div className="connector-footnote">
          <Radio size={13} />
          <span>连接器崩溃不会中断智能体。连续失败 3 次后熔断 30 秒。</span>
        </div>
      </section>
    </div>
  );
}

function RuntimePage({
  snapshot,
  runtime,
  isolation,
  connectors,
  busyAction,
  runAction,
  onOpenConnectors,
}: {
  snapshot: DashboardSnapshot;
  runtime: RuntimeStatus;
  isolation: DashboardSnapshot["isolation"];
  connectors: ConnectorStatus[];
  busyAction: ActionKey | null;
  runAction: (key: ActionKey) => void;
  onOpenConnectors: () => void;
}) {
  const running = runtime.state === "running";
  const connectedCount = connectors.filter((item) => item.state === "running").length;
  const toolCount = connectors.reduce((sum, item) => sum + item.tools.length, 0);

  return (
    <div className="standard-page runtime-page" data-testid="runtime-page">
      <div className="page-title-row">
        <span>
          <small className="page-kicker">系统诊断</small>
          <h1>运行状态</h1>
          <p>查看私有运行时、隔离边界与本地服务状态。</p>
        </span>
        <span className="page-actions">
          <IconButton
            title="刷新隔离检查"
            busy={busyAction === "refresh-isolation"}
            disabled={busyAction !== null}
            onClick={() => runAction("refresh-isolation")}
          >
            <RefreshCw size={15} />
          </IconButton>
          <button
            className="secondary-action"
            disabled={busyAction !== null}
            onClick={() => runAction("restart-runtime")}
            type="button"
          >
            {busyAction === "restart-runtime" ? (
              <LoaderCircle className="spin" size={15} />
            ) : (
              <RotateCcw size={15} />
            )}
            重新启动
          </button>
          <button
            className={`primary-action ${running ? "stop" : ""}`}
            disabled={busyAction !== null}
            onClick={() => runAction(running ? "stop-runtime" : "start-runtime")}
            type="button"
          >
            {busyAction === "start-runtime" || busyAction === "stop-runtime" ? (
              <LoaderCircle className="spin" size={16} />
            ) : running ? (
              <Square size={14} fill="currentColor" />
            ) : (
              <Play size={15} fill="currentColor" />
            )}
            {running ? "停止运行时" : "启动运行时"}
          </button>
        </span>
      </div>

      <section className={`runtime-overview ${stateTone(runtime.state)}`}>
        <span className="runtime-state-icon">
          {running ? <Activity size={25} /> : <Cpu size={25} />}
        </span>
        <span className="runtime-state-copy">
          <small>私有智能体运行时</small>
          <strong>{runtimeLabels[runtime.state]}</strong>
          <span>
            {running
              ? "运行在与现有 DeepSeek Harness 隔离的本地环境中。"
              : "控制面已加载，等待启动私有运行时。"}
          </span>
        </span>
        <span className="runtime-meta-grid">
          <span>
            <small>版本</small>
            <strong className="mono">
              {runtime.version ? `DSH ${runtime.version}` : "本地"}
            </strong>
          </span>
          <span>
            <small>配置</small>
            <strong className="mono">coreagent-p0</strong>
          </span>
          <span>
            <small>地址</small>
            <strong className="mono">
              {runtime.port ? `127.0.0.1:${runtime.port}` : "未绑定"}
            </strong>
          </span>
        </span>
      </section>

      <section className="metrics">
        <Metric
          label="私有进程"
          value={runtime.pid ? runtime.pid.toString() : "----"}
          detail={running ? `已运行 ${formatDuration(runtime.uptimeMs)}` : "运行时待机"}
          icon={<Activity size={17} />}
          tone={running ? "good" : "neutral"}
        />
        <Metric
          label="连接器"
          value={`${connectedCount}/${connectors.length}`}
          detail={`${toolCount} 个 MCP 工具可用`}
          icon={<Cable size={17} />}
          tone={connectedCount > 0 ? "good" : "neutral"}
        />
        <Metric
          label="受保护文件"
          value={isolation.protectedFilesChecked.toString().padStart(2, "0")}
          detail={
            isolation.protectedFilesChanged.length
              ? `${isolation.protectedFilesChanged.length} 个文件发生变化`
              : "基线未发生变化"
          }
          icon={<LockKeyhole size={17} />}
          tone={isolation.protectedFilesChanged.length ? "warn" : "good"}
        />
      </section>

      <div className="runtime-grid">
        <article className="panel runtime-panel">
          <div className="panel-heading">
            <span>
              <small>运行时矩阵</small>
              <h2>私有环境</h2>
            </span>
            <StatusPill state={runtime.state} label={runtimeLabels[runtime.state]} />
          </div>

          <div className="runtime-matrix">
            <RuntimeRow
              index="01"
              label="本地启动器"
              value={runtime.launcher ?? "正在解析"}
              state={runtime.launcher ? "ok" : "pending"}
              mono
            />
            <RuntimeRow
              index="02"
              label="CoreAgent Home"
              value={runtime.home}
              state="ok"
              mono
            />
            <RuntimeRow
              index="03"
              label="私有配置"
              value="coreagent-p0 / 本地 Bundle"
              state="ok"
            />
            <RuntimeRow
              index="04"
              label="Bundle 心跳"
              value={
                runtime.bundleLoaded
                  ? `已加载${
                      runtime.heartbeatAgeMs !== null
                        ? ` · ${Math.floor(runtime.heartbeatAgeMs / 1000)} 秒前`
                        : ""
                    }`
                  : "等待中"
              }
              state={
                runtime.bundleLoaded
                  ? "ok"
                  : runtime.state === "error"
                    ? "bad"
                    : "pending"
              }
            />
            <RuntimeRow
              index="05"
              label="本地回环地址"
              value={runtime.port ? `127.0.0.1:${runtime.port}` : "未绑定"}
              state={runtime.port ? "ok" : "pending"}
              mono
            />
            <RuntimeRow
              index="06"
              label="进程心跳"
              value={formatTime(runtime.heartbeatAt)}
              state={runtime.bundleLoaded ? "ok" : "pending"}
              mono
            />
          </div>

          <div className="bundle-strip">
            <span>Bundle 栈</span>
            <div>
              {runtime.bundles.map((bundle, index) => (
                <span
                  key={bundle}
                  className={runtime.bundleLoaded || index < 2 ? "loaded" : ""}
                >
                  <Layers3 size={12} />
                  {bundle}
                </span>
              ))}
            </div>
          </div>
        </article>

        <article className="panel isolation-panel">
          <div className="panel-heading">
            <span>
              <small>隔离边界</small>
              <h2>安全检查</h2>
            </span>
            <StatusPill
              state={isolation.safe ? "running" : "error"}
              label={isolation.safe ? "已隔离" : "需检查"}
            />
          </div>

          <div className="fence-visual">
            <span className="fence-core">
              <ShieldCheck size={29} />
              <small className="mono">CA-HOME</small>
            </span>
            <span className="fence-ring ring-a" />
            <span className="fence-ring ring-b" />
            <span className="fence-tag left">配置</span>
            <span className="fence-tag right">凭据</span>
          </div>

          <div className="checks">
            {isolation.checks.map((check) => (
              <CheckRow key={check.id} check={check} />
            ))}
          </div>

          <div className="fence-footer">
            <span>
              <small>检测到现有 DSH Home</small>
              <strong>{isolation.existingDshHomes.length} 个</strong>
            </span>
            <span>
              <small>已清理环境变量</small>
              <strong>{isolation.environmentKeysRemoved.length} 个</strong>
            </span>
          </div>
        </article>
      </div>

      <div className="lower-grid">
        <article className="panel log-panel">
          <div className="panel-heading">
            <span>
              <small>运行日志</small>
              <h2>最近输出</h2>
            </span>
            <span className="panel-count mono">
              {runtime.logs.length.toString().padStart(2, "0")} 行
            </span>
          </div>
          <div className="log-lines mono">
            {(runtime.logs.length
              ? runtime.logs.slice(-7)
              : ["[待机] 运行时尚未启动"]
            ).map((line, index) => (
              <div key={`${index}-${line}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>{line}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="panel activity-panel">
          <div className="panel-heading">
            <span>
              <small>事件流</small>
              <h2>运行事件</h2>
            </span>
            <span className="stream-state">
              <span />
              实时
            </span>
          </div>
          <div className="activity-list">
            {snapshot.activity.map((item) => (
              <ActivityRow key={item.id} item={item} />
            ))}
          </div>
        </article>
      </div>

      <section className="runtime-connectors-strip">
        <span>
          <Cable size={18} />
          <span>
            <strong>连接器服务</strong>
            <small>{connectedCount} 个运行中 · {toolCount} 个工具可用</small>
          </span>
        </span>
        <button className="text-link" onClick={onOpenConnectors} type="button">
          管理连接器
          <ChevronRight size={14} />
        </button>
      </section>

      <footer className="runtime-footer">
        <span>
          <span className="statusbar-dot" />
          控制面在线
        </span>
        <span>
          <Database size={12} />
          本地私有存储
        </span>
        <span>{formatTime(snapshot.generatedAt, true)}</span>
      </footer>
    </div>
  );
}

export function App() {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [busyAction, setBusyAction] = useState<ActionKey | null>(null);
  const [notice, setNotice] = useState<{
    tone: "ok" | "bad";
    text: string;
  } | null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [activePage, setActivePage] = useState<PageId>("home");
  const [tasks, setTasks] = useState<WorkbenchTask[]>([]);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<TaskMode>("执行");
  const [modelSettings, setModelSettings] =
    useState<AgentModelSettings>(defaultModelSettings);
  const [modelSettingsOpen, setModelSettingsOpen] = useState(false);
  const [modelSettingsBusy, setModelSettingsBusy] = useState(false);
  const [workspaceIndex, setWorkspaceIndex] = useState<WorkspaceIndex | null>(null);
  const [workspaceIndexBusy, setWorkspaceIndexBusy] = useState(false);
  const [workspacePreview, setWorkspacePreview] = useState<{
    entry: WorkspaceEntry;
    data: WorkspaceFilePreview | null;
  } | null>(null);
  const [workspacePreviewBusy, setWorkspacePreviewBusy] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const refresh = useCallback(async () => {
    if (!window.coreagent) return;
    try {
      setSnapshot(await window.coreagent.getSnapshot());
    } catch (error) {
      setNotice({
        tone: "bad",
        text: error instanceof Error ? error.message : String(error),
      });
    }
  }, []);

  const mergeAgentTasks = useCallback((incoming: AgentTask[]) => {
    setTasks((current) => {
      const byId = new Map(current.map((task) => [task.id, task]));
      for (const task of incoming) {
        const next = toWorkbenchTask(task);
        const existing = byId.get(next.id);
        if (existing === undefined || existing.updatedAt <= next.updatedAt) {
          byId.set(next.id, next);
        }
      }
      return [...byId.values()]
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .slice(0, 40);
    });
  }, []);

  const loadAgentTasks = useCallback(async () => {
    if (!window.coreagent) return;
    try {
      mergeAgentTasks(await window.coreagent.getAgentTasks());
    } catch (error) {
      setNotice({
        tone: "bad",
        text: error instanceof Error ? error.message : String(error),
      });
    }
  }, [mergeAgentTasks]);

  const loadModelSettings = useCallback(async () => {
    if (!window.coreagent) return;
    try {
      setModelSettings(await window.coreagent.getAgentModelSettings());
    } catch (error) {
      setNotice({
        tone: "bad",
        text: error instanceof Error ? error.message : String(error),
      });
    }
  }, []);

  const loadWorkspaceIndex = useCallback(async (showBusy = true) => {
    if (!window.coreagent) return;
    if (showBusy) setWorkspaceIndexBusy(true);
    try {
      setWorkspaceIndex(await window.coreagent.getWorkspaceIndex());
    } catch (error) {
      setNotice({
        tone: "bad",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      if (showBusy) setWorkspaceIndexBusy(false);
    }
  }, []);

  const openWorkspacePreview = useCallback(async (entry: WorkspaceEntry) => {
    const bridge = window.coreagent;
    if (!bridge) return;
    setWorkspacePreview({ entry, data: null });
    setWorkspacePreviewBusy(true);
    try {
      const data = await bridge.getWorkspaceFilePreview(entry.path);
      setWorkspacePreview((current) =>
        current?.entry.path === entry.path ? { entry, data } : current,
      );
    } catch (error) {
      setWorkspacePreview(null);
      setNotice({
        tone: "bad",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setWorkspacePreviewBusy(false);
    }
  }, []);

  const copyWorkspacePath = useCallback(async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setNotice({ tone: "ok", text: "相对路径已复制" });
    } catch {
      setNotice({ tone: "bad", text: "无法访问系统剪贴板" });
    }
  }, []);

  useEffect(() => {
    void refresh();
    void loadAgentTasks();
    void loadModelSettings();
    void loadWorkspaceIndex(false);
    const unsubscribe = window.coreagent?.onAgentEvent((event: AgentTaskEvent) => {
      mergeAgentTasks([event.task]);
      if (!activeTaskStatuses.has(event.task.status)) {
        void loadWorkspaceIndex(false);
      }
    });
    const refreshTimer = window.setInterval(() => void refresh(), 1_500);
    const clockTimer = window.setInterval(() => setClock(new Date()), 1_000);
    return () => {
      unsubscribe?.();
      window.clearInterval(refreshTimer);
      window.clearInterval(clockTimer);
    };
  }, [
    loadAgentTasks,
    loadModelSettings,
    loadWorkspaceIndex,
    mergeAgentTasks,
    refresh,
  ]);

  useEffect(() => {
    if (notice === null) return;
    const timer = window.setTimeout(() => setNotice(null), 4_500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const applyResult = useCallback((result: ActionResult) => {
    setSnapshot(result.snapshot);
    setNotice({ tone: result.ok ? "ok" : "bad", text: result.message });
  }, []);

  const runAction = useCallback(
    async (key: ActionKey) => {
      const bridge = window.coreagent;
      if (!bridge) {
        setNotice({ tone: "bad", text: "桌面服务未连接，请从应用启动" });
        return;
      }
      setBusyAction(key);
      try {
        let result: ActionResult;
        if (key === "start-runtime") result = await bridge.startRuntime();
        else if (key === "stop-runtime") result = await bridge.stopRuntime();
        else if (key === "restart-runtime") result = await bridge.restartRuntime();
        else if (key === "refresh-isolation") result = await bridge.refreshIsolation();
        else {
          const [action, id] = key.split(":") as [string, string];
          if (action === "start-connector") result = await bridge.startConnector(id);
          else if (action === "crash-connector") result = await bridge.crashConnector(id);
          else if (action === "restart-connector") result = await bridge.restartConnector(id);
          else result = await bridge.stopConnector(id);
        }
        applyResult(result);
      } catch (error) {
        setNotice({
          tone: "bad",
          text: error instanceof Error ? error.message : String(error),
        });
        await refresh();
      } finally {
        setBusyAction(null);
      }
    },
    [applyResult, refresh],
  );

  const runtime = snapshot?.runtime;
  const isolation = snapshot?.isolation;
  const connectors = snapshot?.connectors ?? [];
  const runtimeRunning = runtime?.state === "running";
  const agentBusy = tasks.some(isActiveTask);
  const workspacePath = runtime
    ? `${runtime.home.replace(/[\\/]$/, "")}/workspace`
    : "正在读取";

  const focusComposer = useCallback(() => {
    window.requestAnimationFrame(() => composerRef.current?.focus());
  }, []);

  const openPage = useCallback((page: PageId) => {
    setActivePage(page);
  }, []);

  const openTask = useCallback((id: string) => {
    setActiveTaskId(id);
    setActivePage("tasks");
  }, []);

  const startNewTask = useCallback(() => {
    setActivePage("home");
    focusComposer();
  }, [focusComposer]);

  const launchAgentTask = useCallback(
    async (task: WorkbenchTask) => {
      const bridge = window.coreagent;
      if (!bridge) {
        setNotice({ tone: "bad", text: "桌面服务未连接，请从应用启动" });
        return;
      }
      mergeAgentTasks([task]);
      setActiveTaskId(task.id);
      setActivePage("tasks");
      setBusyTaskId(task.id);
      try {
        const started = await bridge.startAgentTask({
          id: task.id,
          prompt: task.prompt,
          mode: task.mode,
          workspace: task.workspace,
        });
        mergeAgentTasks([started]);
        setNotice(
          started.status === "failed"
            ? { tone: "bad", text: started.error ?? "任务启动失败" }
            : { tone: "ok", text: "任务已开始执行" },
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        mergeAgentTasks([
          {
            ...task,
            status: "failed",
            error: message,
            updatedAt: new Date().toISOString(),
            completedAt: new Date().toISOString(),
          },
        ]);
        setNotice({ tone: "bad", text: message });
      } finally {
        setBusyTaskId(null);
      }
    },
    [mergeAgentTasks],
  );

  const createTask = useCallback(() => {
    const prompt = draft.trim();
    if (prompt === "") {
      setNotice({ tone: "bad", text: "请先描述任务" });
      focusComposer();
      return;
    }
    if (!modelSettings.apiKeyConfigured) {
      setNotice({ tone: "bad", text: "请先配置模型 API Key" });
      setModelSettingsOpen(true);
      return;
    }
    const createdAt = new Date().toISOString();
    const task = toWorkbenchTask({
      id: crypto.randomUUID(),
      sessionId: null,
      prompt,
      mode,
      workspace: workspacePath,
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
    });
    setDraft("");
    void launchAgentTask(task);
  }, [
    draft,
    focusComposer,
    launchAgentTask,
    mode,
    modelSettings.apiKeyConfigured,
    workspacePath,
  ]);

  const cancelTask = useCallback(
    async (taskId: string) => {
      const bridge = window.coreagent;
      if (!bridge) return;
      setBusyTaskId(taskId);
      try {
        const task = await bridge.cancelAgentTask(taskId);
        mergeAgentTasks([task]);
        setNotice({ tone: "ok", text: "任务已取消" });
      } catch (error) {
        setNotice({
          tone: "bad",
          text: error instanceof Error ? error.message : String(error),
        });
      } finally {
        setBusyTaskId(null);
      }
    },
    [mergeAgentTasks],
  );

  const respondPermission = useCallback(
    async (taskId: string, permissionId: string, optionId: string) => {
      const bridge = window.coreagent;
      if (!bridge) return;
      setBusyTaskId(taskId);
      try {
        const task = await bridge.respondAgentPermission(
          taskId,
          permissionId,
          optionId,
        );
        mergeAgentTasks([task]);
      } catch (error) {
        setNotice({
          tone: "bad",
          text: error instanceof Error ? error.message : String(error),
        });
      } finally {
        setBusyTaskId(null);
      }
    },
    [mergeAgentTasks],
  );

  const saveModelSettings = useCallback(
    async (apiKey: string, baseUrl: string) => {
      const bridge = window.coreagent;
      if (!bridge) return;
      setModelSettingsBusy(true);
      try {
        const settings = await bridge.saveAgentModelSettings({
          apiKey: apiKey === "" ? null : apiKey,
          baseUrl: baseUrl === "" ? null : baseUrl,
        });
        setModelSettings(settings);
        setModelSettingsOpen(false);
        setNotice({
          tone: "ok",
          text: settings.apiKeyConfigured ? "模型设置已保存" : "模型设置已更新",
        });
      } catch (error) {
        setNotice({
          tone: "bad",
          text: error instanceof Error ? error.message : String(error),
        });
      } finally {
        setModelSettingsBusy(false);
      }
    },
    [],
  );

  const retryTask = useCallback(
    (source: WorkbenchTask) => {
      const createdAt = new Date().toISOString();
      const task = toWorkbenchTask({
        ...source,
        id: crypto.randomUUID(),
        sessionId: null,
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
      });
      void launchAgentTask(task);
    },
    [launchAgentTask],
  );

  const usePrompt = useCallback(
    (prompt: string) => {
      setDraft(prompt);
      setActivePage("home");
      focusComposer();
    },
    [focusComposer],
  );

  if (snapshot === null || runtime === undefined || isolation === undefined) {
    return (
      <main className="boot-screen" data-testid="app-loading">
        <div className="boot-card">
          <span className="boot-brand">
            <BrandMark />
            <strong>CoreAgent</strong>
          </span>
          <span className="boot-loader">
            <span />
          </span>
          <p>正在准备本地工作台</p>
          <button onClick={() => void refresh()} type="button">
            重新加载
          </button>
          {notice ? <small>{notice.text}</small> : null}
        </div>
      </main>
    );
  }

  const currentMeta = pageMeta[activePage];

  return (
    <div className="app-shell" data-testid="app-ready">
      <aside className="sidebar">
        <div className="sidebar-drag-zone" data-window-drag="" />
        <button
          className="brand"
          onClick={() => openPage("home")}
          type="button"
        >
          <BrandMark />
          <span>
            <strong>CoreAgent</strong>
            <small>本地智能工作台</small>
          </span>
        </button>

        <button className="new-task-button" onClick={startNewTask} type="button">
          <span>
            <Plus size={17} />
          </span>
          新建任务
        </button>

        <nav className="nav" aria-label="主导航">
          {primaryNavigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={activePage === item.id ? "active" : ""}
                data-page={item.id}
                onClick={() => openPage(item.id)}
                type="button"
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.id === "tasks" && tasks.length > 0 ? (
                  <small>{tasks.length}</small>
                ) : null}
                {item.id === "connectors" && connectors.length > 0 ? (
                  <small>{connectors.length}</small>
                ) : null}
              </button>
            );
          })}
        </nav>

        <section className="sidebar-recent">
          <div className="sidebar-section-heading">
            <span>最近任务</span>
            {tasks.length > 0 ? (
              <button onClick={() => openPage("tasks")} type="button">
                全部
              </button>
            ) : null}
          </div>
          {tasks.length === 0 ? (
            <p>新任务会显示在这里</p>
          ) : (
            <div className="sidebar-task-list">
              {tasks.slice(0, 4).map((task) => (
                <button
                  key={task.id}
                  className={activeTaskId === task.id ? "active" : ""}
                  onClick={() => openTask(task.id)}
                  type="button"
                >
                  <MessageSquare size={14} />
                  <span>{task.title}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="sidebar-bottom">
          <button
            className={`runtime-summary ${runtimeRunning ? "online" : ""}`}
            data-page="runtime"
            onClick={() => openPage("runtime")}
            type="button"
          >
            <span className="runtime-summary-icon">
              <Gauge size={16} />
            </span>
            <span>
              <strong>{runtimeLabels[runtime.state]}</strong>
              <small>运行状态</small>
            </span>
            <span className="runtime-summary-dot" />
          </button>
          <div className="sidebar-user">
            <span className="user-avatar">
              <User size={15} />
            </span>
            <span>
              <strong>本地用户</strong>
              <small className="mono">v{snapshot.appVersion}</small>
            </span>
            <button
              onClick={() => setModelSettingsOpen(true)}
              title="模型设置"
              type="button"
            >
              <Settings2 size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar" data-window-drag="">
          <div className="breadcrumb">
            <span>{currentMeta.eyebrow}</span>
            <ChevronRight size={12} />
            <strong>{currentMeta.title}</strong>
          </div>
          <div className="topbar-actions">
            <button
              className="topbar-runtime"
              onClick={() => openPage("runtime")}
              type="button"
            >
              <span className={runtimeRunning ? "online" : ""} />
              {runtimeLabels[runtime.state]}
            </button>
            <span className="topbar-clock mono">
              {clock.toLocaleTimeString("zh-CN", { hour12: false })}
            </span>
            {activePage !== "home" ? (
              <button className="topbar-new-task" onClick={startNewTask} type="button">
                <Plus size={15} />
                新建任务
              </button>
            ) : null}
          </div>
        </header>

        <div className="page-scroller">
          {activePage === "home" ? (
            <WorkbenchPage
              composerRef={composerRef}
              connectorCount={connectors.length}
              draft={draft}
              mode={mode}
              onDraftChange={setDraft}
              onModeChange={setMode}
              onOpenModelSettings={() => setModelSettingsOpen(true)}
              onOpenPage={openPage}
              onOpenTask={openTask}
              onSubmit={createTask}
              onUsePrompt={usePrompt}
              agentBusy={agentBusy}
              modelSettings={modelSettings}
              tasks={tasks}
              workspacePath={workspacePath}
            />
          ) : null}
          {activePage === "tasks" ? (
            <TasksPage
              activeTaskId={activeTaskId}
              busyTaskId={busyTaskId}
              onCancelTask={(taskId) => void cancelTask(taskId)}
              onConfigureModel={() => setModelSettingsOpen(true)}
              onNewTask={startNewTask}
              onRespondPermission={(taskId, permissionId, optionId) =>
                void respondPermission(taskId, permissionId, optionId)
              }
              onRetryTask={retryTask}
              onSelectTask={setActiveTaskId}
              tasks={tasks}
            />
          ) : null}
          {activePage === "workspace" ? (
            <WorkspacePage
              index={workspaceIndex}
              loading={workspaceIndexBusy}
              onPreview={(entry) => void openWorkspacePreview(entry)}
              onRefresh={() => void loadWorkspaceIndex()}
              tasks={tasks}
              workspacePath={workspacePath}
            />
          ) : null}
          {activePage === "skills" ? <SkillsPage /> : null}
          {activePage === "connectors" ? (
            <ConnectorsPage
              busyAction={busyAction}
              connectors={connectors}
              runAction={runAction}
            />
          ) : null}
          {activePage === "runtime" ? (
            <RuntimePage
              busyAction={busyAction}
              connectors={connectors}
              isolation={isolation}
              onOpenConnectors={() => openPage("connectors")}
              runAction={runAction}
              runtime={runtime}
              snapshot={snapshot}
            />
          ) : null}
        </div>
      </main>

      {modelSettingsOpen && modelSettings ? (
        <ModelSettingsDialog
          onClose={() => setModelSettingsOpen(false)}
          onSave={(apiKey, baseUrl) =>
            void saveModelSettings(apiKey, baseUrl)
          }
          saving={modelSettingsBusy}
          settings={modelSettings}
        />
      ) : null}

      {workspacePreview ? (
        <WorkspaceFilePreviewDialog
          entry={workspacePreview.entry}
          loading={workspacePreviewBusy}
          onClose={() => setWorkspacePreview(null)}
          onCopyPath={(path) => void copyWorkspacePath(path)}
          preview={workspacePreview.data}
        />
      ) : null}

      {notice ? (
        <div className={`toast ${notice.tone}`}>
          {notice.tone === "ok" ? (
            <Check size={15} />
          ) : (
            <CircleAlert size={15} />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}
    </div>
  );
}
