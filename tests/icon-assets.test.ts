import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const appRoot = join(import.meta.dirname, "..");
const helper = join(appRoot, "scripts", "prepare_icon_source.py");

function pythonAvailable(): boolean {
  const probe = spawnSync("python3", ["-c", "import PIL, numpy"], { encoding: "utf8" });
  return probe.status === 0;
}

describe("icon asset pipeline", () => {
  it("wires the win packager to a multi-size transparent .ico", () => {
    const packager = readFileSync(join(appRoot, "scripts", "package_desktop.mjs"), "utf8");
    expect(packager).toContain('"CoreAgent.ico"');
    const gen = readFileSync(join(appRoot, "scripts", "generate_app_icons.sh"), "utf8");
    expect(gen).toContain("prepare_icon_source.py");
    expect(gen).toContain("CoreAgent.ico");
    // The old ffmpeg step only added an opaque alpha channel and kept the white matte.
    expect(gen).not.toContain("format=rgba");
    const py = readFileSync(helper, "utf8");
    expect(py).toContain("ICO_SIZES = (16, 24, 32, 48, 64, 128, 256)");
    expect(py).toContain("background_mask");
  });

  it.skipIf(!pythonAvailable())(
    "removes the white matte, tight-crops and emits transparent multi-size frames",
    () => {
      const root = mkdtempSync(join(tmpdir(), "coreagent-icon-test-"));
      const source = join(root, "source.png");
      const build = join(root, "build");
      const iconset = join(root, "CoreAgent.iconset");
      // Synthetic brand tile: rounded square on a white matte with a soft shadow.
      const make = spawnSync(
        "python3",
        [
          "-c",
          [
            "from PIL import Image, ImageDraw, ImageFilter",
            "im = Image.new('RGB', (128, 128), (255, 255, 255))",
            "sh = Image.new('RGB', (128, 128), (255, 255, 255))",
            "d = ImageDraw.Draw(sh)",
            "d.rounded_rectangle([10, 14, 120, 124], radius=24, fill=(190, 202, 226))",
            "sh = sh.filter(ImageFilter.GaussianBlur(3))",
            "im = Image.composite(sh, im, sh.convert('L').point(lambda v: 255 - v))",
            "d = ImageDraw.Draw(im)",
            "d.rounded_rectangle([8, 8, 118, 118], radius=24, fill=(10, 20, 60))",
            "d.ellipse([40, 40, 86, 86], fill=(60, 200, 250))",
            `im.save(${JSON.stringify(source)})`,
          ].join("\n"),
        ],
        { encoding: "utf8" },
      );
      expect(make.status).toBe(0);
      const run = spawnSync("python3", [helper, source, build, iconset], { encoding: "utf8" });
      expect(run.status).toBe(0);
      expect(existsSync(join(build, "CoreAgent.ico"))).toBe(true);
      expect(existsSync(join(build, "CoreAgent.png"))).toBe(true);
      expect(existsSync(join(iconset, "icon_512x512@2x.png"))).toBe(true);
      const inspect = spawnSync(
        "python3",
        [
          "-c",
          [
            "import json, sys",
            "import numpy as np",
            "from PIL import Image",
            `im = Image.open(${JSON.stringify(join(build, "CoreAgent.ico"))})`,
            "sizes = sorted(s[0] for s in im.ico.sizes())",
            "im.size = (32, 32); im.load()",
            "a = np.array(im.convert('RGBA'))",
            "alpha = a[..., 3]",
            "ys, xs = np.where(alpha > 0)",
            "fill = (xs.max() - xs.min() + 1) / 32",
            "border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])",
            "rgb = border[..., :3].astype(int)",
            "white_opaque = int(((border[..., 3] > 200) & (rgb.min(axis=1) > 235)).sum())",
            "print(json.dumps({'sizes': sizes, 'corner': int(alpha[0, 0]), 'fill': round(float(fill), 3), 'whiteOpaqueBorder': white_opaque}))",
          ].join("\n"),
        ],
        { encoding: "utf8" },
      );
      expect(inspect.status).toBe(0);
      const info = JSON.parse(inspect.stdout);
      expect(info.sizes).toEqual([16, 24, 32, 48, 64, 128, 256]);
      expect(info.corner).toBe(0);
      expect(info.whiteOpaqueBorder).toBe(0);
      expect(info.fill).toBeGreaterThanOrEqual(0.9);
    },
  );
});
