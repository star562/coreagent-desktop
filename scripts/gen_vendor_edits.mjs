// Regenerate the vendor edits array from the real "published tarball -> workspace"
// diff, so re-vendoring reproduces the workspace exactly. Run after editing any
// vendored Agent Bridge file, then splice the output into
// scripts/vendor_dsh_agent_bridge.mjs and run scripts/verify_vendor_edits.mjs.
// Usage: node scripts/gen_vendor_edits.mjs <extracted-tarball-root> [out.json]
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const repo = join(import.meta.dirname, "..");
const tgzRoot = process.argv[2];
const outFile = process.argv[3] ?? join(tmpdir(), "new-vendor-edits.json");
if (!tgzRoot) {
  console.error("usage: node scripts/gen_vendor_edits.mjs <extracted-tarball-root> [out.json]");
  process.exit(2);
}
const wsRoot = join(repo, "plugins/dsh-agent-bridge");
const files = ["lib/log-ChSimiGI.js", "lib/panel.js", "lib/index.js", "lib/connector.js"];
const edits = [];

for (const file of files) {
  // Normalize the missing trailing newline so it does not show up as a hunk.
  const a = readFileSync(join(tgzRoot, file), "utf8").replace(/\n?$/, "\n");
  const b = readFileSync(join(wsRoot, file), "utf8").replace(/\n?$/, "\n");
  if (a === b) continue;
  const fa = join(tmpdir(), `gen-a-${file.replaceAll("/", "_")}`);
  const fb = join(tmpdir(), `gen-b-${file.replaceAll("/", "_")}`);
  writeFileSync(fa, a);
  writeFileSync(fb, b);
  let accepted = null;
  for (const ctx of [2, 4, 6, 8, 12, 20]) {
    let out = "";
    try {
      out = execFileSync("diff", [`-U${ctx}`, fa, fb], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    } catch (e) {
      out = e.stdout ?? "";
    }
    const lines = out.split("\n");
    const hunks = [];
    let i = 0;
    let ok = true;
    while (i < lines.length) {
      if (!lines[i].startsWith("@@")) { i++; continue; }
      i++;
      const oldLines = [];
      const newLines = [];
      while (i < lines.length && !lines[i].startsWith("@@") && !lines[i].startsWith("diff ")) {
        const l = lines[i];
        if (l.startsWith("-")) oldLines.push(l.slice(1));
        else if (l.startsWith("+")) newLines.push(l.slice(1));
        else if (l.startsWith(" ")) { oldLines.push(l.slice(1)); newLines.push(l.slice(1)); }
        i++;
      }
      const from = oldLines.join("\n");
      const to = newLines.join("\n");
      if (a.split(from).length - 1 !== 1) { ok = false; break; }
      hunks.push([file, from, to]);
    }
    if (ok && hunks.length) { accepted = hunks; break; }
  }
  if (!accepted) throw new Error(`could not build unique hunks for ${file}`);
  edits.push(...accepted);
}

// Verify: applying the generated edits to the originals reproduces workspace.
for (const file of files) {
  let cur = readFileSync(join(tgzRoot, file), "utf8").replace(/\n?$/, "\n");
  for (const [f, from, to] of edits) {
    if (f !== file) continue;
    if (!cur.includes(from)) throw new Error(`generated edit does not apply: ${file}`);
    cur = cur.replace(from, to);
  }
  const ws = readFileSync(join(wsRoot, file), "utf8").replace(/\n?$/, "\n");
  if (cur !== ws) throw new Error(`generated edits do not reproduce workspace: ${file}`);
}
writeFileSync(outFile, JSON.stringify(edits, null, 2));
console.log("generated edits:", edits.length, "->", outFile);
