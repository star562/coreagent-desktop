import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Packaging gate: personal credentials must never ship inside an installer.
// Keys/tokens belong to the user profile (created at runtime), never to the
// staged app tree. Scans code/config files; skips node_modules/vendor where
// public third-party packages may contain example literals.
const SKIP_DIRS = new Set(["node_modules", "vendor", ".git", "dist-packages"]);
const SCAN_EXT = new Set([
  ".js", ".cjs", ".mjs", ".ts", ".cts", ".mts",
  ".yml", ".yaml", ".json", ".html", ".css",
]);
const PATTERNS = [
  /sk-[A-Za-z0-9]{32,}/,
  /Bearer\s+(?!resource_metadata|scope|realm)[A-Za-z0-9:_-]{24,}/,
  /(api[_-]?key|apikey|access[_-]?token|client[_-]?secret)\s*[:=]\s*["'][A-Za-z0-9:_-]{20,}["']/i,
];

export function findSecretHits(root) {
  const hits = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      if (SKIP_DIRS.has(entry)) continue;
      const path = join(dir, entry);
      const info = statSync(path);
      if (info.isDirectory()) {
        walk(path);
        continue;
      }
      const dot = entry.lastIndexOf(".");
      if (dot < 0 || !SCAN_EXT.has(entry.slice(dot))) continue;
      if (info.size > 8 * 1024 * 1024) continue;
      const text = readFileSync(path, "utf8");
      for (const pattern of PATTERNS) {
        if (pattern.test(text)) hits.push(path);
      }
    }
  };
  walk(root);
  return hits;
}

export function assertNoSecrets(root) {
  const hits = findSecretHits(root);
  if (hits.length > 0) {
    throw new Error(
      `credential-like literals found in staged app tree; refusing to package:\n${hits.join("\n")}`,
    );
  }
}
