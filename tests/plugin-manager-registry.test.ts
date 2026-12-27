import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = join(import.meta.dirname, "..");
const requireSupervisor = createRequire(
  join(appRoot, "packages", "runtime-supervisor", "package.json"),
);
const YAML = requireSupervisor("yaml") as typeof import("yaml");

describe("official plugin manager registry", () => {
  it("prefers npmmirror and keeps npmjs as the fallback", () => {
    const rows = YAML.parse(
      readFileSync(
        join(appRoot, "plugins", "coreagent-runtime", "cordis.patch.yml"),
        "utf8",
      ),
    ) as Array<Record<string, unknown>>;
    const config = rows.find((row) => row.id === "plugin-manager")
      ?.config as Record<string, unknown> | undefined;
    expect(config?.registry).toBe("https://registry.npmmirror.com");
    expect(config?.fallbackRegistries).toEqual([
      "https://registry.npmmirror.com",
      "https://registry.npmjs.org",
    ]);
  });
});
