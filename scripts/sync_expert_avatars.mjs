#!/usr/bin/env node
/**
 * Mirror the official WorkBuddy expert avatars into the desktop bundle.
 *
 * Usage:
 *   node scripts/sync_expert_avatars.mjs [expert_center.json]
 *
 * The upstream catalog stores avatar paths as `/avatars/<name>.png`. They are
 * served from the expert-marketplace CDN root, not the site origin. Bundling
 * small local copies keeps the directory fast and avoids renderer ORB issues.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";

const source =
  process.argv[2] ??
  join(homedir(), ".dsh", "wb-market", "experts", "expert_center.json");
const catalogRoot = "https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace";
const output = join(
  import.meta.dirname,
  "..",
  "plugins",
  "coreagent-runtime",
  "assets",
  "experts",
  "avatars",
);

if (!existsSync(source)) throw new Error(`专家目录不存在：${source}`);
mkdirSync(output, { recursive: true });

const catalog = JSON.parse(readFileSync(source, "utf8"));
const files = new Map();
for (const entry of catalog.experts ?? []) {
  const value = entry?.avatar;
  if (typeof value !== "string" || !value.startsWith("/avatars/")) continue;
  const name = basename(value);
  if (!/^[A-Za-z0-9._-]+\.(png|jpg|jpeg|webp)$/i.test(name)) continue;
  files.set(name, `${catalogRoot}${value}`);
}

const work = join(tmpdir(), `coreagent-avatars-${process.pid}`);
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

let downloaded = 0;
let failed = 0;
const names = [...files.keys()];
for (let index = 0; index < names.length; index += 8) {
  const batch = names.slice(index, index + 8);
  await Promise.all(
    batch.map(async (name) => {
      const remote = join(work, name);
      const target = join(output, `${name.replace(/\.[^.]+$/, "")}.webp`);
      if (existsSync(target) && statSync(target).size > 0) return;
      try {
        const response = await fetch(files.get(name), {
          headers: { "user-agent": "CoreAgent Desktop avatar sync" },
          signal: AbortSignal.timeout(30_000),
        });
        if (!response.ok) throw new Error(String(response.status));
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.byteLength === 0 || bytes.byteLength > 4 * 1024 * 1024) {
          throw new Error("invalid size");
        }
        writeFileSync(remote, bytes);
        const resized = join(work, `resized-${name}`);
        execFileSync("sips", ["-Z", "160", remote, "--out", resized], {
          stdio: "ignore",
        });
        execFileSync("cwebp", ["-quiet", "-q", "78", resized, "-o", target], {
          stdio: "ignore",
        });
        downloaded += 1;
      } catch {
        failed += 1;
      }
    }),
  );
}

rmSync(work, { recursive: true, force: true });
console.log(
  `avatars: ${readdirSync(output).length} cached, ${downloaded} downloaded, ${failed} failed`,
);
