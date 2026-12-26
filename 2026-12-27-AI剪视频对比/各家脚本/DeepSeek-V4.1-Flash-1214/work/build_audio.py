# -*- coding: utf-8 -*-
"""Build dialogue edit, BGM bed with ducking, synthesized SFX and final stereo mix."""
import json, os, re, subprocess, math, wave
import numpy as np

SR = 48000
os.makedirs(".tmp/audio", exist_ok=True)
os.makedirs("work/audio", exist_ok=True)
tl = json.load(open("work/timeline.json", encoding="utf-8"))
TOTAL = tl["duration"]
N = int(round(TOTAL * SR))

def run(cmd, **kw):
    return subprocess.run(cmd, check=True, capture_output=True, **kw)

def decode(path, sr=SR, ch=2):
    p = run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", str(ch), "-ar", str(sr), "-"])
    return np.frombuffer(p.stdout, dtype=np.float32).reshape(-1, ch).astype(np.float64)

def write_f32_raw(path, arr):
    np.ascontiguousarray(arr.astype(np.float32)).tofile(path)

def write_wav_f32(path, raw_f32):
    run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", raw_f32, "-c:a", "pcm_f32le", path])

def read_wav_f32(path):
    p = run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"])
    return np.frombuffer(p.stdout, dtype=np.float32).reshape(-1, 2).astype(np.float64)

def lufs_of_wav(path):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    txt = p.stderr
    blocks = re.findall(r"Integrated loudness:\s*\n\s*I:\s*([-\d.]+) LUFS", txt)
    peaks = re.findall(r"True peak:\s*\n\s*Peak:\s*([-\d.]+) dBFS", txt)
    return float(blocks[-1]), float(peaks[-1]) if peaks else None

# ------------------------------------------------------------------ voice assembly
raw = decode("raw.mp4", SR, 2)
print("raw audio", raw.shape, raw.shape[0] / SR)
voice_raw = np.zeros((N, 2), dtype=np.float64)
for c in tl["clips"]:
    a = int(round(c["srcStart"] * SR)); b = int(round(c["srcEnd"] * SR))
    seg = raw[a:b].copy()
    n = len(seg)
    fade_in = int(0.008 * SR); fade_out = int(0.010 * SR)
    seg[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    seg[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None]
    d = int(round(c["dstStart"] * SR))
    end = min(N, d + n)
    if end - d < n:
        seg = seg[: end - d]
    voice_raw[d:end] += seg
    print("voice clip", c["name"], "src", c["srcStart"], c["srcEnd"], "->", round(d / SR, 3), round(end / SR, 3), "peak", round(float(np.abs(seg).max()), 3))
write_f32_raw(".tmp/audio/voice_raw.f32", voice_raw)

# voice cleanup: gentle EQ + compression, keep original timbre
vf = ("highpass=f=65,"
      "equalizer=f=180:t=q:w=0.9:g=-1.8,"
      "equalizer=f=2800:t=q:w=1.0:g=1.8,"
      "equalizer=f=6500:t=q:w=1.4:g=0.8,"
      "acompressor=threshold=0.085:ratio=2.6:attack=8:release=150:makeup=2.0:knee=2.5,"
      "alimiter=limit=0.95")
run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", ".tmp/audio/voice_raw.f32",
     "-af", vf, "-c:a", "pcm_f32le", "work/audio/voice_proc0.wav"])
voice = read_wav_f32("work/audio/voice_proc0.wav")
if len(voice) < N:
    voice = np.vstack([voice, np.zeros((N - len(voice), 2))])
voice = voice[:N]
# set voice stem to -15.5 LUFS
write_wav_f32("work/audio/voice_pre.wav", ".tmp/audio/voice_raw.f32") if False else None
run(["ffmpeg", "-y", "-v", "error", "-i", "work/audio/voice_proc0.wav", "-c:a", "pcm_f32le", "work/audio/voice_pre.wav"])
v_lufs, v_tp = lufs_of_wav("work/audio/voice_pre.wav")
v_gain = 10 ** ((-15.5 - v_lufs) / 20)
voice *= v_gain
write_f32_raw(".tmp/audio/voice_proc.f32", voice)
write_wav_f32("work/audio/voice_proc.wav", ".tmp/audio/voice_proc.f32")
print("voice pre LUFS", v_lufs, "TP", v_tp, "gain dB", round(20 * math.log10(v_gain), 2), "-> new LUFS approx -15.5")

# ------------------------------------------------------------------ BGM
BGM_START = 12.35  # beat lift lands ~2.4 s into the film
bgm_full = decode("bgm.wav", SR, 2)
a0 = int(round(BGM_START * SR))
bgm = bgm_full[a0:a0 + N].copy()
if len(bgm) < N:
    bgm = np.vstack([bgm, np.zeros((N - len(bgm), 2))])
# trim ends smooth
fi = int(0.18 * SR); fo = int(2.8 * SR)
bgm[:fi] *= (np.linspace(0, 1, fi) ** 1.5)[:, None]
bgm[-fo:] *= (np.linspace(1, 0, fo) ** 1.3)[:, None]
# intro lift (quiet intro of track is boosted slightly under the hook, then settles)
t = np.arange(N) / SR
auto = np.ones(N)
auto[:int(2.2 * SR)] = 1.55
r0, r1 = int(2.2 * SR), int(2.55 * SR)
auto[r0:r1] = np.linspace(1.55, 1.0, r1 - r0)
auto[r1:] = 1.0
auto *= (1.0 - 0.18 * np.clip((t - 60.0) / 6.6, 0, 1))  # ease back under the outro
bgm *= auto[:, None]
# target BGM full-section RMS ~ -23.6 dBFS (sits under the voice but stays clearly audible)
rms = np.sqrt(np.mean(bgm[int(15 * SR):int(55 * SR)] ** 2))
bgm_gain = 10 ** ((-23.6 - 20 * math.log10(rms + 1e-12)) / 20)
bgm *= bgm_gain
print("bgm raw full-section rms dB", round(20 * math.log10(rms + 1e-12), 2), "gain dB", round(20 * math.log10(bgm_gain), 2))

# ducking envelope from processed voice (1 ms resolution)
mono_v = voice.mean(axis=1)
hop = SR // 1000
nframes = N // hop + 1
rms_frames = np.zeros(nframes)
for i in range(nframes):
    seg = mono_v[i * hop:(i + 1) * hop]
    rms_frames[i] = np.sqrt(np.mean(seg * seg) + 1e-12)
gate = rms_frames > 10 ** (-42 / 20)
# look-ahead: shift gate 30ms earlier
look = 30
gate_ext = gate.copy()
for i in range(nframes):
    if gate[i]:
        gate_ext[max(0, i - look):i + 1] = True
# smooth attack/release (attack 18ms, release 260ms)
att = math.exp(-1 / 18.0); rel = math.exp(-1 / 260.0)
env = np.zeros(nframes); cur = 0.0
for i in range(nframes):
    target = 1.0 if gate_ext[i] else 0.0
    coeff = att if target > cur else rel
    cur = coeff * cur + (1 - coeff) * target
    env[i] = cur
duck_t = np.interp(t, np.arange(nframes) / 1000.0, env)
duck_db = -6.2
duck_gain = 10 ** (duck_db * duck_t / 20)
bgm_ducked = bgm * duck_gain[:, None]
write_f32_raw(".tmp/audio/bgm_ducked.f32", bgm_ducked)
write_wav_f32("work/audio/bgm_bed.wav", ".tmp/audio/bgm_ducked.f32")

# ------------------------------------------------------------------ SFX synthesis
rng = np.random.default_rng(20261224)

def tt(dur):
    return np.arange(int(round(dur * SR))) / SR

def bp(x, lo, hi, soft=0.25):
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    def sig(z): return 1.0 / (1.0 + np.exp(-np.clip(z, -40, 40)))
    lf = np.log10(np.maximum(f, 1.0))
    mask = sig((lf - math.log10(lo)) / soft) * sig((math.log10(hi) - lf) / soft)
    return np.fft.irfft(X * mask, n=n)

def fade(x, a=0.005, r=0.02):
    n = len(x); na = min(n // 2, int(a * SR)); nr = min(n // 2, int(r * SR))
    if na > 1: x[:na] *= np.linspace(0, 1, na) ** 1.2
    if nr > 1: x[-nr:] *= np.linspace(1, 0, nr) ** 1.2
    return x

def norm(x, peak=1.0):
    return x * (peak / (np.max(np.abs(x)) + 1e-12))

def st(x, pan=0.0, width=0.0, pan2=None):
    # x mono -> stereo; equal-power pan -1..1
    if pan2 is None: pan2 = pan
    p1 = (pan + 1) / 2; p2 = (pan2 + 1) / 2
    out = np.zeros((len(x), 2))
    out[:, 0] = x * math.cos(p1 * math.pi / 2) * math.sqrt(2)
    out[:, 1] = x * math.sin(p2 * math.pi / 2) * math.sqrt(2)
    if width:
        d = int(width * SR)
        y = np.roll(x, d) * 0.5
        out[:, 0] = (1 - 0.3 * width) * out[:, 0] + 0.3 * width * y
        out[:, 1] = (1 - 0.3 * width) * out[:, 1] + 0.3 * width * np.roll(y, 1)
    return out

def s_riser(dur=1.9, f0=160, f1=900):
    t = tt(dur); n = len(t)
    env = (t / dur) ** 2.2 * (1 - 0.15 * np.clip((t - (dur - 0.08)) / 0.08, 0, 1))
    f = f0 * (f1 / f0) ** ((t / dur) ** 1.6)
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = 0.35 * np.sin(ph) + 0.15 * np.sin(2 * ph)
    nz = bp(rng.standard_normal(n), 700, 6500, 0.4) * 0.55
    nz *= 0.5 + 0.5 * np.sin(2 * np.pi * (3 + 9 * t / dur) * t) ** 2
    x = norm((tone + nz) * env)
    return st(x, -0.25, 0.02, 0.25)

def s_impact(dur=1.3, f0=95, f1=36, bright=1.0):
    t = tt(dur)
    f = f1 + (f0 - f1) * np.exp(-t * 8)
    ph = 2 * np.pi * np.cumsum(f) / SR
    sub = np.sin(ph) * np.exp(-t * 3.2)
    click = bp(rng.standard_normal(len(t)), 150, 1400) * np.exp(-t * 38) * 0.5
    shimmer = (np.sin(2 * np.pi * 1320 * t) + 0.6 * np.sin(2 * np.pi * 1980 * t)) * np.exp(-t * 7) * 0.12 * bright
    x = norm(fade(sub + click + shimmer, 0.002, 0.08))
    return st(x, 0.0, 0.03, 0.0)

def s_whoosh(dur=0.6, lo=260, hi=3200, big=False):
    t = tt(dur); n = len(t)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    nz = rng.standard_normal(n)
    # moving filter feel: crossfade dark and bright bands
    dark = bp(nz, lo * 0.7, lo * 3.0, 0.35)
    bright = bp(nz, lo * 1.5, hi, 0.35)
    mixv = np.clip(t / dur, 0, 1)
    x = dark * (1 - 0.7 * mixv) + bright * (0.35 + 0.65 * np.sin(np.pi * mixv) ** 1.2)
    f = 180 * (2.6 if big else 2.0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = 0.16 * np.sin(ph) * env
    if big:
        x += 0.45 * bp(rng.standard_normal(n), 45, 150, 0.35) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    x = norm(fade((x * env + tone), 0.02, 0.05))
    pan = np.linspace(-0.55, 0.55, n)
    out = np.zeros((n, 2))
    out[:, 0] = x * np.cos((pan + 1) * np.pi / 4) * 1.25
    out[:, 1] = x * np.sin((pan + 1) * np.pi / 4) * 1.25
    return out

def s_pop(f=620, dur=0.16):
    t = tt(dur)
    fhi = f * 1.9
    ff = f + (fhi - f) * np.exp(-t * 35)
    ph = 2 * np.pi * np.cumsum(ff) / SR
    x = np.sin(ph) * np.exp(-t * 30)
    x += 0.25 * bp(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t * 90)
    return st(norm(fade(x, 0.002, 0.02)), 0.0, 0.015, 0.0)

def s_tick(f=2100, dur=0.05):
    t = tt(dur)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 90) + 0.4 * bp(rng.standard_normal(len(t)), 3000, 9000) * np.exp(-t * 130)
    return st(norm(fade(x, 0.001, 0.01)), 0.0)

def s_ding(f=1320, dur=1.0, harm=(1, 2.01, 3.03, 4.12), decay=4.5):
    t = tt(dur)
    x = np.zeros(len(t))
    for k, h in enumerate(harm):
        x += (1.0 / (k + 1.3)) * np.sin(2 * np.pi * f * h * t) * np.exp(-t * decay * (1 + 0.35 * k))
    x *= np.clip(t / 0.004, 0, 1)
    return st(norm(fade(x, 0.001, 0.05)), 0.0, 0.02, 0.05)

def s_chime(notes=(1046.5, 1318.5, 1568.0), step=0.11, tail=1.2):
    dur = step * (len(notes) - 1) + tail
    out = np.zeros((int(round(dur * SR)), 2))
    for i, f in enumerate(notes):
        t = tt(tail)
        x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) + 0.15 * np.sin(2 * np.pi * 3.01 * f * t)
        x = fade(x * np.exp(-t * 4.2), 0.004, 0.1) * 0.55
        s = st(norm(x), pan=-0.25 + 0.25 * i, width=0.02, pan2=0.25 - 0.1 * i)
        a = int(round(i * step * SR)); out[a:a + len(s)] += s
    return out

def s_glitch(dur=0.45):
    t = tt(dur); n = len(t)
    x = np.zeros(n)
    # stuttering noise bursts + falling square
    for k in range(7):
        a = int((0.01 + k * 0.055) * SR); b = min(n, a + int(0.028 * SR))
        if a >= n: break
        x[a:b] += rng.standard_normal(b - a) * 0.5 * (1 if k % 2 == 0 else 0.6)
    sq = np.sign(np.sin(2 * np.pi * (900 - 500 * t / dur) * t)) * 0.18
    sq *= (np.sin(2 * np.pi * 32 * t) > 0)
    x = bp(x, 500, 5200) + bp(sq, 300, 2200)
    env = np.ones(n); env[-int(0.08 * SR):] = np.linspace(1, 0, int(0.08 * SR))
    return st(norm(fade(x * env, 0.003, 0.05)), -0.15, 0.02, 0.15)

def s_error(dur=0.42):
    out = np.zeros((int(round(dur * SR)), 2))
    for i, (stt, f) in enumerate([(0.0, 196.0), (0.20, 147.0)]):
        t = tt(0.16)
        x = np.sign(np.sin(2 * np.pi * f * t)) * 0.25 + np.sin(2 * np.pi * 2 * f * t) * 0.25
        x = bp(x, 150, 1600) * np.exp(-t * 8)
        s = st(norm(fade(x, 0.004, 0.02)), 0.0, 0.01)
        a = int(stt * SR); out[a:a + len(s)] += s
    return out

def s_scan(dur=1.1):
    t = tt(dur)
    f = 480 * (1900 / 480) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.9
    x = 0.6 * np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.3 * bp(rng.standard_normal(len(t)), 1800, 6000)
    x *= env * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * t) ** 2)
    return st(norm(fade(x, 0.03, 0.05)), -0.3, 0.03, 0.3)

def s_radio(dur=0.5, notes=((0.0, 1568.0, 0.08), (0.13, 1568.0, 0.08), (0.26, 2093.0, 0.12))):
    out = np.zeros((int(round(dur * SR)), 2))
    for (stt, f, d) in notes:
        t = tt(d)
        x = np.sin(2 * np.pi * f * t + 1.5 * np.sin(2 * np.pi * 12 * t)) * 0.7 + 0.2 * np.sin(2 * np.pi * 2 * f * t)
        x = fade(x * np.exp(-t * 5), 0.003, 0.03)
        s = st(norm(x) * 0.6, 0.2, 0.02, -0.1)
        a = int(stt * SR); out[a:a + len(s)] += s
    return out

def s_chirp(up=True, dur=0.28):
    t = tt(dur)
    f0, f1 = (650.0, 1650.0) if up else (1650.0, 750.0)
    f = f0 * (f1 / f0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.3 * np.sin(2 * ph)) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.7
    return st(norm(fade(x, 0.01, 0.03)), 0.15, 0.02, -0.15)

def s_rocket(dur=2.1):
    t = tt(dur); n = len(t)
    nz = rng.standard_normal(n)
    brown = np.cumsum(nz); brown -= np.linspace(brown[0], brown[-1], n); brown = bp(brown, 35, 420, 0.4)
    crackle = bp(rng.standard_normal(n), 180, 1800) * (rng.random(n) > 0.985) * 6.0
    env = (0.25 + 0.75 * np.clip(t / 0.8, 0, 1)) * (1 - 0.6 * np.clip((t - 1.3) / 0.8, 0, 1))
    env *= np.sin(np.pi * np.clip(t / dur, 0, 0.999)) ** 0.45
    x = norm(brown * 0.85 + bp(crackle, 180, 2200) * 0.3)
    x = fade(x * env, 0.05, 0.15)
    pan = np.linspace(-0.3, 0.35, n)
    out = np.zeros((n, 2))
    out[:, 0] = x * np.cos((pan + 1) * np.pi / 4) * 1.2
    out[:, 1] = x * np.sin((pan + 1) * np.pi / 4) * 1.2
    return out

def s_fan(dur=3.6):
    t = tt(dur); n = len(t)
    nz = rng.standard_normal(n)
    air = bp(nz, 280, 1300, 0.35) + 0.5 * bp(nz, 900, 2600, 0.4)
    am = 0.65 + 0.35 * np.sin(2 * np.pi * (26 + 6 * t / dur) * t)
    hum = 0.12 * np.sin(2 * np.pi * 92 * t) + 0.06 * np.sin(2 * np.pi * 184 * t)
    env = np.clip(t / 0.35, 0, 1) * (1 - 0.45 * np.clip((t - (dur - 0.5)) / 0.5, 0, 1))
    x = norm((air * am + hum) * env)
    return st(x, -0.2, 0.03, 0.15)

def s_heat(dur=1.6):
    t = tt(dur); n = len(t)
    boom = np.sin(2 * np.pi * (58 - 18 * t / dur) * t) * np.exp(-t * 3.0) * 0.9
    nz = rng.standard_normal(n)
    sizzle = bp(nz, 1800, 7500, 0.35) * (np.random.random(n) > 0.3) * np.exp(-t * 2.2) * 0.55
    hiss = bp(nz, 700, 4200, 0.4) * np.exp(-t * 3.5) * 0.25
    wob = 0.7 + 0.3 * np.sin(2 * np.pi * 7 * t)
    x = norm(fade((boom + sizzle * wob + hiss) * np.clip(t / 0.03, 0, 1), 0.005, 0.2))
    return st(x, 0.05, 0.03, 0.15)

def s_swell(dur=0.9):
    t = tt(dur); n = len(t)
    nz = bp(rng.standard_normal(n), 1200, 7000, 0.4)
    env = (t / dur) ** 2.0
    x = norm(fade(nz * env, 0.05, 0.02))
    return st(x, -0.2, 0.03, 0.25)

def s_sat_ping(freq):
    t = tt(0.32)
    x = np.sin(2 * np.pi * freq * t) * np.exp(-t * 14) + 0.3 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t * 20)
    return st(norm(fade(x, 0.003, 0.03)), 0.0, 0.02, 0.06)

lib = dict(
    riser=lambda: s_riser(1.9),
    impact=lambda: s_impact(1.3),
    whoosh_big=lambda: s_whoosh(0.72, 180, 3600, True),
    whoosh_soft=lambda: s_whoosh(0.48, 320, 3000, False),
    pop=lambda: s_pop(620, 0.16),
    pop_hi=lambda: s_pop(900, 0.14),
    tick=lambda: s_tick(2100, 0.05),
    ding=lambda: s_ding(1320, 1.0),
    ding_lo=lambda: s_ding(880, 1.1, decay=3.8),
    chime=lambda: s_chime((1046.5, 1318.5, 1568.0), 0.11, 1.25),
    chime_soft=lambda: s_chime((880.0, 1108.7, 1318.5), 0.13, 1.3),
    glitch=lambda: s_glitch(0.45),
    error=lambda: s_error(0.42),
    scan=lambda: s_scan(1.1),
    radio=lambda: s_radio(0.5),
    chirp_up=lambda: s_chirp(True, 0.28),
    chirp_down=lambda: s_chirp(False, 0.28),
    rocket=lambda: s_rocket(2.1),
    fan=lambda: s_fan(3.6),
    heat=lambda: s_heat(1.6),
    swell=lambda: s_swell(0.9),
)

def place_sfx(stem, t0, snd, gain=3.0, pan=0.0):
    # gain in dB
    g = 10 ** (gain / 20)
    a = int(round(t0 * SR)); b = min(len(stem), a + len(snd))
    if a < 0 or a >= len(stem): return
    seg = snd[: b - a] * g
    stem[a:b] += seg

sfx = np.zeros((N, 2), dtype=np.float64)
def C(name, t0, gain_db, **kw):
    place_sfx(sfx, t0, lib[name](), gain_db, **kw)

# --- hook + transitions
C("riser", 0.16, -9.0)
C("whoosh_big", 2.20, -10.0)
C("impact", 2.38, -6.1)
C("pop", 2.58, -13.5); C("pop", 2.86, -13.5)
C("whoosh_soft", 3.72, -15.0, )
C("pop_hi", 3.86, -14.5)
C("whoosh_soft", 5.60, -12.5)
C("swell", 5.75, -16.0)
C("pop", 5.95, -15.0); C("pop_hi", 6.18, -15.0)
C("whoosh_big", 8.60, -9.5)
# --- GPU grid
C("pop_hi", 8.84, -13.5)
for i in range(12):
    place_sfx(sfx, 9.02 + i * 0.108, s_tick(1700 + 90 * i, 0.045), -17.5 + 0.25 * i)
C("whoosh_soft", 10.70, -11.0)
C("ding", 10.94, -13.0)
# --- size
C("whoosh_soft", 11.12, -15.5)
C("chime_soft", 11.35, -17.0)
# --- to energy
C("whoosh_big", 13.26, -10.0)
C("pop", 13.56, -12.5)
C("whoosh_soft", 14.62, -12.0)
C("impact", 14.76, -10.5, )  # low accent for the answer
C("ding_lo", 14.95, -16.0)
# --- orbit
C("whoosh_soft", 16.24, -12.0)
C("ding", 16.42, -18.0)
C("swell", 17.55, -18.0)
C("ding", 17.72, -17.0)
# --- solar
C("whoosh_soft", 19.56, -11.5)
C("pop", 19.78, -13.5); C("pop_hi", 20.02, -14.0)
for i in range(8):
    place_sfx(sfx, 21.25 + i * 0.095, s_tick(1500 + 130 * i, 0.05), -16.5 + 0.5 * i)
C("ding", 22.05, -11.5)
C("impact", 22.04, -15.0)
# --- heat
C("whoosh_big", 23.72, -9.0)
C("swell", 23.86, -17.0)
C("heat", 24.86, -5.8)
C("impact", 24.87, -11.0)
# --- vacuum / fan
C("whoosh_big", 26.36, -10.0)
C("fan", 26.70, -17.5)
C("error", 28.72, -13.0)
# --- radiator
C("whoosh_soft", 30.20, -11.5)
for i, t0 in enumerate([30.85, 31.65, 32.45]):
    C("whoosh_soft", t0, -17.5 - i * 0.4)
C("ding", 33.05, -19.0)
# --- cosmic
C("whoosh_big", 33.64, -9.5)
C("swell", 33.86, -16.5)
C("pop", 34.22, -13.5)
C("riser", 36.08, -12.0)        # 1.9s -> hits 37.98
C("glitch", 37.97, -8.8)
C("impact", 37.99, -11.5)
C("error", 39.42, -12.0)
# --- recover
C("scan", 41.24, -12.0)
C("ding", 42.30, -14.0)
C("chime", 43.80, -10.5)
C("pop", 43.86, -15.0)
# --- timeline
C("whoosh_big", 44.94, -10.0)
C("pop", 45.08, -12.5)
C("impact", 46.42, -9.0)
C("rocket", 46.78, -12.5)
C("swell", 48.36, -16.0)
C("whoosh_big", 48.66, -9.5)
C("ding_lo", 48.78, -11.0)
# --- constellation
C("whoosh_big", 49.78, -9.5)
C("swell", 50.35, -16.0)
C("pop", 51.98, -12.0)
C("ding", 52.05, -14.5)
penta = [659.3, 784.0, 880.0, 987.8, 1174.7, 1318.5, 1568.0, 1760.0]
for i in range(12):
    place_sfx(sfx, 53.22 + i * 0.118, s_sat_ping(penta[i % len(penta)] * (1.0 if i < 8 else 1.0)), -14.5 - 0.25 * i)
C("chime_soft", 54.72, -15.0)
C("pop", 55.64, -14.0)
for i in range(10):
    place_sfx(sfx, 56.82 + i * 0.135, s_tick(1900 + 120 * i, 0.05), -17.0 + 0.3 * i)
C("ding", 58.22, -13.0)
# --- future + outro
C("whoosh_soft", 58.66, -10.5)
C("radio", 59.38, -12.0)
C("chirp_up", 60.62, -12.5)
C("radio", 61.42, -15.0)
C("chime_soft", 62.42, -13.0)
C("whoosh_big", 63.36, -9.5)
C("impact", 63.52, -8.0)
C("chime", 63.74, -10.5)
C("ding", 65.1, -17.0)

write_f32_raw(".tmp/audio/sfx.f32", sfx)
write_wav_f32("work/audio/sfx.wav", ".tmp/audio/sfx.f32")
print("sfx peak", round(float(np.abs(sfx).max()), 3))

# ------------------------------------------------------------------ mix
mix = voice + bgm_ducked + sfx
# pre-limit if hot before measuring
pk = float(np.abs(mix).max())
print("pre-norm mix peak", round(pk, 4))
write_f32_raw(".tmp/audio/mix_raw.f32", mix)
write_wav_f32("work/audio/mix_raw.wav", ".tmp/audio/mix_raw.f32")
m_lufs, m_tp = lufs_of_wav("work/audio/mix_raw.wav")
print("raw mix LUFS", m_lufs, "TP", m_tp)
target_lufs = -14.0
g = 10 ** ((target_lufs - m_lufs) / 20)
mix *= g
# soft safety limiter at -1.0 dBFS via ffmpeg alimiter during file write
write_f32_raw(".tmp/audio/mix_scaled.f32", mix)
run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", ".tmp/audio/mix_scaled.f32",
     "-af", "alimiter=limit=0.891:attack=5:release=80:level=disabled", "-c:a", "pcm_s24le", "work/audio/final_mix.wav"])
f_lufs, f_tp = lufs_of_wav("work/audio/final_mix.wav")
print("final_mix LUFS", f_lufs, "TP", f_tp)
# if limiter moved loudness slightly, fine-tune once
if abs(f_lufs - target_lufs) > 0.25:
    g2 = 10 ** ((target_lufs - f_lufs) / 20)
    run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", ".tmp/audio/mix_scaled.f32",
         "-af", f"volume={g2:.4f},alimiter=limit=0.891:attack=5:release=80:level=disabled", "-c:a", "pcm_s24le", "work/audio/final_mix.wav"])
    f_lufs, f_tp = lufs_of_wav("work/audio/final_mix.wav")
    print("final_mix LUFS (tuned)", f_lufs, "TP", f_tp)
# per-stem levels for QA
for nm, arr in [("voice", voice), ("bgm_ducked", bgm_ducked), ("sfx", sfx)]:
    print(nm, "peak", round(float(np.abs(arr).max()), 3), "rms dB", round(float(20 * np.log10(np.sqrt(np.mean(arr ** 2)) + 1e-12)), 2))
print("DONE")
