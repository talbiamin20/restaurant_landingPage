"""Bakes the steak, from the project root. The parts are independent, so run them together:

    python scripts/food/steak.py top & python scripts/food/steak.py side

The photograph was taken from about 28 degrees up. The cut is modelled as a real
slab with the photo's outline, and every point on it is looked up in the photo.
The butter and rosemary are painted out here and modelled in src/stage/steak.ts.

Units: half the steak's width is 1; x right, y away, z up.
"""
import sys
import time
import numpy as np
from PIL import Image, ImageDraw
from common import *

PART = sys.argv[1] if len(sys.argv) > 1 else 'all'
doing = lambda p: PART in (p, 'all')
T0 = time.time()
TAU = np.pi * 2
SIN, COS = 0.47, 0.883
VIEW = np.array([0, -COS, SIN])
THICK = 0.32
A, RR, LOOP = 384, 72, 30
SX, SY = 1.08, 0.81                 # the flat texture covers -SX..SX by -SY..SY
W, HH = 2048, 1536
K = 3200 / 1800                     # outlines below were read off an 1800px copy

im = Image.open('public/steak.webp').convert('RGBA').resize((3200, 2392), Image.LANCZOS)
src = np.asarray(im).astype(np.float32)
solid = blur((src[..., 3] > 215).astype(np.float32), 4) > 0.93
photo = bleed(src[..., :3], solid)
photo = np.clip(photo + 0.6 * (photo - blur(photo, 2)), 0, 255)
sx = lambda x: (902 + 552 * x) * K
sy = lambda y, z: (700 - 552 * (y * SIN + (z - THICK) * COS)) * K

OUTLINE = [(352, 700), (372, 672), (410, 640), (450, 612), (490, 584), (560, 560), (640, 536), (720, 514), (800, 506), (900, 503), (1000, 506),
           (1100, 512), (1160, 518), (1220, 534), (1270, 562), (1310, 598), (1360, 622), (1415, 650), (1446, 674), (1448, 706), (1405, 760),
           (1340, 796), (1250, 826), (1180, 856), (1100, 880), (1040, 884), (960, 902), (920, 918), (880, 910), (800, 898), (720, 890), (680, 892),
           (640, 912), (590, 912), (520, 902), (478, 880), (436, 836), (388, 800), (358, 756)]
ox = np.array([(p[0] - 902) / 552 for p in OUTLINE])
oy = np.array([(700 - p[1]) / 552 / SIN for p in OUTLINE])
th = np.arange(A) / A * TAU
ang = np.unwrap(np.arctan2(oy, ox))
R = np.interp(th, *(lambda a, r: (a[np.argsort(a)], r[np.argsort(a)]))(np.mod(ang, TAU), np.hypot(ox, oy)), period=TAU)
k_ = np.exp(-0.5 * (np.minimum(np.arange(A), A - np.arange(A)) / 3.0) ** 2)
R = np.fft.irfft(np.fft.rfft(R) * np.fft.rfft(k_ / k_.sum()), A)
R0 = R - 0.13                       # inside this the flat texture takes over

if doing('top'):
    gy, gx = np.mgrid[0:HH, 0:W].astype(np.float32)
    X, Y = ((gx + 0.5) / W * 2 - 1) * SX, (1 - (gy + 0.5) / HH * 2) * SY
    top = samp(photo, sx(X), sy(Y, THICK))
    # Everything lying on the meat, as shapes in the photo.
    m = Image.new('L', (900, 673))
    d = ImageDraw.Draw(m)
    d.ellipse([400, 268, 534, 340], fill=255)
    d.rectangle([402, 300, 532, 332], fill=255)
    d.ellipse([402, 300, 532, 362], fill=255)
    d.line([(278, 350), (330, 322), (420, 285), (500, 245), (565, 215)], fill=255, width=30)
    r_, g_, b_ = photo[..., 0], photo[..., 1], photo[..., 2]
    leaf = ((g_ > r_ * 0.98) & (g_ > b_ * 1.25)).astype(np.float32)
    yy, xx = np.mgrid[0:photo.shape[0], 0:photo.shape[1]].astype(np.float32) / K
    leaf *= ~((yy > 688) & (xx > 760))
    onit = np.maximum(np.asarray(m.resize((3200, 2392))).astype(np.float32) / 255, leaf)
    onit = blur(onit, 5) > 0.12
    hole = samp(onit.astype(np.float32), sx(X), sy(Y, THICK)) > 0.3
    Rg, Tg = np.hypot(X, Y), np.mod(np.arctan2(Y, X), TAU)
    Re = np.interp(Tg, np.append(th, TAU), np.append(R, R[0]))
    # Under the garnish: tiles of clean seared meat, then the grill lines carried across.
    g = W / 1400                    # positions below were read off a 1400px copy of the flat texture
    CLEAN = [(930, 740), (742, 800), (1030, 635), (1090, 525), (1055, 312), (992, 392), (842, 640), (750, 880), (945, 205)]
    q = int(44 * g)
    win = np.hanning(2 * q + 1)[:-1].astype(np.float32)
    win = (np.outer(win, win) ** 0.8)[..., None] + 1e-5
    acc, wgt = np.zeros_like(top), np.zeros((HH, W, 1), np.float32)
    mean = np.mean([top[int(y * g) - q:int(y * g) + q, int(x * g) - q:int(x * g) + q].mean((0, 1)) for x, y in CLEAN], 0)
    for y0 in range(0, HH - 2 * q, q // 2):
        for x0 in range(0, W - 2 * q, q // 2):
            if not hole[y0:y0 + 2 * q, x0:x0 + 2 * q].any():
                continue
            c = CLEAN[rnd.integers(len(CLEAN))]
            cx, cy = [int(v * g + rnd.uniform(-8, 8)) for v in c]
            t = top[cy - q:cy + q, cx - q:cx + q]
            t = np.rot90(t, rnd.integers(4))[:, ::rnd.choice([-1, 1])]
            t = mean + (t - t.mean((0, 1))) * 1.25
            acc[y0:y0 + 2 * q, x0:x0 + 2 * q] += t * win ** 3
            wgt[y0:y0 + 2 * q, x0:x0 + 2 * q] += win ** 3
    meat = np.where(wgt > 1e-9, acc / np.maximum(wgt, 1e-9), mean)
    LINES = [[(345, 565), (500, 705), (730, 960)], [(250, 300), (480, 470), (600, 580), (700, 670), (830, 800), (900, 870)],
             [(420, 60), (600, 250), (750, 430), (880, 600), (1020, 780)], [(600, 40), (750, 215), (860, 360), (950, 480), (1100, 670)],
             [(790, 60), (880, 160), (1000, 300), (1060, 380)], [(600, 870), (660, 770), (800, 560), (880, 420), (940, 300), (1010, 220)],
             [(420, 890), (540, 700), (600, 600), (690, 460), (770, 330), (850, 200), (930, 80)],
             [(320, 780), (440, 580), (500, 490), (640, 270), (720, 140), (780, 40)], [(290, 560), (420, 380), (500, 250), (620, 60)]]
    ln = Image.new('L', (1400, 1050))
    d = ImageDraw.Draw(ln)
    for pts in LINES:
        d.line(pts, fill=255, width=30, joint='curve')
    ln = np.asarray(ln.resize((W, HH), Image.BICUBIC)).astype(np.float32) / 255
    ln = np.clip(blur(ln, 7) * 1.15 + 0.22 * noise(HH, W, 40, 54, 3, seed=3) * blur(ln, 14), 0, 1)
    meat = meat * (1 - 0.8 * ln[..., None]) + np.array([42, 24, 16.]) * 0.8 * ln[..., None]
    soft = np.clip(blur(hole.astype(np.float32), 5) * 1.7, 0, 1)[..., None]
    top = top * (1 - soft) + meat * soft

    # Take the frozen studio glints out; the stage lights put moving ones back.
    L = lum(top)
    sat = (top.max(2) - top.min(2)) / np.maximum(top.max(2), 1)
    glint = blur(ss(62, 125, L - blur(L, 40) * 0.5) * ss(0.66, 0.4, sat), 1.5)
    calm = 1 - glint[..., None]
    base = blur(top * calm, 12) / np.maximum(blur(calm[..., 0], 12), 0.04)[..., None]
    top = top * (1 - 0.86 * glint[..., None]) + base * np.array([1.3, 1.08, 0.95]) * 0.86 * glint[..., None]
    L = lum(top) / 255
    grain = noise(HH, W, 200, 260, 3, seed=5)
    fibre = noise(HH, W, 46, 150, 4, seed=6)
    sear = ss(0.1, 0.75, noise(HH, W, 26, 34, 4, seed=7))
    H = 0.05 * (blur(L, 5) - blur(L, 40)) + 0.03 * (blur(L, 1.5) - blur(L, 9)) + 0.0035 * fibre + 0.0014 * grain
    low = blur(H, 7)
    save('steak-n', normal_map(blur(H - 0.75 * low, 0.8), 2 * SX / W, 2 * SY / HH), 76, (1536, 1152))
    ao = np.clip(1 - 16 * np.clip(blur(H, 12) - H, 0, 1), 0.4, 1)
    rough = np.clip(0.4 + 0.12 * fibre + 0.1 * grain + 0.22 * sear - 0.16 * ss(0.3, 0.6, L), 0.16, 0.95)
    save('steak-orm', np.dstack([ao, rough, 0 * ao]) * 255, 80, (1024, 768))
    grey = lum(top)[..., None]
    top = grey + (top - grey) * 1.08
    top *= (1 + 0.05 * grain + 0.06 * fibre)[..., None]
    top = 255 * (np.clip(top, 0, 255) / 255) ** 0.94
    save('steak-top', top * (0.5 + 0.5 * ao)[..., None], 86)

    rows = 1 - (1 - np.linspace(0, 1, RR + 1)) ** 1.15
    Rm = rows[:, None] * R0[None]
    mx, my = np.cos(th) * Rm, np.sin(th) * Rm
    dome = 0.02 * (1 - rows[:, None] ** 2) + 0.016 * samp(noise(HH, W, 4, 5, 2, seed=8), (mx / SX + 1) / 2 * W, (1 - my / SY) / 2 * HH) * (1 - rows[:, None] ** 6)
    mz = THICK + dome + samp(low, (mx / SX + 1) / 2 * W, (1 - my / SY) / 2 * HH) * ss(1, 0.93, rows)[:, None]
    save_grid('steak-top', np.dstack([mx, my, mz]), 1.2)

if doing('side'):
    CH, CW = 384, 4096
    lump = lambda f, s, o=3: noise(8, A, 2, f, o, wrap_x=True, seed=s)[3]
    bulge = 0.012 + 0.012 * lump(9, 21)
    foot = R - 0.03 + 0.014 * lump(14, 22)
    one = np.ones(A)
    # Over the shoulder, down the side, and tucked under.
    ctl = np.array([[R0 - 0.03, THICK * one], [R0, THICK * one], [R - 0.055, (THICK - 0.004) * one], [R - 0.014, (THICK - 0.034) * one], [R + bulge, 0.7 * THICK * one],
                    [R + bulge * 1.2, 0.42 * THICK * one], [foot + 0.012, 0.16 * THICK * one], [foot - 0.03, 0.01 * one], [foot - 0.12, 0 * one], [foot - 0.2, 0 * one]])
    pts = []
    for i in range(1, len(ctl) - 2):
        p0, p1, p2, p3 = ctl[i - 1:i + 3]
        for t in np.arange(40) / 40:
            pts.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    pts = np.array(pts + [ctl[-2]])
    seg = np.hypot(*np.moveaxis(np.diff(pts, axis=0), 1, 0))
    arc = np.concatenate([np.zeros((1, A)), np.cumsum(seg, 0)])
    sv = np.linspace(0, 1, CH)
    prof = np.array([[np.interp(sv, arc[:, i] / arc[-1, i], pts[:, c, i]) for c in (0, 1)] for i in range(A)])
    arclen = float(arc[-1].mean())
    u = np.arange(CW) / CW * A
    i0 = np.floor(u).astype(int) % A
    fu = (u - np.floor(u))[:, None, None]
    P2 = np.moveaxis(prof[i0] * (1 - fu) + prof[(i0 + 1) % A] * fu, 0, 2)
    cr, cz = P2[0], P2[1]
    ct = np.arange(CW) / CW * TAU
    dr, dz = np.gradient(cr, axis=0), np.gradient(cz, axis=0)
    nl = np.maximum(np.hypot(dr, dz), 1e-6)
    nr, nz = -dz / nl, dr / nl
    cx, cy = cr * np.cos(ct), cr * np.sin(ct)
    face = nr * np.sin(ct) * VIEW[1] + nz * VIEW[2]
    px, py = sx(cx), sy(cy, cz)
    mine = samp(photo, px, py)
    leaf = (photo[..., 1] > photo[..., 0] * 0.98).astype(np.float32)
    seen = ss(0.1, 0.38, face) * samp(solid.astype(np.float32), px, py) * (1 - ss(0.05, 0.4, samp(blur(leaf, 6), px, py)))
    # Where the far shoulder is hidden behind garnish, or turned away, borrow from the near side.
    flip = (CW - np.arange(CW)) % CW
    seen = blur(seen, 12, True)
    other, oseen = mine[:, flip], seen[:, flip]
    sm = np.linspace(0, 1, CH)[:, None]
    vert = noise(CH, CW, 3, 170, 4, wrap_x=True, seed=31)
    blot = noise(CH, CW, 5, 40, 4, wrap_x=True, seed=32)
    grain = noise(CH, CW, 100, 1000, 2, wrap_x=True, seed=33)
    own = np.array([92, 50, 34.]) * (1 + 0.16 * vert + 0.34 * blot)[..., None]
    wsum = np.maximum(seen.sum(1, keepdims=True), 1)
    pl = (lum(mine) * seen).sum(1, keepdims=True) / wsum
    pl = blur(np.repeat(np.where(wsum > 60, pl, 78), 8, 1), 12)[:, :1]
    lift = np.clip(92 / np.maximum(pl, 25), 0.8, 1.7)[..., None]
    skin = own * (1 - oseen[..., None]) + other * lift * oseen[..., None]
    skin = skin * (1 - seen[..., None]) + mine * (1 + (lift - 1) * ss(0.12, 0.35, sm)[..., None]) * seen[..., None]
    L = lum(skin)
    glint = ss(110, 190, L - 0.4 * blur(L, 30, True))[..., None]
    skin = skin * (1 - 0.5 * glint) + blur(skin, 12, True) * 0.5 * glint
    skin *= (1 + 0.06 * grain + 0.08 * vert)[..., None]
    skin *= (1 - 0.45 * ss(0.72, 1, sm))[..., None]
    skin = 255 * (np.clip(skin, 0, 255) / 255) ** 0.94
    save('steak-side', skin, 86)
    L = lum(skin) / 255
    h = 0.0045 * vert + 0.007 * blot + 0.0012 * grain + 0.03 * (blur(L, 1.5, True) - blur(L, 14, True))
    save('steak-side-n', normal_map(blur(h * ss(0, 0.08, sm), 0.9, True), TAU * 0.86 / CW, arclen / CH, True), 82, (2048, 192))
    bump = blur(0.016 * noise(CH, CW, 2, 26, 3, wrap_x=True, seed=34) + 0.009 * vert, 10, True) * ss(0.1, 0.3, sm) * ss(1, 0.75, sm)
    cu, cv = np.meshgrid(np.arange(A) / A * CW, np.linspace(0, 1, LOOP) * (CH - 1))
    f = lambda q: samp(q, cu, cv, True)
    b = f(bump)
    vr, vz = f(cr) + f(nr) * b, np.maximum(f(cz) + f(nz) * b, 0)
    save_grid('steak-side', np.dstack([vr * np.cos(th), vr * np.sin(th), vz]), 1.2)

    # Herb butter: pale fat, chopped green.
    S = 1024
    r = np.random.default_rng(9)
    n = noise(S, S, 7, 7, 4, seed=40)
    b = np.array([246, 238, 178.]) * (1 + 0.035 * n)[..., None]
    bi = Image.fromarray(np.clip(b, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(bi, 'RGBA')
    for _ in range(620):
        x, y, a, l, w = *r.uniform(0, S, 2), r.uniform(0, TAU), r.uniform(5, 24), int(r.integers(3, 9))
        g = [(64, 104, 38), (92, 128, 50), (38, 72, 30), (116, 146, 66)][r.integers(4)]
        d.line([(x, y), (x + np.cos(a) * l, y + np.sin(a) * l), (x + np.cos(a + 0.5) * l * 1.6, y + np.sin(a + 0.5) * l * 1.6)], fill=(*g, int(r.uniform(120, 245))), width=w)
    bi = np.asarray(bi).astype(np.float32)
    save('butter', blur(bi, 0.8), 84, (512, 512))

print(PART, 'done in', round(time.time() - T0, 1), 's; R', R.min().round(2), R.max().round(2))
