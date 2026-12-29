"""Bakes the pizza, from the project root. The parts are independent, so run them together:

    python scripts/food/pizza.py colour & python scripts/food/pizza.py relief & python scripts/food/pizza.py crust & python scripts/food/pizza.py cut & python scripts/food/pizza.py basil

The photograph was taken from about 52 degrees up. Knowing that, every point on
a modelled pizza can be looked up in it, so the crust gets its own unwrapped
texture instead of a smear, and the toppings line up with real bumps.

Units: the crust's outer radius is about 0.92; x right, y away, z up.
"""
import json
import sys
import time
import numpy as np
from PIL import Image
from common import *

U = 1138                    # texels per unit
E = 0.8                     # the flat texture covers -E..E
N = 2048
COT = 0.79                  # how far height slides a point up the rectified photo
VIEW = np.array([0, -0.62, 0.784])
A, RR, PP = 512, 84, 34     # mesh: angles, rows of topping, points round the crust
TAU = np.pi * 2
PART = sys.argv[1] if len(sys.argv) > 1 else 'all'
doing = lambda p: PART in (p, 'all')
T0 = time.time()

# ------------------------------------------------------------------ the photograph
im = Image.open('public/pizza.webp').convert('RGBA')
bb = im.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()
side = round(2 * U / 1.06)
crop = im.crop(bb).resize((side, side), Image.LANCZOS)
S = 2 * U
sq = Image.new('RGBA', (S, S))
sq.paste(crop, ((S - side) // 2,) * 2)
src = np.asarray(sq).astype(np.float32)
alpha = src[..., 3] / 255
solid = blur((alpha > 0.8).astype(np.float32), 5) > 0.93
photo = bleed(src[..., :3], solid)
photo = np.clip(photo + 0.7 * (photo - blur(photo, 2.2)), 0, 255)     # win back the upscale
px = lambda x: U + x * U
py = lambda y: U - y * U

# ------------------------------------------------------------------ basil, lifted off
R_, G_, B_ = photo[..., 0], photo[..., 1], photo[..., 2]
green = blur(((G_ > R_ * 1.02) & (G_ > B_ * 1.35)).astype(np.float32), 3) > 0.45
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
GX, GY = (xx - U) / U, (U - yy) / U
green &= np.hypot(GX, GY) < 0.72

# From / to / half width, read off the photograph on a 1400px grid; then the slice that keeps it.
LEAVES = [
    ((566, 224), (585, 375), 46, 2), ((383, 416), (493, 521), 47, 3), ((987, 350), (883, 465), 47, 1),
    ((494, 771), (371, 888), 44, 5), ((930, 766), (1069, 881), 52, 0), ((747, 913), (770, 1064), 46, 6),
    ((526, 518), (690, 632), 70, 3), ((742, 506), (684, 612), 30, 2),
    ((704, 606), (888, 727), 74, 0), ((706, 626), (641, 735), 33, 5),
]
NS, CW, CH = 18, 256, 192
# ------------------------------------------------------------------ outlines
# Where the sauce meets the rim in the photo: (angle in 1/2400 turns, radius).
EDGE = np.array([(0, 205), (130, 207), (205, 236), (300, 232), (460, 242), (560, 232), (640, 236), (720, 205), (800, 214),
                 (900, 165), (1000, 200), (1100, 202), (1230, 176), (1295, 214), (1440, 142), (1530, 194), (1660, 90),
                 (1760, 164), (1860, 112), (1935, 154), (2030, 90), (2170, 184), (2270, 140), (2340, 190)], float)
th = np.arange(A) / A * TAU
edge = np.interp(th / TAU * 2400, EDGE[:, 0], 0.55 + 0.42 * EDGE[:, 1] / 420, period=2400)
rim = np.array([np.nonzero(solid[py(np.sin(t) * (r := np.linspace(0.7, 0.98, 400))).astype(int).clip(0, S - 1),
                                 px(np.cos(t) * r).astype(int).clip(0, S - 1)])[0][-1] / 399 * 0.28 + 0.7 for t in th])


def circ(a, s):
    k = np.exp(-0.5 * (np.minimum(np.arange(A), A - np.arange(A)) / s) ** 2)
    return np.fft.irfft(np.fft.rfft(a) * np.fft.rfft(k / k.sum()), A)


edge, rim = circ(edge, 2.5), circ(rim, 3)
front = np.clip(-np.sin(th), 0, 1) ** 0.8
back = np.clip(np.sin(th), 0, 1)
ri = edge + 0.055 * front - 0.012 * back        # the near crust hides some sauce behind it
ro = rim - 0.05 * back - 0.004
ro = np.maximum(ro, ri + 0.12)

if doing('basil'):
    leaves, atlas = [], np.zeros((CH * 2, CW * 5, 3), np.float32)
    for i, (a, b, hw, wedge) in enumerate(LEAVES):
        a, b = [np.array([(p[0] - 700) / 700, (700 - p[1]) / 700]) for p in (a, b)]
        d = b - a
        L = np.hypot(*d)
        n = np.array([-d[1], d[0]]) / L
        hw /= 700
        ts = np.linspace(0, 1, 97)
        ext = np.zeros((2, 97))
        for j, t in enumerate(ts):
            c, lim = a + d * t, hw * 1.2 * np.sin(np.pi * np.clip(t, 0.002, 0.998)) ** 0.55
            for k, sg in enumerate((1, -1)):
                r = np.linspace(0, lim, 90)
                hit = green[py(c[1] + n[1] * r * sg).astype(int), px(c[0] + n[0] * r * sg).astype(int)]
                gone = np.nonzero(~hit)[0]
                gone = gone[gone > 6]
                ext[k, j] = r[gone[0]] if len(gone) else lim
        ker = np.hanning(15); ker /= ker.sum()
        ext = np.array([np.convolve(np.pad(e, 7, mode='edge'), ker, 'valid') for e in ext]) * 0.955
        ext *= ss(0, 0.05, ts) ** 0.5 * ss(0, 0.05, 1 - ts) ** 0.5
        v, t = np.mgrid[0:CH, 0:CW].astype(np.float32)
        t = 0.09 + 0.87 * t / (CW - 1)
        across = 1 - 2 * v / (CH - 1)
        e = np.where(across > 0, np.interp(t, ts, ext[0]), np.interp(t, ts, ext[1])) * 0.93
        X, Y = a[0] + d[0] * t + n[0] * across * e, a[1] + d[1] * t + n[1] * across * e
        atlas[(i // 5) * CH:(i // 5 + 1) * CH, (i % 5) * CW:(i % 5 + 1) * CW] = samp(photo, px(X), py(Y))
        at = np.linspace(0, 1, NS + 1)
        leaves.append({'a': a.round(4).tolist(), 'b': b.round(4).tolist(), 'wedge': wedge,
                       'l': np.interp(at, ts, ext[0]).round(4).tolist(), 'r': np.interp(at, ts, ext[1]).round(4).tolist()})
    save('basil', atlas * 1.04, 88)
    json.dump({'A': A, 'rows': RR, 'crust': PP, 'span': E, 'leaves': leaves}, open('src/stage/pizza-data.json', 'w'), separators=(',', ':'))

if doing('colour') or doing('relief'):
    near = blur(green.astype(np.float32), 16) > 0.02
    hole = near & (blur((green | ((G_ > R_ * 0.94) & (G_ > B_ * 1.2))).astype(np.float32), 8) > 0.03)
    brown = blur(((photo.max(2) - photo.min(2) < 0.52 * photo.max(2)) & (lum(photo) < 165)).astype(np.float32), 5) > 0.3
    inside = (np.hypot(GX, GY) < 0.6) & ~(blur(green.astype(np.float32), 14) > 0.02) & ~brown      # borrow cheese and salami only
    bare = cached(fill_patches, photo, hole, inside)

    # ------------------------------------------------------------------ flat texture: sauce, cheese, toppings
    gy, gx = np.mgrid[0:N, 0:N].astype(np.float32)
    X, Y = (gx + 0.5) / N * 2 * E - E, E - (gy + 0.5) / N * 2 * E
    Rg, Tg = np.hypot(X, Y), np.mod(np.arctan2(Y, X), TAU)
    at = lambda v: np.interp(Tg, np.append(th, TAU), np.append(v, v[0])).astype(np.float32)
    RI, ED = at(ri), at(edge) - 0.012
    r0 = 0.3
    k = np.clip((Rg - r0) / (RI - r0), 0, 1)
    Rp = np.where(Rg < r0, Rg, r0 + (ED - r0) * k)
    wx, wy = np.cos(Tg) * Rp, np.sin(Tg) * Rp       # where each texel lives in the photo
    top = samp(bare, px(wx), py(wy))

    j = noise(N, N, 60, 60, 3, seed=3) * 0.006
    wxj, wyj = wx + j, wy + noise(N, N, 60, 60, 3, seed=4) * 0.006
    g = lambda p: ((p[0] - 700) / 700, (700 - p[1]) / 700)
    PEP = [(683, 297, 84, 84), (352, 563, 83, 84), (1025, 507, 88, 82), (735, 535, 88, 88), (578, 702, 85, 88), (857, 695, 86, 96),
           (466, 920, 97, 94), (882, 951, 92, 102)]
    SAU = [(860, 262, 40, 44), (370, 392, 45, 41), (583, 470, 46, 37), (823, 443, 42, 40), (1052, 370, 38, 46), (450, 655, 42, 47),
           (270, 722, 40, 48), (960, 625, 40, 47), (1115, 690, 48, 60), (725, 835, 50, 52), (1033, 952, 46, 48), (567, 1050, 46, 54)]
    MUS = [(762, 375, 55, 52), (1155, 585, 50, 62), (252, 652, 36, 46), (315, 890, 58, 66), (620, 855, 58, 54), (1025, 680, 48, 46),
           (868, 822, 45, 26), (738, 1100, 68, 62), (465, 402, 38, 34)]


    def dist(p):
        c = g(p)
        return np.hypot((wxj - c[0]) / (p[2] / 700), (wyj - c[1]) / (p[3] / 700))


    L = lum(top) / 255
    mx, mn = top.max(2), top.min(2)
    sat = (mx - mn) / np.maximum(mx, 1)
    cheese = blur(ss(0.62, 0.8, L) * ss(0.55, 0.32, sat), 5)
    red = blur(ss(0.55, 0.75, sat) * ss(0.62, 0.4, L), 4)
    lumps = noise(N, N, 22, 22, 4, seed=11)
    fine = noise(N, N, 170, 170, 3, seed=12)
    H = 0.05 + 0.017 * blur(cheese, 7) + 0.007 * lumps + 0.004 * noise(N, N, 8, 8, 2, seed=13) + 0.0035 * cheese * noise(N, N, 30, 30, 2, seed=18)
    pep, sau, mus = [np.zeros((N, N), np.float32) for _ in range(3)]
    for p in MUS:
        d = dist(p)
        m = ss(1.06, 0.86, d)
        mus = np.maximum(mus, m)
        H = np.maximum(H, H * (1 - m) + m * (0.083 + 0.012 * (1 - np.clip(d, 0, 1) ** 2)))
    for n_, p in enumerate(PEP):
        d = dist(p)
        m = ss(1.03, 0.93, d)
        pep = np.maximum(pep, m)
        c = g(p)
        ang = np.arctan2(wy - c[1], wx - c[0])
        cup = np.clip(d, 0, 1) ** 4 * (0.017 + 0.009 * np.sin(ang * 2 + n_ * 1.7))      # the edges curl in the heat
        H = H * (1 - m) + m * np.maximum(H * 0.35 + 0.05, 0.074 + cup)
    for p in SAU:
        d = dist(p)
        m = ss(1.05, 0.95, d)
        sau = np.maximum(sau, m)
        dome = 0.062 + 0.058 * np.sqrt(np.clip(1 - d * d, 0, 1)) + 0.012 * noise(N, N, 60, 60, 3, seed=20) * ss(1, 0.6, d)
        H = np.maximum(H, H * (1 - m) + m * dome)
    H = blur(H, 2.2)

    # The photo's own light and dark becomes the finest relief.
    hp = blur(L, 1.2) - blur(L, 9)
    micro = 0.011 * hp * (1 - 0.6 * cheese) + 0.0011 * fine * (1 - 0.6 * cheese) + 0.0016 * noise(N, N, 300, 300, 2, seed=14) * sau
    low = blur(H, 9)
    if doing('relief'):
        save('pizza-n', normal_map(blur(H - low + micro, 0.8), 2 * E / N, 2 * E / N), 78, (1536, 1536))

    if doing('colour'):
        ao = np.clip(1 - 9 * np.clip(blur(H, 14) - H, 0, 1) - 5 * np.clip(blur(H, 45) - H, 0, 1), 0.35, 1)
        rough = 0.44 - 0.1 * cheese - 0.12 * red * (1 - pep) + 0.2 * sau + 0.1 * mus - 0.06 * pep
        oil = ss(0.15, 0.6, noise(N, N, 26, 26, 3, seed=15))
        rough = np.clip(rough - 0.12 * oil + 0.09 * fine + 0.35 * (0.5 - L) * pep, 0.16, 0.9)
        save('pizza-orm', np.dstack([ao, rough, np.zeros_like(ao)]) * 255, 82, (1024, 1024))

        # Even out the kitchen light, keep the colour rich, and add grain the upscale never had.
        big = blur(top, 170)
        flat = top * np.clip(lum(blur(top, 260)) / np.maximum(lum(big), 1), 0.86, 1.16)[..., None]
        grey = lum(flat)[..., None]
        flat = grey + (flat - grey) * 1.12
        flat *= 1 + (np.array([1.2, 1.16, 1.06]) - 1) * cheese[..., None] + 0.28 * (sau + 0.5 * mus)[..., None] + 0.06 * pep[..., None]
        flat *= (1 + 0.035 * noise(N, N, 420, 420, 2, seed=16) + 0.03 * fine)[..., None]
        toast = blur(ss(0.3, 1.0, noise(N, N, 30, 30, 4, seed=17)) * ss(-0.2, 0.5, noise(N, N, 9, 9, 2, seed=19)) * cheese, 3)     # blistered spots on the mozzarella
        flat = flat * (1 - 0.42 * toast[..., None]) + np.array([224, 150, 62]) * 0.42 * toast[..., None]
        save('pizza-top', flat * (0.78 + 0.22 * ao)[..., None], 86)

    # ------------------------------------------------------------------ mesh
    # The columns sit on the angles; the ones the knife follows wander a little, like a real cut.
    wander = np.zeros((RR + 1, A))
    rows = 1 - (1 - np.linspace(0, 1, RR + 1)) ** 1.12
    for c in range(8):
        col = 32 + c * 64
        wob = np.interp(rows, np.linspace(0, 1, 15), np.random.default_rng(60 + c).uniform(-1, 1, 15)) * 0.009 * ss(0.03, 0.2, rows) * ss(1, 0.9, rows)
        for o in range(-20, 21):
            wander[:, (col + o) % A] += wob * (1 - abs(o) / 21) / np.maximum(rows, 0.15)
    T = th[None] + wander
    Rm = rows[:, None] * ri[None]
    mxy = np.dstack([np.cos(T) * Rm, np.sin(T) * Rm])
    hz = samp(low, (mxy[..., 0] + E) / (2 * E) * N - 0.5, (E - mxy[..., 1]) / (2 * E) * N - 0.5)
    save_grid('pizza-top', np.dstack([mxy, hz]), 1.0)


if doing('crust'):
    # ------------------------------------------------------------------ crust: shape
    lump = lambda f, s: noise(8, A, 2, f, 3, wrap_x=True, seed=s)[3]
    hc = 0.158 + 0.022 * lump(9, 31) + 0.012 * lump(26, 32)
    a = (ro - ri) / 2
    rc = (ro + ri) / 2
    z0 = 0.046
    ctl = np.array([
        [ri - 0.02, np.full(A, z0 - 0.012)], [ri + 0.02 * a, np.full(A, z0 + 0.012)], [ri + 0.3 * a, 0.66 * hc], [ri + 0.72 * a, 0.96 * hc], [rc + 0.2 * a, hc],
        [rc + 0.66 * a, 0.84 * hc], [ro - 0.05 * a, 0.58 * hc], [ro, 0.38 * hc], [ro - 0.13 * a, 0.15 * hc], [ro - 0.42 * a, 0.02 * hc], [ro - 1.1 * a, 0 * hc]])
    ctl = np.concatenate([2 * ctl[:1] - ctl[1:2], ctl, 2 * ctl[-1:] - ctl[-2:-1]])
    K = 40
    pts = []
    for i in range(1, len(ctl) - 2):
        p0, p1, p2, p3 = ctl[i - 1:i + 3]
        for t in np.arange(K) / K:
            pts.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    pts.append(ctl[-2])
    pts = np.array(pts)                                             # (samples, r|z, angle)
    seg = np.hypot(*np.moveaxis(np.diff(pts, axis=0), 1, 0))
    arc = np.concatenate([np.zeros((1, A)), np.cumsum(seg, 0)])
    CH_, CW_ = 512, 4096
    sv = np.linspace(0, 1, CH_)
    prof = np.array([[np.interp(sv, arc[:, i] / arc[-1, i], pts[:, c, i]) for c in (0, 1)] for i in range(A)])  # angle, r|z, s
    arclen = float(arc[-1].mean())
    u = (np.arange(CW_) + 0.5) / CW_ * A
    i0 = np.floor(u).astype(int) % A
    fu = (u - np.floor(u))[:, None, None]
    P2 = np.moveaxis(prof[i0] * (1 - fu) + prof[(i0 + 1) % A] * fu, 0, 2)   # r|z, s, angle
    cr, cz = P2[0], P2[1]
    ct = (np.arange(CW_) + 0.5) / CW_ * TAU
    dr, dz = np.gradient(cr, axis=0), np.gradient(cz, axis=0)
    nl = np.maximum(np.hypot(dr, dz), 1e-6)
    nr, nz = -dz / nl, dr / nl                                      # outward from the dough
    cx, cy = cr * np.cos(ct), cr * np.sin(ct)

    # ------------------------------------------------------------------ crust: colour, looked up in the photo
    face = nr * np.sin(ct) * VIEW[1] + nz * VIEW[2]
    sxp, syp = px(cx), py(cy + COT * (cz - 0.05))
    mine = samp(photo, sxp, syp)
    seen = ss(0.12, 0.42, face) * samp(solid.astype(np.float32), sxp, syp)
    flip = (CW_ - 1 - np.arange(CW_))                                # the near side, mirrored to the far side
    other, oseen = mine[:, flip], seen[:, flip]
    sm = np.linspace(0, 1, CH_)[:, None]
    # Dough of our own for the places no camera saw.
    sp = noise(CH_, CW_, 5, 66, 4, wrap_x=True, seed=41)
    own = np.array([206, 158, 108.]) * (1 + 0.1 * noise(CH_, CW_, 9, 120, 4, wrap_x=True, seed=42))[..., None]
    ch = ss(0.32, 0.62, sp) * ss(0.3, 0.5, sm)
    own = own * (1 - 0.8 * ch[..., None]) + np.array([46, 30, 24.]) * 0.8 * ch[..., None]
    oseen = blur(oseen, 5, True); seen = blur(seen, 5, True)
    # Level the shading the kitchen baked in, before the pieces are mixed.
    wsum = np.maximum(seen.sum(1, keepdims=True), 1)
    prof_l = (lum(mine) * seen).sum(1, keepdims=True) / wsum
    prof_l = np.where(wsum > 80, prof_l, 150)
    prof_l = blur(np.repeat(prof_l, 8, 1), 14)[:, :1]
    lift = np.clip(158 / np.maximum(prof_l, 40), 0.85, 1.7)
    mine, other = mine * lift[..., None], other * lift[..., None]
    crust = own * (1 - oseen[..., None]) + other * oseen[..., None]
    crust = crust * (1 - seen[..., None]) + mine * seen[..., None]
    # Leopard spots carry on where the photo's own thin out.
    spots = ss(0.4, 0.66, noise(CH_, CW_, 7, 92, 4, wrap_x=True, seed=43)) * ss(0.22, 0.45, sm) * (1 - 0.65 * seen)
    crust = crust * (1 - 0.72 * spots[..., None]) + np.array([52, 32, 24.]) * 0.72 * spots[..., None]
    crust = np.clip(crust + 0.1 * (crust - blur(crust, 2, True)), 0, 255)
    grain = noise(CH_, CW_, 110, 900, 2, wrap_x=True, seed=44)
    crust *= (1 + 0.025 * grain)[..., None]
    grey = lum(crust)[..., None]
    crust = grey + (crust - grey) * 1.06
    crust *= np.array([1.07, 1.04, 0.98])

    cl = lum(crust) / 255
    char = blur(ss(0.42, 0.2, cl), 3, True)
    save('crust', crust, 86)
    bub = noise(CH_, CW_, 12, 150, 4, wrap_x=True, seed=45)
    flour = noise(CH_, CW_, 60, 640, 3, wrap_x=True, seed=46)
    hh = 0.006 * bub + 0.0016 * flour + 0.0008 * grain + 0.006 * (blur(cl, 1.5, True) - blur(cl, 14, True)) + 0.004 * blur(char, 7, True)
    keep = ss(0, 0.06, sm)
    save('crust-n', normal_map(blur(hh * keep, 0.9, True), TAU * 0.85 / CW_, arclen / CH_, True), 82, (2048, 256))
    save('crust-r', np.repeat((np.clip(0.66 + 0.14 * char + 0.1 * flour - 0.14 * ss(0.5, 0.8, cl) - 0.25 * ss(0.12, 0, sm), 0.2, 1) * 255)[..., None], 3, 2), 78, (2048, 256))

    s_v = np.concatenate([np.linspace(0, 1, PP)])
    bump = blur(0.013 * noise(CH_, CW_, 3, 40, 3, wrap_x=True, seed=47) + 0.012 * blur(char, 12, True), 10, True) * ss(0, 0.15, sm) * ss(1, 0.8, sm)
    cu, cv = np.meshgrid(np.arange(A) / A * CW_, s_v * (CH_ - 1))
    b = samp(bump, cu, cv, True)
    f = lambda q: samp(q, cu - 0.5, cv, True)
    vr, vz = f(cr) + f(nr) * b, np.maximum(f(cz) + f(nz) * b, 0)
    save_grid('pizza-crust', np.dstack([vr * np.cos(th), vr * np.sin(th), vz]), 1.0)


if doing('cut'):
    # ------------------------------------------------------------------ the cut: thin base, then open crumb at the rim
    cw, chh = 1024, 128
    v, q = np.mgrid[0:chh, 0:cw].astype(np.float32)
    q, v = q / cw * 0.94, 1 - v / chh                               # radius, height through the slice
    rimk = ss(0.7, 0.78, q)
    crumb = np.array([240, 214, 164.]) * (1 + 0.05 * noise(chh, cw, 20, 160, 3, seed=50))[..., None]
    holes = np.maximum(ss(0.16, 0.5, noise(chh, cw, 5, 40, 2, seed=51)) * rimk, ss(0.35, 0.7, noise(chh, cw, 12, 130, 2, seed=52)) * 0.55)
    crumb *= (1 - 0.34 * holes)[..., None] * np.array([1, 0.96, 0.88]) ** holes[..., None]
    bake = ss(0.12, 0.0, v) + rimk * ss(0.9, 1.0, v)
    crumb = crumb * (1 - 0.75 * np.clip(bake, 0, 1)[..., None]) + np.array([150, 88, 42.]) * 0.75 * np.clip(bake, 0, 1)[..., None]
    wav = 0.05 * noise(chh, cw, 2, 30, 3, seed=53)
    sauce = ss(0.5, 0.56, v + wav) * (1 - rimk)
    crumb = crumb * (1 - sauce[..., None]) + np.array([176, 40, 20.]) * (1 + 0.2 * noise(chh, cw, 16, 120, 3, seed=54))[..., None] * sauce[..., None]
    mozz = ss(0.68, 0.74, v + wav * 1.4) * ss(-0.35, 0.0, noise(chh, cw, 2, 13, 2, seed=55)) * (1 - ss(0.66, 0.72, q))
    crumb = crumb * (1 - mozz[..., None]) + np.array([252, 236, 200.]) * mozz[..., None]
    save('pizza-cut', crumb, 88)
    ch_h = -0.007 * holes + 0.003 * mozz + 0.001 * noise(chh, cw, 40, 300, 2, seed=56)
    save('pizza-cut-n', normal_map(blur(ch_h, 1), 0.94 / cw, 0.11 / chh), 84)


print(PART, 'done in', round(time.time() - T0, 1), 's')
