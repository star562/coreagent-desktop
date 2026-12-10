import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createIsolatedRuntimeEnvironment,
  resolveCoreAgentPaths,
} from "../packages/path-policy/src/index.js";

describe("runtime pnpm store isolation", () => {
  it("points runtime-spawned pnpm at the private store, not the global one", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-store-env-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const env = createIsolatedRuntimeEnvironment(paths, {});
    expect(env.PNPM_HOME).toBe(join(paths.root, "pnpm-home"));
    expect(env.npm_config_store_dir).toBe(
      join(paths.root, "pnpm-home", "store", "v3"),
    );
    expect(env.npm_config_cache_dir).toBe(join(paths.root, "pnpm-home", "cache"));
    expect(env.npm_config_confirm_modules_purge).toBe("false");
  });
});
