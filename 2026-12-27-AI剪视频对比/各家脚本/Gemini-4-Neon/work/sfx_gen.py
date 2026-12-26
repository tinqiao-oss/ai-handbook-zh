import os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

os.makedirs("work/sfx", exist_ok=True)
SR = 48000

def save_wav(name, stereo):
    peak = np.max(np.abs(stereo)) + 1e-9
    stereo = stereo / peak * 0.85
    sf.write(f"work/sfx/{name}.wav", stereo.astype(np.float32), SR, subtype="PCM_16")
    print(f"[SFX] {name}.wav ({len(stereo)/SR:.2f}s)")

def make_pink_noise(n, seed=42):
    rng = np.random.default_rng(seed)
    white = rng.standard_normal(n)
    # Voss-like 1/f shaping in FFT
    X = np.fft.rfft(white)
    freqs = np.fft.rfftfreq(n, 1/SR)
    scale = 1.0 / np.maximum(freqs, 20.0) ** 0.5
    scale[0] = 0.0
    pink = np.fft.irfft(X * scale, n=n)
    return pink / (np.max(np.abs(pink)) + 1e-9)

# 1. Silky modern tech whoosh (for smooth card / layout transitions)
def gen_whoosh(dur=0.42, f_low=260, f_high=1800, seed=10):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.sin(np.pi * (t / dur)) ** 1.8
    # Subtle stereo pink noise swept via time-varying blend of low/mid/high bands
    pL = make_pink_noise(n, seed)
    pR = make_pink_noise(n, seed + 1)
    sos_lo = butter(3, [140, 650], btype="bandpass", fs=SR, output="sos")
    sos_hi = butter(3, [650, f_high], btype="bandpass", fs=SR, output="sos")
    sweep = np.sin(np.pi * (t / dur)) ** 2
    sigL = (sosfilt(sos_lo, pL) * (1 - 0.4 * sweep) + sosfilt(sos_hi, pL) * sweep * 1.1) * env
    sigR = (sosfilt(sos_lo, pR) * (1 - 0.4 * sweep) + sosfilt(sos_hi, pR) * sweep * 1.1) * env
    # Add silky sub-sine body
    sub_f = np.linspace(95, 165, n)
    sub = np.sin(2 * np.pi * np.cumsum(sub_f) / SR) * env * 0.25
    return np.stack([sigL + sub, sigR + sub], axis=1)

# 2. Crisp glass/marimba UI pop (for numbers, cards, badges appearing)
def gen_pop(f0=520, f1=780, dur=0.14):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    freq = f0 + (f1 - f0) * (1 - np.exp(-t * 35))
    phase = 2 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-t * 28) * (1 - np.exp(-t * 450))
    sig = (np.sin(phase) + 0.28 * np.sin(2 * phase) * np.exp(-t * 45)) * env
    return np.stack([sig, sig * 0.96], axis=1)

# 3. Clean tech chime / shimmer (opening hook & closing beam)
def gen_chime(freqs=(523.25, 659.25, 783.99, 1046.5), dur=1.1):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    sigL = np.zeros(n)
    sigR = np.zeros(n)
    for i, f in enumerate(freqs):
        delay = i * 0.045
        ti = np.maximum(0, t - delay)
        mask = (t >= delay).astype(float)
        env = mask * np.exp(-ti * (3.2 + i * 0.5)) * (1 - np.exp(-ti * 180))
        pan = 0.35 + 0.3 * (i / max(1, len(freqs) - 1))
        wave = (np.sin(2 * np.pi * f * ti) + 0.18 * np.sin(4 * np.pi * f * ti) * np.exp(-ti * 8)) * env
        sigL += wave * (1 - pan * 0.3)
        sigR += wave * (0.7 + pan * 0.3)
    return np.stack([sigL, sigR], axis=1)

# 4. Solar / power charge swell (for 8x bar rising)
def gen_charge(dur=0.85):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    f = np.linspace(220, 660, n)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = (t / dur) ** 1.3 * np.exp(-np.maximum(0, t - dur * 0.72) * 14)
    sig = (np.sin(ph) * 0.6 + np.sin(ph * 1.5) * 0.3 + np.sin(ph * 2.0) * 0.15) * env
    return np.stack([sig, sig], axis=1)

# 5. Cosmic ray impact + subtle digital bit-flip glitch
def gen_cosmic_zap(dur=0.38):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    # High-to-low plasma streak + sub thump + 2 tiny crisp digital ticks
    f_sweep = 2600 * np.exp(-t * 16) + 90
    ph = 2 * np.pi * np.cumsum(f_sweep) / SR
    env = np.exp(-t * 12) * (1 - np.exp(-t * 600))
    streak = np.sin(ph) * env * 0.6
    # Sub impact thump
    sub = np.sin(2 * np.pi * (110 * np.exp(-t * 8)) * t) * np.exp(-t * 15) * 0.7
    # Digital bit-flip blip at t=0.08s
    bt = np.maximum(0, t - 0.08)
    bmask = (t >= 0.08) & (t < 0.16)
    blip = np.where(bmask, np.sin(2 * np.pi * 1320 * bt) * np.exp(-bt * 45) * 0.45, 0.0)
    sigL = streak + sub + blip * 1.0
    sigR = streak * 0.88 + sub + blip * 0.75
    return np.stack([sigL, sigR], axis=1)

# 6. ECC self-healing confirmation (warm crystalline fifth resolve)
def gen_heal(dur=0.65):
    return gen_chime(freqs=(440.0, 659.25, 880.0), dur=dur)

# 7. Constellation ping cascade (delicate orbital nodes lighting up)
def gen_constellation_pings(dur=1.4):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    notes = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66]
    sigL = np.zeros(n)
    sigR = np.zeros(n)
    for i, f in enumerate(notes):
        t0 = i * 0.13
        ti = np.maximum(0, t - t0)
        mask = (t >= t0).astype(float)
        env = mask * np.exp(-ti * 10) * (1 - np.exp(-ti * 300))
        w = np.sin(2 * np.pi * f * ti) * env * 0.45
        pan = (i % 2) * 0.4 + 0.3
        sigL += w * (1 - pan * 0.35)
        sigR += w * (0.65 + pan * 0.35)
    return np.stack([sigL, sigR], axis=1)

# 8. Soft thermal warning low pulse
def gen_thermal_pulse(dur=0.45):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.sin(np.pi * t / dur) ** 1.5
    sig = (np.sin(2 * np.pi * 140 * t) * 0.6 + np.sin(2 * np.pi * 210 * t) * 0.25) * env
    return np.stack([sig, sig], axis=1)

save_wav("whoosh_soft", gen_whoosh(0.42, 240, 1750, seed=11))
save_wav("whoosh_fast", gen_whoosh(0.28, 320, 2200, seed=22))
save_wav("pop_light", gen_pop(480, 740, 0.13))
save_wav("pop_bright", gen_pop(620, 960, 0.15))
save_wav("chime_open", gen_chime((523.25, 659.25, 783.99, 1046.5), 1.05))
save_wav("chime_close", gen_chime((587.33, 739.99, 880.0, 1174.66), 1.25))
save_wav("charge_up", gen_charge(0.85))
save_wav("cosmic_zap", gen_cosmic_zap(0.38))
save_wav("ecc_heal", gen_heal(0.65))
save_wav("constellation_pings", gen_constellation_pings(1.35))
save_wav("thermal_pulse", gen_thermal_pulse(0.45))
print("All SFX synthesized cleanly!")
