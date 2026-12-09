import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const driver = join(repoRoot, "tests", "fixtures", "aa-cloud-runtime-driver.mjs");

type Call = [string, ...unknown[]];
interface Result {
  scenario: string;
  calls: Call[];
  events: [string, string][];
  ensured: boolean;
  startOk: boolean;
  error?: string;
}

/**
 * The vendored plugin bundle is pre-built ESM that vite's SSR transform cannot
 * rewrite, so a native-node driver loads it and reports the stubbed cloud call
 * sequence; assertions stay here.
 */
function run(scenario: string): Result {
  const proc = spawnSync(process.execPath, [driver, scenario], {
    encoding: "utf8",
    timeout: 60_000,
  });
  if (proc.status !== 0) {
    throw new Error(`driver ${scenario} exited ${proc.status}: ${proc.stderr}`);
  }
  const line = proc.stdout.trim().split("\n").pop() ?? "";
  return JSON.parse(line) as Result;
}

const methods = (result: Result) => result.calls.map((call) => call[0]);

describe("cloud DSH runtime auto configuration", () => {
  it("creates the record with the web console payload when none exists", () => {
    const result = run("create");
    expect(result.startOk).toBe(true);
    expect(result.calls).toContainEqual([
      "createRuntime",
      { runtimeType: "dsh", name: "DSH", config: {}, active: true },
    ]);
    expect(methods(result)).not.toContain("putRuntimeConfig");
    expect(methods(result)).not.toContain("setRuntimeActive");
    expect(result.ensured).toBe(true);
    expect(result.events).toContainEqual(["info", "onboarding.cloud_runtime_ready"]);
  });

  it("writes nothing when a configured active running record exists", () => {
    const result = run("ready");
    expect(result.startOk).toBe(true);
    expect(methods(result)).toEqual(["connector.start", "runtimes"]);
    expect(result.ensured).toBe(true);
  });

  it("configures and activates an existing unconfigured record", () => {
    const result = run("unconfigured");
    expect(result.calls).toContainEqual(["putRuntimeConfig", "dsh", {}]);
    expect(result.calls).toContainEqual(["setRuntimeActive", "dsh", true]);
    expect(methods(result)).not.toContain("createRuntime");
    expect(result.ensured).toBe(true);
  });

  it("only re-activates a configured record that is stopped", () => {
    const result = run("stopped");
    expect(methods(result)).toEqual(["connector.start", "runtimes", "setRuntimeActive"]);
    expect(result.calls).toContainEqual(["setRuntimeActive", "dsh", true]);
  });

  it("only re-activates a configured record that is inactive", () => {
    const result = run("inactive");
    expect(methods(result)).toEqual(["connector.start", "runtimes", "setRuntimeActive"]);
  });

  it("suffixes the default name when another runtime already owns it", () => {
    const result = run("clash");
    expect(result.calls).toContainEqual([
      "createRuntime",
      { runtimeType: "dsh", name: "DSH 2", config: {}, active: true },
    ]);
  });

  it("never invents a record while DSH is not discovered", () => {
    const result = run("absent");
    expect(result.startOk).toBe(true);
    expect(methods(result)).not.toContain("createRuntime");
    expect(result.ensured).toBe(false);
  });

  it("retries briefly while discovery lags the connector coming online", () => {
    const result = run("lag");
    expect(methods(result).filter((m) => m === "runtimeTypes")).toHaveLength(2);
    expect(methods(result)).toContain("createRuntime");
    expect(result.ensured).toBe(true);
  });

  it("adopts a record created by a parallel web click", () => {
    const result = run("race");
    expect(result.startOk).toBe(true);
    expect(methods(result)).toContain("createRuntime");
    expect(result.calls).toContainEqual(["putRuntimeConfig", "dsh", {}]);
    expect(result.calls).toContainEqual(["setRuntimeActive", "dsh", true]);
    expect(result.ensured).toBe(true);
  });

  it("keeps the connection alive when the management API fails", () => {
    const result = run("failure");
    expect(result.startOk).toBe(true);
    expect(result.ensured).toBe(false);
    expect(result.events).toContainEqual(["warn", "onboarding.cloud_runtime_failed"]);
  });

  it("skips management calls on the expired-account device path", () => {
    const result = run("expired");
    expect(result.startOk).toBe(true);
    expect(methods(result)).toContain("connector.start");
    expect(methods(result)).not.toContain("runtimes");
    expect(methods(result)).not.toContain("createRuntime");
  });

  it("does not repeat the ensure after it succeeded once", () => {
    const result = run("idempotent");
    expect(methods(result).filter((m) => m === "runtimes")).toHaveLength(1);
    expect(methods(result).filter((m) => m === "createRuntime")).toHaveLength(1);
  });
});
