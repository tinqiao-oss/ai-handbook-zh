# -*- coding: utf-8 -*-
"""Vertical tech-explainer compositor for the talking-head cut."""
from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
W, H = 1080, 1920
FPS = 30
DURATION = 60.44
NFRAMES = 1814  # covers 60.44s at 30 fps

CARD_W, CARD_H = 620, 648
CARD_X = (W - CARD_W) // 2
CARD_Y = 868
SUB_Y = 1548

NAVY = (7, 16, 32)
CYAN = (78, 220, 255)
GOLD = (242, 196, 110)
WHITE = (244, 248, 252)
MUTED = (168, 188, 208)
RED = (255, 112, 112)
GREEN = (92, 230, 176)

FONT_REG = str(ROOT / "assets/fonts/NotoSansSC-Regular.otf")
FONT_MED = str(ROOT / "assets/fonts/NotoSansSC-Medium.otf")
FONT_BOLD = str(ROOT / "assets/fonts/NotoSansSC-Bold.otf")
FONT_BLACK = str(ROOT / "assets/fonts/NotoSansSC-Black.otf")

SCENES = [
    (0.00, 2.92, "hook"),
    (2.92, 6.14, "server"),
    (6.14, 7.92, "gpu"),
    (7.92, 10.18, "size"),
    (10.18, 12.80, "why"),
    (12.80, 20.16, "solar"),
    (20.16, 30.38, "heat"),
    (30.38, 41.50, "rad"),
    (41.50, 45.22, "year"),
    (45.22, 55.38, "china"),
    (55.38, 60.44, "close"),
]


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def ease_in_out(x):
    x = clamp(x)
    return 3 * x * x - 2 * x * x * x


def lerp(a, b, t):
    return a + (b - a) * t


def font(path, size):
    return ImageFont.truetype(path, size)


class Fonts:
    def __init__(self):
        self.kicker = font(FONT_MED, 26)
        self.label = font(FONT_MED, 30)
        self.body = font(FONT_REG, 32)
        self.title = font(FONT_BOLD, 64)
        self.hero = font(FONT_BLACK, 92)
        self.num = font(FONT_BLACK, 120)
        self.sub = font(FONT_BOLD, 44)
        self.small = font(FONT_REG, 24)
        self.chip = font(FONT_MED, 28)


def text_size(draw, text, fnt):
    box = draw.textbbox((0, 0), text, font=fnt)
    return box[2] - box[0], box[3] - box[1]


def draw_text(draw, xy, text, fnt, fill, anchor="mm", stroke=0, stroke_fill=(0, 0, 0)):
    draw.text(xy, text, font=fnt, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=stroke_fill)


def rounded_mask(size, radius):
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return m


def circle_crop(im, size):
    im = im.convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((1, 1, size - 2, size - 2), fill=255)
    im.putalpha(mask)
    return im


def key_black(im, thresh=18):
    arr = np.array(im.convert("RGBA"))
    lum = arr[:, :, :3].max(axis=2)
    arr[:, :, 3] = np.where(lum < thresh, 0, arr[:, :, 3])
    return Image.fromarray(arr)


def paste(base, overlay, xy, alpha=1.0):
    if alpha <= 0:
        return
    ov = overlay
    if alpha < 0.999:
        ov = overlay.copy()
        a = ov.split()[-1].point(lambda p: int(p * alpha))
        ov.putalpha(a)
    base.alpha_composite(ov, (int(xy[0]), int(xy[1])))


def panel(draw, box, radius=28, fill=(8, 20, 38, 200), outline=(78, 220, 255, 90)):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=2)


class Assets:
    def __init__(self):
        self.fonts = Fonts()
        earth = Image.open(ROOT / "assets/img/earth_bm_1400.jpg").convert("RGB")
        self.earth = circle_crop(earth, 280)
        self.earth_sm = circle_crop(earth, 168)
        sun = Image.open(ROOT / "assets/img/sun_1200.jpg").convert("RGB")
        sun = key_black(sun.resize((260, 248), Image.Resampling.LANCZOS), 22)
        self.sun = sun
        solar = Image.open(ROOT / "assets/img/solar_arr_900.jpg").convert("RGB")
        # Keep the gold arrays and a strip of Earth; drop most of the station underside.
        solar = solar.crop((250, 500, 700, 1280)).resize((200, 286), Image.Resampling.LANCZOS)
        self.solar = solar.convert("RGBA")
        self.solar.putalpha(rounded_mask(self.solar.size, 22))
        iss = Image.open(ROOT / "assets/img/iss_1400.jpg").convert("RGB")
        iss = iss.resize((420, 268), Image.Resampling.LANCZOS).convert("RGBA")
        iss.putalpha(rounded_mask(iss.size, 20))
        self.iss = iss
        self.card_mask = rounded_mask((CARD_W, CARD_H), 32)
        self.subs = json.loads((ROOT / "work/subs.json").read_text(encoding="utf-8"))


def scene_at(t):
    for a, b, name in SCENES:
        if a <= t < b or (name == "close" and t >= a):
            return a, b, name
    return SCENES[-1]


def local_u(t, a, b):
    return clamp((t - a) / max(0.001, b - a))


def fade_scene(t, a, b, fade=0.22):
    # Hold each scene at full opacity. Fading both sides of a cut left a blank
    # upper frame while the speaker was still talking.
    return 1.0


def draw_kicker(draw, text, y=108, alpha=255):
    draw_text(draw, (W // 2, y), text, Fonts().kicker, (*CYAN, alpha), anchor="mm")


def scene_hook(img, t, assets, alpha):
    a, b, _ = 0.00, 2.92, "hook"
    u = ease_out((t - a) / 0.55)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # orbit
    cx, cy, rx, ry = 540, 390, 250, 92
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=(*CYAN, int(140 * alpha)), width=2)
    ang = t * 1.15
    sx = cx + math.cos(ang) * rx
    sy = cy + math.sin(ang) * ry
    paste(layer, assets.earth, (cx - 140, cy - 140), alpha)
    # satellite
    d.rounded_rectangle((sx - 16, sy - 8, sx + 16, sy + 8), 3, fill=(*GOLD, int(255 * alpha)))
    d.rectangle((sx - 34, sy - 3, sx - 18, sy + 3), fill=(*CYAN, int(230 * alpha)))
    d.rectangle((sx + 18, sy - 3, sx + 34, sy + 3), fill=(*CYAN, int(230 * alpha)))
    title_y = 620 - int((1 - u) * 24)
    draw_text(d, (W // 2, title_y), "AI 机房", assets.fonts.hero, (*WHITE, int(255 * alpha)))
    draw_text(d, (W // 2, title_y + 88), "送上太空", assets.fonts.title, (*CYAN, int(255 * alpha)))
    # chips
    chips = ["英伟达", "SpaceX"]
    total = 0
    widths = []
    for c in chips:
        tw, _ = text_size(d, c, assets.fonts.chip)
        widths.append(tw + 44)
        total += tw + 44
    total += 18
    x = (W - total) // 2
    y = 780
    for c, ww in zip(chips, widths):
        d.rounded_rectangle((x, y, x + ww, y + 52), 16, fill=(10, 28, 48, int(210 * alpha)), outline=(*CYAN, int(160 * alpha)), width=2)
        draw_text(d, (x + ww / 2, y + 26), c, assets.fonts.chip, (*WHITE, int(255 * alpha)))
        x += ww + 18
    img.alpha_composite(layer)


def scene_server(img, t, assets, alpha):
    a = 2.92
    u = ease_out((t - a) / 0.45)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 128), "共同设计", assets.fonts.kicker, (*CYAN, int(255 * alpha)))
    draw_text(d, (W // 2, 188), "能上天的 AI 服务器", assets.fonts.title, (*WHITE, int(255 * alpha)))
    # rack
    rw, rh = 280, 430
    x0 = (W - rw) // 2
    y0 = 250 + int((1 - u) * 30)
    d.rounded_rectangle((x0, y0, x0 + rw, y0 + rh), 18, fill=(12, 28, 48, int(230 * alpha)), outline=(*CYAN, int(180 * alpha)), width=3)
    rows = 8
    for i in range(rows):
        yy = y0 + 28 + i * 48
        glow = 0.45 + 0.55 * (0.5 + 0.5 * math.sin(t * 4 + i))
        d.rounded_rectangle((x0 + 22, yy, x0 + rw - 22, yy + 34), 6, fill=(18, 46, 72, int(240 * alpha)))
        for k in range(6):
            lx = x0 + 40 + k * 36
            col = CYAN if (i + k + int(t * 6)) % 3 else GOLD
            d.ellipse((lx, yy + 11, lx + 12, yy + 23), fill=(*col, int(220 * glow * alpha)))
    draw_text(d, (W // 2, 730), "轨道数据中心", assets.fonts.label, (*MUTED, int(255 * alpha)))
    img.alpha_composite(layer)


def scene_gpu(img, t, assets, alpha):
    a = 6.14
    # Subtitle already says 72 at 6.14, so the grid lands immediately.
    u = 1.0
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 126), "算力核心", assets.fonts.kicker, (*CYAN, int(255 * alpha)))
    n_on = int(round(72 * ease_out(u)))
    cols, rows = 9, 8
    cell, gap = 46, 10
    grid_w = cols * cell + (cols - 1) * gap
    x0 = (W - grid_w) // 2
    y0 = 180
    for i in range(72):
        r, c = divmod(i, cols)
        x = x0 + c * (cell + gap)
        y = y0 + r * (cell + gap)
        on = i < n_on
        fill = (20, 70, 96, int(230 * alpha)) if on else (14, 28, 44, int(180 * alpha))
        outline = (*CYAN, int((220 if on else 70) * alpha))
        d.rounded_rectangle((x, y, x + cell, y + cell), 8, fill=fill, outline=outline, width=2)
        if on:
            d.rounded_rectangle((x + 12, y + 12, x + cell - 12, y + cell - 12), 4, fill=(*GOLD, int(200 * alpha)))
    draw_text(d, (W // 2, 680), f"{n_on}", assets.fonts.num, (*WHITE, int(255 * alpha)))
    draw_text(d, (W // 2, 770), "颗 GPU", assets.fonts.title, (*CYAN, int(255 * alpha)))
    img.alpha_composite(layer)


def scene_size(img, t, assets, alpha):
    a = 7.92
    # Show the one-third rack at full height as soon as the size line starts.
    u = 1.0
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 128), "体积对比", assets.fonts.kicker, (*CYAN, int(255 * alpha)))
    # ground rack, kept high enough that the caption clears the speaker card
    gx, gy, gw, gh = 210, 214, 200, 340
    d.rounded_rectangle((gx, gy, gx + gw, gy + gh), 16, fill=(16, 32, 52, int(220 * alpha)), outline=(*MUTED, int(160 * alpha)), width=2)
    for i in range(7):
        yy = gy + 18 + i * 44
        d.rectangle((gx + 18, yy, gx + gw - 18, yy + 26), fill=(40, 64, 88, int(220 * alpha)))
    draw_text(d, (gx + gw / 2, 590), "地面版", assets.fonts.label, (*MUTED, int(255 * alpha)))
    # space rack, one third height, grows in
    sh = int(gh / 3)
    sx, sw = 670, 200
    show_h = max(8, int(sh * u))
    top = gy + gh - show_h
    d.rounded_rectangle((sx, top, sx + sw, gy + gh), 16, fill=(12, 48, 70, int(230 * alpha)), outline=(*CYAN, int(200 * alpha)), width=3)
    if u > 0.55:
        for i in range(3):
            yy = gy + gh - sh + 14 + i * 32
            if yy + 20 < gy + gh - 8:
                d.rectangle((sx + 18, yy, sx + sw - 18, yy + 20), fill=(40, 110, 140, int(220 * alpha)))
    if u > 0.7:
        draw_text(d, (sx + sw / 2, 590), "太空版", assets.fonts.label, (*CYAN, int(255 * alpha)))
    if t >= 9.50:
        draw_text(d, (W // 2, 668), "只有三分之一", assets.fonts.title, (*GOLD, int(255 * alpha * ease_out((t - 9.50) / 0.25))))
    img.alpha_composite(layer)


def scene_why(img, t, assets, alpha):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 220), "为什么要上天？", assets.fonts.title, (*WHITE, int(255 * alpha)))
    # Hold the question until the spoken answer begins.
    if t >= 11.26:
        u = ease_out((t - 11.26) / 0.35)
        panel(d, (180, 320, 900, 700), 32, (8, 22, 40, int(210 * alpha * u)), (*GOLD, int(140 * alpha * u)))
        bolt = [(540, 370), (500, 470), (545, 470), (510, 580), (590, 455), (545, 455), (575, 370)]
        d.polygon(bolt, fill=(*GOLD, int(240 * alpha * u)))
        draw_text(d, (W // 2, 640), "因为 AI 太费电", assets.fonts.title, (*GOLD, int(255 * alpha * u)))
    img.alpha_composite(layer)


def scene_solar(img, t, assets, alpha):
    a = 12.80
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 118), "轨道上的电", assets.fonts.kicker, (*CYAN, int(255 * alpha)))
    # sun and earth
    paste(layer, assets.sun, (70, 150), alpha)
    paste(layer, assets.earth_sm, (760, 210), alpha)
    # sunlight rays
    for i in range(5):
        yy = 250 + i * 18
        x1 = 330
        x2 = 740
        prog = clamp((t - a - 0.2) / 1.2)
        d.line((x1, yy, x1 + (x2 - x1) * prog, yy), fill=(*GOLD, int(160 * alpha)), width=3)
    draw_text(d, (W // 2, 430), "合适轨道上，太阳几乎全天都在", assets.fonts.label, (*WHITE, int(255 * alpha)))
    if t >= 16.18:
        paste(layer, assets.solar, (72, 492), alpha * 0.95)
    # comparison starts with the spoken power line, not as stub bars
    if t >= 17.72:
        bx, by = 320, 530
        draw_text(d, (bx, by), "地面发电", assets.fonts.small, (*MUTED, int(255 * alpha)), anchor="lm")
        d.rounded_rectangle((bx, by + 22, bx + 78, by + 54), 8, fill=(*MUTED, int(220 * alpha)))
        draw_text(d, (bx, by + 86), "轨道发电", assets.fonts.small, (*GOLD, int(255 * alpha)), anchor="lm")
        space_w = int(78 * 8 * ease_out((t - 17.90) / 1.20))
        space_w = min(max(78, space_w), 560)
        d.rounded_rectangle((bx, by + 108, bx + space_w, by + 140), 8, fill=(*GOLD, int(235 * alpha)))
        if t >= 19.70:
            # Keep the label below the gold bar; a centered title sits on the bar.
            draw_text(d, (bx, by + 228), "最高 8 倍", assets.fonts.title, (*GOLD, int(255 * alpha)), anchor="lm")
    img.alpha_composite(layer)


def scene_heat(img, t, assets, alpha):
    a = 20.16
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 118), "太空很冷", assets.fonts.kicker, (*CYAN, int(255 * alpha)))
    draw_text(d, (W // 2, 178), "它最怕的是热", assets.fonts.title, (*GOLD, int(255 * alpha)))
    # fan: useful visual only after the "no air" line
    fx, fy, fr = 270, 390, 86
    spin = t * 3.2 if t < 24.20 else 0.35
    d.ellipse((fx - fr, fy - fr, fx + fr, fy + fr), outline=(*MUTED, int(180 * alpha)), width=3)
    for i in range(3):
        ang = spin + i * (2 * math.pi / 3)
        blade = []
        for da, rad in ((-0.42, 18), (-0.18, 64), (0.16, 70), (0.38, 28)):
            blade.append((fx + math.cos(ang + da) * rad, fy + math.sin(ang + da) * rad))
        d.polygon(blade, fill=(*MUTED, int(220 * alpha)))
    d.ellipse((fx - 12, fy - 12, fx + 12, fy + 12), fill=(*CYAN, int(230 * alpha)))
    if t >= 24.20:
        d.line((fx - 74, fy - 74, fx + 74, fy + 74), fill=(*RED, int(240 * alpha)), width=8)
        d.line((fx - 74, fy + 74, fx + 74, fy - 74), fill=(*RED, int(240 * alpha)), width=8)
        draw_text(d, (fx, fy + 128), "没有空气", assets.fonts.label, (*RED, int(255 * alpha)))
        draw_text(d, (fx, fy + 170), "风扇没用", assets.fonts.label, (*WHITE, int(255 * alpha)))
    else:
        draw_text(d, (fx, fy + 128), "地面靠风扇", assets.fonts.label, (*MUTED, int(255 * alpha)))
    # radiator appears with the radiator line
    if t >= 28.20:
        rx, ry = 560, 300
        for i in range(7):
            yy = ry + i * 28
            heat = 0.4 + 0.6 * (0.5 + 0.5 * math.sin(t * 3 + i))
            d.rounded_rectangle((rx, yy, rx + 300, yy + 16), 6, fill=(255, int(140 + 60 * heat), 70, int(220 * alpha)))
        for i in range(3):
            yy = ry + 210 + i * 16
            d.arc((rx + 70, yy, rx + 230, yy + 36), 200, 340, fill=(*GOLD, int(150 * alpha)), width=3)
        draw_text(d, (710, 560), "散热板辐射出去", assets.fonts.label, (*GOLD, int(255 * alpha)))
    else:
        draw_text(d, (760, 390), "热量出不去", assets.fonts.label, (*GOLD, int(255 * alpha)))
    img.alpha_composite(layer)


def scene_rad(img, t, assets, alpha):
    a = 30.38
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 120), "宇宙射线", assets.fonts.kicker, (*CYAN, int(255 * alpha)))
    # chip
    cx, cy = 540, 360
    d.rounded_rectangle((cx - 150, cy - 110, cx + 150, cy + 110), 18, fill=(14, 32, 52, int(230 * alpha)), outline=(*CYAN, int(180 * alpha)), width=3)
    for i in range(8):
        d.rectangle((cx - 168, cy - 80 + i * 22, cx - 150, cy - 68 + i * 22), fill=(*CYAN, int(180 * alpha)))
        d.rectangle((cx + 150, cy - 80 + i * 22, cx + 168, cy - 68 + i * 22), fill=(*CYAN, int(180 * alpha)))
    bit = "0"
    bit_col = GREEN
    if 35.20 <= t < 40.50:
        bit = "1"
        bit_col = RED
    elif t >= 40.50:
        bit = "0"
        bit_col = GREEN
    draw_text(d, (cx, cy), bit, assets.fonts.num, (*bit_col, int(255 * alpha)))
    # particle arrives as the spoken line says it hits the chip
    if 32.30 <= t <= 34.60:
        p = clamp((t - 32.30) / 1.5)
        px = lerp(160, cx - 20, p)
        py = lerp(220, cy - 10, p)
        d.ellipse((px - 8, py - 8, px + 8, py + 8), fill=(*GOLD, int(255 * alpha)))
        d.line((px - 40, py - 24, px, py), fill=(*GOLD, int(180 * alpha)), width=3)
    if t >= 35.78:
        msg = "结果算错" if t < 37.82 else ("发现错误" if t < 40.50 else "自己恢复")
        col = RED if t < 37.82 else GREEN
        draw_text(d, (W // 2, 540), msg, assets.fonts.title, (*col, int(255 * alpha)))
    if t >= 37.82:
        draw_text(d, (W // 2, 630), "必须能自己纠错", assets.fonts.label, (*WHITE, int(255 * alpha)))
    img.alpha_composite(layer)


def scene_year(img, t, assets, alpha):
    a = 41.50
    u = ease_out((t - a) / 0.6)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 180), "按照马斯克的说法", assets.fonts.label, (*MUTED, int(255 * alpha)))
    draw_text(d, (W // 2, 280), "最早发射", assets.fonts.title, (*WHITE, int(255 * alpha)))
    draw_text(d, (W // 2, 430), "2027", assets.fonts.num, (*GOLD, int(255 * alpha * u)))
    # timeline
    y = 620
    d.line((180, y, 900, y), fill=(*CYAN, int(160 * alpha)), width=3)
    d.ellipse((250, y - 10, 270, y + 10), fill=(*MUTED, int(255 * alpha)))
    d.ellipse((790, y - 14, 818, y + 14), fill=(*GOLD, int(255 * alpha)))
    draw_text(d, (260, y + 40), "现在", assets.fonts.small, (*MUTED, int(255 * alpha)))
    draw_text(d, (804, y + 40), "2027", assets.fonts.small, (*GOLD, int(255 * alpha)))
    img.alpha_composite(layer)


def scene_china(img, t, assets, alpha):
    a = 45.22
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 112), "我国也在做", assets.fonts.kicker, (*CYAN, int(255 * alpha)))
    draw_text(d, (W // 2, 168), "三体计算星座", assets.fonts.title, (*WHITE, int(255 * alpha)))
    paste(layer, assets.earth_sm, (456, 230), alpha)
    # 12 satellites
    n = 12
    shown = n if t >= a + 1.2 else int(clamp((t - a) / 1.2) * n)
    for i in range(n):
        ang = -math.pi / 2 + i * (2 * math.pi / n) + t * 0.25
        rr = 210
        x = 540 + math.cos(ang) * rr
        y = 314 + math.sin(ang) * rr * 0.62
        on = i < max(shown, 0)
        col = GOLD if on else (60, 80, 100)
        d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=(*col, int((240 if on else 90) * alpha)))
    if t >= 48.56:
        draw_text(d, (W // 2, 560), "2025 年 5 月 · 12 颗计算卫星", assets.fonts.label, (*GOLD, int(255 * alpha)))
    if t >= 52.16:
        # 10 model chips, all lit by the spoken "10 个"
        labels_on = int(clamp((t - 52.16) / 1.88) * 10)
        for i in range(10):
            x = 150 + (i % 5) * 160
            y = 620 + (i // 5) * 78
            on = i < labels_on
            d.rounded_rectangle((x, y, x + 140, y + 58), 12, fill=(12, 36, 58, int((220 if on else 120) * alpha)), outline=(*(CYAN if on else MUTED), int(180 * alpha)), width=2)
            draw_text(d, (x + 70, y + 29), f"模型 {i + 1}", assets.fonts.small, (*(WHITE if on else MUTED), int(255 * alpha)))
    img.alpha_composite(layer)


def scene_close(img, t, assets, alpha):
    a = 55.38
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 130), "再过几年", assets.fonts.kicker, (*CYAN, int(255 * alpha)))
    paste(layer, assets.earth, (400, 250), alpha)
    # question
    panel(d, (90, 560, 470, 680), 22, (8, 22, 40, int(220 * alpha)), (*CYAN, int(140 * alpha)))
    draw_text(d, (280, 620), "问 AI 的一句话", assets.fonts.label, (*WHITE, int(255 * alpha)))
    # satellite answer
    if t >= 57.52:
        u = ease_out((t - 57.52) / 0.35)
        panel(d, (610, 560, 990, 680), 22, (28, 24, 12, int(220 * alpha * u)), (*GOLD, int(160 * alpha * u)))
        draw_text(d, (800, 620), "卫星来回答", assets.fonts.label, (*GOLD, int(255 * alpha * u)))
        d.line((470, 620, 610, 620), fill=(*GOLD, int(180 * alpha * u)), width=3)
    img.alpha_composite(layer)


DRAW = {
    "hook": scene_hook,
    "server": scene_server,
    "gpu": scene_gpu,
    "size": scene_size,
    "why": scene_why,
    "solar": scene_solar,
    "heat": scene_heat,
    "rad": scene_rad,
    "year": scene_year,
    "china": scene_china,
    "close": scene_close,
}


def wrap_sub(text, fnt, draw, max_w=960):
    if text_size(draw, text, fnt)[0] <= max_w:
        return [text]
    # split near middle on punctuation or midpoint
    for sep in ["，", "、", " "]:
        if sep in text:
            i = text.find(sep)
            return [text[: i + (0 if sep == " " else 1)].strip(), text[i + 1 :].strip()]
    mid = len(text) // 2
    return [text[:mid], text[mid:]]


def draw_subtitle(img, t, assets):
    cue = None
    last = len(assets.subs) - 1
    for i, (a, b, text) in enumerate(assets.subs):
        if a <= t < b or (i == last and t >= a):
            cue = text
            break
    if not cue:
        return
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    lines = wrap_sub(cue, assets.fonts.sub, d)
    line_h = 58
    total_h = line_h * len(lines)
    y0 = SUB_Y
    # measure widest
    widths = [text_size(d, ln, assets.fonts.sub)[0] for ln in lines]
    box_w = min(1000, max(widths) + 56)
    box_h = total_h + 28
    x0 = (W - box_w) // 2
    d.rounded_rectangle((x0, y0, x0 + box_w, y0 + box_h), 18, fill=(4, 10, 20, 190))
    for i, ln in enumerate(lines):
        draw_text(
            d,
            (W // 2, y0 + 18 + i * line_h + 22),
            ln,
            assets.fonts.sub,
            WHITE,
            stroke=3,
            stroke_fill=(0, 0, 0),
        )
    img.alpha_composite(layer)


def draw_chrome(img, t, assets):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_text(d, (W // 2, 52), "太空算力", assets.fonts.kicker, (*CYAN, 230))
    # progress
    p = clamp(t / DURATION)
    d.rounded_rectangle((80, 78, 1000, 86), 4, fill=(255, 255, 255, 40))
    d.rounded_rectangle((80, 78, 80 + int(920 * p), 86), 4, fill=(*CYAN, 220))
    img.alpha_composite(layer)


def compose_frame(bg_bgr, talk_bgr, t, assets):
    bg = cv2.cvtColor(bg_bgr, cv2.COLOR_BGR2RGB)
    base = Image.fromarray(bg).convert("RGBA")
    # darken for readable graphics
    shade = Image.new("RGBA", (W, H), (4, 10, 22, 118))
    base.alpha_composite(shade)
    # top and bottom gradients
    grad = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for i in range(220):
        a = int(150 * (1 - i / 220))
        gd.line((0, i, W, i), fill=(3, 8, 18, a))
    for i in range(280):
        a = int(170 * (i / 280))
        y = H - 280 + i
        gd.line((0, y, W, y), fill=(3, 8, 18, a))
    base.alpha_composite(grad)

    a, b, name = scene_at(t)
    alpha = fade_scene(t, a, b)
    DRAW[name](base, t, assets, alpha)

    # speaker card
    talk = cv2.cvtColor(talk_bgr, cv2.COLOR_BGR2RGB)
    face = Image.fromarray(talk).resize((CARD_W, CARD_H), Image.Resampling.LANCZOS).convert("RGBA")
    face.putalpha(assets.card_mask)
    # shadow
    shadow = Image.new("RGBA", (CARD_W + 36, CARD_H + 36), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((8, 10, CARD_W + 20, CARD_H + 24), 36, fill=(0, 0, 0, 120))
    shadow = shadow.filter(ImageFilter.GaussianBlur(10))
    base.alpha_composite(shadow, (CARD_X - 14, CARD_Y - 8))
    base.alpha_composite(face, (CARD_X, CARD_Y))
    border = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(border)
    bd.rounded_rectangle((CARD_X, CARD_Y, CARD_X + CARD_W - 1, CARD_Y + CARD_H - 1), 32, outline=(*CYAN, 200), width=3)
    base.alpha_composite(border)

    draw_chrome(base, t, assets)
    draw_subtitle(base, t, assets)
    return cv2.cvtColor(np.array(base.convert("RGB")), cv2.COLOR_RGB2BGR)


def read_frame(cap, last):
    ok, frame = cap.read()
    if not ok:
        return last
    return frame


def main():
    preview = "--preview" in sys.argv
    assets = Assets()
    bg_cap = cv2.VideoCapture(str(ROOT / "work/bg_loop.mp4"))
    talk_cap = cv2.VideoCapture(str(ROOT / "work/talk.mp4"))
    if not bg_cap.isOpened() or not talk_cap.isOpened():
        raise SystemExit("cannot open source videos")

    if preview:
        times = [8.40, 9.40, 16.20, 18.80, 7.20]
        outdir = ROOT / "work/preview"
        outdir.mkdir(exist_ok=True)
        # sequential read
        bg_last = talk_last = None
        idx = 0
        want = {int(round(t * FPS)): t for t in times}
        max_i = max(want)
        while idx <= max_i:
            bg_last = read_frame(bg_cap, bg_last)
            talk_last = read_frame(talk_cap, talk_last)
            if idx in want:
                frame = compose_frame(bg_last, talk_last, want[idx], assets)
                path = outdir / f"p_{want[idx]:05.2f}.jpg"
                cv2.imwrite(str(path), frame, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
                print("preview", path.name)
            idx += 1
        return

    out_path = ROOT / "work/picture.mp4"
    cmd = [
        "ffmpeg", "-y",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS),
        "-i", "-",
        "-an",
        "-c:v", "h264_nvenc", "-preset", "p5", "-cq", "18",
        "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        str(out_path),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    bg_last = talk_last = None
    try:
        for i in range(NFRAMES):
            bg_last = read_frame(bg_cap, bg_last)
            talk_last = read_frame(talk_cap, talk_last)
            t = i / FPS
            frame = compose_frame(bg_last, talk_last, t, assets)
            proc.stdin.write(frame.tobytes())
            if i % 60 == 0:
                print(f"frame {i}/{NFRAMES}", flush=True)
    finally:
        proc.stdin.close()
        code = proc.wait()
    if code != 0:
        raise SystemExit(f"ffmpeg failed: {code}")
    print("wrote", out_path)


if __name__ == "__main__":
    main()
