import { z } from "zod";

export const RuntimeStateSchema = z.enum([
  "idle",
  "starting",
  "running",
  "stopping",
  "stopped",
  "error",
]);

export const RuntimeCompatibilitySchema = z.object({
  status: z.enum(["verified", "unverified-override", "incompatible"]),
  manifestVersion: z.number().int().positive(),
  dshVersion: z.string(),
  checkedContracts: z.array(z.string()),
  failures: z.array(z.string()),
});

export const ConnectorStateSchema = z.enum([
  "idle",
  "starting",
  "running",
  "restarting",
  "cooldown",
  "stopped",
  "error",
]);

export const RuntimeStatusSchema = z.object({
  state: RuntimeStateSchema,
  pid: z.number().int().positive().nullable(),
  version: z.string().nullable(),
  home: z.string(),
  profile: z.string(),
  bundles: z.array(z.string()),
  port: z.number().int().min(1).max(65_535).nullable(),
  url: z.string().url().nullable(),
  startedAt: z.string().nullable(),
  uptimeMs: z.number().nonnegative().nullable(),
  heartbeatAt: z.string().nullable(),
  heartbeatAgeMs: z.number().nonnegative().nullable(),
  bundleLoaded: z.boolean(),
  launcher: z.string().nullable(),
  lastError: z.string().nullable(),
  safeMode: z.boolean(),
  compatibility: RuntimeCompatibilitySchema.nullable(),
  logs: z.array(z.string()),
});

export const PluginRecoveryCandidateSchema = z.object({
  name: z.string(),
  version: z.string().nullable(),
  installed: z.boolean(),
});

export const PluginRecoveryReportSchema = z.object({
  available: z.boolean(),
  cause: z.string().nullable(),
  candidates: z.array(PluginRecoveryCandidateSchema),
  logs: z.array(z.string()),
  safeMode: z.boolean(),
});

export const ConnectorToolSchema = z.object({
  name: z.string(),
  description: z.string(),
});

export const ConnectorStatusSchema = z.object({
  id: z.string(),
  name: z.string(),
  state: ConnectorStateSchema,
  pid: z.number().int().positive().nullable(),
  tools: z.array(ConnectorToolSchema),
  permissions: z.array(z.string()),
  restarts: z.number().int().nonnegative(),
  consecutiveFailures: z.number().int().nonnegative(),
  circuitOpen: z.boolean(),
  cooldownUntil: z.string().nullable(),
  lastHealthAt: z.string().nullable(),
  lastError: z.string().nullable(),
});

export const IsolationCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  detail: z.string(),
  state: z.enum(["pass", "pending", "fail"]),
});

export const IsolationReportSchema = z.object({
  safe: z.boolean(),
  coreAgentHome: z.string().nullable(),
  existingDshHomes: z.array(z.string()),
  protectedFilesChecked: z.number().int().nonnegative(),
  protectedFilesChanged: z.array(z.string()),
  environmentKeysRemoved: z.array(z.string()),
  checks: z.array(IsolationCheckSchema),
});

export const ActivityItemSchema = z.object({
  id: z.string(),
  at: z.string(),
  tone: z.enum(["neutral", "success", "warning", "danger"]),
  title: z.string(),
  detail: z.string(),
});

export const DashboardSnapshotSchema = z.object({
  appVersion: z.string(),
  generatedAt: z.string(),
  runtime: RuntimeStatusSchema,
  residentBundles: z
    .array(
      z.object({
        name: z.string(),
        version: z.string(),
        dshVersion: z.string(),
        status: z.enum(["ready", "missing", "version-mismatch", "disabled"]),
        detail: z.string(),
      }),
    )
    .default([]),
  connectors: z.array(ConnectorStatusSchema),
  isolation: IsolationReportSchema,
  activity: z.array(ActivityItemSchema),
});

export const ActionResultSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
  snapshot: DashboardSnapshotSchema,
});

export const HarnessReloadResultSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
});

export const HarnessLaunchIntentSchema = z.object({
  panelId: z.string().nullable(),
  settingsSection: z.string().nullable(),
});

export const BundleInstallReadinessRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(214)
    .regex(
      /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/,
      "Invalid npm package name",
    ),
  version: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .regex(/^[0-9A-Za-z.+-]+$/, "Invalid package version"),
  timeoutMs: z.number().int().min(1_000).max(600_000).optional(),
});

const HarnessPackageNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(214)
  .regex(
    /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/,
    "Invalid npm package name",
  );

const HarnessPackageVersionSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[0-9A-Za-z.+-]+$/, "Invalid package version");

export const HarnessBundleInstallRequestSchema = z.object({
  name: HarnessPackageNameSchema,
  version: HarnessPackageVersionSchema,
  registry: z
    .string()
    .url()
    .refine((value) => value.startsWith("https://"), {
      message: "Registry must use HTTPS",
    })
    .optional(),
  // Full install spec from the market index. npm entries use `name@version`;
  // git/tarball entries carry an alternative distribution URL so the installer
  // never forces a public-registry lookup for a package that is not published.
  spec: z.string().trim().min(1).max(2048).optional(),
  sourceType: z.enum(["npm", "git", "tarball"]).optional(),
  repository: z
     .string()
     .url()
     .refine((value) => value.startsWith("https://"), {
       message: "Repository must use HTTPS",
     })
     .optional(),
  compatibilityOverride: HarnessPackageVersionSchema.optional(),
  timeoutMs: z.number().int().min(10_000).max(600_000).optional(),
  panelId: z.string().trim().max(80).optional(),
  settingsSection: z.string().trim().max(80).optional(),
});

export const HarnessBundleInstallResultSchema = z.object({
  ok: z.boolean(),
  name: HarnessPackageNameSchema,
  version: HarnessPackageVersionSchema,
  message: z.string(),
  reloadScheduled: z.boolean(),
  // Structured failure classification so the client can render a blocking
  // conflict dialog instead of a raw installer stack trace.
  errorCode: z
    .enum([
      "compatibility-conflict",
      "not-published",
      "registry-unavailable",
      "install-failed",
    ])
    .optional(),
});

export const AgentTaskModeSchema = z.enum(["执行", "计划", "问答"]);

export const AgentTaskStatusSchema = z.enum([
  "queued",
  "running",
  "waiting_approval",
  "completed",
  "failed",
  "cancelled",
]);

export const AgentUsageSchema = z.object({
  used: z.number().nonnegative(),
  size: z.number().nonnegative(),
  cost: z.number().nonnegative().nullable(),
  currency: z.string().nullable(),
});

export const AgentToolCallSchema = z.object({
  id: z.string(),
  title: z.string(),
  name: z.string().nullable(),
  kind: z.string().nullable(),
  status: z.enum(["pending", "in_progress", "completed", "failed"]),
  input: z.string().nullable(),
  output: z.string().nullable(),
  updatedAt: z.string(),
});

export const AgentPermissionOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  kind: z.enum(["allow_once", "allow_always", "reject_once", "reject_always"]),
});

export const AgentPermissionRequestSchema = z.object({
  id: z.string(),
  title: z.string(),
  toolCallId: z.string(),
  options: z.array(AgentPermissionOptionSchema),
  requestedAt: z.string(),
  resolvedAt: z.string().nullable(),
  resolution: z.string().nullable(),
});

export const AgentTaskSchema = z.object({
  id: z.string(),
  sessionId: z.string().nullable(),
  prompt: z.string(),
  mode: AgentTaskModeSchema,
  workspace: z.string(),
  status: AgentTaskStatusSchema,
  answer: z.string(),
  thought: z.string(),
  error: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  usage: AgentUsageSchema.nullable(),
  toolCalls: z.array(AgentToolCallSchema),
  permissions: z.array(AgentPermissionRequestSchema),
});

export const AgentTaskEventSchema = z.object({
  sequence: z.number().int().nonnegative(),
  at: z.string(),
  task: AgentTaskSchema,
});

export const AgentModelSettingsSchema = z.object({
  provider: z.literal("deepseek-official"),
  model: z.string().min(1),
  baseUrl: z.string().url().nullable(),
  apiKeyConfigured: z.boolean(),
});

export const SaveAgentModelSettingsSchema = z.object({
  baseUrl: z.string().trim().url().nullable(),
  apiKey: z.string().trim().max(8_192).nullable(),
});

export const StartAgentTaskSchema = z.object({
  id: z.string().min(1).max(128).regex(/^[A-Za-z0-9-]+$/),
  prompt: z.string().trim().min(1).max(20_000),
  mode: AgentTaskModeSchema,
  workspace: z.string().min(1),
});

export const WorkspaceEntrySchema = z.object({
  path: z.string(),
  name: z.string(),
  parent: z.string(),
  kind: z.enum(["file", "directory"]),
  size: z.number().int().nonnegative(),
  modifiedAt: z.string(),
  extension: z.string().nullable(),
});

export const WorkspaceIndexSchema = z.object({
  root: z.string(),
  generatedAt: z.string(),
  entryLimit: z.number().int().positive(),
  truncated: z.boolean(),
  skippedEntries: z.number().int().nonnegative(),
  totalFiles: z.number().int().nonnegative(),
  totalDirectories: z.number().int().nonnegative(),
  totalBytes: z.number().int().nonnegative(),
  entries: z.array(WorkspaceEntrySchema),
  recentFiles: z.array(WorkspaceEntrySchema),
});

export const WorkspaceFilePreviewSchema = z.object({
  path: z.string(),
  name: z.string(),
  extension: z.string().nullable(),
  size: z.number().int().nonnegative(),
  modifiedAt: z.string(),
  kind: z.enum(["text", "unsupported"]),
  content: z.string().nullable(),
  truncated: z.boolean(),
});

export const SkillMutationResultSchema = z.object({
  ok: z.boolean(),
  canceled: z.boolean(),
  name: z.string().nullable(),
  path: z.string().nullable(),
  message: z.string(),
});

export const CreateSkillRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().min(1).max(2_000),
  whenToUse: z.string().trim().max(4_000).nullable(),
  instructions: z.string().trim().min(1).max(50_000),
  modelInvocable: z.boolean(),
  userInvocable: z.boolean(),
  icon: z
    .enum([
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
    ])
    .optional(),
  color: z
    .enum(["blue", "green", "amber", "violet", "slate", "cyan", "rose"])
    .optional(),
});

export const SkillVisualMetadataSchema = z.object({
  name: z.string(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
  market: z
    .object({
      source: z.enum(["skillhub", "clawhub", "skillsh"]),
      id: z.string(),
      origin: z.string(),
      iconUrl: z.string().url().nullable(),
      downloads: z.number().int().nonnegative().nullable(),
      installs: z.number().int().nonnegative().nullable(),
      stars: z.number().int().nonnegative().nullable(),
    })
    .nullable()
    .default(null),
});

export const SkillMarketSourceSchema = z.enum([
  "all",
  "skillhub",
  "clawhub",
  "skillsh",
]);

const SkillMarketIdentifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/);

export const SkillMarketEntrySchema = z.object({
  id: z.string().min(1).max(768),
  source: z.enum(["skillhub", "clawhub", "skillsh"]),
  name: z.string().min(1).max(256),
  summary: z.string().max(8_192),
  owner: z.string().max(128).nullable(),
  slug: z.string().max(128).nullable(),
  repository: z.string().max(257).nullable(),
  skillId: z.string().max(128).nullable(),
  iconUrl: z.string().url().max(2_048).nullable().default(null),
  downloads: z.number().int().nonnegative().nullable(),
  installs: z.number().int().nonnegative().nullable(),
  stars: z.number().int().nonnegative().nullable(),
});

export const SkillMarketSearchRequestSchema = z.object({
  query: z.string().trim().max(100),
  source: SkillMarketSourceSchema.default("all"),
});

export const SkillMarketInstallRequestSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("skillhub"),
    owner: SkillMarketIdentifierSchema,
    slug: SkillMarketIdentifierSchema,
    name: z.string().trim().min(1).max(256),
  }),
  z.object({
    source: z.literal("clawhub"),
    owner: SkillMarketIdentifierSchema,
    slug: SkillMarketIdentifierSchema,
    name: z.string().trim().min(1).max(256),
  }),
  z.object({
    source: z.literal("skillsh"),
    repository: z
      .string()
      .trim()
      .min(3)
      .max(257)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*$/),
    skillId: SkillMarketIdentifierSchema,
    name: z.string().trim().min(1).max(256),
  }),
]);

export const PluginPopularitySchema = z.object({
  packageName: z.string(),
  monthlyDownloads: z.number().int().nonnegative(),
  weeklyDownloads: z.number().int().nonnegative(),
  popularity: z.number().min(0),
});

export const PluginStarsSchema = z.object({
  repository: z.string(),
  stars: z.number().int().nonnegative(),
});

export const ExpertCatalogEntrySchema = z.object({
  id: z.string().min(1).max(160),
  name: z.string().min(1).max(160),
  profession: z.string().min(1).max(240),
  description: z.string().max(8_192),
  categoryId: z.string().max(128),
  category: z.string().max(128),
  avatar: z
    .union([
      z.string().url(),
      z.string().regex(/^asset:expert\/[A-Za-z0-9._-]+$/),
    ])
    .nullable(),
  tags: z.array(z.string().max(80)).max(24),
  quickPrompts: z.array(z.string().max(2_000)).max(12),
  defaultPrompt: z.string().max(4_000),
  installed: z.boolean(),
  presetId: z.string().nullable(),
  state: z
    .enum(["not-installed", "connecting", "ready", "failed"])
    .default("not-installed"),
  verified: z.boolean().default(false),
  lastError: z.string().nullable().default(null),
});

export const ExpertCatalogSchema = z.object({
  generatedAt: z.string(),
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
    }),
  ),
  entries: z.array(ExpertCatalogEntrySchema),
});

export const ConnectorCatalogEntrySchema = z.object({
  id: z.string().min(1).max(160),
  name: z.string().min(1).max(160),
  description: z.string().max(8_192),
  serverName: z.string().min(1).max(64),
  transport: z.enum(["stdio", "streamable-http"]),
  url: z.string().url().nullable(),
  logo: z
    .string()
    .max(2_048)
    .regex(/^(https:\/\/|asset:connector\/)/)
    .nullable()
    .default(null),
  category: z.string().max(80).default("办公协作"),
  tags: z.array(z.string().max(80)).max(24).default([]),
  homepage: z.string().url().nullable().default(null),
  loginUrl: z.string().url().nullable().default(null),
  authMode: z.string().max(64),
  authorizationMode: z
    .enum(["oauth", "token", "public", "unknown"])
    .default("unknown"),
  providerActionUrl: z.string().url().nullable().default(null),
  requiresAuthorization: z.boolean(),
  authorizationPhase: z.string().max(40).nullable().default(null),
  authorizationUrl: z.string().url().nullable().default(null),
  authorizationError: z.string().max(4_000).nullable().default(null),
  authorizationSupported: z.boolean().default(false),
  credential: z
    .object({
      ref: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/),
      label: z.string().min(1).max(160),
      placeholder: z.string().max(1_000).nullable().default(null),
      help: z.string().max(4_000).nullable().default(null),
      documentationUrl: z.string().url().nullable().default(null),
      location: z.enum(["url", "header"]),
      headerName: z.string().max(160).nullable().default(null),
      headerPrefix: z.string().max(80).nullable().default(null),
      configured: z.boolean().default(false),
    })
    .nullable()
    .default(null),
  examples: z.array(z.string().max(2_000)).max(12),
  installed: z.boolean(),
  state: z.enum([
    "not-installed",
    "installing",
    "connecting",
    "authorization-required",
    "ready",
    "failed",
    "disabled",
  ]),
  lastError: z.string().nullable(),
});

export const ConnectorCatalogSchema = z.object({
  generatedAt: z.string(),
  categories: z
    .array(z.object({ id: z.string(), name: z.string() }))
    .default([]),
  entries: z.array(ConnectorCatalogEntrySchema),
});

export const ConnectorAssetRequestSchema = z.object({
  url: z.string().url().max(2_048),
});

export const ConnectorAssetResultSchema = z.object({
  ok: z.boolean(),
  dataUrl: z.string().nullable(),
  message: z.string().nullable(),
});

export const ReadConnectorAssetRequestSchema = z.object({
  path: z
    .string()
    .max(512)
    .regex(/^(asset:)?connector\/[A-Za-z0-9._-]+$/),
});

export const InstallExpertResultSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
  id: z.string().nullable(),
  presetId: z.string().nullable(),
});

export const InstallConnectorResultSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
  id: z.string().nullable(),
  serverName: z.string().nullable(),
  phase: z
    .enum([
      "configured",
      "authorization-required",
      "authorized",
      "connected",
      "failed",
    ])
    .default("configured"),
  authorizationUrl: z.string().url().nullable().default(null),
});

export const AddCustomConnectorRequestSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240).default(""),
  serverName: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid MCP server name"),
  url: z
    .string()
    .trim()
    .url()
    .refine((value) => value.startsWith("https://"), {
      message: "MCP URL must use HTTPS",
    }),
});

export const SaveConnectorCredentialRequestSchema = z.object({
  id: z.string().trim().min(1).max(160),
  value: z
    .string()
    .min(1)
    .max(16_384)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), {
      message: "Credential contains unsupported control characters",
    }),
});

export const CompleteConnectorOAuthRequestSchema = z.object({
  id: z.string().trim().min(1).max(160),
  callbackUrl: z.string().trim().min(1).max(8_192),
});

export const ConnectorCredentialResultSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
  id: z.string().nullable(),
  credentialConfigured: z.boolean().default(false),
  state: z
    .enum([
      "not-installed",
      "installing",
      "connecting",
      "authorization-required",
      "ready",
      "failed",
      "disabled",
    ])
    .default("failed"),
});

export type RuntimeState = z.infer<typeof RuntimeStateSchema>;
export type RuntimeCompatibility = z.infer<typeof RuntimeCompatibilitySchema>;
export type ConnectorState = z.infer<typeof ConnectorStateSchema>;
export type RuntimeStatus = z.infer<typeof RuntimeStatusSchema>;
export type PluginRecoveryCandidate = z.infer<typeof PluginRecoveryCandidateSchema>;
export type PluginRecoveryReport = z.infer<typeof PluginRecoveryReportSchema>;
export type ConnectorTool = z.infer<typeof ConnectorToolSchema>;
export type ConnectorStatus = z.infer<typeof ConnectorStatusSchema>;
export type IsolationCheck = z.infer<typeof IsolationCheckSchema>;
export type IsolationReport = z.infer<typeof IsolationReportSchema>;
export type ActivityItem = z.infer<typeof ActivityItemSchema>;
export type DashboardSnapshot = z.infer<typeof DashboardSnapshotSchema>;
export type ActionResult = z.infer<typeof ActionResultSchema>;
export type HarnessReloadResult = z.infer<typeof HarnessReloadResultSchema>;
export type HarnessLaunchIntent = z.infer<typeof HarnessLaunchIntentSchema>;
export type BundleInstallReadinessRequest = z.infer<
  typeof BundleInstallReadinessRequestSchema
>;
export type HarnessBundleInstallRequest = z.infer<
  typeof HarnessBundleInstallRequestSchema
>;
export type HarnessBundleInstallResult = z.infer<
  typeof HarnessBundleInstallResultSchema
>;
export type AgentTaskMode = z.infer<typeof AgentTaskModeSchema>;
export type AgentTaskStatus = z.infer<typeof AgentTaskStatusSchema>;
export type AgentUsage = z.infer<typeof AgentUsageSchema>;
export type AgentToolCall = z.infer<typeof AgentToolCallSchema>;
export type AgentPermissionOption = z.infer<typeof AgentPermissionOptionSchema>;
export type AgentPermissionRequest = z.infer<typeof AgentPermissionRequestSchema>;
export type AgentTask = z.infer<typeof AgentTaskSchema>;
export type AgentTaskEvent = z.infer<typeof AgentTaskEventSchema>;
export type AgentModelSettings = z.infer<typeof AgentModelSettingsSchema>;
export type SaveAgentModelSettings = z.infer<typeof SaveAgentModelSettingsSchema>;
export type StartAgentTask = z.infer<typeof StartAgentTaskSchema>;
export type WorkspaceEntry = z.infer<typeof WorkspaceEntrySchema>;
export type WorkspaceIndex = z.infer<typeof WorkspaceIndexSchema>;
export type WorkspaceFilePreview = z.infer<typeof WorkspaceFilePreviewSchema>;
export type SkillMutationResult = z.infer<typeof SkillMutationResultSchema>;
export type CreateSkillRequest = z.infer<typeof CreateSkillRequestSchema>;
export type SkillVisualMetadata = z.infer<typeof SkillVisualMetadataSchema>;
export type SkillMarketSource = z.infer<typeof SkillMarketSourceSchema>;
export type SkillMarketEntry = z.infer<typeof SkillMarketEntrySchema>;
export type SkillMarketSearchRequest = z.infer<
  typeof SkillMarketSearchRequestSchema
>;
export type SkillMarketInstallRequest = z.infer<
  typeof SkillMarketInstallRequestSchema
>;
export type PluginPopularity = z.infer<typeof PluginPopularitySchema>;
export type PluginStars = z.infer<typeof PluginStarsSchema>;
export type ExpertCatalogEntry = z.infer<typeof ExpertCatalogEntrySchema>;
export type ExpertCatalog = z.infer<typeof ExpertCatalogSchema>;
export type ConnectorCatalogEntry = z.infer<
  typeof ConnectorCatalogEntrySchema
>;
export type ConnectorCatalog = z.infer<typeof ConnectorCatalogSchema>;
export type ConnectorAssetRequest = z.infer<
  typeof ConnectorAssetRequestSchema
>;
export type ConnectorAssetResult = z.infer<
  typeof ConnectorAssetResultSchema
>;
export type InstallExpertResult = z.infer<typeof InstallExpertResultSchema>;
export type InstallConnectorResult = z.infer<
  typeof InstallConnectorResultSchema
>;
export type AddCustomConnectorRequest = z.infer<
  typeof AddCustomConnectorRequestSchema
>;
export type SaveConnectorCredentialRequest = z.infer<
  typeof SaveConnectorCredentialRequestSchema
>;
export type ConnectorCredentialResult = z.infer<
  typeof ConnectorCredentialResultSchema
>;
export type CompleteConnectorOAuthRequest = z.infer<
  typeof CompleteConnectorOAuthRequestSchema
>;

export interface ConfigureLocalModelRequest {
  baseURL: string;
  key: string;
  route?: string;
  model?: string;
}

export interface ConfigureLocalModelResult {
  provider: string;
  model: string;
  contextWindow?: number;
  maxTokens?: number;
  reasoning?: string;
  reasoningEfforts?: Record<string, string>;
}

export interface CoreAgentBridge {
  getSnapshot(): Promise<DashboardSnapshot>;
  startRuntime(): Promise<ActionResult>;
  stopRuntime(): Promise<ActionResult>;
  restartRuntime(): Promise<ActionResult>;
  repairPluginMarket(): Promise<ActionResult>;
  getPluginCatalogIndexUrl(): Promise<string | null>;
  startConnector(id: string): Promise<ActionResult>;
  crashConnector(id: string): Promise<ActionResult>;
  restartConnector(id: string): Promise<ActionResult>;
  stopConnector(id: string): Promise<ActionResult>;
  refreshIsolation(): Promise<ActionResult>;
  getAgentTasks(): Promise<AgentTask[]>;
  getAgentModelSettings(): Promise<AgentModelSettings>;
  saveAgentModelSettings(
    settings: SaveAgentModelSettings,
  ): Promise<AgentModelSettings>;
  configureLocalModel(
    request: ConfigureLocalModelRequest,
  ): Promise<ConfigureLocalModelResult>;
  startAgentTask(request: StartAgentTask): Promise<AgentTask>;
  cancelAgentTask(taskId: string): Promise<AgentTask>;
  respondAgentPermission(
    taskId: string,
    permissionId: string,
    optionId: string,
  ): Promise<AgentTask>;
  getWorkspaceIndex(): Promise<WorkspaceIndex>;
  getWorkspaceFilePreview(path: string): Promise<WorkspaceFilePreview>;
  importSkill(source: "file" | "folder"): Promise<SkillMutationResult>;
  createSkill(request: CreateSkillRequest): Promise<SkillMutationResult>;
  listSkillMetadata(): Promise<SkillVisualMetadata[]>;
  searchSkillMarket(
    request: SkillMarketSearchRequest,
  ): Promise<SkillMarketEntry[]>;
  installSkillFromMarket(
    request: SkillMarketInstallRequest,
  ): Promise<SkillMutationResult>;
  getPluginPopularity(packageNames: string[]): Promise<PluginPopularity[]>;
  getPluginStars(repositories: string[]): Promise<PluginStars[]>;
  listExperts(): Promise<ExpertCatalog>;
  installExpert(id: string): Promise<InstallExpertResult>;
  removeExpert(id: string): Promise<InstallExpertResult>;
  listConnectorCatalog(): Promise<ConnectorCatalog>;
  installConnector(id: string): Promise<InstallConnectorResult>;
  authorizeConnector(id: string): Promise<InstallConnectorResult>;
  removeConnector(id: string): Promise<InstallConnectorResult>;
  addCustomConnector(
    request: AddCustomConnectorRequest,
  ): Promise<InstallConnectorResult>;
  saveConnectorCredential(
    request: SaveConnectorCredentialRequest,
  ): Promise<ConnectorCredentialResult>;
  completeConnectorOAuth(
    request: CompleteConnectorOAuthRequest,
  ): Promise<InstallConnectorResult>;
  cacheRemoteImage(url: string): Promise<ConnectorAssetResult>;
  readConnectorAsset(path: string): Promise<ConnectorAssetResult>;
  readExpertAvatar(path: string): Promise<ConnectorAssetResult>;
  requestHarnessReload(request?: {
    panelId?: string;
    settingsSection?: string;
  }): Promise<HarnessReloadResult>;
  refreshHarnessPage(request?: {
    panelId?: string;
    settingsSection?: string;
  }): Promise<HarnessReloadResult>;
  consumeHarnessLaunchIntent(): Promise<HarnessLaunchIntent>;
  waitForBundleInstall(
    request: BundleInstallReadinessRequest,
  ): Promise<HarnessReloadResult>;
  installHarnessBundle(
    request: HarnessBundleInstallRequest,
  ): Promise<HarnessBundleInstallResult>;
  openExternalUrl(url: string): Promise<ActionResult>;
  getPluginRecovery(): Promise<PluginRecoveryReport>;
  disableRecoveryPlugin(name: string): Promise<ActionResult>;
  removeRecoveryPlugin(name: string): Promise<ActionResult>;
  retryPluginRecovery(): Promise<ActionResult>;
  enterSafeMode(): Promise<ActionResult>;
  onAgentEvent(listener: (event: AgentTaskEvent) => void): () => void;
}
