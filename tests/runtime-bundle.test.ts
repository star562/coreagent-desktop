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
  registerSkillCreator,
  restoreConnectors,
  restoreExperts,
} from "../plugins/coreagent-runtime/src/index.js";

describe("CoreAgent runtime bundle", () => {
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
