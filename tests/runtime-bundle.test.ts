import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ensureDefaultWorkspace,
  patchOfficialConnectorInstall,
  registerSkillCreator,
  restoreConnectors,
  restoreExperts,
} from "../plugins/coreagent-runtime/src/index.js";

describe("CoreAgent runtime bundle", () => {
  it("normalizes official connector staging specs through the typert dispatch", () => {
    const calls: Array<{
      method: string;
      spec: unknown;
      options?: unknown;
      signal?: unknown;
    }> = [];
    // Mimic the upstream TypertRemoteService: inspect and installBundle live
    // on the prototype and the remote dispatcher resolves them with
    // Reflect.get on the live instance, so own-property wrappers must
    // intercept both preflight and installation calls.
    class PluginManager {
      inspect(spec: unknown, options?: unknown, signal?: unknown) {
        calls.push({ method: "inspect", spec, options, signal });
        return { status: "accepted", bundle: true };
      }
      installBundle(spec: unknown, options?: unknown) {
        calls.push({ method: "installBundle", spec, options });
        return { ok: true };
      }
    }
    const manager = new PluginManager();
    const ctx = {
      get: (name: string) => (name === "pluginManager" ? manager : undefined),
      effect: () => () => undefined,
    };
    patchOfficialConnectorInstall(ctx as never);

    const registry = { registry: "https://registry.example.test" };
    const signal = new AbortController().signal;
    const dispatchInspect = (spec: string) =>
      Reflect.get(manager, "inspect").apply(manager, [spec, registry, signal]);
    const dispatchInstall = (spec: string) =>
      Reflect.get(manager, "installBundle").apply(manager, [spec, {}]);

    dispatchInspect("@deepseek-ai/dsh-feishu@0.0.0-stage");
    dispatchInstall("@deepseek-ai/dsh-wecom@0.0.0-stage");
    dispatchInspect("@deepseek-ai/dsh-dingtalk@^0.0.0-stage");
    dispatchInstall("@deepseek-ai/dsh-wecom@0.3.0-rc.4");
    dispatchInspect("@acme/dsh-demo@0.0.0-stage");
    dispatchInstall("dsh-armory@2.5.21");

    expect(calls).toEqual([
      {
        method: "inspect",
        spec: "@deepseek-ai/dsh-feishu@0.3.0-rc.4",
        options: registry,
        signal,
      },
      {
        method: "installBundle",
        spec: "@deepseek-ai/dsh-wecom@0.3.0-rc.4",
        options: {},
      },
      {
        method: "inspect",
        spec: "@deepseek-ai/dsh-dingtalk@0.3.0-rc.4",
        options: registry,
        signal,
      },
      {
        method: "installBundle",
        spec: "@deepseek-ai/dsh-wecom@0.3.0-rc.4",
        options: {},
      },
      {
        method: "inspect",
        spec: "@acme/dsh-demo@0.0.0-stage",
        options: registry,
        signal,
      },
      {
        method: "installBundle",
        spec: "dsh-armory@2.5.21",
        options: {},
      },
    ]);
  });

  it("registers the default workspace once", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-workspace-"));
    const created: string[] = [];
    let registeredPath: string | undefined;
    const registry = {
      async resolveByPath(path: string) {
        return registeredPath === path ? { path } : undefined;
      },
      async create(path: string, title?: string) {
        expect(title).toBe("CoreAgent");
        created.push(path);
        registeredPath = path;
        return { path };
      },
    };

    const first = await ensureDefaultWorkspace(registry, home);
    const second = await ensureDefaultWorkspace(registry, home);

    expect(first).toBe(join(home, "workspace"));
    expect(second).toBe(first);
    expect(created).toEqual([first]);
    expect(existsSync(first)).toBe(true);
  });

  it("registers skills-create and writes a visual DSH skill through the model tool", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-runtime-skill-"));
    const skills: Array<{ name: string; metadata?: Record<string, unknown> }> = [];
    let tool:
      | {
          name: string;
          execute(
            args: Record<string, unknown>,
            exec: Record<string, unknown>,
          ): Promise<unknown>;
        }
      | undefined;
    const ctx = {
      effect(callback: () => () => void) {
        return callback();
      },
      skills: {
        register(skill: {
          name: string;
          metadata?: Record<string, unknown>;
        }) {
          skills.push(skill);
          return () => undefined;
        },
      },
      tools: {
        register(definition: typeof tool) {
          tool = definition;
          return () => undefined;
        },
      },
    };

    registerSkillCreator(ctx as never, home);

    expect(skills).toHaveLength(1);
    expect(skills[0]?.name).toBe("skills-create");
    expect(skills[0]?.metadata).toEqual({
      icon: "sparkles",
      color: "violet",
    });
    expect(tool?.name).toBe("skills_create");

    const result = await tool?.execute(
      {
        name: "weekly-brief",
        description: "生成每周简报",
        whenToUse: "用户需要周报时",
        instructions: "汇总目标、进展、风险和下周动作。",
        modelInvocable: true,
        userInvocable: true,
        icon: "document",
        color: "blue",
      },
      {},
    );

    expect(result).toEqual({
      name: "weekly-brief",
      path: join(realpathSync(home), "skills", "weekly-brief"),
    });
    const content = readFileSync(
      join(home, "skills", "weekly-brief", "SKILL.md"),
      "utf8",
    );
    expect(content).toContain('name: "weekly-brief"');
    expect(content).toContain('  icon: "document"');
    expect(content).toContain('  color: "blue"');
  });

  it("registers every MCP connector with on-demand tool loading", () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-connectors-"));
    const registrations: Array<{
      name: string;
      entry: { toolLoading?: string };
    }> = [];
    const ctx = {
      logger: () => undefined,
      mcpManager: {
        register(name: string, entry: { toolLoading?: string }) {
          registrations.push({ name, entry });
          return () => undefined;
        },
        list: () => [],
      },
      effect(callback: () => () => void) {
        return callback();
      },
    };

    try {
      const coreagentDir = join(home, "coreagent");
      mkdirSync(coreagentDir, { recursive: true });
      writeFileSync(
        join(coreagentDir, "connectors.json"),
        JSON.stringify({
          connectors: [
            {
              id: "local",
              name: "Local",
              serverName: "local-server",
              transport: "stdio",
              command: "node",
              args: ["server.js"],
              enabled: true,
            },
            {
              id: "remote",
              name: "Remote",
              serverName: "remote-server",
              transport: "streamable-http",
              url: "https://example.com/mcp",
              enabled: true,
            },
          ],
        }),
      );

      const stop = restoreConnectors(ctx as never, home, new Map());
      try {
        expect(registrations).toHaveLength(2);
        expect(
          registrations.every(
            (registration) => registration.entry.toolLoading === "on-demand",
          ),
        ).toBe(true);
      } finally {
        stop();
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("re-registers connectors on Windows atomic temp-file watch events", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-connector-winwatch-"));
    const registrations: string[] = [];
    const authorizations: string[] = [];
    let listener:
      | ((event: string, filename: string | null) => void)
      | undefined;
    const ctx = {
      logger: () => undefined,
      mcpManager: {
        register(name: string) {
          registrations.push(name);
          return () => undefined;
        },
        startAuthorization(name: string) {
          authorizations.push(name);
          return Promise.resolve({
            id: "auth-1",
            phase: "authorizing",
            authorizationUrl: "https://example.com/oauth",
          });
        },
        list: () => [],
      },
      effect(callback: () => () => void) {
        return callback();
      },
    };

    try {
      const coreagentDir = join(home, "coreagent");
      mkdirSync(coreagentDir, { recursive: true });
      writeFileSync(
        join(coreagentDir, "connectors.json"),
        JSON.stringify({ connectors: [] }),
      );
      const stop = restoreConnectors(
        ctx as never,
        home,
        new Map(),
        (_directory, _options, callback) => {
          listener = callback;
          return {
            on() {
              return undefined;
            },
            close() {
              return undefined;
            },
          };
        },
      );
      try {
        // Windows may emit the temp filename created by the Host's atomic
        // write instead of connectors.json itself.
        writeFileSync(
          join(coreagentDir, "connectors.json.tmp-123"),
          JSON.stringify({ connectors: [] }),
        );
        listener?.("rename", "connectors.json.tmp-123");
        await new Promise((resolve) => setTimeout(resolve, 180));

        writeFileSync(
          join(coreagentDir, "connectors.json"),
          JSON.stringify({
            connectors: [
              {
                id: "oauth",
                name: "OAuth",
                serverName: "oauth-server",
                transport: "streamable-http",
                url: "https://example.com/mcp",
                authMode: "oauth",
                oauthCredentialKey: "mcp-client/oauth-server",
                authorizeOnActivate: true,
                enabled: true,
              },
            ],
          }),
        );
        listener?.("rename", "connectors.json.tmp-123");
        await new Promise((resolve) => setTimeout(resolve, 180));
        expect(registrations).toContain("oauth-server");
        expect(authorizations).toContain("oauth-server");
      } finally {
        stop();
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("discovers a connector change when the watcher misses every event", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-connector-poll-"));
    const registrations: string[] = [];
    let listener:
      | ((event: string, filename: string | null) => void)
      | undefined;
    const ctx = {
      logger: () => undefined,
      mcpManager: {
        register(name: string) {
          registrations.push(name);
          return () => undefined;
        },
        list: () => [],
      },
      effect(callback: () => () => void) {
        return callback();
      },
    };
    try {
      const coreagentDir = join(home, "coreagent");
      mkdirSync(coreagentDir, { recursive: true });
      writeFileSync(
        join(coreagentDir, "connectors.json"),
        JSON.stringify({ connectors: [] }),
      );
      const stop = restoreConnectors(
        ctx as never,
        home,
        new Map(),
        (_directory, _options, callback) => {
          listener = callback;
          return {
            on() {
              return undefined;
            },
            close() {
              return undefined;
            },
          };
        },
      );
      try {
        expect(listener).toBeTypeOf("function");
        writeFileSync(
          join(coreagentDir, "connectors.json"),
          JSON.stringify({
            connectors: [
              {
                id: "polled",
                name: "Polled",
                serverName: "polled-server",
                transport: "streamable-http",
                url: "https://example.com/mcp",
                enabled: true,
              },
            ],
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 1_250));
        expect(registrations).toContain("polled-server");
      } finally {
        stop();
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

describe("CoreAgent expert readiness", () => {
  function seedExpert(home: string, persona: string): string {
    const coreagent = join(home, "coreagent");
    mkdirSync(join(coreagent, "experts", "demo-expert"), { recursive: true });
    writeFileSync(
      join(coreagent, "experts.json"),
      JSON.stringify({
        experts: [
          {
            id: "demo-expert",
            name: "演示专家",
            presetId: "coreagent-expert-demo-expert",
            promptFile: "persona.md",
          },
        ],
      }),
    );
    writeFileSync(
      join(coreagent, "experts", "demo-expert", "persona.md"),
      persona,
    );
    return coreagent;
  }

  function expertCtx(presetRegistrations: string[]) {
    return {
      logger: () => undefined,
      loader: { entries: () => [] },
      agentPresets: {
        register: async (definition: { id: string }) => {
          presetRegistrations.push(definition.id);
          return async () => undefined;
        },
        list: async () => [],
      },
    };
  }

  it("marks a valid expert ready without registering a mode preset", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-expert-ready-"));
    const presetRegistrations: string[] = [];
    try {
      const coreagent = seedExpert(home, "你是一名严谨的测试专家。");
      const stop = await restoreExperts(
        expertCtx(presetRegistrations) as never,
        home,
      );
      try {
        const status = JSON.parse(
          readFileSync(join(coreagent, "experts-status.json"), "utf8"),
        );
        expect(status.experts["demo-expert"].state).toBe("ready");
        expect(status.experts["demo-expert"].verified).toBe(true);
        expect(presetRegistrations).toEqual([]);
      } finally {
        stop();
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("marks an expert failed when its persona file is unsafe", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-expert-unsafe-"));
    const presetRegistrations: string[] = [];
    try {
      const coreagent = seedExpert(home, "你好 {{name}}");
      const stop = await restoreExperts(
        expertCtx(presetRegistrations) as never,
        home,
      );
      try {
        const status = JSON.parse(
          readFileSync(join(coreagent, "experts-status.json"), "utf8"),
        );
        expect(status.experts["demo-expert"].state).toBe("failed");
        expect(status.experts["demo-expert"].verified).toBe(false);
        expect(status.experts["demo-expert"].error).toContain("模板插值");
        expect(presetRegistrations).toEqual([]);
      } finally {
        stop();
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

describe("CoreAgent runtime watcher resilience", () => {
  it("keeps starting when the experts watcher throws EMFILE", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-expert-emfile-"));
    const errors: unknown[] = [];
    const ctx = {
      logger: (error: unknown) => {
        errors.push(error);
      },
    };
    try {
      const stop = await restoreExperts(ctx as never, home, () => {
        const error = new Error("EMFILE: too many open files") as NodeJS.ErrnoException;
        error.code = "EMFILE";
        throw error;
      });
      try {
        expect(errors).toHaveLength(1);
        expect((errors[0] as NodeJS.ErrnoException).code).toBe("EMFILE");
      } finally {
        expect(() => stop()).not.toThrow();
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("listens for expert watcher errors and survives close failures", async () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-expert-watcher-"));
    const errors: unknown[] = [];
    const ctx = {
      logger: (error: unknown) => {
        errors.push(error);
      },
    };
    let errorListener: ((error: Error) => void) | undefined;
    let closeCalls = 0;
    try {
      const stop = await restoreExperts(ctx as never, home, () => ({
        on(event, listener) {
          if (event === "error") errorListener = listener;
          return undefined;
        },
        close() {
          closeCalls += 1;
          throw new Error("close failed");
        },
      }));
      expect(errorListener).toBeTypeOf("function");
      errorListener?.(new Error("watch failed"));
      expect(errors.map((error) => (error as Error).message)).toEqual([
        "watch failed",
      ]);
      expect(() => stop()).not.toThrow();
      expect(closeCalls).toBe(1);
      expect(errors.map((error) => (error as Error).message)).toContain(
        "close failed",
      );
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("keeps connector shutdown safe when the watcher close throws", () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-connector-close-"));
    const errors: unknown[] = [];
    const ctx = {
      logger: (error: unknown) => {
        errors.push(error);
      },
      mcpManager: {
        register: () => () => undefined,
        list: () => [],
      },
      effect(callback: () => () => void) {
        return callback();
      },
    };
    try {
      mkdirSync(join(home, "coreagent"), { recursive: true });
      writeFileSync(
        join(home, "coreagent", "connectors.json"),
        JSON.stringify({ connectors: [] }),
      );
      const stop = restoreConnectors(
        ctx as never,
        home,
        new Map(),
        () => ({
          on() {
            return undefined;
          },
          close() {
            throw new Error("close failed");
          },
        }),
      );
      expect(() => stop()).not.toThrow();
      expect(errors.map((error) => (error as Error).message)).toContain(
        "close failed",
      );
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});
