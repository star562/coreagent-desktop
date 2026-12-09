import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { installPnpmCommandAliases } from "../scripts/bundle_pnpm_runtime.mjs";

const nodeDir = join(import.meta.dirname, "..", "vendor", "node", "bin");

describe("bundled pnpm runtime", () => {
  it("creates a PATH-resolvable pnpm command without the host PATH", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-pnpm-"));
    const pnpmRoot = join(root, "pnpm");
    const binDir = join(pnpmRoot, "bin");
    mkdirSync(binDir, { recursive: true });
    for (const command of ["pnpm", "pnpx"]) {
      const cli = join(binDir, `${command}.cjs`);
      writeFileSync(
        cli,
        `#!/usr/bin/env node\nconsole.log("9.15.0");\n`,
        { mode: 0o755 },
      );
      chmodSync(cli, 0o755);
    }

    installPnpmCommandAliases(pnpmRoot, "darwin");

    const result = spawnSync("pnpm", ["--version"], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: [nodeDir, binDir].join(delimiter),
        npm_execpath: undefined,
      },
      shell: false,
    });
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("9.15.0");
  });
});
