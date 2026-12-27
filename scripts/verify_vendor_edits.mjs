// Verify that the vendored Agent Bridge equals "published tarball + edits".
// Usage: node scripts/verify_vendor_edits.mjs <extracted-tarball-root>
//   e.g. tar -xzf /tmp/dsh-agent-bridge-1.2.1.tgz -C /tmp/bridge-orig --strip-components=1
//        node scripts/verify_vendor_edits.mjs /tmp/bridge-orig
// Exits non-zero if any edit no longer matches or the workspace diverges.
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync } from "node:fs";

const repo = join(import.meta.dirname, "..");
const orig = process.argv[2];
if (!orig) {
  console.error("usage: node scripts/verify_vendor_edits.mjs <extracted-tarball-root>");
  process.exit(2);
}
const scratch = mkdtempSync(join(tmpdir(), "coreagent-vendor-verify-"));
cpSync(orig, scratch, { recursive: true });

const vendor = readFileSync(join(repo, "scripts/vendor_dsh_agent_bridge.mjs"), "utf8");
const start = vendor.indexOf("const edits = [");
const end = vendor.indexOf("\n  ];", start);
if (start < 0 || end < 0) throw new Error("edits array not found");
const edits = new Function(`return [${vendor.slice(start + "const edits = [".length, end)}];`)();
console.log("edit count:", edits.length);
const touched = new Set();
for (const [file, from, to] of edits) {
  const p = join(scratch, file);
  const before = readFileSync(p, "utf8");
  if (!before.includes(from)) throw new Error(`edit no longer matches: ${file}`);
  writeFileSync(p, before.replace(from, to));
  touched.add(file);
}
const norm = (s) => s.replace(/\n*$/, "\n");
for (const file of touched) {
  const a = norm(readFileSync(join(scratch, file), "utf8"));
  const b = norm(readFileSync(join(repo, "plugins/dsh-agent-bridge", file), "utf8"));
  if (a !== b) throw new Error(`workspace diverges from re-vendored result: ${file}`);
  console.log("matches workspace:", file);
}
rmSync(scratch, { recursive: true, force: true });
console.log("VENDOR_EDITS_OK");
