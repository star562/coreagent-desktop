#!/usr/bin/env python3
"""Clean the CoreAgent brand tile into transparent, tight-cropped icon assets.

The uploaded brand PNGs are a rounded-square tile composited on an opaque
white matte with a soft blue-grey drop shadow and an outer white margin.
Feeding that straight into sips/app-builder bakes the white frame into the
macOS .icns and the Windows .ico (the desktop shortcut then reads as a white
square). This helper removes the connected light background, tight-crops to
the artwork bounding box, re-centers it on a transparent square, and emits
every raster the packagers need:

  * <build>/CoreAgent.png   512x512 RGBA (mac fallback / dev window icon)
  * <build>/CoreAgent.ico   16/24/32/48/64/128/256 (BMP DIB <=48, PNG above)
  * <iconset>/icon_*.png    the ten macOS iconset slots

Requires Pillow + numpy (present on the build machine). No other deps.
"""

from __future__ import annotations

import argparse
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ICO_SIZES = (16, 24, 32, 48, 64, 128, 256)
ICONSET_SIZES = (16, 32, 128, 256, 512)
PNG_HEADER = b"\x89PNG\r\n\x1a\n"


def background_mask(rgb: np.ndarray) -> np.ndarray:
    """Connected low-saturation light region touching the canvas border.

    Covers the white matte, the outer margin and the blue-grey drop shadow
    while leaving saturated artwork (navy/cyan/purple) untouched. Restricting
    to the border-connected component keeps any pale interior highlight opaque.
    """
    mn = rgb.min(axis=2)
    mx = rgb.max(axis=2)
    candidate = (mn >= 60) & ((mx - mn) <= 70)
    bg = np.zeros_like(candidate)
    bg[0, :] = candidate[0, :]
    bg[-1, :] = candidate[-1, :]
    bg[:, 0] = candidate[:, 0]
    bg[:, -1] = candidate[:, -1]
    for _ in range(4096):
        grown = bg.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                grown |= np.roll(np.roll(bg, dy, axis=0), dx, axis=1)
        grown &= candidate
        if np.array_equal(grown, bg):
            break
        bg = grown
    return bg


def clean_master(source: Path) -> tuple[Image.Image, dict]:
    rgb = np.asarray(Image.open(source).convert("RGB"), dtype=np.int16)
    bg = background_mask(rgb)
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    ys, xs = np.where(alpha > 0)
    if xs.size == 0:
        raise SystemExit(f"{source}: no opaque artwork left after background removal")
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    cropped = np.dstack([rgb.astype(np.uint8), alpha])[y0 : y1 + 1, x0 : x1 + 1]
    side = int(max(cropped.shape[0], cropped.shape[1]))
    square = np.zeros((side, side, 4), dtype=np.uint8)
    oy, ox = (side - cropped.shape[0]) // 2, (side - cropped.shape[1]) // 2
    square[oy : oy + cropped.shape[0], ox : ox + cropped.shape[1]] = cropped
    info = {
        "source": str(source),
        "bbox": [int(x0), int(y0), int(x1), int(y1)],
        "square": side,
        "backgroundFraction": round(float(bg.mean()), 4),
    }
    return Image.fromarray(square, "RGBA"), info


def resize_rgba(master: Image.Image, size: int) -> Image.Image:
    """Premultiplied LANCZOS downscale so transparent edges stay fringe-free."""
    arr = np.asarray(master, dtype=np.float64)
    a = arr[..., 3:4] / 255.0
    premul = np.dstack([arr[..., :3] * a, arr[..., 3]])
    small = np.asarray(
        Image.fromarray(premul.astype(np.uint8), "RGBA").resize((size, size), Image.LANCZOS),
        dtype=np.float64,
    )
    sa = small[..., 3:4] / 255.0
    rgb = np.divide(small[..., :3], sa, out=np.zeros_like(small[..., :3]), where=sa > 0)
    out = np.dstack([np.clip(rgb, 0, 255), small[..., 3]]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def bmp_dib_frame(img: Image.Image) -> bytes:
    """32bpp bottom-up BGRA DIB with a zeroed AND mask (alpha carries shape)."""
    size = img.width
    arr = np.asarray(img, dtype=np.uint8)
    bgra = arr[::-1, :, [2, 1, 0, 3]].tobytes()
    header = struct.pack("<IiiHHIIiiII", 40, size, size * 2, 1, 32, 0, 0, 0, 0, 0, 0)
    and_row = ((size + 31) // 32) * 4
    return header + bgra + b"\x00" * (and_row * size)


def write_ico(frames: dict[int, Image.Image], out: Path) -> None:
    sizes = sorted(frames)
    payload = bytearray()
    entries = bytearray()
    offset = 6 + 16 * len(sizes)
    for size in sizes:
        img = frames[size]
        if size <= 48:
            data = bmp_dib_frame(img)
        else:
            import io

            buf = io.BytesIO()
            img.save(buf, format="PNG")
            data = buf.getvalue()
        dim = 0 if size >= 256 else size
        entries += struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(data), offset)
        payload += data
        offset += len(data)
    out.write_bytes(struct.pack("<HHH", 0, 1, len(sizes)) + entries + payload)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("source", type=Path)
    ap.add_argument("build", type=Path)
    ap.add_argument("iconset", type=Path)
    ap.add_argument("--master", type=Path, default=None)
    args = ap.parse_args()

    master, info = clean_master(args.source)
    args.build.mkdir(parents=True, exist_ok=True)
    args.iconset.mkdir(parents=True, exist_ok=True)
    if args.master:
        args.master.parent.mkdir(parents=True, exist_ok=True)
        master.save(args.master)

    frames = {s: resize_rgba(master, s) for s in ICO_SIZES}
    write_ico(frames, args.build / "CoreAgent.ico")
    resize_rgba(master, 512).save(args.build / "CoreAgent.png")
    for size in ICONSET_SIZES:
        resize_rgba(master, size).save(args.iconset / f"icon_{size}x{size}.png")
        resize_rgba(master, size * 2).save(args.iconset / f"icon_{size}x{size}@2x.png")
    info["icoSizes"] = list(ICO_SIZES)
    json.dump(info, sys.stdout)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
