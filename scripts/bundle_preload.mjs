import { createRequire } from "node:module";
import { join, resolve } from "node:path";

// The sandboxed preload loader cannot resolve relative requires at runtime
// ("module not found" for any local file), so bundle preload.cjs into a
// single self-contained script. esbuild rides along with vite; no extra
// dependency is needed.
const appRoot = resolve(import.meta.dirname, "..");
const desktopRequire = createRequire(
  join(appRoot, "apps", "desktop", "package.json"),
);
const viteRequire = createRequire(desktopRequire.resolve("vite"));
const esbuild = viteRequire("esbuild");

const entry = join(appRoot, "apps", "desktop", "dist-electron", "preload.cjs");
await esbuild.build({
  entryPoints: [entry],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node24",
  external: ["electron"],
  outfile: entry,
  allowOverwrite: true,
  logLevel: "warning",
});
console.log(entry);
