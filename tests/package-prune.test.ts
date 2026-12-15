import { existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { prunePackagedTree } from "../scripts/prune_packaged_tree.mjs";

function makePackage(root: string, rel: string, manifest: Record<string, unknown> = {}) {
  const dir = join(root, rel);
  mkdirSync(join(dir, "lib"), { recursive: true });
  writeFileSync(join(dir, "lib", "index.js"), "export {};\n");
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: rel, ...manifest }));
  return dir;
}

describe("packaged tree prune", () => {
  it("keeps cross-platform DSH helpers whose names carry a foreign platform token", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-prune-"));
    const helper = makePackage(
      root,
      join(".pnpm", "@deepseek-ai+dsh-win32-process@1.0.0", "node_modules", "@deepseek-ai", "dsh-win32-process"),
    );
    const consumer = makePackage(
      root,
      join(".pnpm", "@deepseek-ai+dsh-subprocess-local@1.0.0", "node_modules", "@deepseek-ai", "dsh-subprocess-local"),
    );
    mkdirSync(join(consumer, "node_modules", "@deepseek-ai"), { recursive: true });
    symlinkSync(helper, join(consumer, "node_modules", "@deepseek-ai", "dsh-win32-process"), "dir");
    const foreignBinary = makePackage(
      root,
      join(".pnpm", "@esbuild+win32-x64@0.25.0", "node_modules", "@esbuild", "win32-x64"),
    );
    const foreignKit = makePackage(
      root,
      join(".pnpm", "@deepseek-ai+libreoffice-kit-win32-x64@1.0.0", "node_modules", "@deepseek-ai", "libreoffice-kit-win32-x64"),
    );
    prunePackagedTree(root, "darwin", true);
    expect(existsSync(join(helper, "lib", "index.js"))).toBe(true);
    expect(existsSync(join(consumer, "node_modules", "@deepseek-ai", "dsh-win32-process"))).toBe(true);
    expect(existsSync(foreignBinary)).toBe(false);
    expect(existsSync(foreignKit)).toBe(false);
  });

  it("mirrors the scope guard for darwin-named DSH packages on windows", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-prune-"));
    const helper = makePackage(
      root,
      join(".pnpm", "@deepseek-ai+dsh-sandbox-darwin@1.0.0", "node_modules", "@deepseek-ai", "dsh-sandbox-darwin"),
    );
    const foreignBinary = makePackage(
      root,
      join(".pnpm", "@esbuild+darwin-arm64@0.25.0", "node_modules", "@esbuild", "darwin-arm64"),
    );
    const foreignKit = makePackage(
      root,
      join(".pnpm", "@deepseek-ai+libreoffice-kit-darwin-arm64@1.0.0", "node_modules", "@deepseek-ai", "libreoffice-kit-darwin-arm64"),
    );
    prunePackagedTree(root, "win32", true);
    expect(existsSync(join(helper, "lib", "index.js"))).toBe(true);
    expect(existsSync(foreignBinary)).toBe(false);
    expect(existsSync(foreignKit)).toBe(false);
  });

  it("drops the foreign-platform Computer Use native provider payload", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-prune-"));
    const macProvider = makePackage(
      root,
      join(".pnpm", "@deepseek-ai+dsh-cua-macos@0.2.3-alpha.2", "node_modules", "@deepseek-ai", "dsh-cua-macos"),
      {
        name: "@deepseek-ai/dsh-cua-macos",
        version: "0.2.3-alpha.2",
        files: ["lib/index.js", "native/bin"],
      },
    );
    mkdirSync(join(macProvider, "native", "bin", "darwin-arm64", "29de9982b0d84f5699c344d212d0534c1d392126ebb4eeed86aa278f617a8ac5", "DSH Computer Use.app", "Contents"), { recursive: true });
    writeFileSync(join(macProvider, "native", "bin", "darwin-arm64", "29de9982b0d84f5699c344d212d0534c1d392126ebb4eeed86aa278f617a8ac5", "DSH Computer Use.app", "Contents", "Info.plist"), "{}");
    prunePackagedTree(root, "win32", true);
    expect(existsSync(macProvider)).toBe(false);
  });

  it("drops dev artifacts but keeps manifest-referenced dirs and runtime .d.ts", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-prune-"));
    const plain = makePackage(root, "plain", { main: "lib/index.js" });
    mkdirSync(join(plain, "src"), { recursive: true });
    writeFileSync(join(plain, "src", "dev.ts"), "export {};\n");
    writeFileSync(join(plain, "lib", "index.js.map"), "{}");
    writeFileSync(join(plain, "lib", "contract.d.ts"), "export type X = 1;\n");
    writeFileSync(join(plain, "README.md"), "docs");
    const entry = makePackage(root, "entry", { main: "build/src/index.js" });
    mkdirSync(join(entry, "build", "src"), { recursive: true });
    writeFileSync(join(entry, "build", "src", "index.js"), "export {};\n");
    prunePackagedTree(root, "darwin", true);
    expect(existsSync(join(plain, "src"))).toBe(false);
    expect(existsSync(join(plain, "lib", "index.js.map"))).toBe(false);
    expect(existsSync(join(plain, "README.md"))).toBe(false);
    expect(existsSync(join(plain, "lib", "contract.d.ts"))).toBe(true);
    expect(existsSync(join(entry, "build", "src", "index.js"))).toBe(true);
  });

  it("keeps nested runtime src dirs referenced through a manifest ancestor", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-prune-"));
    // koffi's real layout: the manifest only mentions src/koffi while the
    // entry chain index.js -> src/koffi/index.js -> src/koffi/src/static.js
    // needs the inner src at runtime. Pruning it broke Windows resolves.
    const ffi = makePackage(root, "ffi", {
      main: "index.js",
      scripts: { install: "node ./cnoke.cjs -P . -D src/koffi --prebuild" },
    });
    writeFileSync(join(ffi, "index.js"), 'export * from "./src/koffi/index.js";\n');
    mkdirSync(join(ffi, "src", "koffi", "src"), { recursive: true });
    writeFileSync(
      join(ffi, "src", "koffi", "index.js"),
      'import { loadStatic } from "./src/static.js";\n',
    );
    writeFileSync(join(ffi, "src", "koffi", "src", "static.js"), "export {};\n");
    mkdirSync(join(ffi, "src", "koffi", "src", "abi"), { recursive: true });
    writeFileSync(join(ffi, "src", "koffi", "src", "abi", "index.js"), "export {};\n");
    const plain = makePackage(root, "plain2", { main: "lib/index.js" });
    mkdirSync(join(plain, "src", "tests"), { recursive: true });
    writeFileSync(join(plain, "src", "tests", "dev.ts"), "export {};\n");
    prunePackagedTree(root, "win32", true);
    expect(existsSync(join(ffi, "src", "koffi", "src", "static.js"))).toBe(true);
    expect(existsSync(join(ffi, "src", "koffi", "src", "abi", "index.js"))).toBe(true);
    expect(existsSync(join(plain, "src"))).toBe(false);
  });

  it("keeps ESM src files imported by a package runtime entry", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-prune-"));
    const structured = makePackage(root, "structured", {
      type: "module",
      main: "./dist/main.cjs",
      module: "./index.js",
      exports: {
        import: "./index.js",
        require: "./dist/main.cjs",
      },
    });
    mkdirSync(join(structured, "src"), { recursive: true });
    writeFileSync(
      join(structured, "index.js"),
      'export { EncodeStream } from "./src/EncodeStream.js";\n',
    );
    writeFileSync(
      join(structured, "src", "EncodeStream.js"),
      "export class EncodeStream {}\n",
    );
    prunePackagedTree(root, "darwin", true);
    expect(existsSync(join(structured, "src", "EncodeStream.js"))).toBe(true);
  });
});
