import json
import os
import subprocess

os.makedirs("work/speaker_frames_wide", exist_ok=True)
tl = json.load(open("work/cut/clip_timeline.json", encoding="utf-8"))
FPS = tl["fps"]

filter_parts = []
concat_inputs = []
for i, c in enumerate(tl["clips"]):
    filter_parts.append(
        f"[0:v]trim=start={c['raw_start']:.4f}:end={c['raw_end']:.4f},setpts=PTS-STARTPTS,"
        f"fps={FPS},trim=end_frame={c['n_frames']},setpts=PTS-STARTPTS[v{i}]"
    )
    concat_inputs.append(f"[v{i}]")

# Crop 2880x1620 at x=520, y=220 from 3840x2160:
# Speaker center x=1940 -> relative center = (1940-520)/2880 = 49.3% (dead center!)
# Head y=480..1720 -> relative y = 16%..92% (full head, mouth, chin & shoulders cleanly inside 984x476!)
# Removes far-left messy power strip (x<520) and far-right bookshelf clutter (x>3400)!
fc = (
    ";".join(filter_parts)
    + ";"
    + "".join(concat_inputs)
    + f"concat=n={len(tl['clips'])}:v=1:a=0,"
    + "crop=2880:1620:520:220,scale=1280:720:flags=lanczos,"
    + "eq=contrast=1.05:brightness=0.01:saturation=1.04:gamma=1.02,"
    + "unsharp=3:3:0.35:3:3:0.0,"
    + "tpad=stop_mode=clone:stop_duration=0.1[vout]"
)

subprocess.run([
    "ffmpeg", "-y", "-i", "raw.mp4",
    "-filter_complex", fc,
    "-map", "[vout]",
    "-frames:v", "1833", "-q:v", "3", "-start_number", "0",
    "work/speaker_frames_wide/f_%04d.jpg"
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

cnt = len([f for f in os.listdir("work/speaker_frames_wide") if f.endswith(".jpg")])
print(f"Extracted {cnt} wide 1280x720 speaker frames!")
