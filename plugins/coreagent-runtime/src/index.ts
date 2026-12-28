import {
  appendFileSync,
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  watch,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { installOAuthMetadataCompatibility } from "./oauth-metadata-compat.js";
import {
  ExpertPersonaRemote,
  ExpertPersonaRuntime,
  type PersonaAgent,
} from "./expert-persona.js";

export const name = "coreagent-runtime-spine";
export const inject = [
  "workspaceRegistry",
  "tools",
  "skills",
  "loader",
  "agentPresets",
  "mcpManager",
  "agents",
  "typert",
  "pluginManager",
];

// Official DSH connectors ship in lockstep with the harness; keep this aligned
// with the bundle's engines.dsh and the runtime-supervisor baseline.
const OFFICIAL_CONNECTOR_BASELINE = "0.3.0-rc.4";

/**
 * The upstream connector catalogue can resolve an official connector to its
 * `0.0.0-stage` registry placeholder, whose package.json declares no dsh.bundle,
 * so `inspect` and `installBundle` refuse it ("declares no dsh.bundle"). The
 * real baseline release ships a proper bundle. Rewrite only that staging spec
 * to the baseline before either upstream preflight runs. The typert remote
 * dispatcher resolves methods with Reflect.get on the service instance, so
 * own-property wrappers intercept every client call without touching the
 * pinned DSH packages.
 */
type PluginManagerMethod = (...args: unknown[]) => unknown;
interface OfficialConnectorPluginManager {
  inspect?: PluginManagerMethod;
  installBundle?: PluginManagerMethod;
  __coreagentConnectorSpecPatched?: boolean;
}

export function patchOfficialConnectorInstall(ctx: CordisContext): void {
  const normalizeSpec = (spec: unknown): unknown => {
    if (typeof spec !== "string") return spec;
    const match = /^(@deepseek-ai\/dsh-[a-z0-9-]+)@(.+)$/u.exec(spec.trim());
    if (match && match[2] && match[2].replace(/^[\^~]/u, "") === "0.0.0-stage") {
      return `${match[1]}@${OFFICIAL_CONNECTOR_BASELINE}`;
    }
    return spec;
  };
  const tryPatch = (): boolean => {
    const manager = ctx.get?.("pluginManager") as
      | OfficialConnectorPluginManager
      | undefined;
    if (!manager || typeof manager.installBundle !== "function") return false;
    if (manager.__coreagentConnectorSpecPatched) return true;
    const wrap = (method: "inspect" | "installBundle"): void => {
      const original = manager[method];
      if (typeof original !== "function") return;
      const bound = original.bind(manager) as PluginManagerMethod;
      manager[method] = (...args: unknown[]) => {
        if (args.length > 0) args[0] = normalizeSpec(args[0]);
        return bound(...args);
      };
    };
    wrap("inspect");
    wrap("installBundle");
    manager.__coreagentConnectorSpecPatched = true;
    return true;
  };
  if (tryPatch()) return;
  // The plugin-manager service may register slightly after this bundle applies;
  // the typert dispatcher resolves methods dynamically, so a deferred wrapper
  // still intercepts every later install call.
  let attempts = 0;
  const timer = setInterval(() => {
    attempts += 1;
    if (tryPatch() || attempts >= 40) clearInterval(timer);
  }, 250);
  ctx.effect?.(() => () => clearInterval(timer));
}

export interface Config {
  heartbeatIntervalMs?: number;
}

const CORDIS_ROOT = Symbol.for("cordis.root");

interface WorkspaceRegistry {
  create(path: string, title?: string): Promise<unknown>;
  resolveByPath(path: string): Promise<unknown | undefined>;
}

interface CordisContext {
  logger?: (error: unknown) => void;
  on?(
    event: "mcp-manager/status" | "agent/created",
    listener: (payload?: { agent?: PersonaAgent }) => unknown,
  ): () => void;
  accessor?(
    name: string,
    options: {
      get(this: unknown, receiver: unknown, error: Error): unknown;
    },
  ): unknown;
  effect(callback: () => () => void): unknown;
  get?(name: string): unknown;
  workspaceRegistry: WorkspaceRegistry;
  loader: {
    entries(): Iterable<{
      disabled?: boolean;
      options: {
        name?: string;
        config?: Record<string, unknown>;
      };
    }>;
  };
  agentPresets: {
    register(definition: {
      id: string;
      name?: string;
      description?: string;
      order?: number;
      plugins: readonly unknown[];
    }): Promise<() => Promise<void>>;
    /** Registry roster; an array of rows, not a `{presets}` wrapper. */
    list?(): Promise<
      Array<{ id: string; broken?: string; name?: string; order?: number }>
    >;
  };
  mcpManager: {
    register(
      name: string,
      entry: {
        transport: "stdio" | "streamable-http";
        command?: string;
        args?: string[];
        env?: Record<string, string>;
        cwd?: string;
        url?: string;
        headers?: Record<string, string>;
        expandTemplates?: boolean;
        startupTimeoutMs?: number;
        toolLoading?: "eager" | "on-demand";
        reconnect?: Record<string, unknown>;
        oauth?: {
          credentialKey: string;
          clientId?: string;
          scope?: string;
          requestTimeoutMs?: number;
          authorizationTimeoutMs?: number;
        };
      },
    ): () => void;
    startAuthorization?(name: string): Promise<{
      id: string;
      phase: string;
      authorizationUrl?: string;
      lastError?: string;
    }>;
    cancelAuthorization?(name: string, id: string): Promise<void>;
    list?(): Array<{
      name: string;
      configured: boolean;
      status: {
        state: string;
        reason?: string;
        lastError?: string;
        toolCount?: number;
      };
      authorization?: {
        phase: string;
        authorizationUrl?: string;
        lastError?: string;
      };
    }>;
  };
  tools: {
    register(definition: unknown): () => void;
  };
  skills: {
    register(skill: {
      name: string;
      description: string;
      whenToUse?: string;
      content: string;
      source: string;
      metadata?: Record<string, unknown>;
      invocation?: {
        modelInvocable: boolean;
        userInvocable: boolean;
      };
    }): () => void;
  };
}

interface InstalledExpertRecord {
  id: string;
  name: string;
  profession?: string;
  description?: string;
  promptFile?: string;
  presetId: string;
}

interface InstalledConnectorRecord {
  id: string;
  name: string;
  serverName: string;
  transport: "stdio" | "streamable-http";
  url?: string | null;
  command?: string | null;
  args?: string[] | null;
  headers?: Record<string, string> | null;
  enabled?: boolean;
  authMode?: string;
  oauthCredentialKey?: string | null;
  /** Ephemeral marker set by the desktop Host for a freshly added connector. */
  authorizeOnActivate?: boolean;
  credentialRef?: string | null;
  credentialHeaders?: Record<string, string> | null;
  /** Changes when the Host updates stored credentials in place. */
  credentialVersion?: number;
}

interface InstalledConnectorState {
  record: InstalledConnectorRecord;
  credentialVersion: number | undefined;
}

interface ConnectorAuthorizationAttempt {
  phase: string | null;
  startError: string | null;
  lastError: string | null;
  authorizationUrl: string | null;
}

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKILL_ICONS = [
  "document",
  "data",
  "presentation",
  "research",
  "engineering",
  "plugins",
  "clock",
  "message",
  "skills",
  "sparkles",
] as const;
const SKILL_COLORS = [
  "blue",
  "green",
  "amber",
  "violet",
  "slate",
  "cyan",
  "rose",
] as const;

// DSH sends every eagerly registered MCP tool to each model request. Keep one
// on-demand loader per connector so large connector catalogs stay below
// provider tool-count limits such as Azure OpenAI's 128-tool cap.
const CONNECTOR_TOOL_LOADING = "on-demand" as const;

const SKILLS_CREATE_GUIDE = `# 创建技能

当用户要求创建、整理或固化一个可复用技能时，先补齐以下信息：

1. 技能名称：kebab-case，例如 weekly-report。
2. 用途说明：一句话说明要解决什么问题。
3. 适用场景：模型或用户在什么条件下应使用它。
4. 执行指令：输入、步骤、输出结构、质量要求和缺失信息处理。
5. 调用方式：是否允许模型自动调用、是否允许用户通过斜杠命令调用。
6. 图标与颜色：根据技能主题从支持值中选择，不要使用随机值。

信息足够后调用 \`skills_create\`。该工具只会在 CoreAgent 隔离的
\`DSH_HOME/skills/<name>/SKILL.md\` 中创建标准 DSH 技能，不会执行脚本，也不会
覆盖同名技能。创建成功后，告诉用户可通过 \`/<name>\` 调用。

如果用户没有明确要求覆盖，遇到同名错误时不要尝试删除或修改现有技能，应让用户
选择新的名称或先审查现有技能。`;

function yamlString(value: string): string {
  return JSON.stringify(value);
}

function ensureSkillRoot(home: string): string {
  const root = join(home, "skills");
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const stat = lstatSync(root);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new Error("DSH 用户技能目录不是安全目录");
  }
  chmodSync(root, 0o700);
  return realpathSync(root);
}

function renderSkillFile(input: {
  name: string;
  description: string;
  whenToUse?: string;
  instructions: string;
  modelInvocable: boolean;
  userInvocable: boolean;
  icon: string;
  color: string;
}): string {
  return [
    "---",
    `name: ${yamlString(input.name)}`,
    `description: ${yamlString(input.description)}`,
    input.whenToUse ? `whenToUse: ${yamlString(input.whenToUse)}` : null,
    "metadata:",
    `  icon: ${yamlString(input.icon)}`,
    `  color: ${yamlString(input.color)}`,
    input.modelInvocable ? null : "disable-model-invocation: true",
    input.userInvocable ? null : "user-invocable: false",
    "---",
    "",
    input.instructions.trim(),
    "",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

export function createSkillDirectory(
  home: string,
  input: {
    name: string;
    description: string;
    whenToUse?: string;
    instructions: string;
    modelInvocable?: boolean;
    userInvocable?: boolean;
    icon?: string;
    color?: string;
  },
): string {
  const nameValue = input.name.trim();
  const description = input.description.trim();
  const instructions = input.instructions.trim();
  const whenToUse = input.whenToUse?.trim();
  const modelInvocable = input.modelInvocable !== false;
  const userInvocable = input.userInvocable !== false;
  const icon = input.icon ?? "skills";
  const color = input.color ?? "blue";

  if (!SKILL_NAME.test(nameValue)) {
    throw new Error("技能名称必须使用 kebab-case，例如 weekly-report");
  }
  if (description === "" || description.length > 2_000) {
    throw new Error("技能用途说明必须为 1 到 2000 个字符");
  }
  if (instructions === "" || instructions.length > 50_000) {
    throw new Error("技能指令必须为 1 到 50000 个字符");
  }
  if (whenToUse !== undefined && whenToUse.length > 4_000) {
    throw new Error("技能适用场景不能超过 4000 个字符");
  }
  if (!modelInvocable && !userInvocable) {
    throw new Error("技能至少需要允许模型或用户调用");
  }
  if (!SKILL_ICONS.includes(icon as (typeof SKILL_ICONS)[number])) {
    throw new Error(`不支持的技能图标：${icon}`);
  }
  if (!SKILL_COLORS.includes(color as (typeof SKILL_COLORS)[number])) {
    throw new Error(`不支持的技能颜色：${color}`);
  }

  const root = ensureSkillRoot(home);
  const destination = resolve(root, nameValue);
  if (basename(destination) !== nameValue || !destination.startsWith(`${root}${sep}`)) {
    throw new Error("技能路径不安全");
  }
  try {
    lstatSync(destination);
    throw new Error(`技能 ${nameValue} 已存在，请使用新的名称`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }

  const temporary = mkdtempSync(join(root, ".coreagent-skill-"));
  try {
    writeFileSync(
      join(temporary, "SKILL.md"),
      renderSkillFile({
        name: nameValue,
        description,
        ...(whenToUse === undefined || whenToUse === "" ? {} : { whenToUse }),
        instructions,
        modelInvocable,
        userInvocable,
        icon,
        color,
      }),
      { mode: 0o600 },
    );
    chmodSync(temporary, 0o700);
    renameSync(temporary, destination);
    return destination;
  } catch (error) {
    rmSync(temporary, { recursive: true, force: true });
    throw error;
  }
}

export function registerSkillCreator(ctx: CordisContext, home: string): void {
  // Publish the built-in guide as a user skill as well. Session catalogs are
  // resolved inside each preset's scope, so a host-only runtime skill is not
  // guaranteed to appear on the Skills page for every conversation.
  try {
    const root = ensureSkillRoot(home);
    const destination = join(root, "skills-create");
    if (!existsSync(destination)) {
      const temporary = mkdtempSync(join(root, ".coreagent-skill-"));
      try {
        writeFileSync(
          join(temporary, "SKILL.md"),
          renderSkillFile({
            name: "skills-create",
            description: "通过对话收集需求并创建可复用的 DSH 技能。",
            whenToUse:
              "用户要求创建、固化或整理一项可重复使用的技能、工作流或指令模板时使用。",
            instructions: SKILLS_CREATE_GUIDE,
            modelInvocable: true,
            userInvocable: true,
            icon: "sparkles",
            color: "violet",
          }),
          { mode: 0o600 },
        );
        chmodSync(temporary, 0o700);
        renameSync(temporary, destination);
      } catch (error) {
        rmSync(temporary, { recursive: true, force: true });
        throw error;
      }
    }
  } catch (error) {
    try {
      appendFileSync(
        join(home, "coreagent", "expert-restore.log"),
        `${new Date().toISOString()} skills-create-file: ${
          error instanceof Error ? error.stack ?? error.message : String(error)
        }\n`,
        { mode: 0o600 },
      );
    } catch {
      // Diagnostics must never block startup.
    }
  }

  ctx.effect(() => {
    try {
      return ctx.skills.register({
        name: "skills-create",
        description: "通过对话收集需求并创建可复用的 DSH 技能。",
        whenToUse:
          "用户要求创建、固化或整理一项可重复使用的技能、工作流或指令模板时使用。",
        content: SKILLS_CREATE_GUIDE,
        source: "runtime",
        metadata: {
          icon: "sparkles",
          color: "violet",
        },
        invocation: {
          modelInvocable: true,
          userInvocable: true,
        },
      });
    } catch (error) {
      // A failure here must be visible; silently dropping the built-in skill
      // leaves the Skills page broken with no diagnosable cause.
      try {
        appendFileSync(
          join(home, "coreagent", "expert-restore.log"),
          `${new Date().toISOString()} skills-create: ${
            error instanceof Error ? error.stack ?? error.message : String(error)
          }\n`,
          { mode: 0o600 },
        );
      } catch {
        // Diagnostics must never block startup.
      }
      return () => {};
    }
  });

  ctx.effect(() =>
    ctx.tools.register(
      defineTool({
        name: "skills_create",
        description:
          "Create a reusable DSH skill after the user has supplied enough detail. " +
          "The skill is written to the isolated CoreAgent DSH_HOME and never executes code.",
        timeoutMs: 10_000,
        parameters: {
          name: {
            type: "string",
            required: true,
            description: "Kebab-case skill identifier.",
          },
          description: {
            type: "string",
            required: true,
            description: "Short Chinese description of the skill.",
          },
          whenToUse: {
            type: "string",
            description: "When the model or user should invoke this skill.",
          },
          instructions: {
            type: "string",
            required: true,
            description:
              "Complete Markdown instructions including inputs, workflow, output and quality checks.",
          },
          modelInvocable: {
            type: "boolean",
            description: "Whether the model may invoke it automatically. Defaults to true.",
          },
          userInvocable: {
            type: "boolean",
            description: "Whether the user may invoke it with a slash command. Defaults to true.",
          },
          icon: {
            type: "string",
            enum: SKILL_ICONS,
            description: "Visual icon category for CoreAgent.",
          },
          color: {
            type: "string",
            enum: SKILL_COLORS,
            description: "Visual accent color for CoreAgent.",
          },
        },
        output: {
          schema: {
            type: "object",
            properties: {
              name: { type: "string" },
              path: { type: "string" },
            },
            additionalProperties: false,
          },
          render: (_args, value) => [
            {
              type: "text",
              text: `已创建技能 ${value.name}：${value.path}`,
            },
          ],
        },
        async execute(args) {
          const path = createSkillDirectory(home, args);
          return { name: args.name.trim(), path };
        },
      }),
    ),
  );
}

/**
 * DSH 0.2.3 replaced the legacy `ctx.root` property with a Symbol API.
 * Keep a read-only alias for community bundles that still target the old
 * contract; it exposes no service, credential, or elevated permission.
 */
export function installLegacyRootAccessor(ctx: CordisContext): void {
  if (typeof ctx.accessor !== "function") return;
  try {
    ctx.accessor("root", {
      get() {
        return (this as Record<symbol, unknown>)[CORDIS_ROOT] ?? this;
      },
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('property "root" is already declared')
    ) {
      return;
    }
    throw error;
  }
}

function writeHeartbeat(path: string): void {
  writeFileSync(
    path,
    `${JSON.stringify(
      {
        bundle: "@coreagent/runtime-bundle",
        pid: process.pid,
        createdAt: new Date().toISOString(),
        version: "0.0.4-rc.1",
      },
      null,
      2,
    )}\n`,
    { mode: 0o600 },
  );
  chmodSync(path, 0o600);
}

/**
 * Invoke a manager method through its original service object when Cordis's
 * context-tracking proxy loses the receiver. The proxy exposes the raw target
 * under `Symbol.for("cordis.original")`; we only unwrap after the proxied call
 * fails with the characteristic "reading 'authorizationFor'" TypeError.
 */
async function callManagerAuthorization<T>(
  manager: {
    startAuthorization?(name: string): Promise<T>;
  },
  method: "startAuthorization",
  args: [string],
): Promise<T> {
  const call = manager[method];
  if (typeof call !== "function") {
    throw new Error("当前 Runtime 不支持 MCP OAuth 授权");
  }
  try {
    return await call.apply(manager, args);
  } catch (error) {
    const original = (manager as unknown as Record<symbol, unknown>)[
      Symbol.for("cordis.original")
    ];
    const unbound =
      error instanceof TypeError &&
      /reading 'authorizationFor'|reading "authorizationFor"/.test(
        error.message,
      );
    if (!unbound || original === undefined || original === manager) {
      throw error;
    }
    const raw = original as { startAuthorization?: (name: string) => Promise<T> };
    if (typeof raw.startAuthorization !== "function") throw error;
    return raw.startAuthorization(...args);
  }
}

/**
 * Mirror the manager's live connection states into CoreAgent Home so the
 * desktop Host can show real connector health without a second transport.
 */
function writeConnectorStatus(
  ctx: CordisContext,
  path: string,
  authorizationAttempts?: Map<string, ConnectorAuthorizationAttempt>,
): void {
  const servers =
    typeof ctx.mcpManager.list === "function" ? ctx.mcpManager.list() : [];
  const connectors: Record<
    string,
    {
      state: string;
      error: string | null;
      tools: number;
      authorizationPhase: string | null;
      authorizationUrl: string | null;
      authorizationError: string | null;
    }
  > = {};
  for (const server of servers) {
    const status = server.status ?? { state: "disabled" };
    const authorization = server.authorization ?? null;
    const localAttempt = authorizationAttempts?.get(server.name);
    if (localAttempt !== undefined && authorization !== undefined && authorization !== null) {
      localAttempt.phase = authorization.phase;
      localAttempt.lastError = authorization.lastError ?? null;
      if (
        typeof authorization.authorizationUrl === "string" &&
        authorization.authorizationUrl !== ""
      ) {
        localAttempt.authorizationUrl = authorization.authorizationUrl;
      }
    }
    const authorizationFailure =
      localAttempt?.lastError ?? localAttempt?.startError ?? null;
    const rawError =
      typeof status.lastError === "string"
        ? status.lastError
        : typeof status.reason === "string"
          ? status.reason
          : authorizationFailure ?? null;
    // A waiting-browser attempt is actionable authorization, not a closed
    // connection. Preserve the real phase and avoid surfacing the generic
    // "requires authorization: missing" text as an unrecoverable failure.
    const effectivePhase = authorization?.phase ?? localAttempt?.phase ?? null;
    const authorizationPending =
      status.state !== "ready" &&
      (authorization?.phase === "starting" ||
        authorization?.phase === "waiting-browser" ||
        authorization?.phase === "exchanging" ||
        authorization?.phase === "committing" ||
        (authorization === null &&
          (localAttempt?.phase === "starting" ||
            localAttempt?.phase === "waiting-browser" ||
            localAttempt?.phase === "exchanging" ||
            localAttempt?.phase === "committing")));
    const error =
      authorizationPending && /authorization|401/i.test(rawError ?? "")
        ? null
        : rawError;
    const authorizationFailed =
      authorization === null &&
      localAttempt !== undefined &&
      (localAttempt.phase === "failed" || localAttempt.startError !== null);
    connectors[server.name] = {
      state: authorizationFailed
        ? "failed"
        : authorizationPending
          ? "waiting-authorization"
          : status.state,
      error: error === "" ? null : error,
      tools: typeof status.toolCount === "number" ? status.toolCount : 0,
      authorizationPhase: effectivePhase,
      authorizationUrl:
        typeof authorization?.authorizationUrl === "string"
          ? authorization.authorizationUrl
          : localAttempt?.authorizationUrl ?? null,
      authorizationError:
        typeof authorization?.lastError === "string"
          ? authorization.lastError
          : localAttempt?.lastError ??
            localAttempt?.startError ??
            null,
    };
  }
  const temporary = `${path}.tmp-${process.pid}`;
  writeFileSync(
    temporary,
    `${JSON.stringify(
      {
        updatedAt: new Date().toISOString(),
        pid: process.pid,
        // Lets the desktop Host tell "Runtime is driving OAuth" apart from
        // "this Runtime has no native MCP OAuth", so it only falls back to the
        // vendored armory client when the Host genuinely cannot authorize.
        oauthSupported: typeof ctx.mcpManager.startAuthorization === "function",
        connectors,
      },
      null,
      2,
    )}\n`,
    { mode: 0o600 },
  );
  chmodSync(temporary, 0o600);
  renameSync(temporary, path);
  chmodSync(path, 0o600);
}

function readJsonArray<T>(path: string, key: string): T[] {
  try {
    const value = JSON.parse(readFileSync(path, "utf8")) as Record<
      string,
      unknown
    >;
    return Array.isArray(value[key]) ? (value[key] as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Clear the one-shot authorization marker once the manager has published an
 * attempt. Markers written by the Host make installs register and authorize
 * without restarting the whole Runtime. Historical entries never auto-open a
 * browser on startup.
 */
function consumeAuthorizationMarkers(
  path: string,
  view: (name: string) => { authorization?: { phase?: string } } | undefined,
): void {
  let value: { connectors?: InstalledConnectorRecord[] };
  try {
    value = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return;
  }
  if (!Array.isArray(value.connectors)) return;
  let changed = false;
  const connectors = value.connectors.map((row) => {
    if (
      row.authorizeOnActivate !== true ||
      typeof row.serverName !== "string" ||
      view(row.serverName)?.authorization === undefined
    ) {
      return row;
    }
    changed = true;
    const { authorizeOnActivate: _marker, ...rest } = row;
    return rest;
  });
  if (!changed) return;
  const temporary = `${path}.tmp-${process.pid}`;
  writeFileSync(temporary, `${JSON.stringify({ ...value, connectors }, null, 2)}\n`, {
    mode: 0o600,
  });
  chmodSync(temporary, 0o600);
  renameSync(temporary, path);
}

function safePersona(text: string): string {
  if (text.includes("{{") || text.includes("}}")) {
    throw new Error("专家人设包含模板插值，已拒绝加载");
  }
  if (text.trim() === "" || Buffer.byteLength(text) > 256 * 1024) {
    throw new Error("专家人设为空或超过大小限制");
  }
  return text;
}

type ExpertWatcher = {
  on(event: "error", listener: (error: Error) => void): unknown;
  close(): void;
};

type ExpertWatcherFactory = (
  directory: string,
  options: { persistent?: boolean },
  listener: (event: string, filename: string | null) => void,
) => ExpertWatcher;

const defaultExpertWatcherFactory: ExpertWatcherFactory = (
  directory,
  options,
  listener,
) => watch(directory, options, listener);

export async function restoreExperts(
  ctx: CordisContext,
  home: string,
  watcherFactory: ExpertWatcherFactory = defaultExpertWatcherFactory,
): Promise<() => void> {
  const path = join(home, "coreagent", "experts.json");
  const expertsRoot = join(home, "coreagent", "experts");
  let report: Record<
    string,
    {
      presetId: string;
      state: "ready" | "failed";
      error: string | null;
      verified: boolean;
    }
  > = {};
  let pending: ReturnType<typeof setTimeout> | undefined;
  let activeRestore: Promise<void> | null = null;
  let restoreAgain = false;
  let stopped = false;
  const rootReal = resolve(expertsRoot);

  const writeReport = () => {
    const temporary = `${path}.status-tmp-${process.pid}`;
    writeFileSync(
      temporary,
      `${JSON.stringify(
        {
          updatedAt: new Date().toISOString(),
          pid: process.pid,
          experts: report,
        },
        null,
        2,
      )}\n`,
      { mode: 0o600 },
    );
    chmodSync(temporary, 0o600);
    renameSync(temporary, path.replace(/\.json$/, "-status.json"));
  };

  const runRestore = async (): Promise<void> => {
    if (stopped) return;
    const experts = readJsonArray<InstalledExpertRecord>(path, "experts");
    report = {};
    if (experts.length === 0) {
      writeReport();
      return;
    }
    for (const expert of experts.slice(0, 120)) {
      if (
        typeof expert.presetId !== "string" ||
        !/^coreagent-expert-[a-z0-9-]+$/.test(expert.presetId)
      ) {
        continue;
      }
      const folder = resolve(expertsRoot, expert.id);
      if (!folder.startsWith(`${rootReal}${sep}`)) {
        report[expert.id] = {
          presetId: expert.presetId,
          state: "failed",
          error: "专家目录路径不安全",
          verified: false,
        };
        continue;
      }
      try {
        safePersona(readFileSync(join(folder, "persona.md"), "utf8"));
      } catch (error) {
        report[expert.id] = {
          presetId: expert.presetId,
          state: "failed",
          error:
            error instanceof Error ? error.message : "专家人设文件不可用",
          verified: false,
        };
        continue;
      }
      // Experts are summoned through a session persona attachment, not a mode
      // preset. Registering an agent preset would leak every expert into the
      // new-session mode picker, so readiness here only means the persona file
      // is present and safe to attach.
      report[expert.id] = {
        presetId: expert.presetId,
        state: "ready",
        error: null,
        verified: true,
      };
    }
    writeReport();
  };

  const restoreAll = async (): Promise<void> => {
    if (stopped) return;
    if (activeRestore !== null) {
      restoreAgain = true;
      await activeRestore;
      return;
    }
    activeRestore = (async () => {
      do {
        restoreAgain = false;
        await runRestore();
      } while (restoreAgain && !stopped);
    })().finally(() => {
      activeRestore = null;
    });
    await activeRestore;
  };

  const scheduleRestore = () => {
    if (stopped) return;
    if (pending !== undefined) clearTimeout(pending);
    pending = setTimeout(() => {
      pending = undefined;
      void restoreAll()
        .catch((error) => ctx.logger?.(error))
        .finally(() => {
          try {
            writeReport();
          } catch {
            // A status write failure must not stop the watcher.
          }
        });
    }, 80);
  };

  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  await restoreAll();
  // A watcher failure (EMFILE, ENOSPC, a network home that stops answering)
  // must never abort Runtime startup. Losing live reload is acceptable; losing
  // the runtime is not.
  let watcher: ExpertWatcher | null = null;
  try {
    watcher = watcherFactory(
      dirname(path),
      { persistent: false },
      (_event, name) => {
        if (name !== null && name !== basename(path)) return;
        scheduleRestore();
      },
    );
    watcher.on("error", (error) => {
      ctx.logger?.(error);
    });
  } catch (error) {
    ctx.logger?.(error);
  }
  return () => {
    stopped = true;
    if (pending !== undefined) clearTimeout(pending);
    if (watcher === null) return;
    const active = watcher;
    watcher = null;
    try {
      active.close();
    } catch (error) {
      ctx.logger?.(error);
    }
  };
}

export function restoreConnectors(
  ctx: CordisContext,
  home: string,
  authorizationAttempts: Map<string, ConnectorAuthorizationAttempt>,
  watcherFactory: ExpertWatcherFactory = defaultExpertWatcherFactory,
): () => void {
  const path = join(home, "coreagent", "connectors.json");
  const disposers = new Map<string, () => void>();
  const installed = new Map<string, InstalledConnectorState>();
  const authorizing = new Set<string>();
  const authorizationIds = new Map<string, string>();
  const diagnostics: string[] = [];

  const diagnose = (message: string): void => {
    diagnostics.push(`${new Date().toISOString()} ${message}`);
    if (diagnostics.length > 200) {
      diagnostics.splice(0, diagnostics.length - 200);
    }
    try {
      writeFileSync(
        join(home, "coreagent", "connector-runtime.log"),
        `${diagnostics.join("\n")}\n`,
        { mode: 0o600 },
      );
    } catch {
      // Connector diagnostics must not block the Runtime.
    }
  };

  const requestAuthorization = (serverName: string): void => {
    if (
      authorizing.has(serverName) ||
      typeof ctx.mcpManager.startAuthorization !== "function"
    ) {
      return;
    }
    authorizing.add(serverName);
    const attemptState: ConnectorAuthorizationAttempt = {
      phase: "starting",
      startError: null,
      lastError: null,
      authorizationUrl: null,
    };
    authorizationAttempts.set(serverName, attemptState);
    void (async () => {
      const previous = authorizationIds.get(serverName);
      if (
        previous !== undefined &&
        typeof ctx.mcpManager.cancelAuthorization === "function"
      ) {
        await ctx.mcpManager
          .cancelAuthorization(serverName, previous)
          .catch(() => undefined);
      }
      // Cordis wraps service methods in context-tracking proxies. Calling the
      // method through a fresh property read keeps the receiver and caller
      // context paired. Some Cordis traces still invoke the method unbound
      // after an await; retry once on the manager's original service object so
      // OAuth is not reported as a dead-end "authorizationFor" TypeError.
      if (typeof ctx.mcpManager.startAuthorization !== "function") {
        throw new Error("当前 Runtime 不支持 MCP OAuth 授权");
      }
      const attempt = await callManagerAuthorization(
        ctx.mcpManager,
        "startAuthorization",
        [serverName],
      );
      attemptState.phase = attempt.phase;
      attemptState.lastError = attempt.lastError ?? null;
      if (
        typeof attempt.authorizationUrl === "string" &&
        attempt.authorizationUrl !== ""
      ) {
        attemptState.authorizationUrl = attempt.authorizationUrl;
      }
      authorizationIds.set(serverName, attempt.id);
      return attempt;
    })()
      .catch((error: unknown) => {
        attemptState.phase = "failed";
        attemptState.startError =
          error instanceof Error ? error.message : String(error);
        diagnose(
          `authorization ${serverName}: ${
            error instanceof Error ? error.stack ?? error.message : String(error)
          }`,
        );
        ctx.logger?.(error);
      })
      .finally(() => {
        try {
          consumeAuthorizationMarkers(path, (name) =>
            typeof ctx.mcpManager.list === "function"
              ? ctx.mcpManager.list().find((row) => row.name === name)
              : undefined,
          );
        } finally {
          authorizationIds.delete(serverName);
          authorizing.delete(serverName);
        }
      });
  };

  const registerAll = (): void => {
    const connectors = readJsonArray<InstalledConnectorRecord>(
      path,
      "connectors",
    );
    diagnose(`scan ${connectors.length} connector record(s)`);
    const desired = new Set(
      connectors
        .map((row) =>
          typeof row.serverName === "string" ? row.serverName : "",
        )
        .filter((value) => value !== ""),
    );
    for (const [serverName, dispose] of disposers) {
      if (desired.has(serverName)) continue;
      try {
        dispose();
      } catch {
        // One failed teardown must not block registering the next change.
      }
      disposers.delete(serverName);
      installed.delete(serverName);
    }
    for (const connector of connectors.slice(0, 64)) {
    if (
      typeof connector.serverName !== "string" ||
      !/^[A-Za-z0-9_-]{1,32}$/.test(connector.serverName) ||
      connector.enabled === false
    ) {
      continue;
    }
    const previous = installed.get(connector.serverName);
    if (
      disposers.has(connector.serverName) &&
      previous?.credentialVersion === connector.credentialVersion &&
      // Migration can add/remove the host OAuth credential key on an already
      // registered connector. Re-register when it changes so the client picks
      // up (or drops) the native OAuth config instead of replaying against a
      // stale registration.
      previous?.record.oauthCredentialKey === connector.oauthCredentialKey
    ) {
      // A Host retry writes the one-shot marker onto an already registered
      // connector. Replay authorization without requiring a Runtime restart.
      if (
        connector.authorizeOnActivate === true &&
        connector.authMode === "oauth" &&
        typeof connector.oauthCredentialKey === "string"
      ) {
        requestAuthorization(connector.serverName);
      }
      continue;
    }
    try {
      const previousDisposer = disposers.get(connector.serverName);
      if (previousDisposer !== undefined) {
        previousDisposer();
        disposers.delete(connector.serverName);
        installed.delete(connector.serverName);
      }
      let dispose: () => void;
      if (connector.transport === "stdio") {
        const command =
          typeof connector.command === "string" ? connector.command.trim() : "";
        // A record without an executable cannot be restored; skip it rather
        // than spawning `node` with no arguments.
        if (command === "") continue;
        dispose = ctx.mcpManager.register(connector.serverName, {
          transport: "stdio",
          command,
          args: Array.isArray(connector.args) ? connector.args : [],
          env: {},
          cwd: home,
          startupTimeoutMs: 30_000,
          toolLoading: CONNECTOR_TOOL_LOADING,
        });
      } else {
        const url = typeof connector.url === "string" ? connector.url : "";
        if (url === "") continue;
        dispose = ctx.mcpManager.register(connector.serverName, {
          transport: "streamable-http",
          url,
          headers: {
            ...(connector.headers ?? {}),
            ...(connector.credentialHeaders ?? {}),
          },
          // The Host stores token connectors in DSH's owner-only credential
          // file. Without expansion DSH sends the literal placeholder as the
          // header/query value, producing a confusing upstream 401.
          expandTemplates:
            connector.credentialRef !== undefined ||
            Object.values(connector.credentialHeaders ?? {}).some((value) =>
              value.includes("${credential:"),
            ) ||
            url.includes("${credential:"),
          startupTimeoutMs: 30_000,
          toolLoading: CONNECTOR_TOOL_LOADING,
          ...(typeof connector.oauthCredentialKey === "string" &&
          /^mcp-client\/[a-z][a-z0-9-]*$/.test(connector.oauthCredentialKey)
            ? {
                oauth: {
                  credentialKey: connector.oauthCredentialKey,
                  authorizationTimeoutMs: 600_000,
                },
              }
            : {}),
          reconnect: {
            enabled: true,
            initialDelayMs: 500,
            maxDelayMs: 10_000,
            maxAttempts: 5,
          },
        });
        if (
          connector.authorizeOnActivate === true &&
          typeof connector.oauthCredentialKey === "string" &&
          connector.authMode === "oauth" &&
          typeof ctx.mcpManager.startAuthorization === "function"
        ) {
          requestAuthorization(connector.serverName);
        }
      }
      ctx.effect(() => dispose);
      disposers.set(connector.serverName, dispose);
      installed.set(connector.serverName, {
        record: connector,
        credentialVersion: connector.credentialVersion,
      });
      diagnose(
        `registered ${connector.serverName}${
          connector.credentialVersion === undefined
            ? ""
            : ` with credential v${connector.credentialVersion}`
        }`,
      );
    } catch (error) {
      diagnose(
        `register ${connector.serverName}: ${
          error instanceof Error ? error.stack ?? error.message : String(error)
        }`,
      );
      ctx.logger?.(error);
    }
  }
  };

  registerAll();
  let pending: ReturnType<typeof setTimeout> | undefined;
  let lastConnectorStamp = "";
  try {
    const stat = statSync(path);
    lastConnectorStamp = `${stat.mtimeMs}:${stat.size}`;
  } catch {
    // The host creates connectors.json at first install.
  }
  const scheduleRegister = (): void => {
    if (pending !== undefined) clearTimeout(pending);
    pending = setTimeout(() => {
      pending = undefined;
      try {
        const stat = statSync(path);
        lastConnectorStamp = `${stat.mtimeMs}:${stat.size}`;
        registerAll();
      } catch (error) {
        ctx.logger?.(error);
      }
    }, 120);
  };
  // Windows fs.watch may report the atomic temp filename instead of the
  // final connectors.json and can miss rename events entirely. Keep a small
  // polling fallback so connector installation still triggers OAuth without
  // requiring a full Runtime restart.
  const poll = setInterval(() => {
    try {
      const stat = statSync(path);
      const stamp = `${stat.mtimeMs}:${stat.size}`;
      if (stamp === lastConnectorStamp) return;
      lastConnectorStamp = stamp;
      scheduleRegister();
    } catch {
      // A transient missing file is normal while the Host replaces it.
    }
  }, 1_000);
  poll.unref?.();
  // macOS directory watchers survive the atomic rename used by the Host's
  // write-temp-then-rename save. Watching the file alone can miss the first
  // install when its parent directory changes identity.
  try {
    const watcher = watcherFactory(
      join(home, "coreagent"),
      { persistent: false },
      (_event, filename) => {
        if (
          filename !== null &&
          filename !== "connectors.json" &&
          !filename.startsWith("connectors.json")
        ) {
          return;
        }
        scheduleRegister();
      },
    );
    watcher.on("error", (error) => ctx.logger?.(error));
    return () => {
      clearInterval(poll);
      try {
        watcher.close();
      } catch (error) {
        ctx.logger?.(error);
      }
      if (pending !== undefined) clearTimeout(pending);
      for (const dispose of disposers.values()) {
        try {
          dispose();
        } catch {
          // Shutdown continues even if one MCP client is stuck.
        }
      }
      disposers.clear();
      installed.clear();
    };
  } catch (error) {
    ctx.logger?.(error);
    return () => {
      clearInterval(poll);
      for (const dispose of disposers.values()) dispose();
      disposers.clear();
      installed.clear();
    };
  }
}

export async function ensureDefaultWorkspace(
  registry: WorkspaceRegistry,
  home: string,
  title = "CoreAgent",
): Promise<string> {
  const configuredWorkspace = process.env.CORECONA_WORKSPACE?.trim();
  const workspacePath =
    configuredWorkspace === undefined || configuredWorkspace === ""
      ? join(home, "workspace")
      : configuredWorkspace;
  mkdirSync(workspacePath, { recursive: true, mode: 0o700 });
  if ((await registry.resolveByPath(workspacePath)) === undefined) {
    await registry.create(workspacePath, title);
  }
  return workspacePath;
}

export async function apply(
  ctx: CordisContext,
  config: Config = {},
): Promise<void> {
  installLegacyRootAccessor(ctx);
  patchOfficialConnectorInstall(ctx);
  const home = process.env.DSH_HOME;
  if (home === undefined || home.trim() === "") {
    throw new Error("coreagent-runtime-spine: DSH_HOME is required");
  }
  await ensureDefaultWorkspace(ctx.workspaceRegistry, home);
  registerSkillCreator(ctx, home);
  const stateDir = join(home, "coreagent");
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  const stopExperts = await restoreExperts(ctx, home);
  const expertPersonaRuntime = new ExpertPersonaRuntime(
    {
      get: (name) => ctx.get?.(name),
      on: (event, listener) =>
        ctx.on?.(event, (payload) => {
          const agent = payload?.agent;
          return agent === undefined ? undefined : listener({ agent });
        }) ?? (() => undefined),
      logger: {
        warn: (message) => ctx.logger?.(new Error(message)),
      },
    },
    join(stateDir, "expert-session-persona.json"),
  );
  new ExpertPersonaRemote(ctx, expertPersonaRuntime, home);
  const stopExpertPersonas = expertPersonaRuntime.install();
  // DSH's SDK correctly honours an advertised resource-metadata URL. A few
  // providers publish only the RFC 9728 root document, so bridge that narrow
  // 404 case without modifying the pinned DSH packages.
  const restoreOAuthFetch = installOAuthMetadataCompatibility();
  const authorizationAttempts = new Map<
    string,
    ConnectorAuthorizationAttempt
  >();
  const stopConnectors = restoreConnectors(
    ctx,
    home,
    authorizationAttempts,
  );
  const heartbeatPath = join(stateDir, "runtime-heartbeat.json");
  const connectorStatusPath = join(stateDir, "connector-status.json");
  writeHeartbeat(heartbeatPath);
  const stopStatusEvents =
    typeof ctx.on === "function"
      ? ctx.on("mcp-manager/status", () => {
          try {
            writeConnectorStatus(
              ctx,
              connectorStatusPath,
              authorizationAttempts,
            );
          } catch (error) {
            ctx.logger?.(error);
          }
        })
      : () => {};
  try {
    writeConnectorStatus(ctx, connectorStatusPath, authorizationAttempts);
  } catch (error) {
    ctx.logger?.(error);
  }

  const interval = setInterval(
    () => {
      writeHeartbeat(heartbeatPath);
      try {
        writeConnectorStatus(
          ctx,
          connectorStatusPath,
          authorizationAttempts,
        );
      } catch (error) {
        ctx.logger?.(error);
      }
    },
    Math.max(500, config.heartbeatIntervalMs ?? 2_000),
  );

  ctx.effect(() => () => {
    clearInterval(interval);
    stopStatusEvents();
    stopExperts();
    stopExpertPersonas();
    stopConnectors();
    restoreOAuthFetch();
  });
}
