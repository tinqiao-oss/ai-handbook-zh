"""final compositor (torch): plates -> room -> back overlay -> presenter -> front overlay -> grain
usage: compose.py --frames 0,100,200 --out work/frames/c        (stills)
       compose.py --range 0 1843 --video work/out/seg.mp4       (video, lossless-ish intermediate)"""
import argparse, os, subprocess, sys, math, time, threading, queue
import cv2, numpy as np, torch, torch.nn.functional as F
sys.path.insert(0, 'work/scripts')
from framemap import MAP
import timeline as TL
cv2.setNumThreads(4)
W, H = 1080, 1920; X0 = 660; FS = 0.8        # stored crop: 4K x 660..3360 scaled by 0.8
HX, CY = 2010, 1730                          # reference points of the presenter in 4K (head centre x, chin y)

ap = argparse.ArgumentParser()
ap.add_argument('--frames'); ap.add_argument('--range', nargs=2, type=int); ap.add_argument('--out', default='work/frames/c'); ap.add_argument('--video')
ap.add_argument('--dev', default='cuda'); ap.add_argument('--ov', default='work/ov'); ap.add_argument('--noov', action='store_true'); ap.add_argument('--preview', action='store_true')
ap.add_argument('--fmt', default='jpg'); A = ap.parse_args()
dev = torch.device(A.dev); torch.set_grad_enabled(False); DT = torch.float32

def T(a): return torch.from_numpy(a).to(dev).permute(2, 0, 1)[None].to(DT) / 255 if a.ndim == 3 else torch.from_numpy(a).to(dev)[None, None].to(DT) / 255
def rd(p, f=cv2.IMREAD_COLOR):
    a = cv2.imread(p, f)
    if a is None: raise FileNotFoundError(p)
    return a[..., ::-1].copy() if a.ndim == 3 and a.shape[2] == 3 else a
def ss(x, a, b): t = ((x - a) / (b - a)).clamp(0, 1); return t * t * (3 - 2 * t)
def gk(s): r = max(1, int(math.ceil(s * 3))); x = torch.arange(-r, r + 1, device=dev, dtype=DT); k = torch.exp(-x * x / (2 * s * s)); return k / k.sum(), r
def blur(x, s):
    if s < 0.05: return x
    d = 1
    while s / d > 6: d *= 2
    y = F.interpolate(x, scale_factor=1 / d, mode='area') if d > 1 else x
    k, r = gk(s / d); c = y.shape[1]
    y = F.conv2d(F.pad(y, (r, r, 0, 0), mode='replicate' if y.shape[3] > r else 'constant'), k.view(1, 1, 1, -1).expand(c, 1, 1, -1), groups=c)
    y = F.conv2d(F.pad(y, (0, 0, r, r), mode='replicate' if y.shape[2] > r else 'constant'), k.view(1, 1, -1, 1).expand(c, 1, -1, 1), groups=c)
    return F.interpolate(y, size=x.shape[2:], mode='bilinear', align_corners=False) if d > 1 else y

yy, xx = torch.meshgrid(torch.arange(H, device=dev, dtype=DT) + 0.5, torch.arange(W, device=dev, dtype=DT) + 0.5, indexing='ij')
def warp(img, sx, ox, sy, oy, pad='zeros', stretch=0):
    """sample img so that out = s*src + o. handles minification with a pre-blur.
    stretch: the last rows of the source run on downwards, slower and slower (shirt pleats are vertical, so this reads as more shirt)"""
    h, w = img.shape[2:]
    if sx < 0.9: img = blur(img, 0.48 * math.sqrt(1 / (sx * sx) - 1))
    v = (yy - oy) / sy
    if stretch: v0 = h - 2 - stretch; d = (v - v0).clamp(min=0); v = torch.where(v > v0, v0 + stretch * (1 - torch.exp(-d / stretch)), v)
    gx = (xx - ox) / sx / w * 2 - 1; gy = v / h * 2 - 1
    return F.grid_sample(img, torch.stack((gx, gy), -1)[None], mode='bicubic' if sx > 0.6 else 'bilinear', padding_mode=pad, align_corners=False).clamp(0, 1)

def s2l(x): return torch.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
def l2s(x): x = x.clamp(0, 1); return torch.where(x <= 0.0031308, x * 12.92, 1.055 * x.clamp(min=1e-6) ** (1 / 2.4) - 0.055)
LUM = torch.tensor([0.2126, 0.7152, 0.0722], device=dev, dtype=DT).view(1, 3, 1, 1)
def sat(x, k): l = (x * LUM).sum(1, True); return l + (x - l) * k

room_img = T(rd('work/comp/room.png'))
stars = T(rd('work/renders/stars/0001.png'))
import json; NG = json.load(open('work/comp/n_gain.json'))

def fg_est(I, a):
    """foreground colour estimate (blur fusion, two radii) so that brown room light does not stick to hair edges"""
    Fg, B = I, I
    for s in (22.0, 3.0):
        da = blur(a, s); Fb = blur(Fg * a, s) / (da + 1e-4); Bb = blur(B * (1 - a), s) / (1 - da + 1e-4)
        Fg = (Fb + a * (I - a * Fb - (1 - a) * Bb)).clamp(0, 1); B = Bb
    return Fg

def shot_path(p):
    if p['s'] == 'N': return f"work/renders/N/{p['f']:04d}.jpg"
    q = f"work/renders/{p['s']}/{p['f']:04d}.png"
    if os.path.exists(q) or not A.preview: return q
    import glob
    c = [g for d in glob.glob(f"work/renders/p{p['s']}*") for g in glob.glob(d + '/*.png')]   # nearest preview frame
    return min(c, key=lambda g: abs(int(os.path.basename(g)[:-4]) - p['f'])) if c else q

def body(n):
    """(rows of the footage used, length of the soft stretch that carries the shirt on below them). changes only while the presenter is off screen"""
    if 1000 <= n < 1300: return 1672, 90      # a fingertip touches the last rows at 1084-1086
    if 300 <= n < 440 or n >= 1450: return 1728, 34      # a hand comes in here: keep every real row
    return 1728, 80

def load(n):
    s = MAP[n]; d = dict(n=n); S, cx, ch = TL.presenter(n)
    d['vis'] = ch - 1280 * S < H + 10
    if d['vis']: k = body(n)[0]; d['rgb'] = rd(f'work/face/rgb/{s:05d}.jpg')[:k]; d['a'] = rd(f'work/face/matte/{s:05d}.png', 0)[:k]
    d['pl'] = [(p, rd(shot_path(p)) if p['s'] != 'stars' else None) for p in TL.plates(n) if p['al'] > 0.002]
    if not A.noov:
        o = cv2.imread(f'{A.ov}/{n:04d}.png', cv2.IMREAD_UNCHANGED)          # left half: behind the presenter, right half: in front
        if o is None:
            if not A.preview: raise FileNotFoundError(f'overlay {n}')
        else: o = cv2.cvtColor(o, cv2.COLOR_BGRA2RGBA); d['b'], d['f'] = o[:, :W], o[:, W:]
    return d

def over(dst, ov):
    o = torch.from_numpy(ov).to(dev).permute(2, 0, 1)[None].to(DT) / 255; a = o[:, 3:4]
    return dst * (1 - a) + o[:, :3] * a

def render(d):
    n = d['n']; S, cx, ch = TL.presenter(n); t = n / 30
    # ----- plates (sRGB domain blends keep the glow soft) -----
    c = torch.zeros(1, 3, H, W, device=dev, dtype=DT)
    for p, im in d['pl']:
        if p['s'] == 'stars':
            sc = 0.96 + 0.05 * n / 1843; x = warp(stars, sc, W / 2 - stars.shape[3] / 2 * sc, sc, H / 2 - stars.shape[2] / 2 * sc - 40 + 0.02 * n)
            x = x + torch.tensor([0.010, 0.016, 0.030], device=dev, dtype=DT).view(1, 3, 1, 1) * (1.4 - yy / H)
        else:
            x = T(im); s0 = W / x.shape[3]; z = p['zoom']
            if p['s'] == 'N':                       # the camera steps its iris every 5 frames during lift-off: even that out, leave clipped flame alone
                g = NG.get(str(p['f']), 1.0); xl = s2l(x); lm = (xl * LUM).sum(1, True); x = l2s(xl * (1 + (g - 1) * (1 - ss(lm, 0.40, 0.85))))
            if p['blur'] > 0.1: x = blur(x, p['blur'] / s0)
            if abs(z - 1) > 1e-4 or abs(s0 - 1) > 1e-4 or p['dx'] or p['dy']: x = warp(x, s0 * z, W / 2 * (1 - z) + p['dx'], s0 * z, H / 2 * (1 - z) + p['dy'])
            if p['gain'] != 1: x = x * p['gain']
            if p['s'] in ('E', 'F', 'J'): fy = dict(E=(860, 1130), F=(860, 1130), J=(900, 1170))[p['s']]; x = x * (1 - ss(yy, *fy))[None, None]
        c = c * (1 - p['al']) + x * p['al']
    wr, wg, wb, wa = TL.wash(n); tint = torch.tensor([wr, wg, wb], device=dev, dtype=DT).view(1, 3, 1, 1)
    # ----- room -----
    sx = S / FS; ox = cx + S * (X0 - HX); oy = ch - S * CY
    ro, r0, r1 = TL.room(n)
    if ro > 0.003:
        r = warp(blur(room_img, 2.2), sx, ox, sx, oy, 'border'); r = s2l(r)
        r = sat(r, 0.86) * torch.tensor([0.86, 0.94, 1.12], device=dev, dtype=DT).view(1, 3, 1, 1)
        g = 0.44 * TL.roomgain(n); vx = (xx - W / 2) / (W * 0.62); vy = (yy - 1000) / 900
        r = r * g * (1 - 0.55 * (vx * vx + vy * vy).clamp(0, 1)); lum = (r * LUM).sum(1, True)
        if wa > 0.5: r = r * (1 - 0.62 * (wa - 0.5) * 2) + lum * tint * 1.5 * 0.62 * (wa - 0.5) * 2
        r = l2s(r); m = ro * ss(yy, r0, r1)[None, None]
        c = c * (1 - m) + r * m
    # ----- base falls into the dark so subtitles always sit on a calm area -----
    kp = max(0.0, min(1.0, (H + 400 - ch) / 900)); c = c * (1 - 0.62 * (1 - kp) * ss(yy, 1300, 1640)[None, None])   # continuous while the presenter slides in or out
    if d['vis']:
        k = kp; base = torch.tensor([0.020, 0.028, 0.048], device=dev, dtype=DT).view(1, 3, 1, 1)
        g = ss(yy, 1180, 1640)[None, None] * 0.92 * k; c = c * (1 - g) + base * g
    if 'b' in d: c = over(c, d['b'])
    # ----- presenter -----
    if d['vis']:
        I = T(d['rgb']); a = T(d['a']); fg = fg_est(I, a)
        a = ((a - 0.03) / 0.94).clamp(0, 1); f4 = torch.cat((fg * a, a), 1)
        f4 = warp(f4, sx, ox, sx, oy, stretch=body(n)[1]); am = f4[:, 3:4]; f = (f4[:, :3] / am.clamp(min=1e-3)).clamp(0, 1)
        a = am
        fl = s2l(f) * 1.10
        # lamp spill on dark hair: pull the outline back to neutral, skin is left alone
        q0 = S / 0.45; e = ss(1 - blur(a, 4.5 * q0), 0.02, 0.42) * a; lm = (fl * LUM).sum(1, True); ref = blur(lm * a, 9 * q0) / (blur(a, 9 * q0) + 1e-3); hair = 1 - ss(ref, 0.05, 0.17)
        k = e * hair; l0 = lm; fl = (l0 + (fl - l0) * (1 - 0.82 * k)) * (1 - 0.30 * k)
        fl = sat(fl, 0.95) * torch.tensor([0.95, 0.99, 1.07], device=dev, dtype=DT).view(1, 3, 1, 1)
        # soft contrast around skin mid tones
        fl = fl * (0.90 + 0.25 * ss((fl * LUM).sum(1, True), 0.0, 0.35))
        # rim: light of the scene catches the outline, stronger near the top
        q = S / 0.45; b1 = blur(a, 2.6 * q); er = (a - b1).clamp(0, 1); k1 = max(1, int(5 * q)); up = (b1 - F.pad(b1, (0, 0, k1, 0))[:, :, :H]).clamp(0, 1)
        lx = 0.55 + 0.45 * ss(xx, 200, 900)[None, None]                                              # stronger on one side, like a real back light
        rim = (er * 0.55 + up * 1.1) * a * lx * (1 - 0.7 * ss(yy, 1150, 1450)[None, None]); fl = fl + tint * rim * (0.05 + 0.9 * (fl * LUM).sum(1, True).clamp(0, 0.35)) * 1.5 * wa
        if wa > 0.5: fl = fl * (1 + (tint / tint.max() - 1) * 0.34 * (wa - 0.5) * 2)
        yb = ch + 430 * S; fl = fl * (1 - 0.97 * ss(yy, 1400, yb + 120)[None, None])                        # body sinks into the base
        f = l2s(fl)
        sh = blur(a, 46 * S / 0.45); c = c * (1 - 0.26 * sh * (1 - a))                              # separation shadow
        c = c * (1 - a) + f * a
        g = 0.96 * min(1.0, 3 * kp) * ss(yy, 1480, ch + 430 * S + 150)[None, None]; c = c * (1 - g) + base * g
    if 'f' in d: c = over(c, d['f'])
    # ----- dither/grain: keeps dark gradients free of banding after compression -----
    gen = torch.Generator(device=dev).manual_seed(1000 + n); nz = torch.randn(1, 1, H, W, generator=gen, device=dev) * 0.75 + torch.randn(1, 3, H, W, generator=gen, device=dev) * 0.35
    c = c * 255 + nz * (0.6 + 0.8 * (1 - (c * LUM).sum(1, True)))
    return c.clamp(0, 255).round().byte()[0].permute(1, 2, 0).cpu().numpy()

if __name__ == '__main__':
    if A.frames or not A.video:
        fr = [int(x) for x in A.frames.split(',')] if A.frames else list(range(*A.range))
        os.makedirs(A.out, exist_ok=True)
        for n in fr:
            t0 = time.time(); im = render(load(n)); cv2.imwrite(f'{A.out}/{n:04d}.{A.fmt}', im[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 93])
        print('ok', len(fr), round(time.time() - t0, 2), 's last')
    else:
        a, b = A.range; q = queue.Queue(12); err = []
        def feeder(k, step):
            for n in range(a + k, b, step):
                try: slots[n] = load(n)
                except Exception as e: err.append((n, repr(e))); slots[n] = None
        from concurrent.futures import ThreadPoolExecutor
        ex = ThreadPoolExecutor(6); fut = {}
        p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '10', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', A.video], stdin=subprocess.PIPE)
        t0 = time.time()
        for n in range(a, b):
            for m in range(n, min(b, n + 12)):
                if m not in fut: fut[m] = ex.submit(load, m)
            im = render(fut.pop(n).result()); p.stdin.write(im.tobytes())
            if (n - a) % 100 == 99: print(n + 1, round((time.time() - t0) / (n - a + 1), 3), 's/f', flush=True)
        p.stdin.close(); rc = p.wait(); print('done', rc, round(time.time() - t0, 1), flush=True)
