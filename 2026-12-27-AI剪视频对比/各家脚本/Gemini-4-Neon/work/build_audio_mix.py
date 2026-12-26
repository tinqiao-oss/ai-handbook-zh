import os
import subprocess
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt

os.makedirs("work/audio", exist_ok=True)
SR = 48000

# 1. Load polished voice
voice, sr_v = sf.read("work/cut/voice_polished.wav", dtype="float32")
assert sr_v == SR
N = len(voice)
dur = N / SR
print(f"Voice length: {dur:.3f}s ({N} samples)")

# 2. Load & resample BGM (44100 -> 48000: 48000/44100 = 160/147)
bgm_raw, sr_b = sf.read("bgm.wav", dtype="float32")
if sr_b != SR:
    bgm = resample_poly(bgm_raw, 160, 147, axis=0).astype(np.float32)
else:
    bgm = bgm_raw.astype(np.float32)
bgm = bgm[:N].copy()

# Vocal-pocket EQ on BGM via ffmpeg so voice cuts through cleanly
sf.write("work/audio/_bgm_trim.wav", bgm, SR, subtype="PCM_16")
subprocess.run([
    "ffmpeg", "-y", "-i", "work/audio/_bgm_trim.wav",
    "-af", "highpass=f=45,equalizer=f=2200:t=q:w=0.8:g=-4.0,equalizer=f=4200:t=q:w=1.2:g=-2.0,lowpass=f=14500",
    "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
    "work/audio/_bgm_eq.wav"
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
bgm_eq, _ = sf.read("work/audio/_bgm_eq.wav", dtype="float32")
bgm_eq = bgm_eq[:N]

# 3. Compute smooth speech-ducking gain envelope for BGM
mono_v = np.mean(np.abs(voice), axis=1)
# Smooth RMS envelope at 20ms hop, then interpolate
win = int(0.05 * SR)
kernel = np.ones(win, dtype=np.float32) / win
env_fast = np.convolve(mono_v, kernel, mode="same")
# Speech active mask -> smooth attack/release
is_speech = (env_fast > 0.015).astype(np.float32)
# Asymmetric smoothing: fast ducking down (60ms), gentle lift up (350ms)
duck = np.zeros(N, dtype=np.float32)
a_att = np.exp(-1.0 / (0.05 * SR))
a_rel = np.exp(-1.0 / (0.38 * SR))
cur = 0.0
# Downsample by 48 (1ms steps) for fast loop, then upsample linearly
step = 48
is_s_ms = is_speech[::step]
duck_ms = np.zeros_like(is_s_ms)
a_att_ms = np.exp(-1.0 / 50.0)
a_rel_ms = np.exp(-1.0 / 380.0)
for i, v in enumerate(is_s_ms):
    if v > cur:
        cur = a_att_ms * cur + (1 - a_att_ms) * v
    else:
        cur = a_rel_ms * cur + (1 - a_rel_ms) * v
    duck_ms[i] = cur
duck = np.interp(np.arange(N), np.arange(len(duck_ms)) * step, duck_ms).astype(np.float32)

# BGM gain: -15.5 dB when silent, -21.5 dB during speech (clean, groovy, ultra-clear voice priority)
# Note: bgm.wav intro 0..14s is naturally ~6dB quieter than 14..60s, so give 0..13.5s a gentle +3.5dB lift so intro feels alive!
t_arr = np.arange(N, dtype=np.float32) / SR
intro_lift_db = 3.5 * (1.0 - np.clip((t_arr - 12.5) / 2.0, 0.0, 1.0))
base_db = -15.5 - 6.0 * duck + intro_lift_db
bgm_gain = (10.0 ** (base_db / 20.0)).astype(np.float32)

# Smooth fade-in (0.3s) and musical fade-out over final 1.2s (59.9 -> 61.1s)
fade_in_n = int(0.30 * SR)
bgm_gain[:fade_in_n] *= np.linspace(0.0, 1.0, fade_in_n)
fade_out_start = int(59.85 * SR)
fade_out_n = N - fade_out_start
bgm_gain[fade_out_start:] *= 0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fade_out_n)))

bgm_track = bgm_eq * bgm_gain[:, None]

# 4. Build SFX bed at exact timeline cue points
sfx_bed = np.zeros((N, 2), dtype=np.float32)
SFX_CUES = [
    (0.08,  "chime_open",          -19.5),
    (3.25,  "whoosh_soft",         -21.0),
    (6.35,  "pop_bright",          -17.5),
    (8.25,  "whoosh_fast",         -21.5),
    (10.32, "whoosh_soft",         -20.5),
    (13.15, "pop_light",           -19.0),
    (18.00, "charge_up",           -18.5),
    (20.62, "whoosh_soft",         -20.5),
    (22.52, "thermal_pulse",       -18.0),
    (26.90, "whoosh_fast",         -21.5),
    (30.78, "whoosh_soft",         -20.5),
    (33.25, "cosmic_zap",          -16.5),
    (39.90, "ecc_heal",            -17.5),
    (41.38, "whoosh_soft",         -21.0),
    (46.38, "pop_bright",          -17.5),
    (49.75, "constellation_pings", -17.5),
    (53.15, "pop_light",           -18.5),
    (56.20, "chime_close",         -18.5),
]

for t_sec, name, gain_db in SFX_CUES:
    s, sr_s = sf.read(f"work/sfx/{name}.wav", dtype="float32")
    assert sr_s == SR
    g = 10.0 ** (gain_db / 20.0)
    idx0 = int(round(t_sec * SR))
    idx1 = min(N, idx0 + len(s))
    if idx1 > idx0:
        sfx_bed[idx0:idx1] += s[:idx1 - idx0] * g

# 5. Sum Voice + BGM + SFX and apply final clean broadcast limiter (-14 LUFS)
mix_raw = voice + bgm_track + sfx_bed
sf.write("work/audio/_mix_premaster.wav", mix_raw, SR, subtype="PCM_24")

subprocess.run([
    "ffmpeg", "-y", "-i", "work/audio/_mix_premaster.wav",
    "-af", "loudnorm=I=-14.0:TP=-1.0:LRA=7.5",
    "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
    "work/audio/master_mix.wav"
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

# Measure final loudness
res = subprocess.run([
    "ffmpeg", "-i", "work/audio/master_mix.wav",
    "-filter_complex", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"
], capture_output=True, text=True)
for line in res.stderr.splitlines():
    if any(k in line for k in ("I:", "LRA:", "Peak:")):
        print("  ", line.strip())
print("Master audio mix saved to work/audio/master_mix.wav")
