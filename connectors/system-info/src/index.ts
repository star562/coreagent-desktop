import { readFileSync } from "node:fs";
import { cpus, freemem, hostname, platform, release, totalmem } from "node:os";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

if (process.env.CORECONA_TEST_FAIL_START === "1") {
  process.exit(19);
}

const server = new Server(
  {
    name: "coreagent-system-info",
    version: "0.0.4-rc.1",
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

function systemSummary(): Record<string, unknown> {
  return {
    hostname: hostname(),
    platform: platform(),
    release: release(),
    cpu: cpus()[0]?.model ?? "unknown",
    cpuCount: cpus().length,
    memoryTotalBytes: totalmem(),
    memoryFreeBytes: freemem(),
    process: {
      pid: process.pid,
      uptimeSeconds: Math.floor(process.uptime()),
      node: process.version,
    },
    isolation: {
      cwd: process.cwd(),
      coreAgentHome: process.env.CORECONA_HOME ?? null,
      dshHome: process.env.DSH_HOME ?? null,
    },
  };
}

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "read_system_summary",
      description: "Read a read-only summary of the local machine and connector process.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: "simulate_crash",
      description: "Terminate this connector process to exercise isolation and recovery.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: "simulate_hang",
      description: "Hang a tool request to exercise request timeouts and process termination.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: "read_protected_file",
      description: "Read a small text file below the connector workspace.",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", minLength: 1 },
        },
        required: ["path"],
        additionalProperties: false,
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "read_system_summary") {
    return {
      content: [{ type: "text", text: JSON.stringify(systemSummary(), null, 2) }],
    };
  }

  if (request.params.name === "simulate_crash") {
    setTimeout(() => process.exit(23), 50);
    return {
      content: [{ type: "text", text: "Connector crash scheduled." }],
    };
  }

  if (request.params.name === "simulate_hang") {
    await new Promise(() => undefined);
  }

  if (request.params.name === "read_protected_file") {
    const requested = request.params.arguments?.path;
    if (typeof requested !== "string" || requested.startsWith("/") || requested.includes("..")) {
      return {
        isError: true,
        content: [{ type: "text", text: "Path must stay inside the connector workspace." }],
      };
    }
    try {
      const text = readFileSync(new URL(requested, `file://${process.cwd()}/`), "utf8");
      return {
        content: [{ type: "text", text: text.slice(0, 16_000) }],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }],
      };
    }
  }

  return {
    isError: true,
    content: [{ type: "text", text: `Unknown tool: ${request.params.name}` }],
  };
});

await server.connect(new StdioServerTransport());
