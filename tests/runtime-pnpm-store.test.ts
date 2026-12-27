import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createIsolatedRuntimeEnvironment,
  resolveCoreAgentPaths,
} from "../packages/path-policy/src/index.js";

describe("runtime pnpm store isolation", () => {
  it("keeps pnpm settings out of the Runtime environment seen by real npm", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-store-env-"));
    const paths = resolveCoreAgentPaths({
      env: { CORECONA_HOME: join(root, "CoreAgent-Dev") },
      userHome: root,
    });
    const env = createIsolatedRuntimeEnvironment(paths, {});
    expect(env.PNPM_HOME).toBe(join(paths.root, "pnpm-home"));
    expect(
      Object.keys(env).filter((key) => key.toLowerCase().startsWith("npm_config_")),
    ).toEqual([]);
  });
});
