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
      'const macNames = new Set([basename(dmg), "CoreAgent-mac-arm64.zip"])',
    );
    expect(script).toContain("...otherLines");
  });

  it("re-encodes created images to reclaim chunk-table alignment gaps", () => {
    expect(script).toContain("const compactedDmg = `${temporaryDmg}.compact`");
    expect(script).toContain('"convert",');
    expect(script).toContain('"ULMO",');
  });

  it("builds directly from the signed app payload without an intermediate ZIP", () => {
    expect(script).toContain(".CoreAgent-mac-payload");
    expect(script).toContain(
      'run("ditto", [payloadApp, join(volumeRoot, "CoreAgent.app")])',
    );
    expect(script).toContain("rmSync(payloadDir, { recursive: true, force: true })");
    expect(script).not.toContain('"-x", "-k"');
  });

  it("verifies the DMG checksum and mounts it read-only for UI acceptance", () => {
    const capture = readFileSync(
      join(appRoot, "scripts", "capture_packaged_ui.mjs"),
      "utf8",
    );
    expect(capture).toContain("CoreAgent-mac-arm64.dmg");
    expect(capture).toContain('"attach"');
    expect(capture).toContain('"-readonly"');
    expect(capture).toContain('"detach"');
    expect(capture).not.toContain("CoreAgent-mac-arm64.zip");
  });
});
