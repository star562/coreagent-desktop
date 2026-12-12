import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = join(import.meta.dirname, "..");
const requireSupervisor = createRequire(
  join(appRoot, "packages", "runtime-supervisor", "package.json"),
);
const YAML = requireSupervisor("yaml") as typeof import("yaml");

describe("compaction summarization route", () => {
  it("routes compaction at a reachable cloud lane, not the conversation model", () => {
    const doc = YAML.parse(
      readFileSync(
        join(appRoot, "plugins", "coreagent-runtime", "cordis.patch.yml"),
        "utf8",
      ),
    ) as Array<Record<string, unknown>>;
    const comp = doc.find((row) => row.id === "compaction-basic");
    const config = comp?.config as Record<string, unknown> | undefined;
    expect(config?.summarizationProvider).toBe("qwen-token-plan-cn");
    expect(config?.summarizationModel).toBe("deepseek-v4.1-flash-1017");
    // Policy fields other than the summarization route stay upstream defaults.
    expect(config?.maxTokens).toBeUndefined();
    expect(config?.thresholdRatio).toBeUndefined();
    expect(config?.retainRatio).toBeUndefined();
    expect(config?.compactionRetries).toBeUndefined();
    const policies = config?.modelPolicies as Array<Record<string, unknown>>;
    expect(policies?.[0]?.provider).toBe("qwen-token-plan-cn");
    expect(policies?.[0]?.model).toBe("deepseek-v4.1-flash-1017");
    expect(policies?.[0]?.maxTokens).toBe(384000);
    expect(policies?.[1]?.provider).toBe("splash");
    expect(policies?.[1]?.model).toBe("local/Qwen4-35B-A3B-4bit");
    expect(policies?.[1]?.headroomTokens).toBe(8192);
    // The provider skeleton must stay intact next to the compaction entry.
    const llm = doc.find((row) => row.id === "llm-pi-ai");
    const providers = (llm?.config as Record<string, unknown> | undefined)
      ?.providers as Record<string, unknown> | undefined;
    expect(Object.keys(providers ?? {})).toContain("qwen-token-plan-cn");
  });
});
