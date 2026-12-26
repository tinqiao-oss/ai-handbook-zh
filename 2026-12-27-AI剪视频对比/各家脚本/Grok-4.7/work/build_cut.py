# -*- coding: utf-8 -*-
"""Cut kept talking-head segments and build a continuous voice track."""
import json
import subprocess
from pathlib import Path

# Source times chosen after listening-equivalent energy scan + re-transcription.
CUTS = [
    {"id": "A", "start": 9.10, "end": 15.40, "note": "开场第3遍 + 服务器"},
    {"id": "B", "start": 110.02, "end": 111.72, "note": "补录：72颗GPU 第1遍正确"},
    {"id": "C", "start": 114.56, "end": 116.90, "note": "补录：体积三分之一，保住‘体’的起音"},
    {"id": "D", "start": 32.15, "end": 52.45, "note": "为什么上天第6遍 + 太阳能 + 散热"},
    {"id": "E", "start": 64.28, "end": 94.08, "note": "宇宙射线到结尾第1遍，保住‘它还’的起音"},
]

FPS = 30
# Tighter crop from 3840x2160: keep face and shoulders, drop the laptop
# whose wallpaper changes between takes and makes jump cuts obvious.
CROP = "crop=1320:1380:1480:300"


def run(cmd):
    print(">", " ".join(cmd))
    subprocess.run(cmd, check=True)


def main():
    Path("work/cuts").mkdir(parents=True, exist_ok=True)
    parts = []
    timeline = []
    t = 0.0
    for c in CUTS:
        dur = c["end"] - c["start"]
        vpath = f"work/cuts/{c['id']}.mp4"
        apath = f"work/cuts/{c['id']}.wav"
        run([
            "ffmpeg", "-y",
            "-ss", f"{c['start']:.3f}",
            "-to", f"{c['end']:.3f}",
            "-i", "raw.mp4",
            "-vf", f"{CROP},scale=660:690:flags=lanczos,setsar=1,fps={FPS}",
            "-an",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
            "-pix_fmt", "yuv420p",
            vpath,
        ])
        run([
            "ffmpeg", "-y",
            "-ss", f"{c['start']:.3f}",
            "-to", f"{c['end']:.3f}",
            "-i", "raw.mp4",
            "-vn", "-ac", "2", "-ar", "48000",
            "-af", "afade=t=in:st=0:d=0.02,afade=t=out:st={:.3f}:d=0.03".format(max(0.05, dur - 0.03)),
            apath,
        ])
        timeline.append({
            **c,
            "out_start": t,
            "out_end": t + dur,
            "duration": dur,
        })
        t += dur
        parts.append(c["id"])

    # concat video
    lst = Path("work/cuts/vlist.txt")
    lst.write_text("".join(f"file '{i}.mp4'\n" for i in parts), encoding="utf-8")
    run([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0",
        "-i", str(lst), "-c", "copy", "work/talk.mp4",
    ])

    # concat audio with short acrossfade via concat demuxer (already faded)
    alst = Path("work/cuts/alist.txt")
    alst.write_text("".join(f"file '{i}.wav'\n" for i in parts), encoding="utf-8")
    run([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0",
        "-i", str(alst), "-c", "copy", "work/voice_raw.wav",
    ])

    Path("work/timeline.json").write_text(
        json.dumps({"cuts": timeline, "duration": t, "fps": FPS}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print("TOTAL", t)


if __name__ == "__main__":
    main()
