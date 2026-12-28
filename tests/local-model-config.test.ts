import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  fetchOpenAiCompatibleModel,
  migrateLegacyCoreAgentModelConfig,
  normalizeOpenAiModel,
  parseOpenAiModelListing,
  upsertOpenAiCompatibleProviderConfig,
  writeCredentialRef,
} from "../packages/runtime-supervisor/src/local-model-config.js";

const appRoot = join(import.meta.dirname, "..");
const read = (...parts: string[]) =>
  readFileSync(join(appRoot, ...parts), "utf8");
const requireSupervisor = createRequire(
  join(appRoot, "packages", "runtime-supervisor", "package.json"),
);
const YAML = requireSupervisor("yaml") as {
  parseDocument: (text: string, options?: unknown) => {
    errors: Array<{ message: string }>;
    contents: unknown;
    toString(): string;
    toJS(): unknown;
    deleteIn(path: unknown[]): void;
  };
};
const parseYaml = (text: string) => YAML.parseDocument(text);

const tempDirs: string[] = [];
function tempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("OpenAI-compatible model discovery", () => {
  it("parses data arrays, models arrays, and models maps across metadata aliases", () => {
    expect(
      parseOpenAiModelListing({
        data: [
          {
            id: "data-model",
            context_length: 4096,
            max_output_tokens: 1024,
            display_name: "Data Model",
          },
        ],
      }),
    ).toEqual([
      {
        id: "data-model",
        name: "Data Model",
        contextWindow: 4096,
        maxTokens: 1024,
      },
    ]);

    expect(
      parseOpenAiModelListing({
        models: [
          {
            id: "array-model",
            context_window: 8192,
            max_tokens: 2048,
            displayName: "Array Model",
          },
        ],
      }),
    ).toEqual([
      {
        id: "array-model",
        name: "Array Model",
        contextWindow: 8192,
        maxTokens: 2048,
      },
    ]);

    expect(
      parseOpenAiModelListing({
        models: {
          "map-key": {
            limit: { context: 64_000, output: 8000 },
            name: "Map Model",
          },
          "": {
            id: "nested-id",
            max_model_len: 32_000.9,
            top_provider: { max_completion_tokens: 4096.8 },
            display_name: "Nested Model",
          },
        },
      }),
    ).toEqual([
      {
        id: "map-key",
        name: "Map Model",
        contextWindow: 64_000,
        maxTokens: 8000,
      },
      {
        id: "nested-id",
        name: "Nested Model",
        contextWindow: 32_000,
        maxTokens: 4096,
      },
    ]);
  });

  it("honors field priority, keeps advertised output caps, and ignores invalid metadata", () => {
    expect(
      normalizeOpenAiModel({
        id: "priority",
        contextWindow: 1000,
        context_window: 2000,
        limit: { context: 3000 },
        maxOutputTokens: 500,
        max_tokens: 999,
        top_provider: { max_completion_tokens: 111 },
        name: "Primary",
        display_name: "Secondary",
      }),
    ).toEqual({
      id: "priority",
      name: "Primary",
      contextWindow: 1000,
      maxTokens: 500,
    });

    expect(
      normalizeOpenAiModel({
        id: "invalid-numbers",
        context_length: 0,
        max_model_len: -5,
        max_input_tokens: "not-a-number",
        max_output_tokens: Infinity,
        max_tokens: true,
        maximum_context_tokens: 8192.9,
      }),
    ).toEqual({ id: "invalid-numbers", contextWindow: 8192 });

    expect(
      normalizeOpenAiModel({
        id: "max-input-tokens",
        max_input_tokens: 16_384,
      }),
    ).toEqual({ id: "max-input-tokens", contextWindow: 16_384 });
  });

  it("records only the reasoning capability flag, never invents output caps or input fields", () => {
    const model = normalizeOpenAiModel({
      id: "plain",
      reasoning: { thinks: true, default: "high", efforts: ["low", "high"] },
      input_modalities: ["text", "image"],
    });
    expect(model).toEqual({ id: "plain", reasoning: true });
    expect(model && Object.keys(model)).toEqual(["id", "reasoning"]);
  });

  it("skips empty/invalid IDs, non-object map values, and unsupported payload shapes", () => {
    expect(
      parseOpenAiModelListing({
        data: [
          { id: "ok" },
          { id: "ok" },
          { id: "" },
          { id: "bad\u0000id" },
          { id: 42 },
          null,
        ],
        models: { ignored: { id: "not-used" } },
      }),
    ).toEqual([{ id: "ok" }]);
    expect(
      parseOpenAiModelListing({
        models: { key: "not-an-object", other: null },
      }),
    ).toEqual([]);
    expect(parseOpenAiModelListing({ objects: [{ id: "x" }] })).toEqual([]);
    expect(parseOpenAiModelListing([{ id: "x" }])).toEqual([]);
  });

  it("fetches /models and falls back to the first valid model when requested id is missing", async () => {
    const secret = `test-${randomUUID()}`;
    let capturedURL = "";
    let capturedAuth = "";
    const probe = await fetchOpenAiCompatibleModel({
      baseURL: "https://models.example.test/v1/",
      key: secret,
      route: "my-local",
      model: "missing-model",
      fetchImpl: (async (
        url: string | URL | Request,
        init?: RequestInit,
      ) => {
        capturedURL = String(url);
        capturedAuth = new Headers(init?.headers).get("authorization") ?? "";
        return new Response(
          JSON.stringify({
            data: [
              { id: "first", context_length: 4096 },
              { id: "second", max_output_tokens: 2048 },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch,
    });
    expect(capturedURL).toBe("https://models.example.test/v1/models");
    expect(capturedAuth).toBe(`Bearer ${secret}`);
    expect(probe).toEqual({
      baseURL: "https://models.example.test/v1",
      route: "my-local",
      apiKeyEnv: "MY_LOCAL_API_KEY",
      model: { id: "first", contextWindow: 4096 },
    });
    expect(JSON.stringify(probe)).not.toContain(secret);
  });

  it("derives valid default routes and reports probe failures without echoing keys", async () => {
    const okFetch = (async () =>
      new Response(JSON.stringify({ data: [{ id: "m" }] }), {
        status: 200,
      })) as typeof fetch;
    await expect(
      fetchOpenAiCompatibleModel({
        baseURL: "http://192.0.2.10:9000/v1",
        fetchImpl: okFetch,
      }),
    ).resolves.toMatchObject({
      route: "local-192-0-2-10",
      apiKeyEnv: "LOCAL_192_0_2_10_API_KEY",
    });
    await expect(
      fetchOpenAiCompatibleModel({
        baseURL: "ftp://models.example.test/v1",
        fetchImpl: okFetch,
      }),
    ).rejects.toThrow("http/https");
    await expect(
      fetchOpenAiCompatibleModel({
        baseURL: "https://models.example.test/v1",
        route: "1bad",
        fetchImpl: okFetch,
      }),
    ).rejects.toThrow("供应商名称");
    await expect(
      fetchOpenAiCompatibleModel({
        baseURL: "https://models.example.test/v1",
        key: `test-${randomUUID()}`,
        fetchImpl: (async () =>
          new Response("unavailable", { status: 503 })) as typeof fetch,
      }),
    ).rejects.toThrow("HTTP 503");
    await expect(
      fetchOpenAiCompatibleModel({
        baseURL: "https://models.example.test/v1",
        fetchImpl: (async () =>
          new Response(JSON.stringify({ data: [] }), {
            status: 200,
          })) as typeof fetch,
      }),
    ).rejects.toThrow("没有返回可用模型");
  });
});

describe("YAML provider upsert", () => {
  it("creates a patch without guessing metadata and uses private file permissions", () => {
    const dir = tempDir("coreagent-upsert-fresh-");
    const patchPath = join(dir, "cordis.patch.yml");
    const result = upsertOpenAiCompatibleProviderConfig({
      patchPath,
      route: "local-endpoint",
      baseURL: "https://models.example.test/v1",
      apiKeyEnv: "LOCAL_ENDPOINT_API_KEY",
      model: { id: "only-id" },
    });
    expect(result).toEqual({
      changed: true,
      provider: "local-endpoint",
      model: "only-id",
    });
    expect(statSync(patchPath).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir)).toEqual(["cordis.patch.yml"]);
    const text = readFileSync(patchPath, "utf8");
    expect(text).not.toContain("contextWindow");
    expect(text).not.toContain("maxTokens");
    expect(text).not.toContain("reasoning");
    expect(text).not.toContain("input");
    const parsed = parseYaml(text).toJS() as Array<{
      id: string;
      config?: {
        providers?: Record<
          string,
          { models?: Array<Record<string, unknown>> }
        >;
      };
    }>;
    const llm = parsed.find((entry) => entry.id === "llm-pi-ai");
    expect(
      llm?.config?.providers?.["local-endpoint"]?.models?.[0],
    ).toEqual({ id: "only-id" });
  });

  it("merges into an existing provider/model while preserving comments, unknown fields, compat, and compaction", () => {
    const dir = tempDir("coreagent-upsert-merge-");
    const patchPath = join(dir, "cordis.patch.yml");
    writeFileSync(
      patchPath,
      [
        "# user comment must stay",
        "- id: llm-pi-ai",
        '  name: "@deepseek-ai/dsh-llm-pi-ai"',
        "  config:",
        "    retainedTop: keep",
        "    providers:",
        "      existing:",
        "        baseURL: https://old.example.test/v1",
        "        apiKeyEnv: EXISTING_API_KEY",
        "        api: openai-completions",
        "        retainedProvider: keep",
        "        models:",
        "          - id: existing-model",
        "            name: Existing Name",
        "            contextWindow: 2048",
        "            maxTokens: 512",
        "            compat:",
        "              supportsDeveloperRole: false",
        "            retainedModel: keep",
        "- id: compaction-basic",
        '  name: "@deepseek-ai/dsh-compaction-basic"',
        "  config:",
        "    modelPolicies:",
        "      - provider: existing",
        "        model: existing-model",
        "        headroomTokens: 123",
        "",
      ].join("\n"),
      { mode: 0o600 },
    );

    const first = upsertOpenAiCompatibleProviderConfig({
      patchPath,
      route: "existing",
      baseURL: "https://new.example.test/v1",
      apiKeyEnv: "EXISTING_API_KEY",
      model: {
        id: "existing-model",
        name: "Updated Name",
        contextWindow: 8192,
        maxTokens: 1024,
      },
    });
    expect(first.changed).toBe(true);
    const text = readFileSync(patchPath, "utf8");
    expect(text).toContain("# user comment must stay");
    expect(text).toContain("retainedTop: keep");
    expect(text).toContain("retainedProvider: keep");
    expect(text).toContain("retainedModel: keep");
    expect(text).toContain("supportsDeveloperRole: false");
    expect(text).toContain("headroomTokens: 123");
    expect(text).toContain("baseURL: https://new.example.test/v1");
    expect(text).toContain("name: Updated Name");
    expect(text).toContain("contextWindow: 8192");
    expect(text).toContain("maxTokens: 1024");
    expect(text).not.toContain("reasoning");
    expect(text).not.toContain("reasoningEfforts");
    expect(text).not.toContain("input:");
    expect(readdirSync(dir)).toEqual(["cordis.patch.yml"]);

    const second = upsertOpenAiCompatibleProviderConfig({
      patchPath,
      route: "existing",
      baseURL: "https://new.example.test/v1",
      apiKeyEnv: "EXISTING_API_KEY",
      model: { id: "second-model", contextWindow: 4096 },
    });
    expect(second.changed).toBe(true);
    const parsed = parseYaml(readFileSync(patchPath, "utf8")).toJS() as Array<{
      id: string;
      config?: {
        providers?: Record<
          string,
          { models?: Array<Record<string, unknown>> }
        >;
      };
    }>;
    const llm = parsed.find((entry) => entry.id === "llm-pi-ai");
    const models = llm?.config?.providers?.existing?.models ?? [];
    expect(models).toHaveLength(2);
    expect(models[0]).toMatchObject({
      id: "existing-model",
      name: "Updated Name",
      contextWindow: 8192,
      maxTokens: 1024,
      retainedModel: "keep",
    });
    expect(models[1]).toEqual({
      id: "second-model",
      contextWindow: 4096,
    });
  });

  it("does not write the file when nothing changes", async () => {
    const dir = tempDir("coreagent-upsert-noop-");
    const patchPath = join(dir, "cordis.patch.yml");
    const input = {
      patchPath,
      route: "local-noop",
      baseURL: "https://models.example.test/v1",
      apiKeyEnv: "LOCAL_NOOP_API_KEY",
      model: { id: "model", contextWindow: 4096, maxTokens: 1024 },
    };
    expect(upsertOpenAiCompatibleProviderConfig(input).changed).toBe(true);
    const before = statSync(patchPath).ino;
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(upsertOpenAiCompatibleProviderConfig(input).changed).toBe(false);
    expect(statSync(patchPath).ino).toBe(before);
  });

  it("rejects invalid patch structures without overwriting the file", () => {
    const dir = tempDir("coreagent-upsert-invalid-");
    const patchPath = join(dir, "cordis.patch.yml");
    const mapRoot = "key: value\n";
    writeFileSync(patchPath, mapRoot, { mode: 0o600 });
    expect(() =>
      upsertOpenAiCompatibleProviderConfig({
        patchPath,
        route: "local",
        baseURL: "https://models.example.test/v1",
        apiKeyEnv: "LOCAL_API_KEY",
        model: { id: "model" },
      }),
    ).toThrow("root is not a sequence");
    expect(readFileSync(patchPath, "utf8")).toBe(mapRoot);

    const broken = "- id: [unterminated\n";
    writeFileSync(patchPath, broken, { mode: 0o600 });
    expect(() =>
      upsertOpenAiCompatibleProviderConfig({
        patchPath,
        route: "local",
        baseURL: "https://models.example.test/v1",
        apiKeyEnv: "LOCAL_API_KEY",
        model: { id: "model" },
      }),
    ).toThrow("invalid cordis.patch.yml");
    expect(readFileSync(patchPath, "utf8")).toBe(broken);
  });
});

describe("credential references", () => {
  it("creates and updates refs while preserving records, unknown fields, and comments", () => {
    const dir = tempDir("coreagent-credentials-");
    const credentialsPath = join(dir, ".credentials.yaml");
    const secret = `test-${randomUUID()}`;

    expect(
      writeCredentialRef(credentialsPath, "LOCAL_TEST_API_KEY", secret),
    ).toBe(true);
    expect(statSync(credentialsPath).mode & 0o777).toBe(0o600);
    let parsed = parseYaml(readFileSync(credentialsPath, "utf8")).toJS() as {
      version: number;
      refs: Record<string, string>;
      records: Record<string, unknown>;
    };
    expect(parsed).toEqual({
      version: 1,
      refs: { LOCAL_TEST_API_KEY: secret },
      records: {},
    });

    writeFileSync(
      credentialsPath,
      [
        "# keep this note",
        "version: 1",
        "unknownTop: keep",
        "refs:",
        "  OTHER_API_KEY: other-value",
        `  LOCAL_TEST_API_KEY: ${JSON.stringify(secret)}`,
        "records:",
        "  - id: record-1",
        "",
      ].join("\n"),
      { mode: 0o600 },
    );
    const nextSecret = `test-${randomUUID()}`;
    expect(
      writeCredentialRef(credentialsPath, "LOCAL_TEST_API_KEY", nextSecret),
    ).toBe(true);
    const text = readFileSync(credentialsPath, "utf8");
    expect(text).toContain("# keep this note");
    expect(text).toContain("unknownTop: keep");
    parsed = parseYaml(text).toJS() as typeof parsed & { unknownTop: string };
    expect(parsed).toMatchObject({
      version: 1,
      unknownTop: "keep",
      refs: {
        OTHER_API_KEY: "other-value",
        LOCAL_TEST_API_KEY: nextSecret,
      },
      records: [{ id: "record-1" }],
    });
  });

  it("does not write identical refs and deletes a ref when the key is empty", () => {
    const dir = tempDir("coreagent-credentials-noop-");
    const credentialsPath = join(dir, ".credentials.yaml");
    const secret = `test-${randomUUID()}`;
    writeCredentialRef(credentialsPath, "LOCAL_TEST_API_KEY", secret);
    const inode = statSync(credentialsPath).ino;
    expect(
      writeCredentialRef(credentialsPath, "LOCAL_TEST_API_KEY", secret),
    ).toBe(false);
    expect(statSync(credentialsPath).ino).toBe(inode);

    writeCredentialRef(credentialsPath, "LOCAL_TEST_API_KEY", "");
    const parsed = parseYaml(readFileSync(credentialsPath, "utf8")).toJS() as {
      refs: Record<string, string>;
      records: Record<string, unknown>;
    };
    expect(parsed.refs).toEqual({});
    expect(parsed.records).toEqual({});
    expect(
      writeCredentialRef(credentialsPath, "LOCAL_TEST_API_KEY", ""),
    ).toBe(false);
  });

  it("keeps the secret out of the profile patch", () => {
    const dir = tempDir("coreagent-credentials-separation-");
    const patchPath = join(dir, "cordis.patch.yml");
    const credentialsPath = join(dir, ".credentials.yaml");
    const secret = `test-${randomUUID()}`;
    upsertOpenAiCompatibleProviderConfig({
      patchPath,
      route: "local-test",
      baseURL: "https://models.example.test/v1",
      apiKeyEnv: "LOCAL_TEST_API_KEY",
      model: { id: "model" },
    });
    writeCredentialRef(credentialsPath, "LOCAL_TEST_API_KEY", secret);
    expect(readFileSync(patchPath, "utf8")).not.toContain(secret);
    expect(readFileSync(credentialsPath, "utf8")).toContain(secret);
  });

  it("rejects invalid credential documents", () => {
    const dir = tempDir("coreagent-credentials-invalid-");
    const credentialsPath = join(dir, ".credentials.yaml");
    writeFileSync(credentialsPath, "- not-a-map\n", { mode: 0o600 });
    expect(() =>
      writeCredentialRef(
        credentialsPath,
        "LOCAL_TEST_API_KEY",
        `test-${randomUUID()}`,
      ),
    ).toThrow("root is not a map");
  });
});

describe("legacy local model migration", () => {
  function legacyProvider(route: string, apiKeyEnv: string): string[] {
    return [
      `      ${route}:`,
      `        baseURL: https://${route}.example.test/v1`,
      `        apiKeyEnv: ${apiKeyEnv}`,
      "        api: openai-completions",
      "        models:",
      `          - id: ${route}-model`,
      `            name: ${route}-model`,
      "            contextWindow: 4096",
      "            maxTokens: 32768",
      "            reasoning: high",
      "            reasoningEfforts:",
      "              low: low",
      "              high: high",
      "            compat:",
      "              supportsReasoning: true",
    ];
  }

  it("removes only legacy reasoning and the guessed 32768 maxTokens", () => {
    const text = [
      "# migration header",
      "- id: llm-pi-ai",
      '  name: "@deepseek-ai/dsh-llm-pi-ai"',
      "  config:",
      "    providers:",
      ...legacyProvider("local-legacy", "LOCAL_LEGACY_API_KEY"),
      "- id: compaction-basic",
      '  name: "@deepseek-ai/dsh-compaction-basic"',
      "  config:",
      "    modelPolicies:",
      "      - provider: local-legacy",
      "        model: local-legacy-model",
      "        headroomTokens: 2048",
      "",
    ].join("\n");
    const document = parseYaml(text);
    expect(migrateLegacyCoreAgentModelConfig(document)).toBe(true);
    const next = document.toString();
    expect(next).toContain("# migration header");
    expect(next).toContain("contextWindow: 4096");
    expect(next).toContain("reasoningEfforts:");
    expect(next).toContain("supportsReasoning: true");
    expect(next).toContain("headroomTokens: 2048");
    expect(next).not.toContain("maxTokens: 32768");
    expect(next).not.toContain("reasoning: high");

    const again = parseYaml(next);
    expect(migrateLegacyCoreAgentModelConfig(again)).toBe(false);
    expect(again.toString()).toBe(next);
  });

  it("skips excluded routes, multi-model providers, custom refs, other APIs, and renamed models", () => {
    const excluded = [
      ...legacyProvider("omlx", "OMLX_API_KEY"),
      ...legacyProvider("qwen-token-plan-cn", "QWEN_TOKEN_PLAN_CN_API_KEY"),
      ...legacyProvider("azureopenai", "AZUREOPENAI_API_KEY"),
      ...legacyProvider("custom-ref", "CUSTOM_KEY"),
      "      renamed:",
      "        baseURL: https://renamed.example.test/v1",
      "        apiKeyEnv: RENAMED_API_KEY",
      "        api: openai-completions",
      "        models:",
      "          - id: renamed-model",
      "            name: Human Name",
      "            maxTokens: 32768",
      "            reasoning: high",
      "      multi:",
      "        baseURL: https://multi.example.test/v1",
      "        apiKeyEnv: MULTI_API_KEY",
      "        api: openai-completions",
      "        models:",
      "          - id: multi-one",
      "            name: multi-one",
      "            maxTokens: 32768",
      "            reasoning: high",
      "          - id: multi-two",
      "            name: multi-two",
    ];
    const text = [
      "- id: llm-pi-ai",
      '  name: "@deepseek-ai/dsh-llm-pi-ai"',
      "  config:",
      "    providers:",
      ...excluded,
      "",
    ].join("\n");
    const document = parseYaml(text);
    expect(migrateLegacyCoreAgentModelConfig(document)).toBe(false);
    expect(document.toString()).toBe(text);
  });

  it("removes the v0.0.4 8192-token auto-config floor so reasoning cannot exhaust the cap", () => {
    const text = [
      "- id: llm-pi-ai",
      '  name: "@deepseek-ai/dsh-llm-pi-ai"',
      "  config:",
      "    providers:",
      "      splash:",
      "        baseURL: http://192.168.0.2:8000/v1",
      "        apiKeyEnv: SPLASH_API_KEY",
      "        api: openai-completions",
      "        models:",
      "          - id: local/Qwen4-35B-A3B-4bit",
      "            contextWindow: 1000000",
      "            maxTokens: 8192",
      "            input:",
      "              - text",
      "              - image",
      "            reasoningEfforts:",
      "              low: low",
      "              high: high",
      "              xhigh: xhigh",
      "",
    ].join("\n");
    const document = parseYaml(text);
    expect(migrateLegacyCoreAgentModelConfig(document)).toBe(true);
    const next = document.toString();
    expect(next).not.toContain("maxTokens: 8192");
    expect(next).toContain("contextWindow: 1000000");
    expect(next).toContain("reasoningEfforts:");

    const again = parseYaml(next);
    expect(migrateLegacyCoreAgentModelConfig(again)).toBe(false);
    expect(again.toString()).toBe(next);
  });

  it("keeps an explicit small maxTokens when it does not look like the auto-config floor", () => {
    const text = [
      "- id: llm-pi-ai",
      '  name: "@deepseek-ai/dsh-llm-pi-ai"',
      "  config:",
      "    providers:",
      "      manual:",
      "        baseURL: http://192.168.0.9:8000/v1",
      "        apiKeyEnv: MANUAL_API_KEY",
      "        api: openai-completions",
      "        models:",
      "          - id: manual-model",
      "            name: Manual Friendly Name",
      "            contextWindow: 1000000",
      "            maxTokens: 8192",
      "",
    ].join("\n");
    const document = parseYaml(text);
    expect(migrateLegacyCoreAgentModelConfig(document)).toBe(false);
    expect(document.toString()).toBe(text);
  });

  it("keeps a 8192 cap on a human-renamed model", () => {
    const text = [
      "- id: llm-pi-ai",
      '  name: "@deepseek-ai/dsh-llm-pi-ai"',
      "  config:",
      "    providers:",
      "      manual:",
      "        baseURL: http://192.168.0.10:8000/v1",
      "        apiKeyEnv: MANUAL_API_KEY",
      "        api: openai-completions",
      "        models:",
      "          - id: manual-model",
      "            name: My Local Qwen",
      "            maxTokens: 8192",
      "",
    ].join("\n");
    const document = parseYaml(text);
    expect(migrateLegacyCoreAgentModelConfig(document)).toBe(false);
    expect(document.toString()).toBe(text);
  });
});

describe("settings and desktop wiring", () => {
  it("removes the local model settings section while keeping the bridge and IPC", () => {
    const brand = read("plugins", "coreagent-runtime", "client", "brand.js");
    expect(brand).not.toContain('id: "local-model"');
    expect(brand).not.toContain("LocalModelAutoConfig");
    expect(brand).not.toContain("自动探测并保存");
    expect(brand).not.toContain("本地模型");
    expect(brand).not.toContain("splash");
    expect(brand).not.toMatch(/192\.168\./);
    expect(brand).toContain('id: "free-search"');
    expect(brand).not.toContain("ca-model-groups-button");
    expect(brand).not.toContain("coreagent-open-model-groups");

    const contracts = read("packages", "contracts", "src", "index.ts");
    expect(contracts).toContain("ConfigureLocalModelRequest");
    expect(contracts).toContain("configureLocalModel(");
    expect(contracts).toMatch(/contextWindow\?: number;/);
    expect(contracts).toMatch(/maxTokens\?: number;/);
    const preload = read("apps", "desktop", "electron", "preload.cts");
    expect(preload).toContain('"coreagent:model:configure-local"');
    const main = read("apps", "desktop", "electron", "main.ts");
    expect(main).toContain('"coreagent:model:configure-local"');
    const controller = read("apps", "desktop", "electron", "controller.ts");
    expect(controller).toContain("fetchOpenAiCompatibleModel");
    expect(controller).toContain("upsertOpenAiCompatibleProviderConfig");
    expect(controller).toContain("writeCredentialRef");
    expect(controller).not.toContain("131_072");
    expect(controller).not.toContain("32_768");
    expect(controller).not.toContain(".bak-");
    expect(controller).not.toContain("reasoningInfo");
  });

  it("keeps the probe script environment-driven without embedded keys or private addresses", () => {
    const script = read("scripts", "probe_local_model_config.ts");
    for (const name of [
      "CORECONA_MODEL_BASE_URL",
      "CORECONA_MODEL_KEY",
      "CORECONA_MODEL_ID",
      "CORECONA_MODEL_ROUTE",
    ]) {
      expect(script).toContain(name);
    }
    expect(script).not.toMatch(/192\.168\./);
    expect(script).not.toContain("1234");
    expect(script).not.toContain("本地模型");
    expect(script).not.toContain("playwright");
  });

  it("does not create backup files for config or credentials", () => {
    const dir = tempDir("coreagent-no-backup-");
    const patchPath = join(dir, "cordis.patch.yml");
    const credentialsPath = join(dir, ".credentials.yaml");
    upsertOpenAiCompatibleProviderConfig({
      patchPath,
      route: "local-clean",
      baseURL: "https://models.example.test/v1",
      apiKeyEnv: "LOCAL_CLEAN_API_KEY",
      model: { id: "model" },
    });
    writeCredentialRef(
      credentialsPath,
      "LOCAL_CLEAN_API_KEY",
      `test-${randomUUID()}`,
    );
    expect(existsSync(patchPath)).toBe(true);
    expect(existsSync(credentialsPath)).toBe(true);
    expect(
      readdirSync(dir).filter(
        (name) => name.includes(".bak-") || name.endsWith(".tmp"),
      ),
    ).toEqual([]);
  });
});
