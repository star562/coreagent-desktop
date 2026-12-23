import { chmodSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const POSIX_COMMANDS = ["pnpm", "pnpx"];

function posixWrapper(command) {
  return `#!/bin/sh
set -eu

case "$0" in
  */*)
    bin_dir=\${0%/*}
    [ -n "$bin_dir" ] || bin_dir=/
    ;;
  *)
    bin_dir=.
    ;;
esac
bundled_node="$bin_dir/../../node/bin/node"
if [ -x "$bundled_node" ]; then
  node_command="$bundled_node"
else
  node_command=node
fi

if [ -n "\${CORECONA_HOME:-}" ]; then
  export PNPM_HOME="\${PNPM_HOME:-$CORECONA_HOME/pnpm-home}"
  export npm_config_store_dir="$CORECONA_HOME/pnpm-home/store/v3"
  export npm_config_cache_dir="$CORECONA_HOME/pnpm-home/cache"
  export npm_config_registry="https://registry.npmjs.org"
  export npm_config_prefer_offline="true"
  export npm_config_confirm_modules_purge="false"
  export COREPACK_ENABLE_DOWNLOAD_PROMPT="0"
fi

exec "$node_command" "$bin_dir/${command}.cjs" "$@"
`;
}

function windowsWrapper(command) {
  return [
    "@ECHO OFF",
    "SETLOCAL",
    'SET "NODE=%~dp0..\\..\\node\\bin\\node.exe"',
    'IF NOT EXIST "%NODE%" SET "NODE=node.exe"',
    "IF DEFINED CORECONA_HOME (",
    '  SET "PNPM_HOME=%CORECONA_HOME%\\pnpm-home"',
    '  SET "npm_config_store_dir=%CORECONA_HOME%\\pnpm-home\\store\\v3"',
    '  SET "npm_config_cache_dir=%CORECONA_HOME%\\pnpm-home\\cache"',
    '  SET "npm_config_registry=https://registry.npmjs.org"',
    '  SET "npm_config_prefer_offline=true"',
    '  SET "npm_config_confirm_modules_purge=false"',
    '  SET "COREPACK_ENABLE_DOWNLOAD_PROMPT=0"',
    ")",
    `"%NODE%" "%~dp0${command}.cjs" %*`,
    "EXIT /B %ERRORLEVEL%",
    "",
  ].join("\r\n");
}

export function installPnpmCommandAliases(pnpmRoot, platform = process.platform) {
  const binDir = join(pnpmRoot, "bin");

  for (const command of POSIX_COMMANDS) {
    const source = join(binDir, `${command}.cjs`);
    if (!existsSync(source)) {
      throw new Error(`Bundled pnpm CLI is missing: ${source}`);
    }

    if (platform === "win32") {
      const destination = join(binDir, `${command}.cmd`);
      writeFileSync(destination, windowsWrapper(command), { mode: 0o755 });
      continue;
    }

    const destination = join(binDir, command);
    writeFileSync(destination, posixWrapper(command), { mode: 0o755 });
    chmodSync(destination, 0o755);
  }

  return binDir;
}
