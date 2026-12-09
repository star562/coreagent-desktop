import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { installPnpmCommandAliases } from "./bundle_pnpm_runtime.mjs";

const appRoot = resolve(import.meta.dirname, "..");
const destination = join(appRoot, "vendor", "pnpm");
const nodeBinary = join(appRoot, "vendor", "node", "bin", "node");
const workspace = JSON.parse(
  readFileSync(join(appRoot, "package.json"), "utf8"),
);
const expectedVersion = /^pnpm@(.+)$/u.exec(
  String(workspace.packageManager ?? ""),
)?.[1];
if (expectedVersion === undefined) {
  throw new Error("package.json must pin pnpm in packageManager");
}
if (!existsSync(nodeBinary)) {
  throw new Error("Missing vendor/node/bin/node; run `pnpm setup:node` first");
}

function candidateCommand() {
  const candidates = [process.env.npm_execpath];
  const located = spawnSync("which", ["pnpm"], {
    cwd: appRoot,
    encoding: "utf8",
  });
  if (located.status === 0 && located.stdout.trim() !== "") {
    candidates.push(located.stdout.trim());
  }
  return candidates.find(
    (candidate) =>
      typeof candidate === "string" &&
      candidate !== "" &&
      existsSync(candidate),
  );
}

function resolvePnpmPackageRoot() {
  const candidate = candidateCommand();
  if (candidate === undefined) {
    throw new Error(
      `Could not locate pnpm ${expectedVersion}; install it before running CoreAgent`,
    );
  }
  const cli = realpathSync(candidate);
  if (basename(cli) !== "pnpm.cjs") {
    throw new Error(
      `Could not resolve the pnpm package from ${candidate}; expected pnpm.cjs`,
    );
  }
  const root = resolve(dirname(cli), "..");
  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  if (manifest.name !== "pnpm") {
    throw new Error(`Resolved package ${String(manifest.name)} is not pnpm`);
  }
  if (manifest.version !== expectedVersion) {
    throw new Error(
      `CoreAgent requires pnpm ${expectedVersion}, found ${String(manifest.version)}`,
    );
  }
  return root;
}

function verifyBundledPnpm() {
  const bin = join(
    destination,
    "bin",
    process.platform === "win32" ? "pnpm.cmd" : "pnpm",
  );
  if (!existsSync(bin)) {
    throw new Error(`Bundled pnpm executable is missing: ${bin}`);
  }
  const isolatedPath = [
    join(appRoot, "vendor", "node", "bin"),
    join(destination, "bin"),
  ].join(process.platform === "win32" ? ";" : ":");
  const env = { ...process.env, PATH: isolatedPath };
  if (process.platform === "win32") env.Path = isolatedPath;
  delete env.npm_execpath;
  const result = spawnSync(bin, ["--version"], {
    cwd: appRoot,
    encoding: "utf8",
    env,
  });
  if (result.status !== 0 || result.stdout.trim() !== expectedVersion) {
    throw new Error(
      `Bundled pnpm check failed: ${result.stdout || result.stderr || "no output"}`,
    );
  }
}

const source = resolvePnpmPackageRoot();
rmSync(destination, { recursive: true, force: true });
mkdirSync(dirname(destination), { recursive: true });
cpSync(source, destination, { recursive: true });
installPnpmCommandAliases(destination);
verifyBundledPnpm();
writeFileSync(
  join(destination, "COREAGENT_RUNTIME"),
  `source=${source}\nversion=${expectedVersion}\n`,
  { mode: 0o600 },
);
console.log(`bundled-pnpm-ok ${expectedVersion}`);
