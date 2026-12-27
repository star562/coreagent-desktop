import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  createReadStream,
  existsSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

const appRoot = resolve(import.meta.dirname, "..");
const dmg = join(appRoot, "dist-packages", "CoreAgent-mac-arm64.dmg");
const checksumFile = join(appRoot, "dist-packages", "SHA256SUMS");

if (process.platform !== "darwin" || process.arch !== "arm64") {
  throw new Error("Packaged UI acceptance currently requires macOS arm64");
}
if (!existsSync(dmg) || !existsSync(checksumFile)) {
  throw new Error(
    "Packaged DMG or SHA256SUMS is missing; run `pnpm package:mac` first",
  );
}

function expectedDigest() {
  const lines = readFileSync(checksumFile, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const archiveName = basename(dmg);
  for (const line of lines) {
    const match = /^([a-f0-9]{64})\s+\*?(.+)$/i.exec(line);
    if (match?.[2] === archiveName) return match[1].toLowerCase();
  }
  throw new Error(`SHA256SUMS does not contain ${archiveName}`);
}

async function sha256(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

function run(command, args, env = process.env, allowFailure = false) {
  const result = spawnSync(command, args, {
    cwd: appRoot,
    env,
    stdio: "inherit",
  });
  if (result.status !== 0 && !allowFailure) {
    throw new Error(`${command} exited with status ${result.status ?? "unknown"}`);
  }
}

const expected = expectedDigest();
const actual = await sha256(dmg);
if (actual !== expected) {
  throw new Error(
    `Packaged DMG checksum mismatch: expected ${expected}, got ${actual}`,
  );
}

const extractionRoot = mkdtempSync(join(tmpdir(), "coreagent-packaged-ui-"));
const mountRoot = mkdtempSync(join(tmpdir(), "coreagent-dmg-mount-"));
const executable = join(
  extractionRoot,
  "CoreAgent.app",
  "Contents",
  "MacOS",
  "CoreAgent",
);
let mounted = false;
try {
  run("hdiutil", [
    "attach",
    "-readonly",
    "-nobrowse",
    "-mountpoint",
    mountRoot,
    dmg,
  ]);
  mounted = true;
  run("ditto", [
    join(mountRoot, "CoreAgent.app"),
    join(extractionRoot, "CoreAgent.app"),
  ]);
  const packagedBundleEntry = [
    join(
      extractionRoot,
      "CoreAgent.app",
      "Contents",
      "Resources",
      "app.asar.unpacked",
      "plugins",
      "coreagent-runtime",
      "dist",
      "index.js",
    ),
    join(
      extractionRoot,
      "CoreAgent.app",
      "Contents",
      "Resources",
      "app",
      "plugins",
      "coreagent-runtime",
      "dist",
      "index.js",
    ),
  ].find((path) => existsSync(path));
  if (!existsSync(executable)) {
    throw new Error(`Packaged executable is missing: ${executable}`);
  }
  if (packagedBundleEntry === undefined) {
    throw new Error("Packaged CoreAgent runtime bundle entry is missing");
  }

  for (const safeMode of [false, true]) {
    run(
      process.execPath,
      ["--import", "tsx", join(appRoot, "scripts", "capture_ui.ts")],
      {
        ...process.env,
        CORECONA_APP_EXECUTABLE: executable,
        CORECONA_SAFE_MODE: safeMode ? "1" : "0",
      },
    );
  }

  // A broken branded bundle must fail visibly. Falling back to the bare DSH
  // UI would make a damaged package look like a different product.
  renameSync(packagedBundleEntry, `${packagedBundleEntry}.disabled`);
  run(
    process.execPath,
    ["--import", "tsx", join(appRoot, "scripts", "verify_packaged_brand.ts")],
    {
      ...process.env,
      CORECONA_APP_EXECUTABLE: executable,
    },
    true,
  );
  console.log("packaged-fail-closed-ok");
  console.log(`packaged-ui-acceptance-ok ${actual}`);
} finally {
  if (mounted) {
    run("hdiutil", ["detach", mountRoot, "-force"], process.env, true);
  }
  rmSync(mountRoot, { recursive: true, force: true });
  rmSync(extractionRoot, { recursive: true, force: true });
}
