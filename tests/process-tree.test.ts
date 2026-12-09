import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { killProcessTree } from "../packages/runtime-supervisor/src/index.js";

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("runtime process tree reaping", () => {
  it.skipIf(process.platform === "win32")(
    "kills connector grandchildren, not just the direct child",
    async () => {
      const dir = mkdtempSync(join(tmpdir(), "coreagent-tree-"));
      const pidFile = join(dir, "grandchild.pid");
      // Mirrors the Runtime spawning a connector helper that outlives a
      // naive child.kill(): sh forks a background sleep then waits.
      const child = spawn(
        "sh",
        ["-c", `sleep 30 & echo $! > "${pidFile}"; sleep 30`],
        { detached: true, stdio: "ignore" },
      );
      const pid = child.pid as number;
      await new Promise((resolve) => setTimeout(resolve, 700));
      const grand = Number(readFileSync(pidFile, "utf8").trim());
      expect(alive(pid)).toBe(true);
      expect(alive(grand)).toBe(true);

      killProcessTree(pid, "SIGKILL");
      await new Promise((resolve) => setTimeout(resolve, 700));

      expect(alive(pid)).toBe(false);
      expect(alive(grand)).toBe(false);
      rmSync(dir, { recursive: true, force: true });
    },
    15_000,
  );

  it("ignores dead or invalid pids without throwing", () => {
    expect(() => killProcessTree(0)).not.toThrow();
    expect(() => killProcessTree(-1)).not.toThrow();
    expect(() => killProcessTree(process.pid)).not.toThrow();
    expect(() => killProcessTree(2 ** 31)).not.toThrow();
  });
});
