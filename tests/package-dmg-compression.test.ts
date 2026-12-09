import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = join(import.meta.dirname, "..");
const script = readFileSync(join(appRoot, "scripts", "package_dmg.mjs"), "utf8");

describe("mac dmg packaging contract", () => {
  it("compresses with ULMO first and UDZO zlib level 9 as fallback", () => {
    const ulmo = '["-format", "ULMO"]';
    const udzo = '["-format", "UDZO", "-imagekey", "zlib-level=9"]';
    expect(script).toContain(ulmo);
    expect(script).toContain(udzo);
    expect(script.indexOf(ulmo)).toBeLessThan(script.indexOf(udzo));
  });

  it("preserves checksum lines for non-mac artifacts", () => {
    expect(script).toContain(
      "const macNames = new Set([basename(archive), basename(dmg)])",
    );
    expect(script).toContain("...otherLines");
  });

  it("re-encodes created images to reclaim chunk-table alignment gaps", () => {
    expect(script).toContain("const compactedDmg = `${temporaryDmg}.compact`");
    expect(script).toContain('"convert",');
    expect(script).toContain('"ULMO",');
  });
});
