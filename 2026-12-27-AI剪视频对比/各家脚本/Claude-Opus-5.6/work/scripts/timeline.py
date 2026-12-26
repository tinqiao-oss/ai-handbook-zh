"""one place for every per-frame track: presenter transform, room, plates, grading. Exported to JSON for the overlay page."""
import json, math, sys
sys.path.insert(0, 'work/scripts')
from edl import NF, FPS

def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def sstep(t): t = clamp(t); return t * t * (3 - 2 * t)
def smoother(t): t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10)
def eout(t, p=3): t = clamp(t); return 1 - (1 - t) ** p
def ein(t, p=3): t = clamp(t); return t ** p
def eio(t):  # quick start, long settle: feels like a camera move, not a slide
    t = clamp(t)
    return 0.5 * (2 * t) ** 3 if t < 0.36 else 1 - (1 - 0.5 * (0.72) ** 3) * ((1 - t) / 0.64) ** 3.0
EASE = dict(s=smoother, o=lambda t: eout(t, 3), i=lambda t: ein(t, 2.4), l=clamp)

def track(keys, n):
    """keys: (frame, value(s), ease INTO this key)"""
    if n <= keys[0][0]: return keys[0][1]
    for (f0, v0, _), (f1, v1, e) in zip(keys, keys[1:]):
        if n <= f1:
            t = EASE[e]((n - f0) / (f1 - f0))
            return tuple(a + (b - a) * t for a, b in zip(v0, v1)) if isinstance(v0, tuple) else v0 + (v1 - v0) * t
    return keys[-1][1]

# ---------- presenter: (scale vs 4K, x of head centre, y of chin) ----------
L1 = (0.672, 540, 1440); L1b = (0.692, 540, 1444)
L2 = (0.440, 540, 1430); L2b = (0.452, 540, 1432)
OFF = (0.62, 540, 2860); OFFS = (0.50, 540, 2560)
LE = (0.600, 520, 1432); LE2 = (0.622, 520, 1436)          # ending: more sky
P = [
    (0, (0.668, 540, 1450), 'l'), (44, (0.684, 540, 1452), 'l'), (74, L2, 's'), (190, L2b, 'l'), (206, OFFS, 'i'),      # hook -> server
    (311, OFF, 'l'), (330, L1, 'o'), (394, L1b, 'l'), (409, OFF, 'i'),                                                   # why
    (491, OFFS, 'l'), (509, L2, 'o'), (619, L2b, 'l'), (639, L1, 's'), (690, L1b, 'l'), (710, L2, 's'), (806, L2b, 'l'), (822, OFFS, 'i'),   # 8x, cold/hot, fan
    (916, OFF, 'l'), (935, L1, 'o'), (962, (0.688, 540, 1443), 'l'), (976, OFF, 'i'),                                    # rays
    (1010, OFFS, 'l'), (1030, L2, 'o'), (1242, L2b, 'l'), (1258, OFFS, 'i'),                                            # bits
    (1350, OFF, 'l'), (1367, L1, 'o'), (1386, (0.682, 540, 1442), 'l'), (1401, OFF, 'i'),                               # china
    (1558, OFFS, 'l'), (1578, L2, 'o'), (1654, L2b, 'l'), (1680, LE, 's'), (1843, LE2, 'l'),                            # models, ending
]
def presenter(n): return track(P, n)

# ---------- room behind the presenter: opacity, gradient start y, gradient end y ----------
R = [
    (0, (1.0, 60, 420), 'l'), (40, (1.0, 60, 420), 'l'), (74, (0.0, 900, 1500), 's'),
    (308, (0.0, 60, 470), 'l'), (320, (1.0, 60, 470), 'l'), (394, (1.0, 60, 470), 'l'), (409, (0.0, 60, 470), 'l'),
    (600, (0.0, 900, 1500), 'l'), (619, (0.0, 900, 1500), 'l'), (639, (1.0, 60, 470), 's'), (690, (1.0, 60, 470), 'l'), (710, (0.0, 900, 1500), 's'),
    (909, (0.0, 120, 620), 'l'), (923, (1.0, 120, 620), 'l'), (962, (1.0, 120, 620), 'l'), (976, (0.0, 120, 620), 'l'), (1000, (0.0, 60, 470), 'l'),
    (1347, (0.0, 60, 470), 'l'), (1360, (1.0, 60, 470), 'l'), (1386, (1.0, 60, 470), 'l'), (1401, (0.0, 60, 470), 'l'),
    (1640, (0.0, 900, 1500), 'l'), (1654, (0.0, 900, 1500), 'l'), (1682, (1.0, 330, 860), 's'), (1843, (1.0, 330, 860), 'l'),
]
def room(n): return track(R, n)

# ---------- plates: (shot, first, last, fade in, fade out) drawn in this order; `hold` clamps the source frame ----------
PL = [
    dict(s='stars', a=0, b=NF, fi=0, fo=0),
    dict(s='A', a=0, b=205, fi=0, fo=0, zoom=[(0, 1.0, 'l'), (182, 1.0, 'l'), (203, 1.75, 's')], dx=[(0, 0.0, 'l'), (182, 0.0, 'l'), (203, 0.75 * 111, 's')], dy=[(0, 0.0, 'l'), (182, 0.0, 'l'), (203, 0.75 * 410, 's')]),   # push into the chassis, pivot = its front face
    dict(s='B', a=194, b=331, fi=9, fo=14, dy=[(0, 0, 'l'), (311, 0, 'l'), (331, -110, 's')]),
    dict(s='D', a=396, b=510, fi=12, fo=14, zoom=[(396, 1.08, 'l'), (416, 1.0, 'o')]),
    dict(s='E', a=494, b=636, fi=14, fo=14),
    dict(s='F', a=690, b=822, fi=14, fo=12),
    dict(s='G', a=808, b=934, fi=12, fo=16, zoom=[(808, 1.08, 'l'), (828, 1.0, 'o')]),
    dict(s='H', a=962, b=1260, fi=12, fo=14, zoom=[(962, 1.08, 'l'), (980, 1.0, 'o')], blur=[(1012, 0, 'l'), (1034, 16, 's')], gain=[(1012, 1.0, 'l'), (1036, 0.34, 's')]),
    dict(s='N', a=1246, b=1368, fi=12, fo=16),
    dict(s='I', a=1386, b=1676, fi=14, fo=22),
    dict(s='J', a=1652, b=NF, fi=22, fo=0),
]
RANGE = dict(A=(0, 208), B=(190, 320), D=(394, 502), E=(496, 641), F=(692, 823), G=(804, 935), H=(958, 1030), I=(1382, 1677), J=(1648, 1843))

def plates(n):
    out = []
    for p in PL:
        if p['a'] <= n < p['b']:
            al = 1.0
            if p['fi']: al *= sstep((n - p['a'] + 1) / p['fi'])
            if p['fo']: al *= sstep((p['b'] - n) / p['fo'])
            q = dict(s=p['s'], f=n, al=al)
            for k, d in (('zoom', 1.0), ('dx', 0.0), ('dy', 0.0), ('blur', 0.0), ('gain', 1.0)): q[k] = track(p[k], n) if k in p else d
            if p['s'] in RANGE: q['f'] = int(clamp(n, *RANGE[p['s']]))
            out.append(q)
    return out

# ---------- colour wash (linear multiply on person rim / room) : r,g,b,amount ----------
W = [
    (0, (1.0, 0.72, 0.45, 0.10), 'l'), (44, (1.0, 0.72, 0.45, 0.10), 'l'), (74, (0.45, 0.70, 1.0, 0.45), 's'), (206, (0.45, 0.70, 1.0, 0.45), 'l'),
    (311, (1.0, 0.72, 0.45, 0.10), 'l'), (409, (1.0, 0.72, 0.45, 0.10), 'l'),
    (489, (1.0, 0.70, 0.35, 0.45), 'l'), (619, (1.0, 0.70, 0.35, 0.45), 'l'), (638, (0.35, 0.66, 1.0, 0.90), 's'), (673, (0.35, 0.66, 1.0, 0.95), 'l'), (684, (1.0, 0.36, 0.12, 1.0), 's'),
    (694, (1.0, 0.36, 0.12, 1.0), 'l'), (710, (1.0, 0.45, 0.20, 0.55), 's'), (822, (1.0, 0.45, 0.20, 0.55), 'l'),
    (911, (0.66, 0.55, 1.0, 0.75), 'l'), (976, (0.66, 0.55, 1.0, 0.75), 'l'), (1010, (0.55, 0.66, 1.0, 0.50), 'l'), (1258, (0.55, 0.66, 1.0, 0.50), 'l'),
    (1350, (1.0, 0.72, 0.45, 0.10), 'l'), (1401, (1.0, 0.72, 0.45, 0.10), 'l'), (1558, (0.40, 0.72, 1.0, 0.50), 'l'), (1654, (0.40, 0.72, 1.0, 0.50), 'l'), (1682, (0.45, 0.70, 1.0, 0.35), 's'),
]
def wash(n): return track(W, n)

# extra darkening of the room (1 = normal grade)
RG = [(0, 1.0, 'l'), (619, 1.0, 'l'), (638, 0.62, 's'), (692, 0.62, 'l'), (911, 0.42, 'l'), (976, 0.42, 'l'), (1349, 1.0, 'l'), (1654, 1.0, 'l'), (1682, 0.80, 's')]
def roomgain(n): return track(RG, n)

if __name__ == '__main__':
    T = dict(nf=NF, fps=FPS, pres=[[round(x, 4) for x in presenter(n)] for n in range(NF)])
    json.dump(T, open('work/comp/timeline.json', 'w'))
    for n in (0, 40, 60, 74, 200, 206, 320, 330, 400, 409, 500, 508, 625, 634, 700, 710, 935, 1030, 1578, 1680, 1842): print(n, [round(x, 2) for x in presenter(n)], [round(x, 2) for x in room(n)], [(p['s'], round(p['al'], 2)) for p in plates(n)])
