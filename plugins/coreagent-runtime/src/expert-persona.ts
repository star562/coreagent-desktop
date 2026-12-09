import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { z } from "zod";

const PERSONA_SECTION = "coreagent:expert-persona-prefix";
const MAX_SESSIONS = 64;
const EXPERT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const REGISTRATION_KEY = Symbol.for(
  "coreagent.expertSessionPersona.registrations",
);

interface PersonaSectionInput {
  name: string;
  order: number;
  text: string;
}

export interface PersonaAgentContext {
  systemPrompt?: {
    section(input: PersonaSectionInput): unknown;
    getSectionOrder?(name: string): number;
  };
}

export interface PersonaAgent {
  id: string;
  ctx: PersonaAgentContext;
}

interface AgentsService {
  get?(sessionId: string): PersonaAgent | undefined;
  list?(): PersonaAgent[];
}

interface PersonaHostContext {
  get?(name: string): unknown;
  on?(
    event: "agent/created",
    listener: (payload: { agent: PersonaAgent }) => unknown,
  ): () => void;
  logger?: {
    warn?(message: string): unknown;
  };
}

export interface AttachExpertPersonaInput {
  sessionId: string;
  expertId: string;
  name: string;
  personaText: string;
}

export interface ExpertPersonaAttachRequest {
  sessionId: string;
  expertId: string;
  name: string;
}

export interface DetachExpertPersonaInput {
  sessionId: string;
}

export interface ActiveExpertPersonaInput {
  sessionId: string;
}

interface StickyPersona {
  sessionId: string;
  expertId: string;
  name: string;
  personaText: string;
  savedAt: number;
}

interface ActivePersona {
  agentCtx: PersonaAgentContext;
  disposer: (() => void) | null;
}

type RegistrationStore = WeakMap<object, () => void>;

function strictCodec(typeSymbol: string, schema: z.ZodTypeAny) {
  return {
    mode: "strict" as const,
    typeSymbol,
    create: () => schema,
    schema,
  };
}

function jsonParameter(
  name: string,
  typeSymbol: string,
  schema: z.ZodTypeAny,
) {
  return {
    name,
    wire: name,
    source: "json" as const,
    codec: strictCodec(typeSymbol, schema),
  };
}

const attachRequestSchema = z
  .object({
    sessionId: z.string().min(1).max(256),
    expertId: z.string().regex(EXPERT_ID_PATTERN),
    name: z.string().min(1).max(256),
  })
  .strict();
const detachRequestSchema = z
  .object({ sessionId: z.string().min(1).max(256) })
  .strict();
const attachResultSchema = z.object({
  ok: z.literal(true),
  sessionId: z.string(),
  expertId: z.string(),
  name: z.string(),
  replaced: z.boolean(),
});
const detachResultSchema = z.object({
  ok: z.literal(true),
  removed: z.boolean(),
});
const activeResultSchema = z
  .object({ expertId: z.string(), name: z.string() })
  .nullable();

const EXPERT_PERSONA_TYPERT = {
  package: "@coreagent/runtime-bundle",
  face: "host",
  schemas: [],
  model: {
    services: [],
    events: [],
    objects: [],
  },
  invocations: [
    {
      id: "@coreagent/runtime-bundle#expertPersona/attach",
      service: "expertPersona",
      namespace: "expertPersona",
      method: "attach",
      invocation: { kind: "direct" },
      parameters: [
        jsonParameter("request", "ExpertPersonaAttachRequest", attachRequestSchema),
      ],
      result: strictCodec("ExpertPersonaAttachResult", attachResultSchema),
    },
    {
      id: "@coreagent/runtime-bundle#expertPersona/detach",
      service: "expertPersona",
      namespace: "expertPersona",
      method: "detach",
      invocation: { kind: "direct" },
      parameters: [
        jsonParameter("request", "ExpertPersonaDetachRequest", detachRequestSchema),
      ],
      result: strictCodec("ExpertPersonaDetachResult", detachResultSchema),
    },
    {
      id: "@coreagent/runtime-bundle#expertPersona/active",
      service: "expertPersona",
      namespace: "expertPersona",
      method: "active",
      invocation: { kind: "direct" },
      parameters: [
        jsonParameter("request", "ExpertPersonaActiveRequest", detachRequestSchema),
      ],
      result: strictCodec("ExpertPersonaActiveResult", activeResultSchema),
    },
  ],
} as const;

export function registerExpertPersonaTypert(ctx: {
  typert?: {
    register(contribution: typeof EXPERT_PERSONA_TYPERT): () => void;
  };
}): () => void {
  if (!ctx.typert || typeof ctx.typert.register !== "function") {
    throw new Error("Typert 服务尚未就绪");
  }
  return ctx.typert.register(EXPERT_PERSONA_TYPERT);
}

export function readInstalledExpertPersona(home: string, expertId: string): string {
  const safeId = expertId.trim();
  if (!EXPERT_ID_PATTERN.test(safeId)) {
    throw new Error("专家标识无效");
  }
  const root = resolve(home, "coreagent", "experts");
  const target = resolve(root, safeId, "persona.md");
  if (!target.startsWith(`${root}${sep}`)) {
    throw new Error("专家人设路径无效");
  }
  const rootStat = lstatSync(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
    throw new Error("专家目录不可用");
  }
  const realRoot = realpathSync(root);
  const realTarget = realpathSync(target);
  if (!realTarget.startsWith(`${realRoot}${sep}`)) {
    throw new Error("专家人设路径越界");
  }
  const personaText = readFileSync(realTarget, "utf8").trim();
  if (personaText === "") {
    throw new Error("专家人设内容为空");
  }
  return personaText;
}

function registrationStore(): RegistrationStore {
  const host = globalThis as typeof globalThis & {
    [REGISTRATION_KEY]?: RegistrationStore;
  };
  if (!(host[REGISTRATION_KEY] instanceof WeakMap)) {
    host[REGISTRATION_KEY] = new WeakMap();
  }
  return host[REGISTRATION_KEY];
}

function warning(ctx: PersonaHostContext, message: string): void {
  try {
    ctx.logger?.warn?.(message);
  } catch {
    // Diagnostics must not block persona attachment.
  }
}

export class ExpertPersonaRuntime {
  private readonly ctx: PersonaHostContext;
  private readonly storeFile: string;
  private readonly sticky = new Map<string, StickyPersona>();
  private readonly active = new Map<string, ActivePersona>();
  private disposed = false;

  constructor(ctx: PersonaHostContext, storeFile: string) {
    this.ctx = ctx;
    this.storeFile = storeFile;
    this.load();
  }

  attach(
    input: AttachExpertPersonaInput,
    options: { persist?: boolean } = {},
  ): {
    ok: true;
    sessionId: string;
    expertId: string;
    name: string;
    replaced: boolean;
  } {
    const sessionId = input.sessionId.trim();
    if (sessionId === "") throw new Error("缺少会话 id");
    const personaText = input.personaText.trim();
    if (personaText === "") throw new Error("专家人设内容为空");
    const agents = this.agents();
    const agent = agents?.get?.(sessionId);
    if (agent === undefined) {
      throw new Error("当前会话尚未激活，请稍后再试");
    }
    const replaced = this.clearRuntime(sessionId);
    const disposer = this.registerSection(agent.ctx, personaText);
    this.active.set(sessionId, { agentCtx: agent.ctx, disposer });
    if (options.persist !== false) {
      this.sticky.set(sessionId, {
        sessionId,
        expertId: input.expertId.trim(),
        name: input.name.trim() || input.expertId.trim(),
        personaText,
        savedAt: Date.now(),
      });
      this.prune();
      this.persist();
    }
    return {
      ok: true,
      sessionId,
      expertId: input.expertId,
      name: input.name,
      replaced,
    };
  }

  detach(input: DetachExpertPersonaInput): {
    ok: true;
    removed: boolean;
  } {
    const sessionId = input.sessionId.trim();
    if (sessionId === "") throw new Error("缺少会话 id");
    const removedRuntime = this.clearRuntime(sessionId);
    const removedSticky = this.sticky.delete(sessionId);
    if (removedSticky) this.persist();
    return { ok: true, removed: removedRuntime || removedSticky };
  }

  activePersona(input: ActiveExpertPersonaInput): {
    expertId: string;
    name: string;
  } | null {
    const row = this.sticky.get(input.sessionId.trim());
    return row === undefined
      ? null
      : { expertId: row.expertId, name: row.name };
  }

  restoreForAgent(agent: PersonaAgent): {
    restored: boolean;
    expertId?: string;
    reason?: string;
  } {
    const sessionId = agent?.id?.trim();
    if (!sessionId) return { restored: false, reason: "缺少会话 id" };
    const sticky = this.sticky.get(sessionId);
    if (sticky === undefined) {
      return { restored: false, reason: "该会话没有专家选择" };
    }
    const current = this.active.get(sessionId);
    if (current?.agentCtx === agent.ctx) {
      return { restored: false, reason: "专家已生效" };
    }
    try {
      this.clearRuntime(sessionId);
      const disposer = this.registerSection(agent.ctx, sticky.personaText);
      this.active.set(sessionId, { agentCtx: agent.ctx, disposer });
      sticky.savedAt = Date.now();
      return { restored: true, expertId: sticky.expertId };
    } catch (error) {
      return {
        restored: false,
        reason: error instanceof Error ? error.message : String(error),
      };
    }
  }

  install(): () => void {
    if (typeof this.ctx.on !== "function") return () => undefined;
    const off = this.ctx.on("agent/created", ({ agent }) => {
      try {
        const result = this.restoreForAgent(agent);
        if (
          !result.restored &&
          result.reason !== undefined &&
          result.reason !== "该会话没有专家选择" &&
          result.reason !== "专家已生效"
        ) {
          warning(this.ctx, `恢复会话专家失败：${result.reason}`);
        }
      } catch (error) {
        warning(
          this.ctx,
          `恢复会话专家异常：${error instanceof Error ? error.message : String(error)}`,
        );
      }
    });
    for (const agent of this.agents()?.list?.() ?? []) {
      if (agent?.id) this.restoreForAgent(agent);
    }
    return () => {
      off();
      this.dispose();
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const sessionId of [...this.active.keys()]) {
      this.clearRuntime(sessionId);
    }
  }

  private agents(): AgentsService | undefined {
    if (typeof this.ctx.get !== "function") return undefined;
    const value = this.ctx.get("agents");
    return value !== null && typeof value === "object"
      ? (value as AgentsService)
      : undefined;
  }

  private registerSection(
    agentCtx: PersonaAgentContext,
    personaText: string,
  ): (() => void) | null {
    const prompt = agentCtx.systemPrompt;
    if (prompt === undefined || typeof prompt.section !== "function") {
      throw new Error("当前会话缺少系统提示词服务");
    }
    const registry = registrationStore();
    try {
      registry.get(agentCtx)?.();
    } catch {
      // A stale disposer from an unloaded plugin is safe to ignore.
    }
    registry.delete(agentCtx);
    const disposable = prompt.section({
      name: PERSONA_SECTION,
      order:
        typeof prompt.getSectionOrder === "function"
          ? prompt.getSectionOrder("DEPLOYMENT_PERSONA_PREFIX")
          : 0,
      text: [
        "你现在以以下专家身份工作。保持该身份、专业方法和工作标准，同时优先完成用户当前任务。",
        personaText,
      ].join("\n\n"),
    });
    if (typeof disposable !== "function") return null;
    const disposer = disposable as () => void;
    registry.set(agentCtx, disposer);
    return disposer;
  }

  private clearRuntime(sessionId: string): boolean {
    const current = this.active.get(sessionId);
    if (current === undefined) return false;
    this.active.delete(sessionId);
    try {
      current.disposer?.();
    } catch {
      // The agent scope may already be gone.
    }
    registrationStore().delete(current.agentCtx);
    return true;
  }

  private load(): void {
    try {
      const parsed = JSON.parse(readFileSync(this.storeFile, "utf8")) as {
        sessions?: unknown;
      };
      const rows = Array.isArray(parsed.sessions) ? parsed.sessions : [];
      for (const value of rows) {
        if (value === null || typeof value !== "object" || Array.isArray(value)) {
          continue;
        }
        const row = value as Record<string, unknown>;
        const sessionId =
          typeof row.sessionId === "string" ? row.sessionId.trim() : "";
        const expertId =
          typeof row.expertId === "string" ? row.expertId.trim() : "";
        const personaText =
          typeof row.personaText === "string" ? row.personaText.trim() : "";
        if (!sessionId || !expertId || !personaText) continue;
        this.sticky.set(sessionId, {
          sessionId,
          expertId,
          name:
            typeof row.name === "string" && row.name.trim()
              ? row.name.trim()
              : expertId,
          personaText,
          savedAt: Number(row.savedAt) || 0,
        });
      }
    } catch {
      // Missing or damaged sticky state only affects automatic restoration.
    }
    this.prune();
  }

  private prune(): void {
    if (this.sticky.size <= MAX_SESSIONS) return;
    const overflow = this.sticky.size - MAX_SESSIONS;
    const candidates = [...this.sticky.values()]
      .filter((row) => !this.active.has(row.sessionId))
      .sort((left, right) => left.savedAt - right.savedAt)
      .slice(0, overflow);
    for (const row of candidates) this.sticky.delete(row.sessionId);
  }

  private persist(): void {
    const target = this.storeFile;
    const temporary = `${target}.${process.pid}.tmp`;
    try {
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      writeFileSync(
        temporary,
        `${JSON.stringify(
          { version: 1, sessions: [...this.sticky.values()] },
          null,
          2,
        )}\n`,
        { mode: 0o600 },
      );
      chmodSync(temporary, 0o600);
      renameSync(temporary, target);
      chmodSync(target, 0o600);
    } catch (error) {
      rmSync(temporary, { force: true });
      warning(
        this.ctx,
        `保存会话专家选择失败：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

export class ExpertPersonaRemote extends TypertRemoteService {
  constructor(
    ctx: any,
    private readonly runtime: ExpertPersonaRuntime,
    private readonly home: string,
  ) {
    super(ctx, "expertPersona");
    registerExpertPersonaTypert(ctx);
  }

  @Remote("attach")
  attach(request: ExpertPersonaAttachRequest) {
    return this.runtime.attach({
      ...request,
      personaText: readInstalledExpertPersona(this.home, request.expertId),
    });
  }

  @Remote("detach")
  detach(request: DetachExpertPersonaInput) {
    return this.runtime.detach(request);
  }

  @Remote("active")
  active(request: ActiveExpertPersonaInput) {
    return this.runtime.activePersona(request);
  }
}
