import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  readlinkSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

// pnpm's isolated tree and the vendored bridge bundle leave symlinks that
// point at the build machine (absolute repo paths) or escape the app bundle.
// A code-signature seal rejects those ("invalid destination for symbolic
// link"), and on the user's machine they dangle. Rewrite them to internal
// relative links, materialize what cannot be mapped, and drop dead escapes.
export function repairPackagedSymlinks(resourcesAppRoot, bundleRoot) {
  const listed = spawnSync("find", [resourcesAppRoot, "-type", "l"], {
    encoding: "utf8",
  });
  if (listed.status !== 0) {
    throw new Error(`find failed: ${listed.stderr || listed.status}`);
  }
  const links = listed.stdout.split("\n").filter((line) => line.trim() !== "");
  const marker = `${sep}node_modules${sep}.pnpm${sep}`;
  let relinked = 0;
  let materialized = 0;
  let removed = 0;
  for (const link of links) {
    const target = readlinkSync(link);
    const resolved = resolve(dirname(link), target);
    const inside =
      resolved === bundleRoot || resolved.startsWith(bundleRoot + sep);
    if (inside && existsSync(resolved)) continue;
    const index = target.indexOf(marker);
    const candidate =
      index >= 0
        ? join(
            resourcesAppRoot,
            "node_modules",
            ".pnpm",
            target.slice(index + marker.length),
          )
        : null;
    if (candidate !== null && existsSync(candidate)) {
      rmSync(link);
      symlinkSync(relative(dirname(link), candidate), link);
      relinked += 1;
      continue;
    }
    if (existsSync(resolved)) {
      rmSync(link);
      cpSync(resolved, link, { recursive: true, dereference: true });
      materialized += 1;
      continue;
    }
    rmSync(link);
    removed += 1;
  }
  return { relinked, materialized, removed };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [resourcesAppRoot, bundleRoot] = process.argv.slice(2);
  if (!resourcesAppRoot || !bundleRoot) {
    throw new Error("usage: repair_packaged_symlinks.mjs <resourcesApp> <bundle>");
  }
  console.log(
    JSON.stringify(
      repairPackagedSymlinks(resolve(resourcesAppRoot), resolve(bundleRoot)),
    ),
  );
}
