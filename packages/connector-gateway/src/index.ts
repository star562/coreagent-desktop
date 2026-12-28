import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type {
  ConnectorState,
  ConnectorStatus,
  ConnectorTool,
} from "@coreagent/contracts";

export interface ConnectorDefinition {
  id: string;
  name: string;
  command: string;
  args: string[];
  cwd: string;
  env: Record<string, string>;
  permissions: string[];
  allowedTools?: string[];
  startupTimeoutMs?: number;
  requestTimeoutMs?: number;
  healthIntervalMs?: number;
  maxConsecutiveFailures?: number;
  breakerCooldownMs?: number;
  autoRestart?: boolean;
}

interface RuntimeRecord {
  definition: ConnectorDefinition;
  state: ConnectorState;
  client: Client | null;
  transport: StdioClientTransport | null;
  pid: number | null;
  tools: ConnectorTool[];
  restarts: number;
  consecutiveFailures: number;
  circuitOpen: boolean;
  cooldownUntil: Date | null;
  lastHealthAt: Date | null;
  lastError: string | null;
  healthTimer: NodeJS.Timeout | null;
  restartTimer: NodeJS.Timeout | null;
  stopping: boolean;
}

const DEFAULT_STARTUP_TIMEOUT_MS = 10_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 8_000;
const DEFAULT_HEALTH_INTERVAL_MS = 5_000;
const DEFAULT_MAX_FAILURES = 3;
const DEFAULT_BREAKER_COOLDOWN_MS = 30_000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${timeoutMs}ms`)),
      timeoutMs,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function redactError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text
    .replace(/([?&]token=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b([A-Z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD)[A-Z0-9_]*)\s*[:=]\s*(\S+)/gi, "$1=[REDACTED]");
}

function isTimeoutError(error: unknown): boolean {
  return /timed out after/i.test(error instanceof Error ? error.message : String(error));
}

function duplicateToolNames(tools: ConnectorTool[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const tool of tools) {
    if (seen.has(tool.name)) duplicates.add(tool.name);
    seen.add(tool.name);
  }
  return [...duplicates];
}

export class ConnectorRegistry {
  private readonly definitions = new Map<string, ConnectorDefinition>();
  private readonly contributionIds = new Set<string>();

  register(definition: ConnectorDefinition): void {
    if (this.definitions.has(definition.id) || this.contributionIds.has(definition.id)) {
      throw new Error(`Duplicate connector contribution id: ${definition.id}`);
    }
    if (!/^[a-z][a-z0-9-]{2,48}$/.test(definition.id)) {
      throw new Error(`Invalid connector id: ${definition.id}`);
    }
    if (definition.allowedTools?.some((tool) => tool.trim() === "")) {
      throw new Error(`Connector ${definition.id} has an empty tool allowlist entry`);
    }
    this.contributionIds.add(definition.id);
    this.definitions.set(definition.id, {
      ...definition,
      permissions: [...definition.permissions],
      allowedTools: definition.allowedTools ? [...new Set(definition.allowedTools)] : undefined,
    });
  }

  get(id: string): ConnectorDefinition {
    const definition = this.definitions.get(id);
    if (definition === undefined) throw new Error(`Unknown connector: ${id}`);
    return definition;
  }

  list(): ConnectorDefinition[] {
    return [...this.definitions.values()];
  }
}

export class ConnectorGateway {
  private readonly records = new Map<string, RuntimeRecord>();

  constructor(private readonly registry: ConnectorRegistry) {
    for (const definition of registry.list()) {
      this.records.set(definition.id, {
        definition,
        state: "idle",
        client: null,
        transport: null,
        pid: null,
        tools: [],
        restarts: 0,
        consecutiveFailures: 0,
        circuitOpen: false,
        cooldownUntil: null,
        lastHealthAt: null,
        lastError: null,
        healthTimer: null,
        restartTimer: null,
        stopping: false,
      });
    }
  }

  async start(id: string): Promise<ConnectorStatus> {
    const record = this.record(id);
    if (record.state === "running" || record.state === "starting") return this.toStatus(record);
    if (record.circuitOpen && record.cooldownUntil !== null && record.cooldownUntil > new Date()) {
      throw new Error(
        `${record.definition.name} circuit is open until ${record.cooldownUntil.toISOString()}`,
      );
    }
    if (record.cooldownUntil !== null && record.cooldownUntil <= new Date()) {
      record.circuitOpen = false;
      record.cooldownUntil = null;
      record.consecutiveFailures = 0;
    }
    record.stopping = false;
    record.state = record.restarts > 0 ? "restarting" : "starting";
    record.lastError = null;

    const transport = new StdioClientTransport({
      command: record.definition.command,
      args: record.definition.args,
      cwd: record.definition.cwd,
      env: record.definition.env,
      stderr: "pipe",
    });
    const client = new Client({
      name: `coreagent-gateway/${record.definition.id}`,
      version: "0.0.4-rc.1",
    });

    record.transport = transport;
    record.client = client;
    transport.onclose = () => this.handleDisconnect(record);

    try {
      await withTimeout(
        client.connect(transport),
        record.definition.startupTimeoutMs ?? DEFAULT_STARTUP_TIMEOUT_MS,
        "Connector startup",
      );
      const result = await withTimeout(
        client.listTools(),
        record.definition.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
        "Connector tool discovery",
      );
      const tools = result.tools.map((tool) => ({
        name: tool.name,
        description: tool.description ?? "",
      })).filter(
        (tool) =>
          record.definition.allowedTools === undefined ||
          record.definition.allowedTools.includes(tool.name),
      );
      const duplicates = duplicateToolNames(tools);
      if (duplicates.length > 0) {
        throw new Error(`Duplicate MCP tool contribution: ${duplicates.join(", ")}`);
      }
      record.tools = tools;
      record.state = "running";
      record.pid = transport.pid ?? null;
      record.consecutiveFailures = 0;
      record.lastHealthAt = new Date();
      this.startHealthLoop(record);
      return this.toStatus(record);
    } catch (error) {
      record.lastError = redactError(error);
      record.state = "error";
      record.stopping = true;
      record.client = null;
      record.transport = null;
      record.pid = null;
      await transport.close().catch(() => undefined);
      record.stopping = false;
      this.noteFailure(record);
      throw new Error(record.lastError);
    }
  }

  async stop(id: string): Promise<ConnectorStatus> {
    const record = this.record(id);
    record.stopping = true;
    this.clearTimers(record);
    await this.closeTransport(record);
    record.state = "stopped";
    record.pid = null;
    return this.toStatus(record);
  }

  async restart(id: string): Promise<ConnectorStatus> {
    const record = this.record(id);
    record.circuitOpen = false;
    record.cooldownUntil = null;
    record.consecutiveFailures = 0;
    record.restarts += 1;
    await this.stop(id);
    return this.start(id);
  }

  async crash(id: string): Promise<ConnectorStatus> {
    const record = this.record(id);
    if (record.client === null) throw new Error(`${record.definition.name} is not running`);
    try {
      await withTimeout(
        record.client.callTool({ name: "simulate_crash", arguments: {} }),
        record.definition.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
        "Crash injection",
      );
    } catch {
      // The process exits before the request can settle; that is the expected path.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 350));
    if (record.state === "running") {
      await this.closeTransport(record);
      this.handleDisconnect(record);
    }
    return this.toStatus(record);
  }

  async callTool(
    id: string,
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    const record = this.record(id);
    if (record.client === null || record.state !== "running") {
      throw new Error(`${record.definition.name} is not running`);
    }
    if (!record.tools.some((tool) => tool.name === toolName)) {
      throw new Error(
        `${record.definition.name} denied tool call outside its allowlist: ${toolName}`,
      );
    }
    try {
      return await withTimeout(
        record.client.callTool({ name: toolName, arguments: args }),
        record.definition.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
        `Tool ${toolName}`,
      );
    } catch (error) {
      record.lastError = redactError(error);
      if (isTimeoutError(error)) {
        await this.terminateFailedRecord(record, record.lastError);
      } else {
        this.noteFailure(record);
      }
      throw new Error(record.lastError);
    }
  }

  statuses(): ConnectorStatus[] {
    return [...this.records.values()].map((record) => this.toStatus(record));
  }

  async shutdown(): Promise<void> {
    await Promise.all([...this.records.keys()].map((id) => this.stop(id)));
  }

  private record(id: string): RuntimeRecord {
    const record = this.records.get(id);
    if (record === undefined) throw new Error(`Unknown connector: ${id}`);
    return record;
  }

  private startHealthLoop(record: RuntimeRecord): void {
    if (record.healthTimer !== null) clearInterval(record.healthTimer);
    record.healthTimer = setInterval(() => {
      void this.runHealthCheck(record);
    }, record.definition.healthIntervalMs ?? DEFAULT_HEALTH_INTERVAL_MS);
  }

  private async runHealthCheck(record: RuntimeRecord): Promise<void> {
    if (record.client === null || record.state !== "running") return;
    try {
      await withTimeout(
        record.client.listTools(),
        record.definition.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
        "Connector health check",
      );
      record.lastHealthAt = new Date();
      record.consecutiveFailures = 0;
    } catch (error) {
      record.lastError = redactError(error);
      if (isTimeoutError(error)) {
        await this.terminateFailedRecord(record, record.lastError);
      } else {
        this.noteFailure(record);
      }
    }
  }

  private async handleDisconnect(record: RuntimeRecord): Promise<void> {
    if (record.stopping) return;
    const startFailure = record.state === "starting" || record.state === "restarting";
    record.state = "error";
    record.client = null;
    record.transport = null;
    record.pid = null;
    record.lastError ??= "Connector process exited unexpectedly";
    this.clearTimers(record);
    if (!startFailure) this.noteFailure(record);
  }

  private noteFailure(record: RuntimeRecord): void {
    record.consecutiveFailures += 1;
    const maxFailures = record.definition.maxConsecutiveFailures ?? DEFAULT_MAX_FAILURES;
    if (record.consecutiveFailures >= maxFailures) {
      record.circuitOpen = true;
      record.state = "cooldown";
      record.cooldownUntil = new Date(
        Date.now() + (record.definition.breakerCooldownMs ?? DEFAULT_BREAKER_COOLDOWN_MS),
      );
      this.clearTimers(record);
      return;
    }
    if (record.definition.autoRestart !== false && !record.stopping) {
      record.state = "restarting";
      record.restartTimer = setTimeout(() => {
        record.restarts += 1;
        void this.start(record.definition.id).catch(() => undefined);
      }, 750 * record.consecutiveFailures);
    }
  }

  private async terminateFailedRecord(
    record: RuntimeRecord,
    error: string,
  ): Promise<void> {
    if (record.state !== "running" && record.state !== "error") return;
    record.stopping = true;
    record.state = "error";
    record.lastError = error;
    this.clearTimers(record);
    await this.closeTransport(record);
    record.stopping = false;
    this.noteFailure(record);
  }

  private async closeTransport(record: RuntimeRecord): Promise<void> {
    const transport = record.transport;
    record.client = null;
    record.transport = null;
    record.pid = null;
    if (transport !== null) await transport.close().catch(() => undefined);
  }

  private clearTimers(record: RuntimeRecord): void {
    if (record.healthTimer !== null) clearInterval(record.healthTimer);
    if (record.restartTimer !== null) clearTimeout(record.restartTimer);
    record.healthTimer = null;
    record.restartTimer = null;
  }

  private toStatus(record: RuntimeRecord): ConnectorStatus {
    return {
      id: record.definition.id,
      name: record.definition.name,
      state: record.state,
      pid: record.pid,
      tools: [...record.tools],
      permissions: [...record.definition.permissions],
      restarts: record.restarts,
      consecutiveFailures: record.consecutiveFailures,
      circuitOpen: record.circuitOpen,
      cooldownUntil: record.cooldownUntil?.toISOString() ?? null,
      lastHealthAt: record.lastHealthAt?.toISOString() ?? null,
      lastError: record.lastError,
    };
  }
}
