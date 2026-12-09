import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildWorkspaceIndex,
  readWorkspaceFilePreview,
} from "../packages/workspace-index/src/index.js";

describe("workspace index", () => {
  it("indexes local files without exposing absolute paths or following symlinks", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-workspace-index-"));
    const outside = mkdtempSync(join(tmpdir(), "coreagent-workspace-outside-"));
    mkdirSync(join(root, "reports"));
    mkdirSync(join(root, "data"));
    mkdirSync(join(root, "node_modules"));
    mkdirSync(join(root, ".git"));
    writeFileSync(join(root, "reports", "weekly.md"), "# Weekly\n");
    writeFileSync(join(root, "data", "sales.csv"), "channel,revenue\nA,100\n");
    writeFileSync(join(root, ".DS_Store"), "ignored");
    writeFileSync(join(root, "node_modules", "package.js"), "ignored");
    writeFileSync(join(root, ".git", "config"), "ignored");
    writeFileSync(join(outside, "secret.txt"), "outside");
    symlinkSync(outside, join(root, "external"));

    const old = new Date("2026-11-20T10:00:00.000Z");
    const recent = new Date("2026-11-27T10:00:00.000Z");
    utimesSync(join(root, "reports", "weekly.md"), old, old);
    utimesSync(join(root, "data", "sales.csv"), recent, recent);

    const index = buildWorkspaceIndex(root);
    expect(index.root).toBe(realpathSync(root));
    expect(index.totalFiles).toBe(2);
    expect(index.totalDirectories).toBe(2);
    expect(index.totalBytes).toBeGreaterThan(0);
    expect(index.truncated).toBe(false);
    expect(index.skippedEntries).toBe(1);
    expect(index.entries.map((entry) => entry.path)).toEqual(
      expect.arrayContaining(["data", "data/sales.csv", "reports", "reports/weekly.md"]),
    );
    expect(index.entries.every((entry) => !entry.path.includes(root))).toBe(true);
    expect(index.entries.some((entry) => entry.path === "external")).toBe(false);
    expect(index.recentFiles[0]?.path).toBe("data/sales.csv");
    expect(index.recentFiles[0]?.extension).toBe("csv");
  });

  it("reports a truncated index when the entry budget is reached", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-workspace-limit-"));
    for (let index = 0; index < 5; index += 1) {
      writeFileSync(join(root, `file-${index}.txt`), `${index}`);
    }

    const index = buildWorkspaceIndex(root, { entryLimit: 3 });
    expect(index.entries).toHaveLength(3);
    expect(index.truncated).toBe(true);
    expect(index.entryLimit).toBe(3);
  });

  it("reads bounded text previews and rejects files outside the workspace", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-workspace-preview-"));
    const outside = mkdtempSync(join(tmpdir(), "coreagent-workspace-preview-outside-"));
    mkdirSync(join(root, "reports"));
    writeFileSync(join(root, "reports", "weekly.md"), "# Weekly\n\nProgress\n");
    writeFileSync(join(root, "archive.bin"), Buffer.from([0, 1, 2, 3]));
    writeFileSync(join(outside, "secret.txt"), "outside");
    symlinkSync(join(outside, "secret.txt"), join(root, "secret-link.txt"));

    const preview = readWorkspaceFilePreview(root, "reports/weekly.md");
    expect(preview.kind).toBe("text");
    expect(preview.path).toBe("reports/weekly.md");
    expect(preview.content).toContain("# Weekly");
    expect(preview.truncated).toBe(false);

    const truncated = readWorkspaceFilePreview(root, "reports/weekly.md", {
      maxBytes: 5,
    });
    expect(truncated.content).toBe("# Wee");
    expect(truncated.truncated).toBe(true);

    expect(readWorkspaceFilePreview(root, "archive.bin").kind).toBe("unsupported");
    expect(() => readWorkspaceFilePreview(root, "../secret.txt")).toThrow(
      /不在工作空间内/,
    );
    expect(() =>
      readWorkspaceFilePreview(root, join(root, "reports", "weekly.md")),
    ).toThrow(/不在工作空间内/);
    expect(() => readWorkspaceFilePreview(root, "secret-link.txt")).toThrow(
      /普通文件/,
    );
  });
});
