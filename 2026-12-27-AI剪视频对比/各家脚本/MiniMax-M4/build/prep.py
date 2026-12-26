import json, os, math
from PIL import Image, ImageEnhance
Image.MAX_IMAGE_PIXELS = None

os.makedirs("build/page/img", exist_ok=True)
FPS = 30
SRC_FPS = 30000 / 1001

# ---------- images ----------
def vcrop(nid, out, xfrac=0.5, size=(1296, 2304), darken=1.0, sat=1.0):
    im = Image.open(f"assets/img/{nid}.jpg").convert("RGB")
    w, h = im.size
    cw = int(h * 9 / 16)
    x0 = int((w - cw) * xfrac)
    im = im.crop((x0, 0, x0 + cw, h)).resize(size, Image.LANCZOS)
    if darken != 1.0:
        im = ImageEnhance.Brightness(im).enhance(darken)
    if sat != 1.0:
        im = ImageEnhance.Color(im).enhance(sat)
    im.save(out, quality=90)
    print("img", out, im.size)

vcrop("iss061e123824", "build/page/img/bg_hook.jpg", 0.5)
vcrop("iss059e027932", "build/page/img/bg_solar.jpg", 0.5)
vcrop("iss028e007274", "build/page/img/bg_heat.jpg", 0.5, darken=0.62)
vcrop("iss066e029018", "build/page/img/bg_cosmic.jpg", 0.5)
vcrop("iss070e062746", "build/page/img/bg_china.jpg", 0.5)
vcrop("iss072e159172", "build/page/img/bg_end.jpg", 0.5)

im = Image.open("assets/img/PIA26681.jpg").convert("RGB")
cx, cy, r = 2065, 1852, 1732
hs = int(r * 1.09)
box = (max(0, cx - hs), max(0, cy - hs), min(4096, cx + hs), min(4096, cy + hs))
im.crop(box).resize((1200, 1200), Image.LANCZOS).save("build/page/img/sun.jpg", quality=92)
print("img sun", box)

im = Image.open("assets/img/GSFC_20171208_Archive_e001788.jpg").convert("RGB")
cx, cy, r = 5750, 5390, 4910
hs = int(r * 1.05)
box = (cx - hs, cy - hs, cx + hs, cy + hs)
im.crop(box).resize((1400, 1400), Image.LANCZOS).save("build/page/img/earth.jpg", quality=92)
print("img earth", box)

# ---------- timeline ----------
pieces_src = [
    ("P1", 8.98, 15.50),
    ("P2", 109.44, 111.435),
    ("P3", 114.43, 117.00),
    ("P4", 25.10, 28.45),
    ("P5", 34.86, 52.52),
    ("P6", 63.68, 91.36),
    ("P7", 97.30, 100.62),
]
TAIL_FRAMES = 20
pieces = []
f0 = 0
for pid, a, b in pieces_src:
    n = int(round((b - a) * FPS))
    pieces.append({"id": pid, "src_in": a, "src_out": a + n / FPS, "f0": f0, "n": n, "t0": f0 / FPS})
    f0 += n
total_frames = f0 + TAIL_FRAMES

def out_t(pid, src_t):
    for p in pieces:
        if p["id"] == pid:
            return p["t0"] + (src_t - p["src_in"])
    raise KeyError(pid)

# anchors: (piece, src_time, name)
anchors_src = [
    ("P1", 9.22, "s1"), ("P1", 10.22, "s1_yao"), ("P1", 11.00, "s1_ai"), ("P1", 11.48, "s1_song"), ("P1", 12.20, "s1_end"),
    ("P1", 12.47, "s2"), ("P1", 13.01, "s2_sheji"), ("P1", 13.83, "s2_shangtian"), ("P1", 14.53, "s2_server"), ("P1", 15.40, "s2_end"),
    ("P2", 109.56, "s3a"), ("P2", 110.59, "s3a_72"), ("P2", 111.25, "s3a_gpu"), ("P2", 111.42, "s3a_end"),
    ("P3", 114.46, "s3b"), ("P3", 115.30, "s3b_zhiyou"), ("P3", 116.18, "s3b_13"), ("P3", 116.86, "s3b_end"),
    ("P4", 25.27, "s4"), ("P4", 25.99, "s4_ne"), ("P4", 26.25, "s4_yinwei"), ("P4", 26.45, "s4_ai"), ("P4", 27.17, "s4_feidian"), ("P4", 28.32, "s4_end"),
    ("P5", 34.98, "s5"), ("P5", 36.25, "s5_taiyang"), ("P5", 37.99, "s5_end1"), ("P5", 38.03, "s5_tongyang"), ("P5", 39.79, "s5_fadian"), ("P5", 41.65, "s5_8"), ("P5", 42.10, "s5_end"),
    ("P5", 42.56, "s6"), ("P5", 43.28, "s6_pa"), ("P5", 44.38, "s6_re"), ("P5", 44.79, "s6_end1"), ("P5", 45.17, "s6_meiyou"), ("P5", 45.77, "s6_kongqi"), ("P5", 46.33, "s6_fengshan"), ("P5", 47.41, "s6_zaikuai"), ("P5", 48.74, "s6_end2"),
    ("P5", 48.95, "s6_reliang"), ("P5", 50.21, "s6_sanreban"), ("P5", 50.61, "s6_yidian"), ("P5", 51.67, "s6_fushe"), ("P5", 52.40, "s6_end"),
    ("P6", 63.76, "s7_pre"), ("P6", 64.10, "s7"), ("P6", 65.18, "s7_ray"), ("P6", 65.88, "s7_yike"), ("P6", 67.08, "s7_dajin"), ("P6", 67.62, "s7_jiu"), ("P6", 68.36, "s7_ba"), ("P6", 68.62, "s7_0"), ("P6", 69.26, "s7_1"), ("P6", 69.56, "s7_suan"), ("P6", 71.08, "s7_cuo"), ("P6", 71.48, "s7_end1"),
    ("P6", 71.78, "s7_suoyi"), ("P6", 72.94, "s7_faxian"), ("P6", 73.76, "s7_cuowu"), ("P6", 74.14, "s7_ranhou"), ("P6", 74.66, "s7_huifu"), ("P6", 75.27, "s7_end"),
    ("P6", 75.66, "s8"), ("P6", 75.85, "s8_musk"), ("P6", 76.69, "s8_ta"), ("P6", 77.59, "s8_2027"), ("P6", 78.47, "s8_fashe"), ("P6", 78.96, "s8_end"),
    ("P6", 79.27, "s9"), ("P6", 80.24, "s9_zhijiang"), ("P6", 81.26, "s9_santi"), ("P6", 82.26, "s9_date"), ("P6", 84.08, "s9_12"), ("P6", 85.16, "s9_song"), ("P6", 85.66, "s9_end1"),
    ("P6", 85.82, "s9_yijing"), ("P6", 86.90, "s9_pao"), ("P6", 87.68, "s9_10"), ("P6", 88.10, "s9_aimoxing"), ("P6", 89.10, "s9_end"),
    ("P6", 89.40, "s10a"), ("P6", 89.99, "s10a_niwen"), ("P6", 90.47, "s10a_ai"), ("P6", 91.30, "s10a_end"),
    ("P7", 97.42, "s10b"), ("P7", 97.86, "s10b_touding"), ("P7", 98.42, "s10b_weixing"), ("P7", 98.76, "s10b_huida"), ("P7", 99.38, "s10b_end"),
]
A = {name: round(out_t(pid, t), 4) for pid, t, name in anchors_src}

cues_src = [
    ("P1", 9.22, 11.00, "英伟达和 {SpaceX} 要一起把"),
    ("P1", 11.00, 12.24, "{AI 机房}送上太空"),
    ("P1", 12.47, 13.83, "两家一起设计了一台"),
    ("P1", 13.83, 15.46, "能上天的 {AI 服务器}"),
    ("P2", 109.56, 111.44, "里面装着 {72 颗 GPU}"),
    ("P3", 114.46, 116.92, "体积只有地面版的{三分之一}"),
    ("P4", 25.27, 26.21, "为什么要上天？"),
    ("P4", 26.25, 28.36, "因为 {AI 太费电}了"),
    ("P5", 34.98, 36.06, "在合适的轨道上"),
    ("P5", 36.25, 38.00, "太阳几乎全天都照得到"),
    ("P5", 38.03, 39.63, "同样的一块太阳能板"),
    ("P5", 39.79, 42.16, "发电量最高能到地面的 {8 倍}"),
    ("P5", 42.56, 43.30, "太空那么冷"),
    ("P5", 43.30, 44.86, "它最怕的居然是{热}"),
    ("P5", 45.17, 46.30, "因为太空里面{没有空气}"),
    ("P5", 46.33, 48.79, "风扇你转得再快也没有用"),
    ("P5", 48.95, 50.62, "热量只能靠大块的{散热板}"),
    ("P5", 50.62, 52.46, "一点一点地辐射出去"),
    ("P6", 64.10, 65.84, "它还怕{宇宙射线}"),
    ("P6", 65.88, 67.62, "一颗高能粒子打进芯片"),
    ("P6", 67.62, 69.49, "就有可能把 {0 变成 1}"),
    ("P6", 69.56, 71.53, "算出来的结果也就错了"),
    ("P6", 71.78, 72.88, "所以它必须要能"),
    ("P6", 72.90, 74.08, "发现自己的错误"),
    ("P6", 74.14, 75.33, "然后自己恢复"),
    ("P6", 75.66, 76.65, "按照马斯克的说法"),
    ("P6", 76.69, 79.01, "它最早是 {2027 年}发射"),
    ("P6", 79.27, 80.18, "我国当然也在做"),
    ("P6", 80.24, 82.22, "之江实验室的三体计算星座"),
    ("P6", 82.26, 83.50, "{2025 年 5 月}"),
    ("P6", 83.50, 85.08, "就已经把 {12 颗}计算卫星"),
    ("P6", 85.10, 85.71, "送上了天"),
    ("P6", 85.82, 86.90, "已经在轨道上"),
    ("P6", 86.90, 89.15, "跑起了 {10 个} AI 模型和应用"),
    ("P6", 89.40, 89.97, "再过几年"),
    ("P6", 89.99, 91.34, "你问 AI 的一句话"),
    ("P7", 97.42, 98.76, "就有可能是头顶上的{卫星}"),
    ("P7", 98.76, 99.50, "在回答"),
]
cues = []
for pid, a, b, text in cues_src:
    cues.append({"t0": round(out_t(pid, a), 4), "t1": round(out_t(pid, b), 4), "text": text})
cues[0]["t0"] = 0.08
# make sure no overlap and minimum gap
for i in range(len(cues) - 1):
    if cues[i]["t1"] > cues[i + 1]["t0"] - 0.02:
        cues[i]["t1"] = round(cues[i + 1]["t0"] - 0.02, 4)

TL = {"fps": FPS, "src_fps": SRC_FPS, "w": 1080, "h": 1920, "pieces": pieces, "total_frames": total_frames, "duration": total_frames / FPS, "a": A, "cues": cues}
with open("build/page/data.js", "w", encoding="utf-8") as f:
    f.write("window.TL = " + json.dumps(TL, ensure_ascii=False, indent=1) + ";\n")
json.dump(TL, open("build/timeline.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("pieces:")
for p in pieces:
    print(f"  {p['id']}  src {p['src_in']:.3f}-{p['src_out']:.3f}  out {p['t0']:.3f}-{(p['f0'] + p['n']) / FPS:.3f}  frames {p['n']}")
print("total frames", total_frames, "duration", total_frames / FPS)
print("anchors:", json.dumps(A, ensure_ascii=False))
