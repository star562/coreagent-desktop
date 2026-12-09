import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

const appRoot = resolve(import.meta.dirname, "..");
const outputDir = join(appRoot, "dist-packages");
const archive = join(outputDir, "CoreAgent-mac-arm64.zip");
const dmg = join(outputDir, "CoreAgent-mac-arm64.dmg");
const checksumFile = join(outputDir, "SHA256SUMS");

if (process.platform !== "darwin") {
  throw new Error("DMG packaging requires macOS");
}
if (!existsSync(archive)) {
  throw new Error(`Packaged ZIP is missing: ${archive}`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: appRoot,
    env: process.env,
    stdio: "inherit",
    ...options,
  });
  if (result.status !== 0) {
    throw new Error(`${command} exited with status ${result.status ?? "unknown"}`);
  }
}

function runResult(command, args) {
  return spawnSync(command, args, {
    cwd: appRoot,
    env: process.env,
    encoding: "utf8",
  });
}

async function sha256(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

function expectedArchiveDigest() {
  if (!existsSync(checksumFile)) return null;
  const archiveName = basename(archive);
  for (const line of readFileSync(checksumFile, "utf8").split(/\r?\n/)) {
    const match = /^([a-f0-9]{64})\s+\*?(.+)$/i.exec(line.trim());
    if (match?.[2] === archiveName) return match[1].toLowerCase();
  }
  return null;
}

const expected = expectedArchiveDigest();
if (expected !== null && (await sha256(archive)) !== expected) {
  throw new Error("Packaged ZIP no longer matches SHA256SUMS");
}

const stagingRoot = mkdtempSync(join(tmpdir(), "coreagent-dmg-"));
const volumeRoot = join(stagingRoot, "volume");
const temporaryDmg = join(outputDir, `.CoreAgent-${process.pid}.tmp.dmg`);
const volumeName = "CoreAgent Installer";
for (const entry of readdirSync(outputDir)) {
  if (
    entry.startsWith("._") ||
    entry.startsWith(".CoreAgent-") ||
    entry === basename(dmg) ||
    entry === ".DS_Store" ||
    entry === "mac-arm64"
  ) {
    rmSync(join(outputDir, entry), { recursive: true, force: true });
  }
}

try {
  mkdirSync(volumeRoot, { recursive: true });
  run("ditto", ["-x", "-k", archive, volumeRoot]);
  // ditto sequesters resource-fork metadata into __MACOSX while extracting;
  // the attributes are already applied, so the leftover folder is junk that
  // would otherwise show up inside the installer window.
  rmSync(join(volumeRoot, "__MACOSX"), { recursive: true, force: true });
  rmSync(join(volumeRoot, ".DS_Store"), { force: true });
  // FinderInfo / quarantine / resource-fork detritus breaks the code-signature
  // seal ("Disallowed xattr com.apple.FinderInfo"); strip it before imaging.
  run("xattr", ["-cr", volumeRoot]);
  const appBundle = join(volumeRoot, "CoreAgent.app");
  if (!existsSync(appBundle)) {
    throw new Error(`Extracted app bundle is missing: ${appBundle}`);
  }
  symlinkSync("/Applications", join(volumeRoot, "Applications"));

  rmSync(temporaryDmg, { force: true });
  // ULMO (LZMA) shrinks the JS-heavy bundle far below LZFSE/zlib; UDZO
  // level 9 stays as a compatibility fallback for older macOS.
  const compressionFormats = [
    ["-format", "ULMO"],
    ["-format", "UDZO", "-imagekey", "zlib-level=9"],
  ];
  let created = false;
  for (const formatArgs of compressionFormats) {
    const create = runResult("hdiutil", [
      "create",
      "-volname",
      volumeName,
      "-srcfolder",
      volumeRoot,
      "-ov",
      ...formatArgs,
      temporaryDmg,
    ]);
    if (create.status === 0 && existsSync(temporaryDmg)) {
      created = true;
      break;
    }
    process.stderr.write(create.stderr ?? "");
    rmSync(temporaryDmg, { force: true });
  }
  if (created) {
    // `hdiutil create` leaves large alignment gaps in the UDIF chunk table
    // (imageinfo reports them as wasted bytes). A sequential convert pass
    // re-encodes the same data and reclaims them, roughly halving the file.
    const compactedDmg = `${temporaryDmg}.compact`;
    rmSync(compactedDmg, { force: true });
    rmSync(`${compactedDmg}.dmg`, { force: true });
    const compact = runResult("hdiutil", [
      "convert",
      temporaryDmg,
      "-format",
      "ULMO",
      "-o",
      compactedDmg,
      "-ov",
    ]);
    const compactedOutput = existsSync(compactedDmg)
      ? compactedDmg
      : `${compactedDmg}.dmg`;
    if (compact.status === 0 && existsSync(compactedOutput)) {
      rmSync(temporaryDmg, { force: true });
      renameSync(compactedOutput, temporaryDmg);
    } else {
      process.stderr.write(compact.stderr ?? "");
    }
  }
  if (!created) {
    // `hdiutil create` asks the kernel for a block device. Restricted or
    // managed sessions reject that even though an HFS image can be built
    // directly from a directory tree. This fallback preserves the app bundle
    // and the /Applications symlink without mounting a volume.
    process.stderr.write(
      "[dmg] falling back to hdiutil makehybrid (no block device)\n",
    );
    const hybridOutput = `${temporaryDmg}.iso`;
    rmSync(hybridOutput, { force: true });
    run("hdiutil", [
      "makehybrid",
      "-o",
      hybridOutput,
      "-hfs",
      "-iso",
      "-joliet",
      "-ov",
      volumeRoot,
    ]);
    if (!existsSync(hybridOutput)) {
      throw new Error(`hdiutil makehybrid did not create ${hybridOutput}`);
    }
    renameSync(hybridOutput, temporaryDmg);

    // makehybrid writes an uncompressed hybrid ISO. Convert it with the same
    // LZMA-first chain so Finder sees a normal, tightly compressed installer.
    const compressedDmg = `${temporaryDmg}.compressed`;
    let converted = false;
    for (const formatArgs of compressionFormats) {
      rmSync(compressedDmg, { force: true });
      rmSync(`${compressedDmg}.dmg`, { force: true });
      const convert = runResult("hdiutil", [
        "convert",
        temporaryDmg,
        ...formatArgs,
        "-o",
        compressedDmg,
        "-ov",
      ]);
      // `hdiutil convert` appends a `.dmg` suffix when the output name does
      // not already end in one, so accept either spelling.
      const compressedOutput = existsSync(compressedDmg)
        ? compressedDmg
        : `${compressedDmg}.dmg`;
      if (convert.status === 0 && existsSync(compressedOutput)) {
        rmSync(temporaryDmg, { force: true });
        renameSync(compressedOutput, temporaryDmg);
        converted = true;
        break;
      }
      process.stderr.write(convert.stderr ?? "");
    }
    if (!converted) {
      throw new Error(`hdiutil convert did not create ${compressedDmg}`);
    }
  }
  rmSync(dmg, { force: true });
  renameSync(temporaryDmg, dmg);

  const archiveDigest = await sha256(archive);
  const dmgDigest = await sha256(dmg);
  // Keep checksum lines for other platforms (e.g. the Windows installer).
  const macNames = new Set([basename(archive), basename(dmg)]);
  const otherLines = existsSync(checksumFile)
    ? readFileSync(checksumFile, "utf8")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => {
          const match = /^([a-f0-9]{64})\s+\*?(.+)$/i.exec(line);
          return match && !macNames.has(match[2]);
        })
    : [];
  writeFileSync(
    checksumFile,
    [
      `${archiveDigest}  ${basename(archive)}`,
      `${dmgDigest}  ${basename(dmg)}`,
      ...otherLines,
      "",
    ].join("\n"),
  );
  console.log(dmg);
  console.log(checksumFile);
} finally {
  rmSync(temporaryDmg, { force: true });
  rmSync(`${temporaryDmg}.iso`, { force: true });
  rmSync(`${temporaryDmg}.compressed`, { force: true });
  rmSync(`${temporaryDmg}.compressed.dmg`, { force: true });
  rmSync(`${temporaryDmg}.compact`, { force: true });
  rmSync(`${temporaryDmg}.compact.dmg`, { force: true });
  rmSync(stagingRoot, { recursive: true, force: true });
}
