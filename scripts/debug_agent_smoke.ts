import { AgentSessionManager } from "../packages/agent-session/src/index.js";
import { resolveCoreAgentPaths } from "../packages/path-policy/src/index.js";
import type { AgentTask } from "../packages/contracts/src/index.js";
import { join } from "node:path";

const appRoot = join(import.meta.dirname, "..");
const paths = resolveCoreAgentPaths();
const prompt =
  process.argv.slice(2).join(" ").trim() ||
  "请只回复：CoreAgent ACP 冒烟测试通过。";
const taskId = `agent-smoke-${Date.now()}`;
const manager = new AgentSessionManager({
  appRoot,
  paths,
  workspace: paths.workspace,
});

function terminal(task: AgentTask): boolean {
  return (
    task.status === "completed" ||
    task.status === "failed" ||
    task.status === "cancelled"
  );
}

async function waitForTask(timeoutMs: number): Promise<AgentTask> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const task = manager.listTasks().find((candidate) => candidate.id === taskId);
    if (task !== undefined && terminal(task)) return task;
    await new Promise((resolveWait) => setTimeout(resolveWait, 300));
  }
  return manager.cancelTask(taskId);
}

try {
  const started = await manager.startTask({
    id: taskId,
    prompt,
    mode: "执行",
    workspace: paths.workspace,
  });
  console.log(`[agent] home=${paths.root}`);
  console.log(`[agent] status=${started.status}`);
  if (started.status === "failed") {
    console.error(`[agent] ${started.error ?? "任务启动失败"}`);
    process.exitCode = 1;
  } else {
    const task = await waitForTask(90_000);
    console.log(`[agent] status=${task.status}`);
    if (task.answer.trim() !== "") console.log(task.answer.trim());
    if (task.error !== null) console.error(`[agent] ${task.error}`);
    console.log(
      `[agent] tools=${task.toolCalls.length} permission=${task.permissions.length} usage=${task.usage?.used ?? 0}/${task.usage?.size ?? 0}`,
    );
    if (task.status !== "completed") process.exitCode = 1;
  }
} catch (error) {
  console.error(`[agent] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await manager.shutdown();
}
