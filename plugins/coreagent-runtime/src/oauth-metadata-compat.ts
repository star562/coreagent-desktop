const WELL_KNOWN_PREFIX = "/.well-known/oauth-protected-resource";

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

function requestUrl(input: string | URL | Request): URL | undefined {
  try {
    if (input instanceof Request) return new URL(input.url);
    return new URL(String(input));
  } catch {
    return undefined;
  }
}

function pathSpecificResource(url: URL): string | undefined {
  if (url.protocol !== "https:") return undefined;
  if (!url.pathname.startsWith(`${WELL_KNOWN_PREFIX}/`)) return undefined;
  const resourcePath = url.pathname.slice(WELL_KNOWN_PREFIX.length);
  return resourcePath === "" || resourcePath === "/"
    ? undefined
    : `${url.origin}${resourcePath}`;
}

function validFallbackMetadata(
  value: unknown,
  expectedResource: string,
): boolean {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const metadata = value as Record<string, unknown>;
  if (metadata.resource !== expectedResource) return false;
  const servers = metadata.authorization_servers;
  if (!Array.isArray(servers) || servers.length === 0) return false;
  const expectedOrigin = new URL(expectedResource).origin;
  return servers.every((entry) => {
    if (typeof entry !== "string") return false;
    try {
      const server = new URL(entry);
      return (
        server.protocol === "https:" &&
        server.origin === expectedOrigin &&
        server.username === "" &&
        server.password === ""
      );
    } catch {
      return false;
    }
  });
}

/**
 * Some MCP servers advertise RFC 9728 path-specific metadata but only publish
 * the root document. The SDK treats an advertised URL as authoritative and
 * does not retry the root. Recover only that exact 404 case, and accept the
 * root document only when it names the requested resource and a same-origin
 * authorization server.
 */
export function createOAuthMetadataCompatibleFetch(
  originalFetch: FetchLike,
): FetchLike {
  return async (input, init) => {
    const url = requestUrl(input);
    const resource = url === undefined ? undefined : pathSpecificResource(url);
    const method =
      init?.method ?? (input instanceof Request ? input.method : "GET");
    if (
      url === undefined ||
      resource === undefined ||
      method.toUpperCase() !== "GET"
    ) {
      return originalFetch(input, init);
    }

    const response = await originalFetch(input, init);
    if (response.status !== 404) return response;

    const rootUrl = new URL(WELL_KNOWN_PREFIX, url.origin);
    const fallback = await originalFetch(rootUrl, {
      headers: init?.headers,
      signal: init?.signal,
      redirect: "error",
    });
    if (!fallback.ok) return response;

    // The providers that need this fallback often serve metadata with a
    // generic `application/octet-stream` type. Parse the bytes ourselves so a
    // correct metadata document is not rejected solely on Content-Type.
    let value: unknown;
    try {
      value = JSON.parse(await fallback.text());
    } catch {
      return response;
    }
    if (!validFallbackMetadata(value, resource)) return response;

    await response.body?.cancel();
    return new Response(JSON.stringify(value), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
}

/**
 * Install one process-wide adapter around fetch. The Runtime owns its Host
 * process, so restoring the previous function on disposal avoids leaking the
 * compatibility layer into later plugin reloads.
 */
export function installOAuthMetadataCompatibility(): () => void {
  const previous = globalThis.fetch.bind(globalThis) as FetchLike;
  const compatible = createOAuthMetadataCompatibleFetch(previous);
  globalThis.fetch = compatible as typeof fetch;
  return () => {
    if (globalThis.fetch === (compatible as typeof fetch)) {
      globalThis.fetch = previous as typeof fetch;
    }
  };
}
