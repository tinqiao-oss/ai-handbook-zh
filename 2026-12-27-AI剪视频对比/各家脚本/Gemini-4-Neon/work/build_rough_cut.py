import json
import os
import subprocess
import numpy as np
import soundfile as sf

os.makedirs("work/cut", exist_ok=True)

# Exact frame-snapped EDL at 30.000 fps
# Each clip is (id, raw_start, raw_end, label)
CLIPS = [
    ("clip1_intro",   9.05,  15.45, "Opening Take 3: Nvidia & SpaceX AI server"),
    ("clip2_pickup", 112.95, 116.95, "Pickup Take 3: 72 GPUs, 1/3 volume"),
    ("clip3_power",   32.08,  52.58, "Take 6 Why space + Solar 8x + Thermal radiators"),
    ("clip4_cosmic",  64.70,  94.90, "Cosmic rays + 2027 + Three-Body 12 sats + Closing Take 1"),
]

FPS = 30
SR = 48000

# 1. Build sample-accurate stitched audio with 30ms cosine crossfades at splice boundaries
raw_audio, sr = sf.read("work/raw_48k.wav", dtype="float32")
assert sr == SR

segments_audio = []
clip_timeline = []
cur_out_t = 0.0

FADE_S = 0.025  # 25ms gentle fade-in/out at cut boundaries (in silence troughs, zero click!)
fade_n = int(FADE_S * SR)
win_in = 0.5 * (1.0 - np.cos(np.pi * np.linspace(0, 1, fade_n)))[:, None]
win_out = 0.5 * (1.0 + np.cos(np.pi * np.linspace(0, 1, fade_n)))[:, None]

for idx, (cid, t0, t1, label) in enumerate(CLIPS):
    dur = round(t1 - t0, 6)
    n_frames = int(round(dur * FPS))
    exact_dur = n_frames / FPS
    s0 = int(round(t0 * SR))
    n_samp = int(round(exact_dur * SR))
    chunk = raw_audio[s0:s0 + n_samp].copy()
    # Apply gentle edge de-click fade in silence trough
    chunk[:fade_n] *= win_in
    chunk[-fade_n:] *= win_out
    segments_audio.append(chunk)
    clip_timeline.append({
        "id": cid,
        "label": label,
        "raw_start": t0,
        "raw_end": round(t0 + exact_dur, 4),
        "out_start": round(cur_out_t, 4),
        "out_end": round(cur_out_t + exact_dur, 4),
        "duration": round(exact_dur, 4),
        "n_frames": n_frames,
    })
    cur_out_t += exact_dur

stitched_audio = np.concatenate(segments_audio, axis=0)
sf.write("work/cut/voice_raw_stitched.wav", stitched_audio, SR, subtype="PCM_16")
print(f"Stitched voice audio: {len(stitched_audio)/SR:.3f}s ({int(round(cur_out_t*FPS))} frames @ {FPS}fps)")

# 2. Polish voice audio cleanly (high-pass 75Hz rumble removal, subtle presence EQ +3dB@3.5kHz, gentle compression, -14 LUFS loudness norm)
voice_filter = (
    "highpass=f=75,"
    "lowshelf=g=1.5:f=140:w=0.7,"
    "equalizer=f=280:t=q:w=1.2:g=-1.8,"
    "equalizer=f=3400:t=q:w=1.4:g=2.2,"
    "equalizer=f=7500:t=q:w=1.2:g=1.2,"
    "acompressor=threshold=-20dB:ratio=2.6:attack=8:release=110:makeup=2.5,"
    "alimiter=limit=-1.2dB:attack=2:release=40,"
    "loudnorm=I=-15:TP=-1.5:LRA=8"
)
subprocess.run([
    "ffmpeg", "-y", "-i", "work/cut/voice_raw_stitched.wav",
    "-af", voice_filter,
    "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
    "work/cut/voice_polished.wav"
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
print("Polished voice saved to work/cut/voice_polished.wav")

# 3. Build cropped, lightly color-graded 1620x1920 @ 30fps video of the stitched speaker
# Source is 3840x2160. Speaker nose center ~ x=1940.
# Crop 1822x2160 starting at x=1030, y=0 -> aspect 1822/2160 = 0.8435 -> scale to 1620x1920 (0.84375, exact!).
# Subtle cinematic clean grade: very slight contrast lift, tiny cool-neutral highlight polish, warm skin preserved.
filter_parts = []
concat_inputs = []
for i, c in enumerate(clip_timeline):
    t0 = c["raw_start"]
    t1 = c["raw_end"]
    n_f = c["n_frames"]
    # trim with exact frame count at 30fps
    filter_parts.append(
        f"[0:v]trim=start={t0:.4f}:end={t1:.4f},setpts=PTS-STARTPTS,"
        f"fps={FPS},trim=end_frame={n_f},setpts=PTS-STARTPTS[v{i}]"
    )
    concat_inputs.append(f"[v{i}]")

fc = (
    ";".join(filter_parts)
    + ";"
    + "".join(concat_inputs)
    + f"concat=n={len(clip_timeline)}:v=1:a=0,"
    + "crop=1822:2160:1030:0,scale=1620:1920:flags=lanczos,"
    + "eq=contrast=1.05:brightness=0.01:saturation=1.04:gamma=1.02,"
    + "unsharp=3:3:0.35:3:3:0.0[vout]"
)

subprocess.run([
    "ffmpeg", "-y", "-i", "raw.mp4",
    "-i", "work/cut/voice_polished.wav",
    "-filter_complex", fc,
    "-map", "[vout]", "-map", "1:a",
    "-c:v", "h264_nvenc", "-preset", "p5", "-cq", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k",
    "-r", str(FPS),
    "work/cut/rough_cut_1620x1920.mp4"
], check=True)
print("Built work/cut/rough_cut_1620x1920.mp4")

# Also build a lightweight 540x960 center-cropped preview MP4 so we can watch & listen end-to-end right now!
subprocess.run([
    "ffmpeg", "-y", "-i", "work/cut/rough_cut_1620x1920.mp4",
    "-vf", "crop=1080:1920:270:0,scale=450:800",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "26",
    "-c:a", "aac", "-b:a", "128k",
    "work/cut/rough_cut_preview.mp4"
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
print("Built work/cut/rough_cut_preview.mp4")

# 4. Save clip_timeline.json
with open("work/cut/clip_timeline.json", "w", encoding="utf-8") as f:
    json.dump({"fps": FPS, "total_duration": round(cur_out_t, 4), "total_frames": int(round(cur_out_t * FPS)), "clips": clip_timeline}, f, ensure_ascii=False, indent=2)
print("Saved work/cut/clip_timeline.json")
