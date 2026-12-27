import z from "@deepseek-ai/schemastery";
import { Context } from "@deepseek-ai/cordis";
declare const name = "agents-anywhere-agent-bridge";
/** Sessions are created, prompted and followed through DSH's own Session Controller. */
declare const inject: string[];
interface Config {
  /** Where endpoint records, router auth files and the launcher are written; defaults to `~/.agents-anywhere/dsh-agent-bridge`. */
  home?: string;
  /** Loopback port for the local MeshCall Router on 127.0.0.1 (`0` = automatic ephemeral port). */
  routerPort?: number;
  /** Data directory for the embedded `connector-v3` runtime; defaults to `~/.agents-anywhere/connector-v3`. */
  connectorDataDir?: string;
  /** Whether to automatically start or attach to `connector-v3` on plugin activation (defaults to `true`). */
  connectorAutoStart?: boolean;
}
declare const Config: z<Config>;
declare function apply(ctx: Context, config: Config): void;
export { Config, apply, inject, name };
//# sourceMappingURL=index.d.ts.map