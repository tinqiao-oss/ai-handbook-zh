# -*- coding: utf-8 -*-
"""Build the locked edit timeline (clips, captions, scene beats) used by audio + renderer."""
import json, os

FPS = 30
DURATION = 66.60

clips = [
    # name, raw in, raw out, final in
    dict(name="open",   srcStart=9.10,   srcEnd=15.42,  dstStart=2.40),
    dict(name="gpu",    srcStart=110.00, srcEnd=111.82, dstStart=8.88),
    dict(name="size",   srcStart=114.56, srcEnd=116.86, dstStart=10.92),
    dict(name="energy", srcStart=32.23,  srcEnd=52.23,  dstStart=13.64),
    dict(name="cosmic", srcStart=64.72,  srcEnd=94.03,  dstStart=34.20),
]
for c in clips:
    c["dur"] = round(c["srcEnd"] - c["srcStart"], 3)
    c["dstEnd"] = round(c["dstStart"] + c["dur"], 3)

beats = {
    "hook":        [0.00, 2.40],
    "s1_open":     [2.40, 8.70],
    "s2_gpu":      [8.70, 10.78],
    "s2_size":     [10.78, 13.35],
    "s3_energy":   [13.35, 16.30],
    "s3_orbit":    [16.30, 19.62],
    "s3_solar":    [19.62, 23.82],
    "s3_heat":     [23.82, 26.44],
    "s3_vacuum":   [26.44, 30.28],
    "s3_radiator": [30.28, 33.76],
    "s4_cosmic":   [33.76, 41.20],
    "s4_recover":  [41.20, 45.02],
    "s4_timeline": [45.02, 49.88],
    "s4_const":    [49.88, 58.72],
    "s4_future":   [58.72, 66.60],
}

def cap(start, end, parts, theme="lime"):
    if isinstance(parts, str):
        parts = [{"t": parts}]
    return dict(start=start, end=end, theme=theme, parts=parts)

captions = [
    cap(2.51, 3.74, [{"t": "英伟达和 "}, {"t": "SpaceX", "hl": 1, "c": "#6FE7FF"}]),
    cap(3.74, 5.50, [{"t": "要一起把 "}, {"t": "AI 机房", "hl": 1}, {"t": "送上"}, {"t": "太空", "hl": 1, "c": "#6FE7FF"}]),
    cap(5.76, 7.14, "两家一起设计了一台"),
    cap(7.14, 8.68, [{"t": "能上天的 "}, {"t": "AI 服务器", "hl": 1}]),
    cap(9.00, 10.66, [{"t": "里面装着 "}, {"t": "72 颗 GPU", "hl": 1}]),
    cap(10.96, 13.22, [{"t": "体积只有地面版的"}, {"t": "三分之一", "hl": 1}]),
    cap(13.69, 14.60, [{"t": "为什么要"}, {"t": "上天", "hl": 1}, {"t": "？"}]),
    cap(14.72, 16.24, [{"t": "因为 AI "}, {"t": "太费电", "hl": 1, "c": "#FFB44A"}, {"t": "了"}]),
    cap(16.41, 17.62, [{"t": "在"}, {"t": "合适", "hl": 1}, {"t": "的轨道上"}]),
    cap(17.67, 19.64, [{"t": "太阳几乎"}, {"t": "全天", "hl": 1}, {"t": "都照得到"}]),
    cap(19.79, 21.18, [{"t": "同样的一块"}, {"t": "太阳能板", "hl": 1}]),
    cap(21.25, 23.78, [{"t": "发电量最高能到地面的 "}, {"t": "8 倍", "hl": 1}]),
    cap(23.97, 24.82, [{"t": "太空那么"}, {"t": "冷", "hl": 1, "c": "#7EE7FF"}], "cold"),
    cap(24.92, 26.48, [{"t": "它最怕的居然是"}, {"t": "热", "hl": 1, "c": "#FF7A3D"}], "heat"),
    cap(26.57, 27.90, [{"t": "因为太空里"}, {"t": "没有空气", "hl": 1, "c": "#7EE7FF"}]),
    cap(28.05, 30.26, [{"t": "风扇转得再快也"}, {"t": "没有用", "hl": 1}]),
    cap(30.37, 32.26, [{"t": "热量只能靠大块的"}, {"t": "散热板", "hl": 1}]),
    cap(32.33, 33.72, [{"t": "一点一点地"}, {"t": "辐射", "hl": 1, "c": "#FFB44A"}, {"t": "出去"}]),
    cap(34.33, 35.56, [{"t": "它还怕"}, {"t": "宇宙射线", "hl": 1, "c": "#B39CFF"}]),
    cap(35.66, 37.28, [{"t": "一颗"}, {"t": "高能粒子", "hl": 1, "c": "#B39CFF"}, {"t": "打进芯片"}]),
    cap(37.32, 39.22, [{"t": "就有可能把 "}, {"t": "0", "hl": 1}, {"t": " 变成 "}, {"t": "1", "hl": 1, "c": "#FF6B5A"}]),
    cap(39.36, 41.14, [{"t": "算出来的结果也就"}, {"t": "错了", "hl": 1, "c": "#FF6B5A"}]),
    cap(41.30, 42.42, "所以它必须要能"),
    cap(42.42, 43.84, [{"t": "发现自己的"}, {"t": "错误", "hl": 1, "c": "#FF6B5A"}]),
    cap(43.84, 45.04, [{"t": "然后"}, {"t": "自己恢复", "hl": 1, "c": "#C8FF4D"}]),
    cap(45.12, 46.28, "按照马斯克的说法"),
    cap(46.44, 48.56, [{"t": "它最早 "}, {"t": "2027", "hl": 1}, {"t": " 年发射"}]),
    cap(48.74, 49.88, [{"t": "我国当然也在"}, {"t": "做", "hl": 1}]),
    cap(50.00, 52.04, [{"t": "之江实验室的"}, {"t": "三体计算星座", "hl": 1, "c": "#6FE7FF"}]),
    cap(52.04, 53.16, [{"t": "2025 年 5 月", "hl": 1}]),
    cap(53.18, 55.50, [{"t": "就已经把 "}, {"t": "12 颗", "hl": 1}, {"t": "计算卫星送上了天"}]),
    cap(55.62, 56.62, "已经在轨道上"),
    cap(56.76, 58.74, [{"t": "跑起了 "}, {"t": "10 个", "hl": 1}, {"t": " AI 模型和应用"}]),
    cap(58.88, 59.62, "再过几年"),
    cap(59.72, 60.86, [{"t": "你问 "}, {"t": "AI", "hl": 1, "c": "#6FE7FF"}, {"t": " 的一句话"}]),
    cap(60.96, 62.22, "就有可能是头顶上的"),
    cap(62.36, 63.54, [{"t": "一颗"}, {"t": "卫星", "hl": 1, "c": "#6FE7FF"}, {"t": "在回答"}]),
]
for i, c in enumerate(captions):
    c["id"] = i + 1

tl = dict(fps=FPS, width=1080, height=1920, duration=DURATION, totalFrames=int(round(DURATION * FPS)),
          clips=clips, beats=beats, captions=captions)
os.makedirs("work", exist_ok=True)
with open("work/timeline.json", "w", encoding="utf-8") as f:
    json.dump(tl, f, ensure_ascii=False, indent=2)
print(json.dumps({k: v for k, v in tl.items() if k != "captions"}, ensure_ascii=False, indent=1))
print("captions:", len(captions))
# sanity checks
for c in clips:
    print(c)
last_end = 0
for c in captions:
    assert c["start"] >= last_end - 0.02, (c, last_end)
    assert c["end"] > c["start"] + 0.3
    last_end = c["end"]
print("OK")
