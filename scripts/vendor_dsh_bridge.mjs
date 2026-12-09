import {
  chmodSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { createRequire } from "node:module";

const appRoot = join(import.meta.dirname, "..");
const require = createRequire(
  join(
    appRoot,
    "node_modules",
    ".pnpm",
    "@electron+asar@3.4.1",
    "node_modules",
    "@electron",
    "asar",
    "package.json",
  ),
);
const asar = require("@electron/asar");

const archive =
  process.argv[2] ??
  "/Applications/DSH NEXT.app/Contents/Resources/app.asar";
const destination = join(appRoot, "plugins", "dsh-bridge-next");
const packageRoots = [
  {
    source: "node_modules/@agents-anywhere/dsh-bridge-next",
    target: "",
  },
  {
    source: "node_modules/meshcall",
    target: "node_modules/meshcall",
  },
  {
    source: "node_modules/meshcall/node_modules/zod",
    target: "node_modules/meshcall/node_modules/zod",
  },
  {
    source: "node_modules/ajv",
    target: "node_modules/ajv",
  },
  {
    source: "node_modules/fast-deep-equal",
    target: "node_modules/fast-deep-equal",
  },
  {
    source: "node_modules/fast-uri",
    target: "node_modules/fast-uri",
  },
  {
    source: "node_modules/json-schema-traverse",
    target: "node_modules/json-schema-traverse",
  },
  {
    source: "node_modules/require-from-string",
    target: "node_modules/require-from-string",
  },
  {
    source: "node_modules/ajv-formats",
    target: "node_modules/ajv-formats",
  },
  {
    source: "node_modules/ws",
    target: "node_modules/ws",
  },
  {
    source: "node_modules/@opentelemetry/api",
    target: "node_modules/@opentelemetry/api",
  },
  {
    source: "node_modules/meshcall-router-darwin-arm64",
    target: "node_modules/meshcall-router-darwin-arm64",
  },
  {
    source: "node_modules/qrcode",
    target: "node_modules/qrcode",
  },
  {
    source: "node_modules/dijkstrajs",
    target: "node_modules/dijkstrajs",
  },
  {
    source: "node_modules/pngjs",
    target: "node_modules/pngjs",
  },
  {
    source: "node_modules/@dataiku/uv",
    target: "node_modules/@dataiku/uv",
  },
  {
    source: "node_modules/@dataiku/uv-darwin-arm64",
    target: "node_modules/@dataiku/uv-darwin-arm64",
  },
];
const executableSuffixes = [
  "node_modules/qrcode/bin/qrcode",
  "node_modules/@dataiku/uv-darwin-arm64/bin/uv",
  "node_modules/meshcall-router-darwin-arm64/bin/meshcall",
  "node_modules/meshcall-router-darwin-arm64/bin/meshcall-router",
];
const runtimePeers = [
  "@deepseek-ai/cordis",
  "@deepseek-ai/dsh-commands",
  "@deepseek-ai/dsh-llm",
  "@deepseek-ai/dsh-session",
  "@deepseek-ai/dsh-session-title",
  "@deepseek-ai/dsh-typert-protocol",
  "@deepseek-ai/schemastery",
];

const files = asar
  .listPackage(archive)
  .map((path) => path.replace(/^\/+/u, ""));
const roots = packageRoots.map((entry) => ({
  ...entry,
  files: files
    .filter(
      (path) =>
        path === entry.source || path.startsWith(`${entry.source}/`),
    )
    .map((path) => path.slice(entry.source.length).replace(/^\/+/u, ""))
    .filter((path) => path !== ""),
}));

if (roots.some((entry) => entry.files.length === 0)) {
  throw new Error("The DSH NEXT ASAR does not contain every bridge package");
}

rmSync(destination, { recursive: true, force: true });
mkdirSync(destination, { recursive: true });

let written = 0;
for (const entry of roots) {
  for (const path of entry.files) {
    const sourcePath = `${entry.source}/${path}`;
    const targetPath = join(destination, entry.target, path);
    try {
      const content = asar.extractFile(archive, sourcePath);
      mkdirSync(dirname(targetPath), { recursive: true });
      writeFileSync(targetPath, content);
      written += 1;
    } catch (error) {
      if (
        error instanceof Error &&
        /ENOENT|not a file|directory/u.test(error.message)
      ) {
        continue;
      }
      throw error;
    }
  }
}

for (const suffix of executableSuffixes) {
  chmodSync(join(destination, suffix), 0o755);
}

for (const name of runtimePeers) {
  const linkPath = join(destination, "node_modules", ...name.split("/"));
  mkdirSync(dirname(linkPath), { recursive: true });
  symlinkSync(
    join(
      "..",
      "..",
      "..",
      "..",
      "node_modules",
      ".pnpm",
      "node_modules",
      ...name.split("/"),
    ),
    linkPath,
    "dir",
  );
}

writeFileSync(
  join(destination, ".vendor-source.json"),
  `${JSON.stringify(
    {
      archive,
      packages: packageRoots.map((entry) => entry.source),
      files: written,
    },
    null,
    2,
  )}\n`,
);

console.log(
  `Vendored ${written} bridge files into ${relative(appRoot, destination)}`,
);
