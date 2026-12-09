import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const appRoot = resolve(import.meta.dirname, "..");
const pluginRoot = join(appRoot, "plugins", "coreagent-runtime");
const templatePath = join(pluginRoot, "client", "brand.js");
const outputPath = join(pluginRoot, "dist", "client.js");
const assetsDir = join(pluginRoot, "assets");

function dataUrl(path) {
  const scheme = ["data", ""].join(":");
  const mime = ["image", "png"].join("/");
  return `${scheme}${mime};base64,${readFileSync(path).toString("base64")}`;
}

const template = readFileSync(templatePath, "utf8");
const output = template
  .replace(
    "__COREAGENT_LIGHT_LOGO__",
    JSON.stringify(dataUrl(join(assetsDir, "coreagent-light.png"))),
  )
  .replace(
    "__COREAGENT_DARK_LOGO__",
    JSON.stringify(dataUrl(join(assetsDir, "coreagent-dark.png"))),
  );

mkdirSync(join(pluginRoot, "dist"), { recursive: true });
writeFileSync(outputPath, output, { mode: 0o644 });
console.log(outputPath);
