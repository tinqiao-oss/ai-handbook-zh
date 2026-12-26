# -*- coding: utf-8 -*-
"""Mix original voice, ducked BGM, and light original sound effects."""
import math
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
SR = 48000
DUR = 60.44


def read_stereo(path, sr=SR):
    y, file_sr = sf.read(path, always_2d=True)
    if file_sr != sr:
        # linear resample
        n = int(round(len(y) * sr / file_sr))
        x_old = np.linspace(0, 1, len(y), endpoint=False)
        x_new = np.linspace(0, 1, n, endpoint=False)
        y = np.stack([np.interp(x_new, x_old, y[:, c]) for c in range(y.shape[1])], axis=1)
    if y.shape[1] == 1:
        y = np.repeat(y, 2, axis=1)
    return y.astype(np.float32)


def env_exp(n, attack, release):
    e = np.ones(n, dtype=np.float32)
    a = max(1, int(attack * SR))
    r = max(1, int(release * SR))
    e[:a] = np.linspace(0, 1, a)
    e[-r:] = np.linspace(1, 0, r)
    return e


def whoosh(dur=0.28, amp=0.045):
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = np.random.default_rng(7).normal(0, 1, n).astype(np.float32)
    # crude band emphasis via differencing
    noise = np.concatenate([[0], np.diff(noise)])
    sweep = np.sin(2 * math.pi * (420 + 900 * t / dur) * t)
    sig = (0.65 * noise + 0.35 * sweep) * env_exp(n, 0.04, 0.16) * amp
    return np.stack([sig, sig], axis=1)


def tick(amp=0.05):
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    sig = np.sin(2 * math.pi * 1280 * t) * np.exp(-t * 38) * amp
    return np.stack([sig, sig], axis=1).astype(np.float32)


def place(dst, src, t):
    i = int(t * SR)
    j = min(len(dst), i + len(src))
    if i >= len(dst) or j <= i:
        return
    dst[i:j] += src[: j - i]


def main():
    voice = read_stereo(ROOT / "work/voice_raw.wav")
    bgm = read_stereo(ROOT / "bgm.wav")
    n = int(DUR * SR)
    voice = voice[:n]
    if len(voice) < n:
        voice = np.pad(voice, ((0, n - len(voice)), (0, 0)))

    # Start BGM after the quieter intro, on a stable stretch.
    start = int(52.0 * 44100)  # will resample first; use seconds after resample
    bgm_start = int(52.0 * SR)
    need = n + SR
    if bgm_start + need > len(bgm):
        bgm_start = max(0, len(bgm) - need)
    bed = bgm[bgm_start : bgm_start + n].copy()
    if len(bed) < n:
        bed = np.pad(bed, ((0, n - len(bed)), (0, 0)))

    # voice envelope for ducking
    mono = np.abs(voice).mean(axis=1)
    win = int(0.04 * SR)
    kernel = np.ones(win, dtype=np.float32) / win
    env = np.convolve(mono, kernel, mode="same")
    env = env / (np.percentile(env, 95) + 1e-6)
    env = np.clip(env, 0, 1)
    duck = 0.22 + 0.78 * (1 - env)  # quieter while speaking
    # smooth duck
    duck = np.convolve(duck, np.ones(int(0.08 * SR)) / int(0.08 * SR), mode="same")
    bed *= duck[:, None]
    bed *= 0.16  # base level under voice

    fade = int(0.5 * SR)
    bed[:fade] *= np.linspace(0, 1, fade)[:, None]
    tail = int(1.4 * SR)
    bed[-tail:] *= np.linspace(1, 0, tail)[:, None]

    sfx = np.zeros((n, 2), dtype=np.float32)
    for t in [2.92, 6.14, 7.92, 10.18, 12.80, 20.16, 30.38, 41.50, 45.22, 55.38]:
        place(sfx, whoosh(), t)
    place(sfx, tick(0.06), 6.56)  # 72 GPU count lands
    place(sfx, tick(0.05), 19.70)  # 8x label
    place(sfx, tick(0.045), 35.20)  # bit flip
    place(sfx, tick(0.04), 43.96)  # 2027

    mix = voice * 0.95 + bed + sfx
    peak = np.max(np.abs(mix))
    if peak > 0.95:
        mix *= 0.95 / peak
    out = ROOT / "work/mix.wav"
    sf.write(out, mix, SR)
    print("wrote", out, "peak", float(np.max(np.abs(mix))), "rms", float(np.sqrt(np.mean(mix ** 2))))

    # light loudness polish
    polished = ROOT / "work/mix_ln.wav"
    subprocess.run([
        "ffmpeg", "-y", "-i", str(out),
        "-af", "loudnorm=I=-15:TP=-1.5:LRA=11",
        "-ar", "48000", "-ac", "2",
        str(polished),
    ], check=True)
    print("wrote", polished)


if __name__ == "__main__":
    main()
