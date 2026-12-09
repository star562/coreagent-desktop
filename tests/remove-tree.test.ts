import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { removeTreeSync } from "../packages/runtime-supervisor/src/index.js";

const scratch: string[] = [];
const makeRoot = (): string => {
  const root = mkdtempSync(join(tmpdir(), "coreagent-remove-tree-"));
  scratch.push(root);
  return root;
};

afterEach(() => {
  for (const root of scratch.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("removeTreeSync", () => {
  it("detaches a directory link without deleting the packaged payload it points at", () => {
    const root = makeRoot();
    // Stands in for app.asar.unpacked/plugins/coreagent-runtime.
    const payload = join(root, "payload");
    mkdirSync(payload, { recursive: true });
    writeFileSync(join(payload, "package.json"), '{"name":"@coreagent/runtime-bundle"}');
    // Stands in for the profile node_modules junction into the payload.
    const link = join(root, "runtime-bundle");
    symlinkSync(payload, link, process.platform === "win32" ? "junction" : "dir");

    removeTreeSync(link);

    expect(existsSync(link)).toBe(false);
    expect(existsSync(join(payload, "package.json"))).toBe(true);
    expect(readFileSync(join(payload, "package.json"), "utf8")).toContain(
      "@coreagent/runtime-bundle",
    );
  });

  it("removes a real tree while leaving external link targets intact", () => {
    const root = makeRoot();
    const external = join(root, "external");
    mkdirSync(external, { recursive: true });
    writeFileSync(join(external, "keep.txt"), "store-content");

    const tree = join(root, "node_modules");
    mkdirSync(join(tree, "pkg"), { recursive: true });
    writeFileSync(join(tree, "pkg", "index.js"), "module");
    symlinkSync(external, join(tree, "linked"), process.platform === "win32" ? "junction" : "dir");

    removeTreeSync(tree);

    expect(existsSync(tree)).toBe(false);
    expect(readFileSync(join(external, "keep.txt"), "utf8")).toBe("store-content");
  });

  it("removes a plain directory tree and ignores missing paths", () => {
    const root = makeRoot();
    const tree = join(root, "plain");
    mkdirSync(join(tree, "a", "b"), { recursive: true });
    writeFileSync(join(tree, "a", "b", "f.txt"), "x");

    removeTreeSync(tree);
    expect(existsSync(tree)).toBe(false);

    expect(() => removeTreeSync(join(root, "does-not-exist"))).not.toThrow();
  });
});
