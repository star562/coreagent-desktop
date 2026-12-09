import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ExpertPersonaRuntime,
  readInstalledExpertPersona,
  registerExpertPersonaTypert,
} from "../plugins/coreagent-runtime/src/expert-persona.js";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "coreagent-expert-persona-"));
  const sections: Array<{
    name: string;
    order: number;
    text: string;
    active: boolean;
  }> = [];
  const agent = {
    id: "session-1",
    ctx: {
      systemPrompt: {
        section(input: { name: string; order: number; text: string }) {
          const row = { ...input, active: true };
          sections.push(row);
          return () => {
            row.active = false;
          };
        },
        getSectionOrder() {
          return 25;
        },
      },
    },
  };
  const agents = new Map([[agent.id, agent]]);
  const ctx = {
    get(name: string) {
      if (name !== "agents") return undefined;
      return {
        get(id: string) {
          return agents.get(id);
        },
        list() {
          return [...agents.values()];
        },
      };
    },
    on() {
      return () => undefined;
    },
    effect(callback: () => () => void) {
      return callback();
    },
    logger: {
      warn() {
        return undefined;
      },
    },
  };
  return {
    root,
    ctx,
    agent,
    agents,
    sections,
    runtime: new ExpertPersonaRuntime(
      ctx,
      join(root, "expert-session-persona.json"),
    ),
  };
}

describe("expert session persona", () => {
  it("registers explicit host descriptors for every persona endpoint", () => {
    const registrations: Array<{
      package: string;
      face: string;
      invocations: Array<{ method: string }>;
    }> = [];

    registerExpertPersonaTypert({
      typert: {
        register(contribution: {
          package: string;
          face: string;
          invocations: Array<{ method: string }>;
        }) {
          registrations.push(contribution);
          return () => undefined;
        },
      },
    });

    expect(registrations).toHaveLength(1);
    expect(registrations[0]).toMatchObject({
      package: "@coreagent/runtime-bundle",
      face: "host",
    });
    expect(registrations[0]?.invocations.map((row) => row.method)).toEqual([
      "attach",
      "detach",
      "active",
    ]);
  });

  it("loads persona text from the installed expert instead of trusting the client", () => {
    const root = mkdtempSync(join(tmpdir(), "coreagent-expert-persona-file-"));
    const expertDir = join(root, "coreagent", "experts", "UaeStrategicAdvisor");
    mkdirSync(expertDir, { recursive: true });
    writeFileSync(
      join(expertDir, "persona.md"),
      "# 阿联酋战略顾问\n\n从政策、投资和交付约束评估方案。\n",
      "utf8",
    );

    expect(
      readInstalledExpertPersona(root, "UaeStrategicAdvisor"),
    ).toContain("从政策、投资和交付约束评估方案");
  });

  it("attaches a persona to the current session and detaches it cleanly", () => {
    const { runtime, sections, root } = fixture();

    const attached = runtime.attach({
      sessionId: "session-1",
      expertId: "UaeStrategicAdvisor",
      name: "阿联酋战略顾问",
      personaText: "你是一位战略顾问。",
    });

    expect(attached).toMatchObject({
      sessionId: "session-1",
      expertId: "UaeStrategicAdvisor",
      replaced: false,
    });
    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({
      name: "coreagent:expert-persona-prefix",
      order: 25,
      active: true,
    });
    expect(sections[0]?.text).toContain("你是一位战略顾问。");
    expect(
      JSON.parse(
        readFileSync(join(root, "expert-session-persona.json"), "utf8"),
      ).sessions,
    ).toHaveLength(1);

    expect(runtime.detach({ sessionId: "session-1" })).toMatchObject({
      removed: true,
    });
    expect(sections[0]?.active).toBe(false);
  });

  it("restores a persisted persona after the live agent is rebuilt", () => {
    const { runtime, agents, sections } = fixture();
    runtime.attach({
      sessionId: "session-1",
      expertId: "UaeStrategicAdvisor",
      name: "阿联酋战略顾问",
      personaText: "你是一位战略顾问。",
    });
    sections[0]!.active = false;
    agents.delete("session-1");
    const resumed = {
      id: "session-1",
      ctx: {
        systemPrompt: {
          section(input: { name: string; order: number; text: string }) {
            const row = { ...input, active: true };
            sections.push(row);
            return () => {
              row.active = false;
            };
          },
          getSectionOrder() {
            return 25;
          },
        },
      },
    };
    agents.set(resumed.id, resumed);

    expect(runtime.restoreForAgent(resumed)).toMatchObject({
      restored: true,
      expertId: "UaeStrategicAdvisor",
    });
    expect(sections.at(-1)?.text).toContain("你是一位战略顾问。");
  });
});
