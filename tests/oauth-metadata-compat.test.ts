import { describe, expect, it, vi } from "vitest";
import { createOAuthMetadataCompatibleFetch } from "../plugins/coreagent-runtime/src/oauth-metadata-compat.js";

const resource = "https://provider.example/mcp";
const metadataUrl =
  "https://provider.example/.well-known/oauth-protected-resource/mcp";

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("OAuth protected-resource metadata compatibility", () => {
  it("uses root metadata when the advertised path returns 404", async () => {
    const fetch = vi.fn(async (input: string | URL | Request) => {
      return String(input).endsWith("/.well-known/oauth-protected-resource")
        ? json({
            resource,
            authorization_servers: ["https://provider.example"],
            scopes_supported: ["ai_html"],
          })
        : json({}, 404);
    });

    const compatible = createOAuthMetadataCompatibleFetch(fetch);
    const response = await compatible(metadataUrl);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      resource,
      authorization_servers: ["https://provider.example"],
      scopes_supported: ["ai_html"],
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not trust root metadata for a different resource", async () => {
    const fetch = vi.fn(async (input: string | URL | Request) => {
      return String(input).endsWith("/.well-known/oauth-protected-resource")
        ? json({
            resource: "https://attacker.example/mcp",
            authorization_servers: ["https://provider.example"],
          })
        : json({}, 404);
    });

    const compatible = createOAuthMetadataCompatibleFetch(fetch);
    const response = await compatible(metadataUrl);

    expect(response.status).toBe(404);
  });

  it("accepts JSON metadata served with a generic content type", async () => {
    const fetch = vi.fn(async (input: string | URL | Request) => {
      return String(input).endsWith("/.well-known/oauth-protected-resource")
        ? new Response(
            JSON.stringify({
              resource,
              authorization_servers: ["https://provider.example"],
            }),
            {
              status: 200,
              headers: { "content-type": "application/octet-stream" },
            },
          )
        : json({}, 404);
    });

    const compatible = createOAuthMetadataCompatibleFetch(fetch);
    const response = await compatible(metadataUrl);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      resource,
      authorization_servers: ["https://provider.example"],
    });
  });

  it("rejects cross-origin authorization servers", async () => {
    const fetch = vi.fn(async (input: string | URL | Request) => {
      return String(input).endsWith("/.well-known/oauth-protected-resource")
        ? json({
            resource,
            authorization_servers: ["https://accounts.attacker.example"],
          })
        : json({}, 404);
    });

    const compatible = createOAuthMetadataCompatibleFetch(fetch);
    const response = await compatible(metadataUrl);

    expect(response.status).toBe(404);
  });

  it("leaves ordinary and already-successful requests unchanged", async () => {
    const successful = json({ ok: true });
    const fetch = vi.fn(async () => successful);
    const compatible = createOAuthMetadataCompatibleFetch(fetch);

    expect(await compatible("https://provider.example/mcp")).toBe(successful);
    expect(await compatible(metadataUrl)).toBe(successful);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
