import { chmodSync, cpSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const POSIX_COMMANDS = ["pnpm", "pnpx"];

export function installPnpmCommandAliases(pnpmRoot, platform = process.platform) {
  const binDir = join(pnpmRoot, "bin");

  for (const command of POSIX_COMMANDS) {
    const source = join(binDir, `${command}.cjs`);
    if (!existsSync(source)) {
      throw new Error(`Bundled pnpm CLI is missing: ${source}`);
    }

    if (platform === "win32") {
      const destination = join(binDir, `${command}.cmd`);
      writeFileSync(
        destination,
        `@ECHO OFF\r\n"%~dp0..\\..\\node\\bin\\node.exe" "%~dp0${command}.cjs" %*\r\n`,
        { mode: 0o755 },
      );
      continue;
    }

    const destination = join(binDir, command);
    cpSync(source, destination);
    chmodSync(destination, 0o755);
  }

  return binDir;
}
