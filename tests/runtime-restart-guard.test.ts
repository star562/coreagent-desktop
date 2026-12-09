import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

// Exercise the supervisor's child-process identity guard without launching a real
// DSH runtime: spawn returns fake children and the port probe always connects.
const state = vi.hoisted(() => ({
  children: [] as Array<{
    pid: number;
    stdout: { emit: (event: string, ...args: unknown[]) => boolean };
    stderr: { emit: (event: string, ...args: unknown[]) => boolean };
    emit: (event: string, ...args: unknown[]) => boolean;
    kill: (signal?: string) => boolean;
    exitOnKill: string | null;
  }>,
}));

vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:child_process")>();
  const { EventEmitter } = await import("node:events");
  class FakeChild extends EventEmitter {
    pid = 4000 + state.children.length;
    stdout = Object.assign(new EventEmitter(), { setEncoding: () => {} });
    stderr = Object.assign(new EventEmitter(), { setEncoding: () => {} });
    exitOnKill: string | null = "SIGTERM";
    kill(signal?: string): boolean {
      const used = signal ?? "SIGTERM";
      if (this.exitOnKill === used) {
        setImmediate(() => this.emit("exit", 0, used));
      }
      return true;
    }
  }
  return {
    ...actual,
    spawn: () => {
      const child = new FakeChild();
      state.children.push(child as unknown as (typeof state.children)[number]);
      return child;
    },
  };
});

vi.mock("node:net", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:net")>();
  const { EventEmitter } = await import("node:events");
  return {
    ...actual,
    createConnection: () => {
      const socket = new EventEmitter() as EventEmitter & {
        setTimeout: () => void;
        destroy: () => void;
      };
      socket.setTimeout = () => {};
      socket.destroy = () => {};
      setImmediate(() => socket.emit("connect"));
      return socket;
    },
  };
});

import { RuntimeSupervisor } from "../packages/runtime-supervisor/src/index.js";
import { resolveCoreAgentPaths } from "../packages/path-policy/src/index.js";

const appRoot = join(import.meta.dirname, "..");
const READY_LINE =
  "dsh web: http://127.0.0.1:57999/?token=abcdefghijklmnopqrstuvwxyz012345";
const roots: string[] = [];

function makeSupervisor(): RuntimeSupervisor {
  const root = mkdtempSync(join(tmpdir(), "coreagent-restart-guard-"));
  roots.push(root);
  const paths = resolveCoreAgentPaths({
    env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
    userHome: root,
  });
  return new RuntimeSupervisor({
    appRoot,
    paths,
    workspace: paths.workspace,
  });
}

async function startReady(supervisor: RuntimeSupervisor): Promise<void> {
  const pending = supervisor.start();
  const child = state.children.at(-1);
  if (child === undefined) throw new Error("no fake child spawned");
  child.stdout.emit("data", `${READY_LINE}\n`);
  await pending;
}

afterEach(() => {
  state.children.length = 0;
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("runtime supervisor child identity guard", () => {
  it("ignores a stale child's late exit after a newer child is running", async () => {
    const supervisor = makeSupervisor();
    await startReady(supervisor);
    const first = state.children[0];
    const running = await supervisor.status();
    expect(running.state).toBe("running");

    await supervisor.stop();
    await startReady(supervisor);
    const second = state.children[1];
    expect(second).toBeDefined();
    expect((await supervisor.status()).pid).toBe(second?.pid);

    // The stopped child's exit event arrives after the restart spawned a new
    // child. It must not null the active child or mark the runtime as failed.
    first?.emit("exit", 0, "SIGKILL");
    const after = await supervisor.status();
    expect(after.state).toBe("running");
    expect(after.pid).toBe(second?.pid);
    await supervisor.stop();
  });

  it("ignores a stale child's late spawn error", async () => {
    const supervisor = makeSupervisor();
    await startReady(supervisor);
    const first = state.children[0];
    await supervisor.stop();
    await startReady(supervisor);
    const second = state.children[1];

    first?.emit("error", new Error("stale spawn error"));
    const after = await supervisor.status();
    expect(after.state).toBe("running");
    expect(after.pid).toBe(second?.pid);
    await supervisor.stop();
  });

  it("does not report a SIGKILL'd old child's late exit (code=null) as a reload failure", async () => {
    const supervisor = makeSupervisor();
    await startReady(supervisor);
    const first = state.children[0];
    await supervisor.stop();
    await startReady(supervisor);
    const second = state.children[1];

    // Reproduces the reported Mac failure: stop() SIGKILLs the old child after
    // the grace period and its exit (code=null, signal=SIGKILL) arrives after the
    // new child is already running. It must not surface as a reload failure.
    first?.emit("exit", null, "SIGKILL");
    const after = await supervisor.status();
    expect(after.state).toBe("running");
    expect(after.pid).toBe(second?.pid);
    expect(after.lastError).toBeNull();
    await supervisor.stop();
  });
});
