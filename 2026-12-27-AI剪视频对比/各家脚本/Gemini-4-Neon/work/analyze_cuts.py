import json
import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel

audio, sr = sf.read("work/raw_16k.wav", dtype="float32")
if audio.ndim > 1:
    audio = audio.mean(axis=1)

with open("work/audio_rms_10ms.json") as f:
    rms_db = json.load(f)["rms_db"]

def print_silences(t0, t1, thresh=-40.0, min_dur=0.12):
    print(f"\n=== Silences (< {thresh} dB, >= {min_dur}s) in [{t0:.2f}, {t1:.2f}] ===")
    i0, i1 = int(t0*100), min(len(rms_db), int(t1*100))
    in_s = False
    start = 0
    for i in range(i0, i1):
        if rms_db[i] < thresh:
            if not in_s:
                in_s = True
                start = i
        else:
            if in_s:
                dur = (i - start) * 0.01
                if dur >= min_dur:
                    print(f"  SILENCE {start*0.01:6.2f} -> {i*0.01:6.2f} (dur={dur:.2f}s, mid={(start+i)*0.005:.2f})")
                in_s = False
    if in_s:
        dur = (i1 - start) * 0.01
        if dur >= min_dur:
            print(f"  SILENCE {start*0.01:6.2f} -> {i1*0.01:6.2f} (dur={dur:.2f}s, mid={(start+i1)*0.005:.2f})")

print_silences(0, 36, thresh=-38.0, min_dur=0.10)
print_silences(51, 66, thresh=-38.0, min_dur=0.10)
print_silences(88, 118.7, thresh=-38.0, min_dur=0.10)

# Fine transcribe [0..16] and [103..118.7]
model = WhisperModel("models/faster-whisper-large-v3", device="cpu", compute_type="int8", cpu_threads=8)

for label, s0, s1 in [("INTRO_0_16", 0.0, 16.0), ("OUTRO_88_118", 88.0, 118.7)]:
    print(f"\n=== FINE TRANSCRIBE {label} [{s0}..{s1}] ===")
    sub = audio[int(s0*sr):int(s1*sr)]
    segs, _ = model.transcribe(sub, language="zh", beam_size=5, word_timestamps=True, condition_on_previous_text=False)
    for seg in segs:
        words_str = " ".join(f"{w.word}({s0+w.start:.2f}-{s0+w.end:.2f})" for w in (seg.words or []))
        print(f"[{s0+seg.start:6.2f} -> {s0+seg.end:6.2f}] {seg.text.strip()}")
        print("   " + words_str)
