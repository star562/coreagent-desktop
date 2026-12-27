import { randomBytes } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import {
  Document,
  isMap as isYamlMap,
  isScalar as isYamlScalar,
  isSeq as isYamlSeq,
  parseDocument,
  type YAMLMap,
} from "yaml";

export interface NormalizedOpenAiModel {
  id: string;
  name?: string;
  contextWindow?: number;
  maxTokens?: number;
}

export interface FetchOpenAiCompatibleModelOptions {
  baseURL: string;
  key?: string;
  route?: string;
  model?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface OpenAiCompatibleModelProbe {
  baseURL: string;
  route: string;
  apiKeyEnv: string;
  model: NormalizedOpenAiModel;
}

export interface UpsertOpenAiProviderConfigInput {
  patchPath: string;
  route: string;
  baseURL: string;
  apiKeyEnv: string;
  model: NormalizedOpenAiModel;
}

export interface UpsertOpenAiProviderConfigResult {
  changed: boolean;
  provider: string;
  model: string;
}

const CONTEXT_WINDOW_PATHS = [
  ["contextWindow"],
  ["context_window"],
  ["context_length"],
  ["max_input_tokens"],
  ["limit", "context"],
  ["max_model_len"],
  ["maximum_context_tokens"],
] as const;

const MAX_OUTPUT_TOKEN_PATHS = [
  ["maxOutputTokens"],
  ["max_output_tokens"],
  ["maxTokens"],
  ["max_tokens"],
  ["limit", "output"],
  ["top_provider", "max_completion_tokens"],
] as const;

const MODEL_NAME_PATHS = [
  ["name"],
  ["display_name"],
  ["displayName"],
] as const;

const LLM_PI_AI_ENTRY_ID = "llm-pi-ai";
const LLM_PI_AI_PLUGIN_NAME = "@deepseek-ai/dsh-llm-pi-ai";

// Detection only: older CoreAgent builds injected this value as a guessed
// output cap. It is never used as a configuration default.
const LEGACY_INFERRED_MAX_TOKENS = 32_768;
const LEGACY_MIGRATION_EXCLUDED_ROUTES = new Set([
  "omlx",
  "qwen-token-plan-cn",
  "azureopenai",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scalarString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function readPath(
  value: Record<string, unknown>,
  path: readonly string[],
): unknown {
  let current: unknown = value;
  for (const key of path) {
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return current;
}

function positiveInteger(value: unknown): number | undefined {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return undefined;
    const floored = Math.floor(value);
    return floored >= 1 ? floored : undefined;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return undefined;
    const floored = Math.floor(parsed);
    return floored >= 1 ? floored : undefined;
  }
  return undefined;
}

function firstPositiveInteger(
  raw: Record<string, unknown>,
  paths: readonly (readonly string[])[],
): number | undefined {
  for (const path of paths) {
    const parsed = positiveInteger(readPath(raw, path));
    if (parsed !== undefined) return parsed;
  }
  return undefined;
}

function firstString(
  raw: Record<string, unknown>,
  paths: readonly (readonly string[])[],
): string | undefined {
  for (const path of paths) {
    const value = scalarString(readPath(raw, path));
    if (value !== undefined) return value;
  }
  return undefined;
}

function normalizeModelId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const id = value.trim();
  if (id === "" || /[\u0000-\u001f\u007f]/.test(id)) return undefined;
  return id;
}

export function normalizeOpenAiModel(
  raw: unknown,
  idHint?: string,
): NormalizedOpenAiModel | undefined {
  if (!isRecord(raw)) return undefined;
  const id = normalizeModelId(scalarString(idHint) ?? raw.id);
  if (id === undefined) return undefined;
  const model: NormalizedOpenAiModel = { id };
  const name = firstString(raw, MODEL_NAME_PATHS);
  if (name !== undefined) model.name = name;
  const contextWindow = firstPositiveInteger(raw, CONTEXT_WINDOW_PATHS);
  if (contextWindow !== undefined) model.contextWindow = contextWindow;
  const maxTokens = firstPositiveInteger(raw, MAX_OUTPUT_TOKEN_PATHS);
  // 调用层输出预算兜底：防止思考 token 吃光小预算导致 finish_reason=length 截断。
  model.maxTokens = Math.max(maxTokens ?? 0, 8192);
  return model;
}

export function parseOpenAiModelListing(
  payload: unknown,
): NormalizedOpenAiModel[] {
  if (!isRecord(payload)) return [];
  const seen = new Set<string>();
  const models: NormalizedOpenAiModel[] = [];
  const push = (model: NormalizedOpenAiModel | undefined): void => {
    if (model === undefined || seen.has(model.id)) return;
    seen.add(model.id);
    models.push(model);
  };

  if (Array.isArray(payload.data)) {
    for (const row of payload.data) push(normalizeOpenAiModel(row));
    return models;
  }
  if (Array.isArray(payload.models)) {
    for (const row of payload.models) push(normalizeOpenAiModel(row));
    return models;
  }
  if (isRecord(payload.models)) {
    for (const [key, row] of Object.entries(payload.models)) {
      if (!isRecord(row)) continue;
      push(normalizeOpenAiModel(row, scalarString(key)));
    }
  }
  return models;
}

export function defaultCredentialRef(route: string): string {
  return `${route.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}_API_KEY`;
}

function resolveProviderRoute(baseURL: URL, requested?: string): string {
  const explicit = scalarString(requested);
  if (explicit !== undefined) {
    const normalized = explicit
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!/^[a-z][a-z0-9-]*$/.test(normalized)) {
      throw new Error("供应商名称需以字母开头，仅含小写字母、数字、连字符");
    }
    return normalized;
  }
  const host = baseURL.hostname
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const normalized = host === "" ? "local" : host;
  return /^[a-z]/.test(normalized) ? normalized : `local-${normalized}`;
}

export async function fetchOpenAiCompatibleModel(
  options: FetchOpenAiCompatibleModelOptions,
): Promise<OpenAiCompatibleModelProbe> {
  const rawBaseURL = scalarString(String(options.baseURL ?? ""));
  if (rawBaseURL === undefined) {
    throw new Error("本地模型地址无效，请填写 http(s)://host:port/v1");
  }
  let url: URL;
  try {
    url = new URL(rawBaseURL);
  } catch {
    throw new Error("本地模型地址无效，请填写 http(s)://host:port/v1");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("本地模型地址只支持 http/https");
  }

  const baseURL = url.toString().replace(/\/+$/, "");
  const route = resolveProviderRoute(url, options.route);
  const apiKeyEnv = defaultCredentialRef(route);
  const key = String(options.key ?? "").trim();
  const fetchImpl = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchImpl(`${baseURL}/models`, {
      ...(key === ""
        ? {}
        : { headers: { authorization: `Bearer ${key}` } }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`探测失败：无法连接 ${baseURL}/models（${detail}）`);
  }
  if (!response.ok) {
    throw new Error(`探测失败：GET /models 返回 HTTP ${response.status}`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("探测失败：/models 返回内容不是有效 JSON");
  }
  const models = parseOpenAiModelListing(payload);
  if (models.length === 0) {
    throw new Error("探测失败：/models 没有返回可用模型");
  }
  const wanted = String(options.model ?? "").trim();
  const model =
    (wanted === ""
      ? undefined
      : models.find((entry) => entry.id === wanted)) ?? models[0];
  if (model === undefined) {
    throw new Error("探测失败：/models 没有返回可用模型");
  }
  return { baseURL, route, apiKeyEnv, model };
}

function renderYaml(document: Document): string {
  const rendered = document.toString();
  return rendered.endsWith("\n") ? rendered : `${rendered}\n`;
}

function writeFileAtomic(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temp = join(
    dirname(path),
    `.${basename(path)}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`,
  );
  try {
    writeFileSync(temp, content, { mode: 0o600 });
    chmodSync(temp, 0o600);
    renameSync(temp, path);
    chmodSync(path, 0o600);
  } catch (error) {
    try {
      unlinkSync(temp);
    } catch {
      // The temp file may not exist or may already have been renamed.
    }
    throw error;
  }
}

function modelNodeValue(
  model: NormalizedOpenAiModel,
): Record<string, unknown> {
  const value: Record<string, unknown> = { id: model.id };
  if (model.name !== undefined) value.name = model.name;
  if (model.contextWindow !== undefined) {
    value.contextWindow = model.contextWindow;
  }
  if (model.maxTokens !== undefined) value.maxTokens = model.maxTokens;
  return value;
}

function applyModelFields(
  node: YAMLMap,
  model: NormalizedOpenAiModel,
): boolean {
  let changed = false;
  if (node.get("id") !== model.id) {
    node.set("id", model.id);
    changed = true;
  }
  if (model.name !== undefined && node.get("name") !== model.name) {
    node.set("name", model.name);
    changed = true;
  }
  if (
    model.contextWindow !== undefined &&
    node.get("contextWindow") !== model.contextWindow
  ) {
    node.set("contextWindow", model.contextWindow);
    changed = true;
  }
  if (
    model.maxTokens !== undefined &&
    node.get("maxTokens") !== model.maxTokens
  ) {
    node.set("maxTokens", model.maxTokens);
    changed = true;
  }
  return changed;
}

function parsePatchDocument(patchPath: string): Document {
  if (!existsSync(patchPath)) return new Document([]);
  const text = readFileSync(patchPath, "utf8");
  if (text.trim() === "") return new Document([]);
  const document = parseDocument(text, { prettyErrors: true });
  if (document.errors.length > 0) {
    const detail = document.errors.map((error) => error.message).join("; ");
    throw new Error(`Refusing to modify invalid cordis.patch.yml: ${detail}`);
  }
  return document;
}

export function upsertOpenAiCompatibleProviderConfig(
  input: UpsertOpenAiProviderConfigInput,
): UpsertOpenAiProviderConfigResult {
  const document = parsePatchDocument(input.patchPath);
  if (!isYamlSeq(document.contents)) {
    throw new Error(
      "Refusing to modify cordis.patch.yml because its root is not a sequence",
    );
  }
  const root = document.contents;
  let changed = false;

  let llmEntry: YAMLMap | undefined;
  for (const row of root.items) {
    if (!isYamlMap(row) || row.get("id") !== LLM_PI_AI_ENTRY_ID) continue;
    if (llmEntry !== undefined) {
      throw new Error(
        `Refusing to modify cordis.patch.yml because entry "${LLM_PI_AI_ENTRY_ID}" is duplicated`,
      );
    }
    llmEntry = row;
  }
  if (llmEntry === undefined) {
    root.add(
      document.createNode({
        id: LLM_PI_AI_ENTRY_ID,
        name: LLM_PI_AI_PLUGIN_NAME,
        config: { providers: {} },
      }),
    );
    const added = root.items[root.items.length - 1];
    if (!isYamlMap(added)) {
      throw new Error("Failed to create llm-pi-ai entry");
    }
    llmEntry = added;
    changed = true;
  }

  let config = llmEntry.get("config");
  if (config === undefined) {
    llmEntry.set("config", document.createNode({ providers: {} }));
    config = llmEntry.get("config");
    changed = true;
  } else if (!isYamlMap(config)) {
    throw new Error(
      'Refusing to modify cordis.patch.yml because entry "llm-pi-ai" config is not a map',
    );
  }
  if (!isYamlMap(config)) {
    throw new Error(
      'Refusing to modify cordis.patch.yml because entry "llm-pi-ai" config is not a map',
    );
  }

  let providers = config.get("providers");
  if (providers === undefined) {
    config.set("providers", document.createNode({}));
    providers = config.get("providers");
    changed = true;
  } else if (!isYamlMap(providers)) {
    throw new Error(
      "Refusing to modify cordis.patch.yml because llm-pi-ai.config.providers is not a map",
    );
  }
  if (!isYamlMap(providers)) {
    throw new Error(
      "Refusing to modify cordis.patch.yml because llm-pi-ai.config.providers is not a map",
    );
  }

  const provider = providers.get(input.route);
  if (provider === undefined) {
    providers.set(
      input.route,
      document.createNode({
        baseURL: input.baseURL,
        apiKeyEnv: input.apiKeyEnv,
        api: "openai-completions",
        models: [modelNodeValue(input.model)],
      }),
    );
    changed = true;
  } else if (!isYamlMap(provider)) {
    throw new Error(
      `Refusing to modify cordis.patch.yml because provider "${input.route}" is not a map`,
    );
  } else {
    if (provider.get("baseURL") !== input.baseURL) {
      provider.set("baseURL", input.baseURL);
      changed = true;
    }
    if (provider.get("apiKeyEnv") !== input.apiKeyEnv) {
      provider.set("apiKeyEnv", input.apiKeyEnv);
      changed = true;
    }
    if (provider.get("api") !== "openai-completions") {
      provider.set("api", "openai-completions");
      changed = true;
    }
    const models = provider.get("models");
    if (models === undefined) {
      provider.set(
        "models",
        document.createNode([modelNodeValue(input.model)]),
      );
      changed = true;
    } else if (!isYamlSeq(models)) {
      throw new Error(
        `Refusing to modify cordis.patch.yml because provider "${input.route}" models is not a sequence`,
      );
    } else {
      let target: YAMLMap | undefined;
      for (const item of models.items) {
        if (isYamlMap(item) && item.get("id") === input.model.id) {
          target = item;
          break;
        }
      }
      if (target === undefined) {
        models.add(document.createNode(modelNodeValue(input.model)));
        changed = true;
      } else if (applyModelFields(target, input.model)) {
        changed = true;
      }
    }
  }

  if (changed) writeFileAtomic(input.patchPath, renderYaml(document));
  return { changed, provider: input.route, model: input.model.id };
}

export function migrateLegacyCoreAgentModelConfig(
  document: Document,
): boolean {
  if (!isYamlSeq(document.contents)) return false;
  let changed = false;
  for (const row of document.contents.items) {
    if (!isYamlMap(row) || row.get("id") !== LLM_PI_AI_ENTRY_ID) continue;
    const config = row.get("config");
    if (!isYamlMap(config)) continue;
    const providers = config.get("providers");
    if (!isYamlMap(providers)) continue;
    for (const pair of providers.items) {
      const route =
        isYamlScalar(pair.key) && typeof pair.key.value === "string"
          ? pair.key.value
          : undefined;
      if (
        route === undefined ||
        route === "" ||
        LEGACY_MIGRATION_EXCLUDED_ROUTES.has(route)
      ) {
        continue;
      }
      const provider = pair.value;
      if (!isYamlMap(provider)) continue;
      if (provider.get("api") !== "openai-completions") continue;
      if (provider.get("apiKeyEnv") !== defaultCredentialRef(route)) continue;
      const models = provider.get("models");
      if (!isYamlSeq(models) || models.items.length !== 1) continue;
      const model = models.items[0];
      if (!isYamlMap(model)) continue;
      const modelId = model.get("id");
      if (typeof modelId !== "string" || modelId === "") continue;
      if (model.get("name") !== modelId) continue;
      if (model.get("maxTokens") !== LEGACY_INFERRED_MAX_TOKENS) continue;
      if (!model.has("reasoning")) continue;
      model.delete("reasoning");
      model.delete("maxTokens");
      changed = true;
    }
  }
  return changed;
}

export function writeCredentialRef(
  credentialsPath: string,
  ref: string,
  key: string,
): boolean {
  const normalizedRef = ref.trim();
  if (!/^[A-Z][A-Z0-9_]*$/.test(normalizedRef)) {
    throw new Error(`凭据引用无效：${ref}`);
  }
  const secret = String(key ?? "").trim();
  const filename = basename(credentialsPath);

  let document: Document;
  if (!existsSync(credentialsPath)) {
    document = new Document({ version: 1, refs: {}, records: {} });
  } else {
    const text = readFileSync(credentialsPath, "utf8");
    if (text.trim() === "") {
      document = new Document({ version: 1, refs: {}, records: {} });
    } else {
      document = parseDocument(text, { prettyErrors: true });
      if (document.errors.length > 0) {
        const detail = document.errors
          .map((error) => error.message)
          .join("; ");
        throw new Error(`Refusing to modify invalid ${filename}: ${detail}`);
      }
      if (document.contents === null) {
        document.contents = document.createNode({
          version: 1,
          refs: {},
          records: {},
        });
      }
      if (!isYamlMap(document.contents)) {
        throw new Error(
          `Refusing to modify ${filename} because its root is not a map`,
        );
      }
    }
  }
  if (!isYamlMap(document.contents)) {
    throw new Error(
      `Refusing to modify ${filename} because its root is not a map`,
    );
  }
  const root = document.contents;
  let changed = false;

  if (secret === "") {
    const refs = root.get("refs");
    if (refs !== undefined) {
      if (!isYamlMap(refs)) {
        throw new Error(
          `Refusing to modify invalid ${filename}: refs is not a map`,
        );
      }
      if (refs.has(normalizedRef)) {
        refs.delete(normalizedRef);
        changed = true;
      }
    }
  } else {
    let refs = root.get("refs");
    if (refs === undefined) {
      root.set("refs", document.createNode({}));
      refs = root.get("refs");
      changed = true;
    } else if (!isYamlMap(refs)) {
      throw new Error(
        `Refusing to modify invalid ${filename}: refs is not a map`,
      );
    }
    if (!isYamlMap(refs)) {
      throw new Error(
        `Refusing to modify invalid ${filename}: refs is not a map`,
      );
    }
    if (refs.get(normalizedRef) !== secret) {
      refs.set(normalizedRef, secret);
      changed = true;
    }
  }

  if (changed) writeFileAtomic(credentialsPath, renderYaml(document));
  if (existsSync(credentialsPath)) chmodSync(credentialsPath, 0o600);
  return changed;
}
