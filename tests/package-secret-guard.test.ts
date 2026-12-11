import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findSecretHits } from "../scripts/assert_no_secrets.mjs";

const appRoot = join(import.meta.dirname, "..");

describe("packaging secret guard", () => {
  it("ships no credential literals in app source/config trees", () => {
    for (const dir of [
      "apps/desktop/electron",
      "apps/desktop/src",
      "plugins/coreagent-runtime",
      "connectors",
      "compatibility",
    ]) {
      expect(findSecretHits(join(appRoot, dir))).toEqual([]);
    }
  });

  it("detects planted key/token literals and ignores env references", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-secret-guard-"));
    mkdirSync(join(root, "node_modules"), { recursive: true });
    writeFileSync(
      join(root, "node_modules", "example.js"),
      'const k = "sk-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";',
    );
    writeFileSync(join(root, "ok.yml"), "apiKeyEnv: QWEN_TOKEN_PLAN_CN_API_KEY\n");
    expect(findSecretHits(root)).toEqual([]);
    writeFileSync(
      join(root, "bad.yml"),
      'authorization: Bearer TEST0000000000000000000000000000\n',
    );
    expect(findSecretHits(root)).toEqual([join(root, "bad.yml")]);
    rmSync(root, { recursive: true, force: true });
  });
});
