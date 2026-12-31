#!/usr/bin/env python3
"""
keep27 PWA Icon Generator (pure Python stdlib, 2x supersampled anti-aliasing).
Generates:
  - public/icons/icon-192.png (192x192)
  - public/icons/icon-512.png (512x512)
  - public/icons/icon-512-maskable.png (512x512, maskable safe zone)
  - public/icons/apple-touch-icon.png (180x180)
"""

from __future__ import annotations

import math
import os
import struct
import zlib
from typing import Tuple

Color = Tuple[int, int, int, int]

INK = (17, 17, 17, 255)         # #111111
CANVAS = (250, 250, 250, 255)   # #FAFAFA
MUTED = (205, 205, 205, 255)


def write_png(path: str, width: int, height: int, rgba: bytearray) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # Filter type 0 (None)
        start = y * stride
        raw.extend(rgba[start : start + stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), level=9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


def sd_rounded_box(px: float, py: float, cx: float, cy: float, hx: float, hy: float, r: float) -> float:
    qx = abs(px - cx) - hx + r
    qy = abs(py - cy) - hy + r
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def sd_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = 0.0 if denom == 0 else max(0.0, min(1.0, (pax * bax + pay * bay) / denom))
    return math.hypot(pax - bax * h, pay - bay * h)


def sd_arc(px: float, py: float, cx: float, cy: float, radius: float, start_deg: float, end_deg: float) -> float:
    # Approximate arc by 12 line segments for crisp exact SDF distance
    best = 1e9
    steps = 14
    for i in range(steps):
        a0 = math.radians(start_deg + (end_deg - start_deg) * (i / steps))
        a1 = math.radians(start_deg + (end_deg - start_deg) * ((i + 1) / steps))
        d = sd_segment(
            px,
            py,
            cx + radius * math.cos(a0),
            cy + radius * math.sin(a0),
            cx + radius * math.cos(a1),
            cy + radius * math.sin(a1),
        )
        if d < best:
            best = d
    return best


def blend(dst: Tuple[float, float, float], src: Tuple[float, float, float], alpha: float) -> Tuple[float, float, float]:
    a = max(0.0, min(1.0, alpha))
    return (
        dst[0] * (1.0 - a) + src[0] * a,
        dst[1] * (1.0 - a) + src[1] * a,
        dst[2] * (1.0 - a) + src[2] * a,
    )


def coverage(dist: float, aa: float) -> float:
    return max(0.0, min(1.0, 0.5 - dist / aa))


def render_icon(size: int, maskable: bool = False, rounded_bg: bool = True) -> bytearray:
    """
    Renders the keep27 minimalist geometric mark in normalized 32x32 coordinate space.
    """
    out = bytearray(size * size * 4)
    # Maskable icons keep artwork comfortably inside the center 68% safe zone on #FAFAFA
    scale = 0.66 if maskable else 1.0
    offset = (1.0 - scale) * 16.0
    aa = 32.0 / size * 1.15

    ink_f = (17.0, 17.0, 17.0)
    canvas_f = (250.0, 250.0, 250.0)
    soft_f = (210.0, 210.0, 210.0)

    # Pre-build strokes in 32x32 coordinates
    page_segments = [
        (8.5, 7.5, 19.8, 7.5),
        (19.8, 7.5, 23.5, 11.2),
        (23.5, 11.2, 23.5, 22.8),
        (23.5, 22.8, 22.5, 24.2),
        (22.5, 24.2, 9.5, 24.2),
        (9.5, 24.2, 8.5, 22.8),
        (8.5, 22.8, 8.5, 7.5),
        # Folded corner notch
        (19.6, 7.5, 19.6, 11.3),
        (19.6, 11.3, 23.5, 11.3),
    ]

    numeral_2_segments = [
        (14.75, 15.15, 11.65, 18.45),
        (11.65, 18.45, 15.05, 18.45),
    ]

    numeral_7_segments = [
        (16.85, 13.55, 20.35, 13.55),
        (20.35, 13.55, 17.95, 18.55),
    ]

    for y in range(size):
        # Map pixel center to 32x32 logical space
        ny = ((y + 0.5) / size) * 32.0
        for x in range(size):
            nx = ((x + 0.5) / size) * 32.0

            if maskable:
                col = canvas_f
                # Transform into inner badge space
                ux = (nx - offset) / scale
                uy = (ny - offset) / scale
                badge_d = sd_rounded_box(ux, uy, 16.0, 16.0, 15.0, 15.0, 6.5)
                col = blend(col, ink_f, coverage(badge_d, aa / scale))
                stroke_scale = 1.0 / scale
            else:
                ux, uy = nx, ny
                col = canvas_f
                if rounded_bg:
                    badge_d = sd_rounded_box(ux, uy, 16.0, 16.0, 16.0, 16.0, 7.2)
                    col = blend(col, ink_f, coverage(badge_d, aa))
                else:
                    col = ink_f
                stroke_scale = 1.0

            # Page outline stroke
            d_page = 1e9
            for ax, ay, bx, by in page_segments:
                d = sd_segment(ux, uy, ax, ay, bx, by)
                if d < d_page:
                    d_page = d
            col = blend(col, canvas_f, coverage(d_page - 0.72, aa * stroke_scale))

            # Numeral '2' (top arc + diagonal + base)
            d_two = sd_arc(ux, uy, 13.25, 15.0, 1.55, 200.0, 372.0)
            for ax, ay, bx, by in numeral_2_segments:
                d = sd_segment(ux, uy, ax, ay, bx, by)
                if d < d_two:
                    d_two = d
            col = blend(col, canvas_f, coverage(d_two - 0.72, aa * stroke_scale))

            # Numeral '7'
            d_seven = 1e9
            for ax, ay, bx, by in numeral_7_segments:
                d = sd_segment(ux, uy, ax, ay, bx, by)
                if d < d_seven:
                    d_seven = d
            col = blend(col, canvas_f, coverage(d_seven - 0.72, aa * stroke_scale))

            # Kept-day dot
            d_dot = math.hypot(ux - 12.1, uy - 21.3) - 1.05
            col = blend(col, canvas_f, coverage(d_dot, aa * stroke_scale))

            # Subtle baseline tick next to dot
            d_bar = sd_segment(ux, uy, 14.7, 21.3, 19.8, 21.3) - 0.62
            col = blend(col, soft_f, coverage(d_bar, aa * stroke_scale) * 0.78)

            idx = (y * size + x) * 4
            out[idx] = int(round(col[0]))
            out[idx + 1] = int(round(col[1]))
            out[idx + 2] = int(round(col[2]))
            out[idx + 3] = 255

    return out


def main() -> None:
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(root, "public", "icons")
    targets = [
        ("icon-192.png", 192, False, True),
        ("icon-512.png", 512, False, True),
        ("icon-512-maskable.png", 512, True, True),
        ("apple-touch-icon.png", 180, False, False),
    ]
    for filename, size, maskable, rounded in targets:
        rgba = render_icon(size, maskable=maskable, rounded_bg=rounded)
        dest = os.path.join(icons_dir, filename)
        write_png(dest, size, size, rgba)
        print(f"Generated {os.path.relpath(dest, root)} ({size}x{size})")


if __name__ == "__main__":
    main()
