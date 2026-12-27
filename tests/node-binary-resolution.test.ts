import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolveLocalNodeBinary } from "../packages/runtime-supervisor/src/index.js";

const originalNodeBinary = process.env.CORECONA_NODE_BINARY;

beforeEach(() => {
  delete process.env.CORECONA_NODE_BINARY;
});

afterEach(() => {
  if (originalNodeBinary === undefined) {
    delete process.env.CORECONA_NODE_BINARY;
  } else {
    process.env.CORECONA_NODE_BINARY = originalNodeBinary;
  }
});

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
    try {
      expect(resolveLocalNodeBinary(root, "win32")).toBe(
        join(root, "vendor", "node", "bin", "node.exe"),
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("resolves the posix vendor/node/bin/node layout", () => {
    const root = stage(join("vendor", "node", "bin", "node"));
    try {
      expect(resolveLocalNodeBinary(root, "darwin")).toBe(
        join(root, "vendor", "node", "bin", "node"),
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("prefers CORECONA_NODE_BINARY over the vendored node", () => {
    const root = stage(join("vendor", "node", "bin", "node.exe"));
    const override = join(root, "custom", "node.exe");
    mkdirSync(dirname(override), { recursive: true });
    writeFileSync(override, "");
    process.env.CORECONA_NODE_BINARY = override;
    try {
      expect(resolveLocalNodeBinary(root, "win32")).toBe(resolve(override));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
