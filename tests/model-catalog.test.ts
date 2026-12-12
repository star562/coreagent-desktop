import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = join(import.meta.dirname, "..");
const requireSupervisor = createRequire(
  join(appRoot, "packages", "runtime-supervisor", "package.json"),
);
const YAML = requireSupervisor("yaml") as typeof import("yaml");

describe("token-plan model catalog", () => {
  const doc = YAML.parse(
    readFileSync(
      join(appRoot, "plugins", "coreagent-runtime", "cordis.patch.yml"),
      "utf8",
    ),
  ) as Array<Record<string, unknown>>;
  const llm = doc.find((row) => row.id === "llm-pi-ai");
  const providers = (llm?.config as Record<string, unknown> | undefined)
    ?.providers as Record<string, Record<string, unknown>> | undefined;
  const models = (providers?.["qwen-token-plan-cn"]?.models ?? []) as Array<
    Record<string, unknown>
  >;
  const ids = models.map((m) => String(m.id));

  it("drops models the plan no longer serves", () => {
    for (const stale of [
      "glm-5",
      "glm-5.1",
      "kimi-k2.5",
      "kimi-k2.6",
      "kimi-k2.7-code",
      "MiniMax-M2.5",
      "qwen4-max-preview",
    ]) {
      expect(ids).not.toContain(stale);
    }
    // Media/audio endpoints must not appear in the chat model menu.
    expect(ids.some((id) => /(^wan|qwen-image|qwen-audio)/.test(id))).toBe(false);
  });

  it("marks thinking-restricted GLMs so off is not sent as enable_thinking=false", () => {
    for (const id of ["glm-5.3", "glm-5.4"]) {
      const model = models.find((m) => m.id === id);
      expect(model?.reasoning).toBe("high");
    }
  });
});
