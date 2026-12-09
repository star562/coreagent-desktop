import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AgentTask } from "../packages/contracts/src/index.js";
import {
  AgentSessionManager,
  buildAgentLaunch,
  composeAgentPrompt,
  prepareCoreAgentAgentProfile,
} from "../packages/agent-session/src/index.js";
import { resolveCoreAgentPaths } from "../packages/path-policy/src/index.js";

const appRoot = join(import.meta.dirname, "..");

function isolatedPaths() {
  const root = mkdtempSync(join(tmpdir(), "coreagent-agent-"));
  return resolveCoreAgentPaths({
    env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
    userHome: root,
  });
}

function completedTask(paths: ReturnType<typeof isolatedPaths>): AgentTask {
  const timestamp = new Date().toISOString();
  return {
    id: "stored-task",
    sessionId: "stored-session",
    prompt: "整理项目状态",
    mode: "执行",
    workspace: paths.workspace,
    status: "completed",
    answer: "已完成",
    thought: "先读取资料，再汇总。",
    error: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    startedAt: timestamp,
    completedAt: timestamp,
    usage: {
      used: 100,
      size: 1_000,
      cost: null,
      currency: null,
    },
    toolCalls: [],
    permissions: [],
  };
}

describe("agent session", () => {
  it("materializes an ACP-only local profile", () => {
    const paths = isolatedPaths();
    const profile = prepareCoreAgentAgentProfile({ appRoot, paths });
    const manifest = JSON.parse(
      readFileSync(join(profile, "package.json"), "utf8"),
    ) as {
      dsh: { profile: { bundles: string[] } };
    };
    expect(manifest.dsh.profile.bundles).toEqual([
      "@deepseek-ai/dsh-base",
      "@deepseek-ai/dsh-acp-app",
    ]);
    expect(readFileSync(join(profile, "cordis.patch.yml"), "utf8")).toContain(
      "model: deepseek-v4-flash",
    );
  });

  it("uses the local DSH entry and vendored Node binary", () => {
    const paths = isolatedPaths();
    const launch = buildAgentLaunch({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    expect(launch.binary).toContain(join("vendor", "node"));
    expect(launch.binaryPath).toContain(
      join("node_modules", "@deepseek-ai", "dsh", "lib", "bin.js"),
    );
    expect(launch.args).toEqual([
      launch.binaryPath,
      "--profile",
      "coreagent-agent",
    ]);
    expect(launch.env.DSH_HOME).toBe(paths.root);
  });

  it("maps task modes to distinct ACP instructions", () => {
    const execute = composeAgentPrompt({ mode: "执行", prompt: "完成报告" });
    const plan = composeAgentPrompt({ mode: "计划", prompt: "完成报告" });
    const answer = composeAgentPrompt({ mode: "问答", prompt: "完成报告" });
    expect(execute).toContain("实际推进并完成任务");
    expect(plan).toContain("不要修改文件");
    expect(answer).toContain("直接回答用户问题");
    expect(new Set([execute, plan, answer]).size).toBe(3);
  });

  it("rejects a task workspace outside the CoreAgent workspace", async () => {
    const paths = isolatedPaths();
    const manager = new AgentSessionManager({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    await expect(
      manager.startTask({
        id: "outside-workspace",
        prompt: "测试边界",
        mode: "执行",
        workspace: join(paths.root, "..", "outside"),
      }),
    ).rejects.toThrow(/工作空间不在 CoreAgent 允许的目录内/);
  });

  it("loads and persists terminal tasks from CoreAgent local storage", () => {
    const paths = isolatedPaths();
    mkdirSync(paths.data, { recursive: true });
    writeFileSync(
      join(paths.data, "agent-tasks.json"),
      `${JSON.stringify([completedTask(paths)], null, 2)}\n`,
    );
    const manager = new AgentSessionManager({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    expect(manager.listTasks()).toHaveLength(1);
    expect(manager.listTasks()[0]?.answer).toBe("已完成");
    const persisted = JSON.parse(
      readFileSync(join(paths.data, "agent-tasks.json"), "utf8"),
    ) as AgentTask[];
    expect(persisted[0]?.status).toBe("completed");
  });

  it("stores an API key without returning it from model settings", () => {
    const paths = isolatedPaths();
    mkdirSync(paths.root, { recursive: true });
    writeFileSync(
      join(paths.root, ".credentials.yaml"),
      [
        "version: 1",
        "records:",
        "  demo/example:",
        "    kind: grant",
        "    payload:",
        "      token: keep-me",
        "",
      ].join("\n"),
      { mode: 0o600 },
    );
    const manager = new AgentSessionManager({
      appRoot,
      paths,
      workspace: paths.workspace,
    });
    const settings = manager.saveModelSettings({
      apiKey: "test-secret-value",
      baseUrl: "http://127.0.0.1:57321",
    });
    expect(settings.apiKeyConfigured).toBe(true);
    expect(settings.baseUrl).toBe("http://127.0.0.1:57321");
    expect(JSON.stringify(settings)).not.toContain("test-secret-value");

    const credentialPath = join(paths.root, ".credentials.yaml");
    expect(readFileSync(credentialPath, "utf8")).toContain("demo/example");
    expect(statSync(credentialPath).mode & 0o777).toBe(0o600);
    expect(readFileSync(join(paths.root, "settings.yaml"), "utf8")).toContain(
      "http://127.0.0.1:57321",
    );
  });
});
