#!/usr/bin/env python3
"""
Garment One Research & Development — Brand Vector & Raster Asset Generator

Generates crisp vector SVGs (traced monkey artwork + outlined Cinzel & Hanken Grotesk
letterforms, zero <text> dependencies) and deterministic PNG/ICO raster exports inside
`frontend/public/brand/`.

Usage:
  python scripts/build-brand.py
"""

from __future__ import annotations

import io
import re
import struct
import xml.etree.ElementTree as ET
from pathlib import Path

import cv2
import numpy as np
import resvg_py
import vtracer
from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE_MONKEY = ROOT / "frontend" / "public" / "chatbot-avatar.png"
CINZEL_TTF = ROOT / "scripts" / "fonts" / "Cinzel-Bold.ttf"
HANKEN_TTF = ROOT / "scripts" / "fonts" / "HankenGrotesk-SemiBold.ttf"
OUT_DIR = ROOT / "frontend" / "public" / "brand"

# Sampled codebase & logo design tokens
COLOR_INK = "#171717"
COLOR_INK_SOFT = "#242320"
COLOR_GOLD = "#e9b92e"
COLOR_GOLD_DEEP = "#c99400"
COLOR_CREAM = "#fffdf6"
COLOR_WHITE = "#ffffff"
COLOR_TAGLINE_LIGHT = "#686868"
COLOR_TAGLINE_DARK = "#d4d1c9"


def format_num(val: float, decimals: int = 1) -> str:
    rounded = round(val, decimals)
    if abs(rounded) < 10 ** (-decimals):
        rounded = 0.0
    s = f"{rounded:.{decimals}f}".rstrip("0").rstrip(".")
    if not s or s == "-0":
        return "0"
    if s.startswith("0."):
        return s[1:]
    if s.startswith("-0."):
        return "-" + s[2:]
    return s


def join_coords(nums: list[str]) -> str:
    out: list[str] = []
    for s in nums:
        if not out:
            out.append(s)
        elif s.startswith("-") or s.startswith(".") and "." in out[-1]:
            if s.startswith("-"):
                out.append(s)
            else:
                out.append(" " + s)
        else:
            out.append(" " + s)
    return "".join(out)


class CompactRelativeSVGPen(BasePen):
    """Emits compact relative SVG path commands (m/l/h/v/q/c/z) with tracked integer grid rounding."""

    def __init__(self, glyph_set=None, scale_factor: int = 10):
        super().__init__(glyph_set)
        self.sf = scale_factor  # 10 -> 0.1 unit resolution without cumulative drift
        self.cmds: list[str] = []
        self.cx = 0
        self.cy = 0
        self.sx = 0
        self.sy = 0
        self.last_cmd = ""

    def _q(self, pt: tuple[float, float]) -> tuple[int, int]:
        return (int(round(pt[0] * self.sf)), int(round(pt[1] * self.sf)))

    def _fmt(self, n: int) -> str:
        if n == 0:
            return "0"
        val = n / self.sf
        if n % self.sf == 0:
            return str(int(val))
        s = f"{val:.1f}"
        if s.startswith("0."):
            return s[1:]
        if s.startswith("-0."):
            return "-" + s[2:]
        return s

    def _append(self, cmd: str, vals: list[int]) -> None:
        strs = [self._fmt(v) for v in vals]
        body = join_coords(strs)
        if self.last_cmd == cmd and cmd in ("l", "h", "v", "q", "c"):
            prefix = "" if body.startswith("-") else " "
            self.cmds.append(prefix + body)
        else:
            self.cmds.append(cmd + body)
            self.last_cmd = cmd

    def _moveTo(self, pt: tuple[float, float]) -> None:
        qx, qy = self._q(pt)
        dx, dy = qx - self.cx, qy - self.cy
        if not self.cmds:
            self._append("M", [qx, qy])
            self.last_cmd = "M"
        else:
            self._append("m", [dx, dy])
            self.last_cmd = "l"  # subsequent implicit coords after m would be l, so force explicit
            self.last_cmd = "m"
        self.cx, self.cy = qx, qy
        self.sx, self.sy = qx, qy

    def _lineTo(self, pt: tuple[float, float]) -> None:
        qx, qy = self._q(pt)
        dx, dy = qx - self.cx, qy - self.cy
        if dx == 0 and dy == 0:
            return
        if dy == 0:
            self._append("h", [dx])
        elif dx == 0:
            self._append("v", [dy])
        else:
            self._append("l", [dx, dy])
        self.cx, self.cy = qx, qy

    def _qCurveToOne(self, pt1: tuple[float, float], pt2: tuple[float, float]) -> None:
        q1x, q1y = self._q(pt1)
        q2x, q2y = self._q(pt2)
        self._append("q", [q1x - self.cx, q1y - self.cy, q2x - self.cx, q2y - self.cy])
        self.cx, self.cy = q2x, q2y

    def _curveToOne(self, pt1: tuple[float, float], pt2: tuple[float, float], pt3: tuple[float, float]) -> None:
        q1x, q1y = self._q(pt1)
        q2x, q2y = self._q(pt2)
        q3x, q3y = self._q(pt3)
        self._append(
            "c",
            [
                q1x - self.cx, q1y - self.cy,
                q2x - self.cx, q2y - self.cy,
                q3x - self.cx, q3y - self.cy,
            ],
        )
        self.cx, self.cy = q3x, q3y

    def _closePath(self) -> None:
        self.cmds.append("z")
        self.cx, self.cy = self.sx, self.sy
        self.last_cmd = "z"

    def _endPath(self) -> None:
        self.last_cmd = ""

    def getCommands(self) -> str:
        return "".join(self.cmds)


def extract_vtracer_paths(fg_mask: np.ndarray, size: int = 512, speckle: int = 10) -> tuple[list[str], tuple[float, float, float, float]]:
    """Trace binary foreground mask into smooth cubic Bezier path `d` strings (with transforms applied)."""
    rgba = np.full((size, size, 4), [255, 255, 255, 0], dtype=np.uint8)
    rgba[fg_mask] = [0, 0, 0, 255]
    cfg = vtracer.Config(
        clustering="binary",
        mode="spline",
        filter_speckle=speckle,
        corner_threshold=60,
        length_threshold=5.0,
        splice_threshold=45,
        simplify=True,
        optimize=1,
        path_precision=1,
    )
    svg = vtracer.convert_pixels(rgba.tobytes(), size, size, cfg)
    root = ET.fromstring(svg)

    paths: list[str] = []
    bpen = BoundsPen(None)
    for el in root.iter():
        if not el.tag.endswith("path"):
            continue
        d = el.attrib.get("d", "").strip()
        if not d:
            continue
        tx, ty = 0.0, 0.0
        tr = el.attrib.get("transform", "")
        m = re.search(r"translate\(\s*([^,\s]+)[,\s]+([^)]+)\)", tr)
        if m:
            tx, ty = float(m.group(1)), float(m.group(2))

        pen = CompactRelativeSVGPen(scale_factor=10)
        tpen = TransformPen(pen, (1, 0, 0, 1, tx, ty))
        parse_path(d, tpen)
        tbpen = TransformPen(bpen, (1, 0, 0, 1, tx, ty))
        parse_path(d, tbpen)
        paths.append(pen.getCommands())

    bbox = bpen.bounds or (0.0, 0.0, float(size), float(size))
    return paths, bbox


def transform_svg_d(d: str, matrix: tuple[float, float, float, float, float, float], scale_factor: int = 10) -> str:
    """Transform any SVG path `d` cleanly using fontTools parse_path + TransformPen."""
    pen = CompactRelativeSVGPen(scale_factor=scale_factor)
    tpen = TransformPen(pen, matrix)
    parse_path(d, tpen)
    return pen.getCommands()


def get_gpos_kern(font: TTFont) -> dict[tuple[str, str], int]:
    """Read pair kerning values from GPOS PairPos subtables (format 1 & 2)."""
    kern_map: dict[tuple[str, str], int] = {}
    if "GPOS" not in font:
        return kern_map
    gpos = font["GPOS"].table
    if not gpos.LookupList:
        return kern_map
    for lookup in gpos.LookupList.Lookup:
        if lookup.LookupType != 2:
            continue
        for sub in lookup.SubTable:
            if sub.Format == 1:
                cov = sub.Coverage.glyphs
                for g1, pset in zip(cov, sub.PairSet):
                    for rec in pset.PairValueRecord:
                        val = getattr(rec.Value1, "XAdvance", 0) if rec.Value1 else 0
                        if val:
                            kern_map[(g1, rec.SecondGlyph)] = val
            elif sub.Format == 2:
                cov = sub.Coverage.glyphs
                c1_map = sub.ClassDef1.classDefs
                c2_map = sub.ClassDef2.classDefs
                g_by_c2: dict[int, list[str]] = {}
                for gname, cid in c2_map.items():
                    g_by_c2.setdefault(cid, []).append(gname)
                for g1 in cov:
                    c1 = c1_map.get(g1, 0)
                    rec1 = sub.Class1Record[c1]
                    for c2, rec2 in enumerate(rec1.Class2Record):
                        val = getattr(rec2.Value1, "XAdvance", 0) if rec2.Value1 else 0
                        if val:
                            for g2 in g_by_c2.get(c2, []):
                                kern_map[(g1, g2)] = val
    return kern_map


def text_to_outlined_path(
    font: TTFont,
    text: str,
    cap_height_target: float,
    tracking_em: float = 0.0,
    optical_pairs: dict[str, float] | None = None,
) -> tuple[str, float, tuple[float, float, float, float]]:
    """
    Convert `text` into a single combined SVG `<path d="...">` placed at origin (baseline=0, y-down).
    Returns: (path_d, advance_width, (xMin, yMin, xMax, yMax))
    """
    cmap = font.getBestCmap()
    glyph_set = font.getGlyphSet()
    hmtx = font["hmtx"].metrics
    kern_map = get_gpos_kern(font)
    upm = float(font["head"].unitsPerEm)
    cap_height_font = float(font["OS/2"].sCapHeight or 700)
    scale = cap_height_target / cap_height_font
    tracking_font = tracking_em * upm
    optical_pairs = optical_pairs or {}

    pen = CompactRelativeSVGPen(glyph_set, scale_factor=10)
    bounds_pen = BoundsPen(glyph_set)

    cursor_x = 0.0
    prev_glyph: str | None = None
    prev_char: str | None = None

    for ch in text:
        gname = cmap.get(ord(ch))
        if not gname:
            continue
        if prev_glyph is not None:
            cursor_x += kern_map.get((prev_glyph, gname), 0)
            pair = f"{prev_char}{ch}"
            if pair in optical_pairs:
                cursor_x += optical_pairs[pair] * upm
            cursor_x += tracking_font

        glyph = glyph_set[gname]
        matrix = (scale, 0, 0, -scale, cursor_x * scale, 0)
        tpen = TransformPen(pen, matrix)
        bpen = TransformPen(bounds_pen, matrix)
        glyph.draw(tpen)
        glyph.draw(bpen)

        adv, _ = hmtx[gname]
        cursor_x += adv
        prev_glyph = gname
        prev_char = ch

    bbox = bounds_pen.bounds or (0.0, -cap_height_target, cursor_x * scale, 0.0)
    return pen.getCommands(), cursor_x * scale, bbox


def combine_monkey_at(
    monkey_paths: list[str],
    src_bbox: tuple[float, float, float, float],
    target_cx: float,
    target_cy: float,
    target_w: float,
) -> str:
    """Place and scale traced monkey paths centered optically at (target_cx, target_cy)."""
    sx0, sy0, sx1, sy1 = src_bbox
    sw = sx1 - sx0
    sh = sy1 - sy0
    scale = target_w / sw
    target_h = sh * scale
    dx = target_cx - target_w / 2.0 - sx0 * scale
    dy = target_cy - target_h / 2.0 - sy0 * scale

    pen = CompactRelativeSVGPen(scale_factor=10)
    for p in monkey_paths:
        tpen = TransformPen(pen, (scale, 0, 0, scale, dx, dy))
        parse_path(p, tpen)
    return pen.getCommands()


def rounded_rect_ring_path(x: float, y: float, w: float, h: float, r: float, stroke_w: float) -> str:
    """Compound closed path (outer rounded rect clockwise + inner cutout counter-clockwise) with evenodd rule."""
    def rr_cw(rx0: float, ry0: float, rw: float, rh: float, rad: float) -> str:
        rad = max(0.0, min(rad, rw / 2.0, rh / 2.0))
        x1, y1 = rx0 + rw, ry0 + rh
        k = rad * 0.5522847498
        return (
            f"M{format_num(rx0 + rad)} {format_num(ry0)}"
            f"L{format_num(x1 - rad)} {format_num(ry0)}"
            f"C{format_num(x1 - rad + k)} {format_num(ry0)} {format_num(x1)} {format_num(ry0 + rad - k)} {format_num(x1)} {format_num(ry0 + rad)}"
            f"L{format_num(x1)} {format_num(y1 - rad)}"
            f"C{format_num(x1)} {format_num(y1 - rad + k)} {format_num(x1 - rad + k)} {format_num(y1)} {format_num(x1 - rad)} {format_num(y1)}"
            f"L{format_num(rx0 + rad)} {format_num(y1)}"
            f"C{format_num(rx0 + rad - k)} {format_num(y1)} {format_num(rx0)} {format_num(y1 - rad + k)} {format_num(rx0)} {format_num(y1 - rad)}"
            f"L{format_num(rx0)} {format_num(ry0 + rad)}"
            f"C{format_num(rx0)} {format_num(ry0 + rad - k)} {format_num(rx0 + rad - k)} {format_num(ry0)} {format_num(rx0 + rad)} {format_num(ry0)}Z"
        )

    def rr_ccw(rx0: float, ry0: float, rw: float, rh: float, rad: float) -> str:
        rad = max(0.0, min(rad, rw / 2.0, rh / 2.0))
        x1, y1 = rx0 + rw, ry0 + rh
        k = rad * 0.5522847498
        return (
            f"M{format_num(rx0 + rad)} {format_num(ry0)}"
            f"C{format_num(rx0 + rad - k)} {format_num(ry0)} {format_num(rx0)} {format_num(ry0 + rad - k)} {format_num(rx0)} {format_num(ry0 + rad)}"
            f"L{format_num(rx0)} {format_num(y1 - rad)}"
            f"C{format_num(rx0)} {format_num(y1 - rad + k)} {format_num(rx0 + rad - k)} {format_num(y1)} {format_num(rx0 + rad)} {format_num(y1)}"
            f"L{format_num(x1 - rad)} {format_num(y1)}"
            f"C{format_num(x1 - rad + k)} {format_num(y1)} {format_num(x1)} {format_num(y1 - rad + k)} {format_num(x1)} {format_num(y1 - rad)}"
            f"L{format_num(x1)} {format_num(ry0 + rad)}"
            f"C{format_num(x1)} {format_num(ry0 + rad - k)} {format_num(x1 - rad + k)} {format_num(ry0)} {format_num(x1 - rad)} {format_num(ry0)}"
            f"L{format_num(rx0 + rad)} {format_num(ry0)}Z"
        )

    outer = rr_cw(x, y, w, h, r)
    inner = rr_ccw(
        x + stroke_w,
        y + stroke_w,
        w - 2 * stroke_w,
        h - 2 * stroke_w,
        max(0.0, r - stroke_w),
    )
    return f"{outer}{inner}"


def write_svg(path: Path, width: float, height: float, title: str, body: str, viewbox: str | None = None) -> None:
    vb = viewbox or f"0 0 {format_num(width)} {format_num(height)}"
    safe_title = title.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" fill="none">'
        f"<title>{safe_title}</title>"
        f"{body}"
        f"</svg>"
    )
    path.write_text(svg, encoding="utf-8")


def save_ico_from_pngs(png_list: list[Image.Image], dest: Path) -> None:
    entries = []
    blobs = []
    offset = 6 + 16 * len(png_list)
    for im in png_list:
        buf = io.BytesIO()
        im.save(buf, format="PNG")
        data = buf.getvalue()
        w, h = im.size
        entries.append(
            struct.pack(
                "<BBBBHHII",
                w if w < 256 else 0,
                h if h < 256 else 0,
                0, 0, 1, 32, len(data), offset,
            )
        )
        blobs.append(data)
        offset += len(data)
    header = struct.pack("<HHH", 0, 1, len(png_list))
    dest.write_bytes(header + b"".join(entries) + b"".join(blobs))


def render_svg_png(svg_text: str, width: int, height: int | None = None) -> Image.Image:
    png_bytes = resvg_py.svg_to_bytes(svg_text, width=width, height=height)
    return Image.open(io.BytesIO(png_bytes)).convert("RGBA")


def build_all() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Load and trace 512x512 monkey PNG
    im = Image.open(SOURCE_MONKEY).convert("RGBA")
    arr = np.array(im)
    im_a = Image.fromarray(arr[:, :, 3]).resize((512, 512), Image.Resampling.LANCZOS)
    fg_hi = np.array(im_a) >= 128
    monkey_hi_paths, bbox_hi = extract_vtracer_paths(fg_hi, size=512, speckle=10)

    # Small-size optimised monkey: morphological thickening for 16px-32px icons
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg_sm = cv2.dilate(fg_hi.astype(np.uint8) * 255, kernel) > 0
    monkey_sm_paths, bbox_sm = extract_vtracer_paths(fg_sm, size=512, speckle=6)

    # 2. Load OFL static fonts & outline wordmark + tagline with optical kerning
    cinzel = TTFont(str(CINZEL_TTF))
    hanken = TTFont(str(HANKEN_TTF))

    # Proportions anchored to Tile Height H = 80 (matches current 40px header 2x cleanly)
    H = 80.0
    PAD = 8.0
    R = 16.0          # 0.2 H corner radius
    GAP = 20.0        # 0.25 H tile-to-text gap
    WORD_CAP = 30.0   # 0.375 H (matches 21px Cinzel in current 40px header)
    TAG_CAP = 10.0    # 0.125 H

    word_optical = {
        "GA": 0.008,
        "AR": 0.004,
        "RM": -0.006,
        "ME": 0.002,
        "NT": 0.005,
        "ON": -0.004,
        "NE": 0.004,
    }
    garment_d, garment_adv, garment_bbox = text_to_outlined_path(
        cinzel, "GARMENT", cap_height_target=WORD_CAP, tracking_em=0.04, optical_pairs=word_optical
    )
    one_d, _, one_bbox = text_to_outlined_path(
        cinzel, "ONE", cap_height_target=WORD_CAP, tracking_em=0.04, optical_pairs=word_optical
    )
    word_gap = 10.5
    one_offset_x = (garment_adv - garment_bbox[0]) + word_gap - one_bbox[0]

    tag_d, _, tag_bbox = text_to_outlined_path(
        hanken, "RESEARCH & DEVELOPMENT", cap_height_target=TAG_CAP, tracking_em=0.165
    )

    word_top = garment_bbox[1]
    word_bottom = max(garment_bbox[3], one_bbox[3])
    tag_gap = 13.5
    tag_baseline_rel = word_bottom + tag_gap - tag_bbox[1]
    total_text_h = (tag_baseline_rel + tag_bbox[3]) - word_top
    word_baseline_y = PAD + (H - total_text_h) / 2.0 - word_top
    tag_baseline_y = word_baseline_y + tag_baseline_rel

    text_x0 = PAD + H + GAP
    garment_shifted = transform_svg_d(garment_d, (1, 0, 0, 1, text_x0 - garment_bbox[0], word_baseline_y))
    one_shifted = transform_svg_d(one_d, (1, 0, 0, 1, text_x0 + one_offset_x, word_baseline_y))
    tag_shifted = transform_svg_d(tag_d, (1, 0, 0, 1, text_x0 - tag_bbox[0], tag_baseline_y))

    text_max_x = max(
        text_x0 - garment_bbox[0] + garment_adv + word_gap + (one_bbox[2] - one_bbox[0]),
        text_x0 - tag_bbox[0] + (tag_bbox[2] - tag_bbox[0]),
    )
    full_w = text_max_x + PAD
    full_h = H + 2 * PAD

    compact_word_h = word_bottom - word_top
    compact_baseline_y = PAD + (H - compact_word_h) / 2.0 - word_top
    compact_garment = transform_svg_d(garment_d, (1, 0, 0, 1, text_x0 - garment_bbox[0], compact_baseline_y))
    compact_one = transform_svg_d(one_d, (1, 0, 0, 1, text_x0 + one_offset_x, compact_baseline_y))
    compact_max_x = text_x0 - garment_bbox[0] + garment_adv + word_gap + (one_bbox[2] - one_bbox[0])
    compact_w = compact_max_x + PAD

    monkey_tile_d = combine_monkey_at(
        monkey_hi_paths,
        bbox_hi,
        target_cx=PAD + H / 2.0 + 0.5,
        target_cy=PAD + H / 2.0,
        target_w=H * 0.68,
    )

    # --- Variant 1 & 2: Primary & Reversed Horizontal Lockups ---
    write_svg(
        OUT_DIR / "garment-one-logo.svg",
        full_w,
        full_h,
        "Garment One Research & Development",
        (
            f'<rect x="{format_num(PAD)}" y="{format_num(PAD)}" width="{format_num(H)}" height="{format_num(H)}" rx="{format_num(R)}" fill="{COLOR_INK}"/>'
            f'<path d="{monkey_tile_d}" fill="{COLOR_GOLD}"/>'
            f'<path d="{garment_shifted}" fill="{COLOR_INK}"/>'
            f'<path d="{one_shifted}" fill="{COLOR_GOLD_DEEP}"/>'
            f'<path d="{tag_shifted}" fill="{COLOR_TAGLINE_LIGHT}"/>'
        ),
    )

    write_svg(
        OUT_DIR / "garment-one-logo-reversed.svg",
        full_w,
        full_h,
        "Garment One Research & Development (Reversed)",
        (
            f'<rect x="{format_num(PAD + 0.75)}" y="{format_num(PAD + 0.75)}" width="{format_num(H - 1.5)}" height="{format_num(H - 1.5)}" rx="{format_num(R - 0.5)}" '
            f'fill="{COLOR_INK_SOFT}" stroke="{COLOR_GOLD}" stroke-opacity=".4" stroke-width="1.5"/>'
            f'<path d="{monkey_tile_d}" fill="{COLOR_GOLD}"/>'
            f'<path d="{garment_shifted}" fill="{COLOR_WHITE}"/>'
            f'<path d="{one_shifted}" fill="{COLOR_GOLD}"/>'
            f'<path d="{tag_shifted}" fill="{COLOR_TAGLINE_DARK}"/>'
        ),
    )

    # --- Variant 3 & 4: Compact Lockups (no tagline) ---
    write_svg(
        OUT_DIR / "garment-one-logo-compact.svg",
        compact_w,
        full_h,
        "Garment One",
        (
            f'<rect x="{format_num(PAD)}" y="{format_num(PAD)}" width="{format_num(H)}" height="{format_num(H)}" rx="{format_num(R)}" fill="{COLOR_INK}"/>'
            f'<path d="{monkey_tile_d}" fill="{COLOR_GOLD}"/>'
            f'<path d="{compact_garment}" fill="{COLOR_INK}"/>'
            f'<path d="{compact_one}" fill="{COLOR_GOLD_DEEP}"/>'
        ),
    )

    write_svg(
        OUT_DIR / "garment-one-logo-compact-reversed.svg",
        compact_w,
        full_h,
        "Garment One (Reversed)",
        (
            f'<rect x="{format_num(PAD + 0.75)}" y="{format_num(PAD + 0.75)}" width="{format_num(H - 1.5)}" height="{format_num(H - 1.5)}" rx="{format_num(R - 0.5)}" '
            f'fill="{COLOR_INK_SOFT}" stroke="{COLOR_GOLD}" stroke-opacity=".4" stroke-width="1.5"/>'
            f'<path d="{monkey_tile_d}" fill="{COLOR_GOLD}"/>'
            f'<path d="{compact_garment}" fill="{COLOR_WHITE}"/>'
            f'<path d="{compact_one}" fill="{COLOR_GOLD}"/>'
        ),
    )

    # --- Variant 5 & 6: Stacked Lockups ---
    stack_gap = 18.0
    stack_word_w = (one_offset_x + one_bbox[2]) - garment_bbox[0]
    stack_w = max(H, stack_word_w) + 2 * PAD
    stack_tile_x = (stack_w - H) / 2.0
    stack_tile_y = PAD
    stack_monkey_d = combine_monkey_at(
        monkey_hi_paths,
        bbox_hi,
        target_cx=stack_tile_x + H / 2.0 + 0.5,
        target_cy=stack_tile_y + H / 2.0,
        target_w=H * 0.68,
    )
    stack_word_x0 = (stack_w - stack_word_w) / 2.0
    stack_word_baseline = stack_tile_y + H + stack_gap - word_top
    stack_garment = transform_svg_d(garment_d, (1, 0, 0, 1, stack_word_x0 - garment_bbox[0], stack_word_baseline))
    stack_one = transform_svg_d(one_d, (1, 0, 0, 1, stack_word_x0 + one_offset_x, stack_word_baseline))
    stack_h = stack_word_baseline + word_bottom + PAD

    write_svg(
        OUT_DIR / "garment-one-logo-stacked.svg",
        stack_w,
        stack_h,
        "Garment One (Stacked)",
        (
            f'<rect x="{format_num(stack_tile_x)}" y="{format_num(stack_tile_y)}" width="{format_num(H)}" height="{format_num(H)}" rx="{format_num(R)}" fill="{COLOR_INK}"/>'
            f'<path d="{stack_monkey_d}" fill="{COLOR_GOLD}"/>'
            f'<path d="{stack_garment}" fill="{COLOR_INK}"/>'
            f'<path d="{stack_one}" fill="{COLOR_GOLD_DEEP}"/>'
        ),
    )

    write_svg(
        OUT_DIR / "garment-one-logo-stacked-reversed.svg",
        stack_w,
        stack_h,
        "Garment One (Stacked Reversed)",
        (
            f'<rect x="{format_num(stack_tile_x + 0.75)}" y="{format_num(stack_tile_y + 0.75)}" width="{format_num(H - 1.5)}" height="{format_num(H - 1.5)}" rx="{format_num(R - 0.5)}" '
            f'fill="{COLOR_INK_SOFT}" stroke="{COLOR_GOLD}" stroke-opacity=".4" stroke-width="1.5"/>'
            f'<path d="{stack_monkey_d}" fill="{COLOR_GOLD}"/>'
            f'<path d="{stack_garment}" fill="{COLOR_WHITE}"/>'
            f'<path d="{stack_one}" fill="{COLOR_GOLD}"/>'
        ),
    )

    # --- Variant 7 & 8: Monochrome One-Color Lockups ---
    tile_ring = rounded_rect_ring_path(PAD, PAD, H, H, R, stroke_w=3.2)
    for fname, title_txt, col in [
        ("garment-one-logo-mono-black.svg", "Garment One (Monochrome Black)", COLOR_INK),
        ("garment-one-logo-mono-white.svg", "Garment One (Monochrome White)", COLOR_WHITE),
    ]:
        write_svg(
            OUT_DIR / fname,
            full_w,
            full_h,
            title_txt,
            (
                f'<path d="{tile_ring}" fill="{col}" fill-rule="evenodd"/>'
                f'<path d="{monkey_tile_d}" fill="{col}"/>'
                f'<path d="{garment_shifted}" fill="{col}"/>'
                f'<path d="{one_shifted}" fill="{col}"/>'
                f'<path d="{tag_shifted}" fill="{col}"/>'
            ),
        )

    # --- Variant 9: Square Mark Tile ---
    MARK_S = 100.0
    mark_monkey_d = combine_monkey_at(
        monkey_hi_paths, bbox_hi, target_cx=50.5, target_cy=50.0, target_w=MARK_S * 0.68
    )
    write_svg(
        OUT_DIR / "garment-one-mark.svg",
        MARK_S,
        MARK_S,
        "Garment One Mark",
        f'<rect width="100" height="100" rx="20" fill="{COLOR_INK}"/><path d="{mark_monkey_d}" fill="{COLOR_GOLD}"/>',
    )

    # --- Variant 10, 11, 12: Monkey Only ---
    M_W, M_H = 100.0, 96.0
    monkey_only_d = combine_monkey_at(
        monkey_hi_paths, bbox_hi, target_cx=M_W / 2.0, target_cy=M_H / 2.0, target_w=86.0
    )
    for fname, title_txt, col in [
        ("garment-one-monkey.svg", "Garment One Monkey Mark", COLOR_GOLD),
        ("garment-one-monkey-black.svg", "Garment One Monkey Mark (Black)", COLOR_INK),
        ("garment-one-monkey-white.svg", "Garment One Monkey Mark (White)", COLOR_WHITE),
    ]:
        write_svg(
            OUT_DIR / fname,
            M_W,
            M_H,
            title_txt,
            f'<path d="{monkey_only_d}" fill="{col}"/>',
        )

    # --- Variant 13: Small-Size Optimised Favicon SVG ---
    sm_monkey_d = combine_monkey_at(
        monkey_sm_paths, bbox_sm, target_cx=50.5, target_cy=50.0, target_w=MARK_S * 0.72
    )
    favicon_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">'
        "<title>Garment One</title>"
        "<style>"
        f".tile{{fill:{COLOR_INK}}}"
        f"@media(prefers-color-scheme:dark){{.tile{{fill:{COLOR_INK_SOFT};stroke:{COLOR_GOLD};stroke-opacity:.45;stroke-width:3}}}}"
        "</style>"
        '<rect class="tile" x="1.5" y="1.5" width="97" height="97" rx="20"/>'
        f'<path d="{sm_monkey_d}" fill="{COLOR_GOLD}"/>'
        "</svg>"
    )
    (OUT_DIR / "favicon.svg").write_text(favicon_svg, encoding="utf-8")

    # =========================================================================
    # Raster Exports (§5) — generated deterministically from SVGs via resvg
    # =========================================================================
    primary_svg_txt = (OUT_DIR / "garment-one-logo.svg").read_text(encoding="utf-8")
    reversed_svg_txt = (OUT_DIR / "garment-one-logo-reversed.svg").read_text(encoding="utf-8")
    mark_svg_txt = (OUT_DIR / "garment-one-mark.svg").read_text(encoding="utf-8")

    for w in (480, 960):
        render_svg_png(primary_svg_txt, width=w).save(OUT_DIR / f"garment-one-logo-{w}.png")
        render_svg_png(reversed_svg_txt, width=w).save(OUT_DIR / f"garment-one-logo-reversed-{w}.png")
    render_svg_png(primary_svg_txt, width=960).save(OUT_DIR / "garment-one-logo.png")
    render_svg_png(reversed_svg_txt, width=960).save(OUT_DIR / "garment-one-logo-reversed.png")

    for s in (512, 1024):
        render_svg_png(mark_svg_txt, width=s, height=s).save(OUT_DIR / f"garment-one-mark-{s}.png")
    render_svg_png(mark_svg_txt, width=1024, height=1024).save(OUT_DIR / "garment-one-mark.png")

    sm_monkey_only_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">'
        f'<rect width="100" height="100" fill="{COLOR_INK}"/>'
        f'<path d="{sm_monkey_d}" fill="{COLOR_GOLD}"/>'
        "</svg>"
    )
    favicon_pngs = [render_svg_png(favicon_svg, width=sz, height=sz) for sz in (16, 32, 48)]
    save_ico_from_pngs(favicon_pngs, OUT_DIR / "favicon.ico")

    for sz, fname in [(180, "apple-touch-icon.png"), (192, "icon-192.png"), (512, "icon-512.png")]:
        src_svg = sm_monkey_only_svg if sz <= 192 else (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">'
            f'<rect width="100" height="100" fill="{COLOR_INK}"/>'
            f'<path d="{mark_monkey_d}" fill="{COLOR_GOLD}"/></svg>'
        )
        render_svg_png(src_svg, width=sz, height=sz).convert("RGB").save(OUT_DIR / fname)

    maskable_monkey_d = combine_monkey_at(
        monkey_hi_paths, bbox_hi, target_cx=50.5, target_cy=50.0, target_w=56.0
    )
    maskable_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">'
        f'<rect width="100" height="100" fill="{COLOR_INK}"/>'
        f'<path d="{maskable_monkey_d}" fill="{COLOR_GOLD}"/></svg>'
    )
    render_svg_png(maskable_svg, width=512, height=512).convert("RGB").save(OUT_DIR / "icon-maskable-512.png")

    og_canvas = Image.new("RGB", (1200, 630), COLOR_INK)
    og_lockup = render_svg_png(reversed_svg_txt, width=820)
    ox = (1200 - og_lockup.width) // 2
    oy = (630 - og_lockup.height) // 2
    og_canvas.paste(og_lockup, (ox, oy), og_lockup)
    og_canvas.save(OUT_DIR / "og-image.png")

    print("Generated brand assets in:", OUT_DIR)
    for p in sorted(OUT_DIR.glob("*.svg")):
        print(f"  {p.name:40s} {p.stat().st_size:6d} bytes")


if __name__ == "__main__":
    build_all()
