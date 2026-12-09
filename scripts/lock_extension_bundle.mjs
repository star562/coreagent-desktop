import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const appRoot = resolve(import.meta.dirname, "..");
const bundleRoot = join(appRoot, "plugins", "coreagent-runtime");
const manifestPath = join(appRoot, "compatibility", "manifest.json");
const relativeFiles = [
  "package.json",
  "cordis.patch.yml",
  "dist/index.js",
  "dist/client.js",
];

const bundlePackage = JSON.parse(
  readFileSync(join(bundleRoot, "package.json"), "utf8"),
);
if (typeof bundlePackage.name !== "string" || bundlePackage.name.trim() === "") {
  throw new Error("CoreAgent bundle package.json is missing its package name");
}

const files = Object.fromEntries(
  relativeFiles.map((relativePath) => [
    relativePath,
    createHash("sha256")
      .update(readFileSync(join(bundleRoot, relativePath)))
      .digest("hex"),
  ]),
);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.extensionBundle = {
  name: bundlePackage.name,
  files,
};
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

for (const [path, digest] of Object.entries(files)) {
  console.log(`${digest}  ${path}`);
}
