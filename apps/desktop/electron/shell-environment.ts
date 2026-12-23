import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { accessSync, constants, statSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { basename, isAbsolute, posix, win32 } from "node:path";

const DEFAULT_TIMEOUT_MS = 5_000;
const MAX_PROBE_BYTES = 1024 * 1024;
const FALLBACK_SHELLS = ["/bin/zsh", "/bin/bash", "/bin/sh"];

type ShellSpec = {
  command: (start: string, end: string) => string;
  arguments: string[];
};

const SHELLS = new Map<string, ShellSpec>([
  [
    "bash",
    {
      arguments: ["-ilc"],
      command: (start, end) =>
        `printf '%s%s%s' '${start}' "$PATH" '${end}'`,
    },
  ],
  [
    "fish",
    {
      arguments: ["--login", "--interactive", "--command"],
      command: (start, end) =>
        `printf '%s%s%s' '${start}' (string join : $PATH) '${end}'`,
    },
  ],
  [
    "sh",
    {
      arguments: ["-ilc"],
      command: (start, end) =>
        `printf '%s%s%s' '${start}' "$PATH" '${end}'`,
    },
  ],
  [
    "zsh",
    {
      arguments: ["-ilc"],
      command: (start, end) =>
        `printf '%s%s%s' '${start}' "$PATH" '${end}'`,
    },
  ],
]);

const SAFE_SHELL_ENVIRONMENT_KEYS = new Set([
  "HOME",
  "LANG",
  "LANGUAGE",
  "LOGNAME",
  "PATH",
  "SHELL",
  "TERM",
  "TMPDIR",
  "USER",
  "ZDOTDIR",
  "PNPM_HOME",
  "COREPACK_HOME",
  "NVM_DIR",
  "NVM_BIN",
  "VOLTA_HOME",
  "BUN_INSTALL",
  "DENO_INSTALL",
  "CARGO_HOME",
  "RUSTUP_HOME",
  "GOPATH",
  "GOROOT",
  "JAVA_HOME",
  "DOTNET_ROOT",
  "FLUTTER_ROOT",
  "ANDROID_HOME",
  "ANDROID_SDK_ROOT",
  "CONDA_PREFIX",
  "VIRTUAL_ENV",
  "HOMEBREW_PREFIX",
  "HOMEBREW_CELLAR",
  "HOMEBREW_REPOSITORY",
]);

const SAFE_SHELL_ENVIRONMENT_PREFIXES = [
  "ASDF_",
  "MISE_",
  "PYENV_",
  "RBENV_",
  "SDKMAN_",
  "XDG_",
  "LC_",
];

export interface RecoverDesktopShellPathOptions {
  environment?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  isPackaged: boolean;
  home?: string;
  shell?: string;
  fallbackShells?: readonly string[];
  timeoutMs?: number;
  hasNpm?: (environment: NodeJS.ProcessEnv, platform: NodeJS.Platform) => boolean;
  isCommandFile?: (path: string) => boolean;
  excludedNpmDirectories?: readonly string[];
  capture?: (
    shell: string,
    home: string,
    environment: NodeJS.ProcessEnv,
    timeoutMs: number,
  ) => Promise<string>;
}

export interface DesktopShellPathResolution {
  path?: string;
  shell?: string;
  source: "inherited" | "login-shell" | "windows-node";
}

export interface NpmPathProbeOptions {
  isCommandFile?: (path: string) => boolean;
  excludedDirectories?: readonly string[];
}

function pathKey(environment: NodeJS.ProcessEnv): string {
  return (
    Object.keys(environment).find((key) => key.toLowerCase() === "path") ??
    "PATH"
  );
}

function environmentValue(
  environment: NodeJS.ProcessEnv,
  name: string,
): string | undefined {
  const wanted = name.toLowerCase();
  const key = Object.keys(environment).find(
    (candidate) => candidate.toLowerCase() === wanted,
  );
  return key === undefined ? undefined : environment[key];
}

function pathEntryText(entry: string): string {
  let value = entry.trim();
  if (
    value.length >= 2 &&
    value.startsWith('"') &&
    value.endsWith('"')
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

function environmentPathValue(
  environment: NodeJS.ProcessEnv,
  name: string,
): string | undefined {
  const value = environmentValue(environment, name);
  if (value === undefined) return undefined;
  const cleaned = pathEntryText(value);
  return cleaned === "" ? undefined : cleaned;
}

function pathEntryIdentity(entry: string, platform: NodeJS.Platform): string {
  const value = pathEntryText(entry);
  const normalized =
    platform === "win32" ? value.replaceAll("/", "\\").toLowerCase() : value;
  if (platform === "win32" && /^[a-z]:\\+$/u.test(normalized)) {
    return `${normalized.slice(0, 2)}\\`;
  }
  const withoutTrailingSeparators = normalized.replace(
    platform === "win32" ? /\\+$/u : /\/+$/u,
    "",
  );
  return withoutTrailingSeparators === ""
    ? normalized
    : withoutTrailingSeparators;
}

function commandFileProbe(
  platform: NodeJS.Platform,
): (path: string) => boolean {
  return (path: string) => {
    try {
      if (!statSync(path).isFile()) return false;
      accessSync(
        path,
        platform === "win32" ? constants.F_OK : constants.X_OK,
      );
      return true;
    } catch {
      return false;
    }
  };
}

function npmCommandNames(platform: NodeJS.Platform): readonly string[] {
  return platform === "win32"
    ? ["npm.cmd", "npm.exe", "npm.bat"]
    : ["npm"];
}

export function hasNpmOnPath(
  environment: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform,
  options: NpmPathProbeOptions = {},
): boolean {
  const searchPath = environment[pathKey(environment)] ?? "";
  const directories = searchPath
    .split(platform === "win32" ? ";" : ":")
    .map((entry) => pathEntryText(entry))
    .filter((entry) => entry !== "");
  const names = npmCommandNames(platform);
  const joinPath = platform === "win32" ? win32.join : posix.join;
  const isCommandFile = options.isCommandFile ?? commandFileProbe(platform);
  const excluded = new Set(
    (options.excludedDirectories ?? []).map((directory) =>
      pathEntryIdentity(directory, platform),
    ),
  );
  for (const directory of directories) {
    if (excluded.has(pathEntryIdentity(directory, platform))) continue;
    for (const name of names) {
      if (isCommandFile(joinPath(directory, name))) return true;
    }
  }
  return false;
}

function windowsNodeCandidateDirectories(
  environment: NodeJS.ProcessEnv,
): string[] {
  const candidates: Array<string | undefined> = [];
  candidates.push(environmentPathValue(environment, "NODE_HOME"));
  candidates.push(environmentPathValue(environment, "NVM_SYMLINK"));

  const voltaHome = environmentPathValue(environment, "VOLTA_HOME");
  candidates.push(voltaHome === undefined ? undefined : win32.join(voltaHome, "bin"));

  const localAppData = environmentPathValue(environment, "LOCALAPPDATA");
  candidates.push(
    localAppData === undefined
      ? undefined
      : win32.join(localAppData, "Programs", "nodejs"),
  );
  for (const rootName of [
    "ProgramFiles",
    "ProgramFiles(x86)",
    "ProgramW6432",
  ]) {
    const root = environmentPathValue(environment, rootName);
    candidates.push(root === undefined ? undefined : win32.join(root, "nodejs"));
  }

  const seen = new Set<string>();
  return candidates.filter((candidate): candidate is string => {
    if (candidate === undefined || pathEntryText(candidate) === "") return false;
    const identity = pathEntryIdentity(candidate, "win32");
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

function recoverWindowsNodePath(
  environment: NodeJS.ProcessEnv,
  isCommandFile: (path: string) => boolean,
  excludedNpmDirectories: readonly string[],
): DesktopShellPathResolution {
  const names = npmCommandNames("win32");
  const excluded = new Set(
    excludedNpmDirectories.map((directory) =>
      pathEntryIdentity(directory, "win32"),
    ),
  );
  const selected = windowsNodeCandidateDirectories(environment).find(
    (directory) => {
      if (excluded.has(pathEntryIdentity(directory, "win32"))) return false;
      return names.some((name) => isCommandFile(win32.join(directory, name)));
    },
  );
  if (selected === undefined) return { source: "inherited" };

  const key = pathKey(environment);
  const inherited = environment[key] ?? "";
  const seen = new Set<string>();
  const entries: string[] = [];
  for (const entry of inherited.split(";")) {
    const identity = pathEntryIdentity(entry, "win32");
    if (identity === "" || seen.has(identity)) continue;
    seen.add(identity);
    entries.push(entry);
  }
  if (seen.has(pathEntryIdentity(selected, "win32"))) {
    return { source: "inherited" };
  }
  return {
    source: "windows-node",
    path: [...entries, selected].join(";"),
  };
}

function shellSpec(shell: string): ShellSpec | undefined {
  if (!isAbsolute(shell)) return undefined;
  return SHELLS.get(basename(shell).toLowerCase());
}

function probeEnvironment(
  environment: NodeJS.ProcessEnv,
  shell: string,
): NodeJS.ProcessEnv {
  const selected: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(environment)) {
    if (value === undefined) continue;
    const upper = key.toUpperCase();
    if (upper.startsWith("DSH_")) continue;
    if (/(?:KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|COOKIE|AUTH)/u.test(upper)) {
      continue;
    }
    if (
      SAFE_SHELL_ENVIRONMENT_KEYS.has(upper) ||
      SAFE_SHELL_ENVIRONMENT_PREFIXES.some((prefix) => upper.startsWith(prefix))
    ) {
      selected[key] = value;
    }
  }
  return {
    ...selected,
    DISABLE_AUTO_UPDATE: "true",
    SHELL: shell,
    ZSH_TMUX_AUTOSTARTED: "true",
    ZSH_TMUX_AUTOSTART: "false",
  };
}

function terminateShellTree(child: ChildProcess): void {
  try {
    if (child.pid !== undefined) process.kill(-child.pid, "SIGKILL");
    else child.kill("SIGKILL");
  } catch {
    try {
      child.kill("SIGKILL");
    } catch {
      // The probe already exited or could not be spawned.
    }
  }
}

export async function captureLoginShellPath(
  shell: string,
  home: string,
  environment: NodeJS.ProcessEnv,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string> {
  const spec = shellSpec(shell);
  if (spec === undefined) {
    throw new Error("CoreAgent shell PATH probe does not support this shell");
  }

  const nonce = randomBytes(12).toString("hex");
  const start = `__CORECONA_PATH_START_${nonce}__`;
  const end = `__CORECONA_PATH_END_${nonce}__`;
  const child = spawn(
    shell,
    [...spec.arguments, spec.command(start, end)],
    {
      cwd: home,
      detached: true,
      env: probeEnvironment(environment, shell),
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    },
  );
  const stdout = child.stdout;
  if (stdout === null) {
    terminateShellTree(child);
    throw new Error("CoreAgent shell PATH probe has no output stream");
  }

  return await new Promise<string>((resolve, reject) => {
    let output = "";
    let settled = false;
    let timer: NodeJS.Timeout | undefined;
    const finish = (handler: () => void): void => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      stdout.removeListener("data", onData);
      child.removeListener("error", onError);
      child.removeListener("close", onClose);
      handler();
    };
    const onError = (error: Error): void => {
      finish(() => reject(error));
    };
    const onClose = (code: number | null): void => {
      finish(() =>
        reject(
          new Error(
            `CoreAgent shell PATH probe exited without a result (code=${String(code)})`,
          ),
        ),
      );
    };
    const onData = (chunk: Buffer | string): void => {
      output += Buffer.isBuffer(chunk) ? chunk.toString("utf8") : chunk;
      if (Buffer.byteLength(output, "utf8") > MAX_PROBE_BYTES) {
        finish(() =>
          reject(new Error("CoreAgent shell PATH probe exceeded its output limit")),
        );
        terminateShellTree(child);
        stdout.destroy();
        return;
      }
      const startIndex = output.indexOf(start);
      if (startIndex < 0) return;
      const valueStart = startIndex + start.length;
      const endIndex = output.indexOf(end, valueStart);
      if (endIndex < 0) return;
      const value = output.slice(valueStart, endIndex);
      finish(() => resolve(value));
      stdout.destroy();
      child.unref();
    };
    timer = setTimeout(() => {
      finish(() =>
        reject(
          Object.assign(
            new Error(`CoreAgent shell PATH probe timed out after ${timeoutMs}ms`),
            { name: "TimeoutError" },
          ),
        ),
      );
      terminateShellTree(child);
      stdout.destroy();
    }, timeoutMs);
    stdout.on("data", onData);
    child.once("error", onError);
    child.once("close", onClose);
  });
}

function accountShell(environment: NodeJS.ProcessEnv): string | undefined {
  try {
    const shell = userInfo().shell;
    if (typeof shell === "string" && shell !== "") return shell;
  } catch {
    // Fall through to the inherited SHELL value.
  }
  return environment.SHELL;
}

export async function recoverDesktopShellPath(
  options: RecoverDesktopShellPathOptions,
): Promise<DesktopShellPathResolution> {
  const environment = options.environment ?? process.env;
  const platform = options.platform ?? process.platform;
  if (!options.isPackaged) {
    return { source: "inherited" };
  }
  const isCommandFile = options.isCommandFile ?? commandFileProbe(platform);
  const excludedNpmDirectories = options.excludedNpmDirectories ?? [];
  const hasNpm =
    options.hasNpm === undefined
      ? hasNpmOnPath(environment, platform, {
          isCommandFile,
          excludedDirectories: excludedNpmDirectories,
        })
      : options.hasNpm(environment, platform);
  if (hasNpm) return { source: "inherited" };

  if (platform === "win32") {
    return recoverWindowsNodePath(
      environment,
      isCommandFile,
      excludedNpmDirectories,
    );
  }
  if (platform !== "darwin" && platform !== "linux") {
    return { source: "inherited" };
  }

  const candidates: string[] = [];
  for (const candidate of [
    options.shell ?? accountShell(environment),
    ...(options.fallbackShells ?? FALLBACK_SHELLS),
  ]) {
    if (
      candidate !== undefined &&
      shellSpec(candidate) !== undefined &&
      !candidates.includes(candidate)
    ) {
      candidates.push(candidate);
    }
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const startedAt = Date.now();
  const capture = options.capture ?? captureLoginShellPath;
  const home =
    options.home ?? environment.HOME ?? homedir();
  for (const [index, shell] of candidates.entries()) {
    const remaining =
      index === 0 ? timeoutMs : timeoutMs - (Date.now() - startedAt);
    if (remaining <= 0) break;
    try {
      const recovered = await capture(shell, home, environment, remaining);
      if (recovered.trim() !== "") {
        return { source: "login-shell", shell, path: recovered };
      }
    } catch {
      // A broken shell profile must not prevent CoreAgent from starting.
    }
  }
  return { source: "inherited" };
}

export function setEnvironmentPath(
  environment: NodeJS.ProcessEnv,
  value: string,
): void {
  const keys = Object.keys(environment).filter(
    (key) => key.toLowerCase() === "path",
  );
  const key = keys[0] ?? "PATH";
  for (const existing of keys) delete environment[existing];
  environment[key] = value;
}
