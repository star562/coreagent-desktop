import { describe, expect, it } from "vitest";
import { ConnectorRegistry } from "../packages/connector-gateway/src/index.js";

const definition = {
  id: "system-info",
  name: "System Info",
  command: process.execPath,
  args: [],
  cwd: process.cwd(),
  env: {},
  permissions: ["system.read"],
};

describe("connector registry", () => {
  it("rejects duplicate contribution ids before starting processes", () => {
    const registry = new ConnectorRegistry();
    registry.register(definition);
    expect(() => registry.register(definition)).toThrow(/Duplicate connector contribution id/);
  });

  it("rejects malformed contribution ids", () => {
    const registry = new ConnectorRegistry();
    expect(() => registry.register({ ...definition, id: "Bad ID" })).toThrow(/Invalid connector id/);
  });

  it("rejects empty tool allowlist entries", () => {
    const registry = new ConnectorRegistry();
    expect(() =>
      registry.register({ ...definition, id: "empty-tool", allowedTools: [" "] }),
    ).toThrow(/empty tool allowlist/);
  });
});
