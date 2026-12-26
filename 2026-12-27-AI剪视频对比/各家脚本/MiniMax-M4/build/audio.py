import json, wave, sys, os
import numpy as np

SR = 48000
FPS = 30
SPF = SR // FPS
TL = json.load(open('build/timeline.json', encoding='utf-8'))
A = TL['a']
TOTAL = TL['total_frames'] * SPF
rng = np.random.default_rng(20261224)

def read_wav(path):
    w = wave.open(path, 'rb')
    n, ch, sw, sr = w.getnframes(), w.getnchannels(), w.getsampwidth(), w.getframerate()
    raw = w.readframes(n); w.close()
    assert sr == SR, (path, sr)
    if sw == 2:
        x = np.frombuffer(raw, dtype='<i2').astype(np.float32) / 32768.0
    elif sw == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        v = b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16)
        v = np.where(v >= 1 << 23, v - (1 << 24), v)
        x = v.astype(np.float32) / 8388608.0
    else:
        x = np.frombuffer(raw, dtype='<i4').astype(np.float32) / 2147483648.0
    x = x.reshape(-1, ch)
    if ch == 1:
        x = np.repeat(x, 2, axis=1)
    return x

def write_wav(path, x):
    x = np.clip(x, -1, 1)
    d = (rng.random(x.shape) - rng.random(x.shape)) / 32768.0
    y = np.round((x + d) * 32767.0).astype('<i2')
    w = wave.open(path, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(y.tobytes()); w.close()

def db(x):
    return 20 * np.log10(max(float(x), 1e-9))

def frame_rms(x, hop):
    n = len(x) // hop
    return np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(axis=1) + 1e-12)

# ------------------------------------------------------------------ voice
raw = read_wav('work/raw48.wav')
print('raw audio', raw.shape, 'noise floor 52-59s: %.1f dBFS' % db(np.sqrt((raw[int(52.5 * SR):int(58.5 * SR)] ** 2).mean())))
voice = np.zeros((TOTAL, 2), np.float32)
fi, fo = int(0.012 * SR), int(0.025 * SR)
win_i = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, fi))
win_o = 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, fo))
for p in TL['pieces']:
    s0 = int(round(p['src_in'] * SR)); n = p['n'] * SPF
    seg = raw[s0:s0 + n].copy()
    if len(seg) < n:
        seg = np.vstack([seg, np.zeros((n - len(seg), 2), np.float32)])
    seg[:fi] *= win_i[:, None]; seg[-fo:] *= win_o[:, None]
    voice[p['f0'] * SPF:p['f0'] * SPF + n] = seg
write_wav('work/voice_raw.wav', voice)
print('voice_raw written', voice.shape)

# ------------------------------------------------------------------ key of the music (for pitched sfx)
def estimate_key(x):
    n, hop = 16384, 8192
    f = np.fft.rfftfreq(n, 1 / SR)
    valid = (f > 60) & (f < 2000)
    pc = np.round(12 * np.log2(f[valid] / 440.0) + 69).astype(int) % 12
    chroma = np.zeros(12)
    for i in range(0, len(x) - n, hop):
        mag = np.abs(np.fft.rfft(x[i:i + n] * np.hanning(n)))[valid]
        np.add.at(chroma, pc, mag ** 2)
    chroma /= chroma.sum()
    maj = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
    mnr = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
    best = (-9, 0, 'maj')
    for k in range(12):
        for name, prof in (('maj', maj), ('min', mnr)):
            c = np.corrcoef(np.roll(prof, k), chroma)[0, 1]
            if c > best[0]:
                best = (c, k, name)
    return best, chroma

bgm = read_wav('work/bgm48.wav')[:TOTAL]
if len(bgm) < TOTAL:
    bgm = np.vstack([bgm, np.zeros((TOTAL - len(bgm), 2), np.float32)])
key, chroma = estimate_key(bgm.mean(axis=1))
print('music key: pc=%d %s corr=%.2f' % (key[1], key[2], key[0]))
K = (key[1] + (3 if key[2] == 'min' else 0)) % 12    # relative major tonic
TONIC5 = 523.25 * 2 ** (K / 12)
FIFTH5 = TONIC5 * 1.5
NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
print('sfx tonic %s = %.1f Hz' % (NAMES[K % 12], TONIC5))

# ------------------------------------------------------------------ sfx synthesis
def sine(f, n, ph=0.0):
    return np.sin(2 * np.pi * f * np.arange(n) / SR + ph)

def sweep(f0, f1, n, curve=1.0):
    u = np.linspace(0, 1, n) ** curve
    return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** u) / SR)

def fade(sig, a=0.004, r=0.01):
    n = len(sig); na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    sig = sig.copy()
    sig[:na] *= np.linspace(0, 1, na); sig[n - nr:] *= np.linspace(1, 0, nr)
    return sig

def band_noise(n, lo, hi):
    x = rng.standard_normal(n)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR)
    g = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 6) / (1 + (f / hi) ** 6)
    y = np.fft.irfft(X * g, n)
    return y / (np.abs(y).max() + 1e-9)

def whoosh(dur, f0, f1, width=0.8, peak=0.6):
    n = int(dur * SR); hop, win = 256, 1024
    x = rng.standard_normal(n + win); w = np.hanning(win)
    out = np.zeros(n + win)
    f = np.fft.rfftfreq(win, 1 / SR); lf = np.log2(np.maximum(f, 20))
    for i in range(0, n, hop):
        u = i / n
        fc = np.log2(f0) + (np.log2(f1) - np.log2(f0)) * u
        g = np.exp(-0.5 * ((lf - fc) / width) ** 2)
        out[i:i + win] += np.fft.irfft(np.fft.rfft(x[i:i + win] * w) * g, win) * w
    out = out[:n]; u = np.linspace(0, 1, n)
    e = np.where(u < peak, (u / peak) ** 2, ((1 - u) / (1 - peak)) ** 1.5)
    out = out * e
    return out / (np.abs(out).max() + 1e-9)

def tick(f=1800, dur=0.035):
    n = int(dur * SR)
    s = sine(f, n) * np.exp(-np.arange(n) / (0.008 * SR)) + 0.3 * band_noise(n, 3000, 9000) * np.exp(-np.arange(n) / (0.003 * SR))
    return fade(s / np.abs(s).max(), 0.0005, 0.005)

def pop(f=700, dur=0.11):
    n = int(dur * SR)
    s = sweep(f * 1.9, f, n, 0.35) * np.exp(-np.arange(n) / (0.028 * SR))
    return fade(s, 0.001, 0.01)

def bell(f, dur=0.9, bright=0.35):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.22) + bright * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.10) + 0.18 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t / 0.06)
    return fade(s / np.abs(s).max(), 0.002, 0.05)

def thump(f0=95, f1=42, dur=0.42, noise=0.35):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sweep(f0, f1, n, 0.5) * np.exp(-t / 0.11)
    s += noise * band_noise(n, 80, 900) * np.exp(-t / 0.035)
    return fade(s / np.abs(s).max(), 0.001, 0.05)

def buzz(dur=0.24, f=148):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sign(np.sin(2 * np.pi * f * t)) * 0.6 + np.sign(np.sin(2 * np.pi * f * 1.06 * t)) * 0.4
    X = np.fft.rfft(s); fr = np.fft.rfftfreq(n, 1 / SR)
    s = np.fft.irfft(X / (1 + (fr / 1400) ** 4), n)
    e = np.minimum(1, np.minimum(t / 0.008, (dur - t) / 0.05))
    s = s * e
    return s / np.abs(s).max()

def glitch(dur=0.2):
    n = int(dur * SR); out = np.zeros(n); pos = 0
    for k in range(5):
        m = int(rng.uniform(0.018, 0.04) * SR)
        f = rng.choice([220, 330, 440, 660, 880, 1320])
        hold = max(2, int(SR / f / rng.uniform(1.5, 6)))
        seg = np.repeat(rng.uniform(-1, 1, m // hold + 1), hold)[:m]
        out[pos:pos + m] = seg * np.hanning(m)
        pos += m + int(rng.uniform(0.004, 0.02) * SR)
        if pos >= n - 100:
            break
    return fade(out / (np.abs(out).max() + 1e-9), 0.001, 0.01)

def chime(f1, f2, gap=0.11, dur=0.8):
    n = int(dur * SR); out = np.zeros(n)
    a = bell(f1, dur); b = bell(f2, dur - gap)
    out[:len(a)] += a * 0.8
    g = int(gap * SR); out[g:g + len(b)] += b
    return out / np.abs(out).max()

def riser(dur, f0, f1):
    n = int(dur * SR); u = np.linspace(0, 1, n)
    s = sweep(f0, f1, n, 1.4) * (0.25 + 0.75 * u ** 1.5) + 0.5 * whoosh(dur, 300, 5000, 0.7, 0.9) * u ** 1.5
    s *= np.minimum(1, (1 - u) / 0.04)
    return s / np.abs(s).max()

def rumble(dur):
    n = int(dur * SR); u = np.linspace(0, 1, n)
    s = band_noise(n, 35, 260) * (0.15 + 0.85 * u ** 1.6) + 0.35 * band_noise(n, 400, 2600) * u ** 2.5 * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * u * dur))
    s *= np.minimum(1, (1 - u) / 0.10)
    return s / np.abs(s).max()

def pulse(f=170, dur=0.34):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.09) + 0.4 * band_noise(n, 500, 2200) * np.exp(-t / 0.05)
    return fade(s / np.abs(s).max(), 0.004, 0.04)

def ping(f, dur=0.7):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.16)
    d = int(0.17 * SR); s[d:] += 0.35 * s[:-d].copy()
    return fade(s / np.abs(s).max(), 0.003, 0.08)

def chord(freqs, dur=1.6):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for i, f in enumerate(freqs):
        s += np.sin(2 * np.pi * f * t) * np.exp(-t / (0.55 - 0.06 * i)) / (1 + 0.4 * i)
    s *= np.minimum(1, t / 0.02)
    return fade(s / np.abs(s).max(), 0.004, 0.2)

sfx = np.zeros((TOTAL, 2), np.float32)
events = []

def add(t, sig, gain, pan=0.0, pan2=None, name=''):
    i0 = int(round(t * SR))
    if i0 >= TOTAL or i0 < 0:
        return
    sig = sig[:TOTAL - i0]
    p = np.linspace(pan, pan if pan2 is None else pan2, len(sig))
    ang = (p + 1) * np.pi / 4
    sfx[i0:i0 + len(sig), 0] += (sig * np.cos(ang) * gain * 1.4142).astype(np.float32)
    sfx[i0:i0 + len(sig), 1] += (sig * np.sin(ang) * gain * 1.4142).astype(np.float32)
    events.append((round(t, 3), name, round(gain, 3)))

W = lambda t, d, f0, f1, g, p0=-0.35, p1=0.35, pk=0.6, name='whoosh': add(t, whoosh(d, f0, f1, 0.8, pk), g, p0, p1, name)

# A hook
W(0.05, 0.95, 220, 1600, 0.055, name='intro')
W(A['s1_ai'] - 0.14, 0.55, 400, 3200, 0.075, name='cam full>w169')
add(A['s1_ai'], thump(80, 40, 0.36, 0.25), 0.11, 0, name='title1')
add(A['s1_song'], pop(520), 0.05, 0, name='title2')
W(A['s2'] - 0.08, 0.45, 600, 2600, 0.05, name='scene B')
# B server / 72 gpu / one third
W(A['s3a'] - 0.10, 0.36, 800, 3000, 0.045, name='B1>B2')
tA, tB = A['s3a_72'] - 0.55, A['s3a_gpu'] + 0.12
for i in range(24):
    u = i / 23
    add(tA + (tB - tA) * u, tick(1200 * 2 ** (u * 0.9)), 0.032, -0.5 + u, name='gpu tick')
add(A['s3a_gpu'], bell(TONIC5 * 2, 0.9), 0.085, 0, name='72 ding')
W(A['s3b'] - 0.04, 0.4, 500, 2800, 0.05, name='B2>B3')
add(A['s3b_13'], pop(480), 0.07, 0, name='1/3')
# C why
W(10.98, 0.5, 400, 3000, 0.07, name='cam w169>t43')
for i in range(7):
    add(A['s4'] + i * 0.105, tick(1500 + 60 * i), 0.028 if i < 6 else 0.045, -0.3 + i * 0.1, name='char')
for i in range(10):
    add(A['s4_feidian'] - 0.35 + i * 0.085, pop(520 * 2 ** (i / 12)), 0.045, -0.5 + i * 0.11, name='house')
# D solar
W(14.28, 0.5, 350, 2600, 0.07, name='cam t43>pip')
t0, t1 = A['s5_fadian'] - 0.1, A['s5_8'] + 0.1
add(t0, riser(t1 - t0, TONIC5 / 2, TONIC5 * 2), 0.045, 0, name='riser 8x')
add(A['s5_8'], bell(FIFTH5 * 2, 1.0), 0.095, 0.1, name='8x ding')
# E heat
W(21.82, 0.45, 300, 2000, 0.05, name='scene E')
add(A['s6_re'] - 0.05, thump(90, 38, 0.5, 0.3), 0.14, 0, name='heat thump')
W(A['s6_kongqi'] - 0.12, 0.6, 2600, 300, 0.06, 0.4, -0.4, 0.35, name='air off')
add(A['s6_zaikuai'], buzz(), 0.06, 0, name='buzz')
W(A['s6_reliang'] - 0.16, 0.4, 500, 2400, 0.045, name='E2>E3')
for k in range(3):
    add(A['s6_yidian'] + k * 0.36, pulse(), 0.05, 0.2, name='heat pulse')
# F cosmic
W(32.0, 0.5, 350, 2800, 0.07, name='cam pip>w169')
W(A['s7_ray'] - 0.12, 0.9, 2500, 7000, 0.03, 0.6, -0.6, 0.5, name='rays')
add(A['s7_dajin'] + 0.30, thump(110, 36, 0.55, 0.6), 0.17, 0, name='hit chip')
add(A['s7_1'], glitch(), 0.075, 0, name='bit flip')
add(A['s7_cuo'], buzz(), 0.06, 0.2, name='wrong')
n = int(1.0 * SR); t = np.arange(n) / SR
scan = sweep(600, 1500, n, 1.0) * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * t)) * np.minimum(1, t / 0.05) * np.minimum(1, (1.0 - t) / 0.08)
add(A['s7_suoyi'] + 0.15, scan / np.abs(scan).max(), 0.022, -0.3, 0.3, name='scan')
add(A['s7_faxian'], bell(TONIC5 * 2, 0.5, 0.2), 0.07, 0, name='found')
add(A['s7_huifu'], chime(TONIC5 * 2, FIFTH5 * 2), 0.085, 0, name='recovered')
# G launch
W(43.82, 0.4, 500, 2400, 0.045, name='scene G')
add(A['s8_2027'] - 0.05, thump(85, 40, 0.4, 0.3), 0.12, 0, name='2027')
add(A['s8_2027'] + 0.2, rumble(A['s8_end'] + 0.08 - A['s8_2027'] - 0.2), 0.11, 0.3, name='rocket rumble')
W(A['s8_fashe'] - 0.05, 0.7, 300, 2600, 0.085, 0.3, 0.5, 0.7, name='liftoff')
# H china
W(47.40, 0.5, 350, 2800, 0.07, name='cam w169>pip')
add(A['s9_zhijiang'] - 0.03, pop(560), 0.045, -0.3, name='zhijiang')
add(A['s9_santi'] - 0.06, thump(80, 42, 0.36, 0.2), 0.09, 0, name='santi')
W(A['s9_date'] - 0.40, 0.45, 600, 2600, 0.045, name='title up')
for i in range(12):
    add(A['s9_date'] + 0.02 + i * 0.155, pop(600 * 2 ** (i / 12)), 0.05, -0.5 + (i % 4) * 0.33, name='sat pop')
for i in range(6):
    add(A['s9_song'] + i * 0.035, tick(1800 * 2 ** (i / 8), 0.05), 0.025, -0.5 + i * 0.2, name='lime wave')
for i in range(10):
    add(A['s9_yijing'] + 0.06 + i * 0.24, pop(700 * 2 ** (i / 14)), 0.045, 0.3 if i % 2 else -0.3, name='model pop')
# I end
W(57.48, 0.5, 350, 2800, 0.07, name='cam pip>t43')
for i in range(8):
    add(A['s10a_niwen'] + i * 0.09, tick(2200 + 40 * i, 0.03), 0.026, 0.3, name='typing')
add(A['s10b'] - 0.02, ping(TONIC5 * 2), 0.075, 0.4, -0.4, name='uplink ping')
add(A['s10b_weixing'] - 0.06, pop(820), 0.06, -0.4, name='sat pop')
add(A['s10b_huida'], chime(TONIC5, FIFTH5, 0.09, 0.7), 0.085, -0.2, name='answer')
add(A['s10b_end'] + 0.16, chord([TONIC5 / 2, TONIC5, FIFTH5, TONIC5 * 2], 1.7), 0.075, 0, name='end chord')
SFXG = 1.2
write_wav('work/sfx.wav', sfx * SFXG)
print('sfx events', len(events), 'peak %.3f' % np.abs(sfx).max())

# ------------------------------------------------------------------ mix
vp = read_wav('work/voice_proc.wav')[:TOTAL]
if len(vp) < TOTAL:
    vp = np.vstack([vp, np.zeros((TOTAL - len(vp), 2), np.float32)])
vmono = vp.mean(axis=1)
hop = 480
vr = frame_rms(vmono, hop)
act = (20 * np.log10(vr) > -40).astype(float)
k1, k2 = int(0.12 / 0.01), int(0.35 / 0.01)
act = np.convolve(act, np.ones(k1 + k2), mode='full')[k1:k1 + len(act)] > 0
sm = np.zeros(len(act)); a = 0.0
for i, v in enumerate(act):
    a += (float(v) - a) * (0.20 if v > a else 0.05)
    sm[i] = a
duck_db = -7.0 * sm
print('speech active %.1f%% of frames' % (100 * act.mean()))
# level the music
hop2 = 2400
br = frame_rms(bgm.mean(axis=1), hop2)
k = int(1.5 / 0.05)
pw = np.convolve(br ** 2, np.ones(k) / k, mode='same')
env_db = 10 * np.log10(pw + 1e-12)
g_db = np.clip(-24.0 - env_db, -10, 7)
k2 = int(0.6 / 0.05)
g_db = np.convolve(np.pad(g_db, k2, mode='edge'), np.ones(2 * k2 + 1) / (2 * k2 + 1), mode='valid')
xs = np.arange(len(g_db)) * hop2 + hop2 / 2
gs = np.interp(np.arange(TOTAL), xs, 10 ** (g_db / 20))
xs2 = np.arange(len(duck_db)) * hop + hop / 2
ds = np.interp(np.arange(TOTAL), xs2, 10 ** (duck_db / 20))
tt = np.arange(TOTAL) / SR
fadeb = np.minimum(1, tt / 0.25) * np.clip((TL['duration'] - 0.05 - tt) / 2.4, 0, 1) ** 1.5
bgm_m = bgm * (gs * ds * fadeb)[:, None]
print('bgm gain range %.1f .. %.1f dB' % (g_db.min(), g_db.max()))
mix = vp + bgm_m + sfx * SFXG
pk = np.abs(mix).max()
print('premix peak %.3f' % pk)
if pk > 0.97:
    mix *= 0.97 / pk
write_wav('work/mix_pre.wav', mix)
write_wav('work/stem_bgm.wav', bgm_m)
write_wav('work/stem_sfx.wav', sfx * SFXG)

# ------------------------------------------------------------------ report
rep = []
def rdb(x):
    return db(np.sqrt((x ** 2).mean()))
rep.append('sec  voice  bgm   sfx   (dBFS RMS per 2s window, premix)')
for s in range(0, int(TL['duration']), 2):
    a0, a1 = s * SR, min(TOTAL, (s + 2) * SR)
    rep.append('%2d  %6.1f %6.1f %6.1f' % (s, rdb(vp[a0:a1]), rdb(bgm_m[a0:a1]), rdb(sfx[a0:a1] * SFXG)))
open('work/audio_report.txt', 'w', encoding='utf-8').write('\n'.join(rep) + '\n')
json.dump(events, open('work/sfx_events.json', 'w', encoding='utf-8'), ensure_ascii=False)

# ------------------------------------------------------------------ loudness
import subprocess, re
def measure(path):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    s = p.stderr
    I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', s)[-1])
    TP = float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', s)[-1])
    LRA = float(re.findall(r'LRA:\s+(-?[\d.]+) LU', s)[-1])
    return I, TP, LRA
I, TP, LRA = measure('work/mix_pre.wav')
g = -14.5 - I
print('premix  I=%.1f LUFS  TP=%.1f dBFS  LRA=%.1f  -> gain %+.2f dB' % (I, TP, LRA, g))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'work/mix_pre.wav', '-af',
                'volume=%.2fdB,alimiter=limit=0.84:level=false:attack=3:release=60' % g,
                '-ar', '48000', '-c:a', 'pcm_s16le', 'work/mix_final.wav'], check=True)
I2, TP2, LRA2 = measure('work/mix_final.wav')
print('final   I=%.1f LUFS  TP=%.1f dBFS  LRA=%.1f' % (I2, TP2, LRA2))
print('done')
