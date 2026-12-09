import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveLocalNodeBinary } from "../packages/runtime-supervisor/src/index.js";

function stage(relative: string): string {
  const root = mkdtempSync(join(tmpdir(), "coreagent-node-resolve-"));
  const binary = join(root, relative);
  mkdirSync(dirname(binary), { recursive: true });
  writeFileSync(binary, "");
  return root;
}

describe("packaged node binary resolution", () => {
  it("resolves the windows vendor/node/bin/node.exe layout", () => {
    const root = stage(join("vendor", "node", "bin", "node.exe"));
    expect(resolveLocalNodeBinary(root)).toBe(
      join(root, "vendor", "node", "bin", "node.exe"),
    );
  });

  it("resolves the posix vendor/node/bin/node layout", () => {
    const root = stage(join("vendor", "node", "bin", "node"));
    expect(resolveLocalNodeBinary(root)).toBe(
      join(root, "vendor", "node", "bin", "node"),
    );
  });
});
