"""Shared helpers for baking the 3D food. Needs pillow and numpy, nothing else."""
import hashlib
import os
import tempfile
import numpy as np
from PIL import Image

OUT = 'public/3d/'
rnd = np.random.default_rng(7)


def ss(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fast(n):
    """The next length the FFT is quick at (only factors of 2, 3 and 5)."""
    while True:
        m = n
        for f in (2, 3, 5):
            while m % f == 0:
                m //= f
        if m == 1:
            return n
        n += 1


def blur(a, sigma, wrap_x=False):
    """Gaussian blur through the FFT; edges are reflected unless the image wraps."""
    if a.ndim == 3:
        return np.dstack([blur(a[..., i], sigma, wrap_x) for i in range(a.shape[2])])
    h, w = a.shape
    if not wrap_x and min(h, w) > 600 and sigma >= 3:
        # Nothing finer than the blur survives it, so do the work on a smaller copy.
        k = 8 if sigma >= 24 else 4 if sigma >= 9 else 2
        lo = blur(np.asarray(Image.fromarray(a.astype(np.float32)).resize((w // k, h // k), Image.BOX)), sigma / k)
        return np.asarray(Image.fromarray(lo).resize((w, h), Image.BICUBIC))
    if not wrap_x and sigma < 3:
        r = int(sigma * 3) + 1
        g = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2).astype(np.float32)
        g /= g.sum()
        b = np.pad(a.astype(np.float32), r, mode='reflect')
        b = sum(g[i] * b[i:i + h] for i in range(2 * r + 1))
        return sum(g[i] * b[:, i:i + w] for i in range(2 * r + 1))
    p = int(sigma * 3) + 2
    py, px = min(p, h - 1), 0 if wrap_x else min(p, w - 1)
    ey = min(fast(h + 2 * py) - h - py, h - 1)
    ex = 0 if wrap_x else min(fast(w + 2 * px) - w - px, w - 1)
    b = np.pad(a.astype(np.float32), ((py, ey), (px, ex)), mode='reflect')
    fy = np.fft.fftfreq(b.shape[0])[:, None]
    fx = np.fft.rfftfreq(b.shape[1])[None]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))
    b = np.fft.irfft2(np.fft.rfft2(b) * g, s=b.shape)
    return b[py:py + h, px:px + w].astype(np.float32)


def noise(h, w, cy, cx, octaves=4, wrap_x=False, seed=0, gain=0.5):
    """Fractal noise in about -1..1 with cy by cx cells in the first octave."""
    r = np.random.default_rng(seed)
    out, amp, tot = np.zeros((h, w), np.float32), 1.0, 0.0
    for _ in range(octaves):
        ny, nx = max(2, round(cy)), max(2, round(cx))
        if ny > h or nx > w:
            break
        g = r.uniform(-1, 1, (ny + 6, nx + 6)).astype(np.float32)
        if wrap_x:
            g[:, :3] = g[:, nx:nx + 3]
            g[:, nx + 3:] = g[:, 3:6]
        im = Image.fromarray(g).resize((w, h), Image.BICUBIC, box=(3, 3, nx + 3, ny + 3))
        out += amp * np.asarray(im)
        tot += amp
        amp *= gain
        cy, cx = cy * 2, cx * 2
    return out / tot * 1.6


def samp(img, x, y, wrap_x=False):
    """Bilinear lookup at pixel coordinates."""
    h, w = img.shape[:2]
    y = np.clip(y, 0, h - 1.001)
    x = np.mod(x, w) if wrap_x else np.clip(x, 0, w - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0).astype(np.float32), (y - y0).astype(np.float32)
    x1 = (x0 + 1) % w
    x0 %= w
    if img.ndim == 3:
        fx, fy = fx[..., None], fy[..., None]
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x1] * fx) * fy


def bleed(rgb, mask):
    """Push edge colours outward, so nothing outside the cut-out is ever sampled."""
    h, w = mask.shape
    m = mask.astype(np.float32)
    shrink = lambda c: np.asarray(Image.fromarray(c.astype(np.float32)).resize((w // 4, h // 4), Image.BOX))
    sm = shrink(m)
    sc = np.dstack([shrink(rgb[..., i] * m) for i in range(3)])
    fill, done = np.zeros_like(sc), np.zeros(sm.shape, bool)
    for s in (0.8, 2, 6, 20):
        bm = blur(sm, s)
        use = ~done & (bm > 0.02)
        fill[use] = (blur(sc, s) / np.maximum(bm, 1e-4)[..., None])[use]
        done |= use
    big = np.dstack([np.asarray(Image.fromarray(fill[..., i]).resize((w, h), Image.BICUBIC)) for i in range(3)])
    return np.where(mask[..., None], rgb, big).astype(np.float32)


def fill_patches(img, hole, usable, scale=8, rounds=5, P=3):
    """Fill `hole` with patches borrowed from `usable`, matched at 1/scale size."""
    h, w = hole.shape
    lh, lw = h // scale, w // scale
    box = lambda a: a[:lh * scale, :lw * scale].reshape(lh, scale, lw, scale, -1).mean((1, 3))
    low = box(img.astype(np.float32))
    ho = box(hole.astype(np.float32))[..., 0] > 0.01
    ok = box(usable.astype(np.float32))[..., 0] > 0.99
    m = (~ho & (box((img.sum(2) > 0).astype(np.float32))[..., 0] > 0.5)).astype(np.float32)
    for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        m = np.minimum(m, np.roll(m, d, (0, 1)))
    s = 5
    low = np.where(ho[..., None], blur(low * m[..., None], s) / np.maximum(blur(m, s), 1e-3)[..., None], low)
    offs = [(dy, dx) for dy in range(-P, P + 1) for dx in range(-P, P + 1)]
    inb = np.zeros_like(ho)
    inb[P:-P, P:-P] = True
    good = ok & ~ho & inb
    for d in offs:
        good &= np.roll(ok & ~ho, d, (0, 1))
    cand = np.argwhere(good)
    if len(cand) > 9000:
        cand = cand[rnd.permutation(len(cand))[:9000]]
    near = np.zeros_like(ho)
    for d in offs:
        near |= np.roll(ho, d, (0, 1))
    q = np.argwhere(near & inb)
    gather = lambda pts: np.concatenate([low[pts[:, 0] + dy, pts[:, 1] + dx] for dy, dx in offs], 1)
    C = gather(cand)
    cc = (C * C).sum(1)
    for _ in range(rounds):
        Q = gather(q)
        best = np.concatenate([np.argmin(cc[None] - 2 * Q[i:i + 512] @ C.T, 1) for i in range(0, len(Q), 512)])
        acc, n = np.zeros_like(low), np.zeros(ho.shape, np.float32)
        for dy, dx in offs:
            np.add.at(acc, (q[:, 0] + dy, q[:, 1] + dx), low[cand[best, 0] + dy, cand[best, 1] + dx])
            np.add.at(n, (q[:, 0] + dy, q[:, 1] + dx), 1)
        low = np.where(ho[..., None] & (n > 0)[..., None], acc / np.maximum(n, 1)[..., None], low)
    # Full size: every low-res match drops a soft-edged tile of real pixels.
    T = scale * 2
    win = np.hanning(T * 2 + 1)[:-1].astype(np.float32) ** 2
    win = np.outer(win, win)[..., None] + 1e-6
    acc, n = np.zeros(img.shape, np.float32), np.zeros((h, w, 1), np.float32)
    for (y, x), b in zip(q, best):
        sy, sx = cand[b]
        y0, x0, a0, b0 = y * scale + scale // 2 - T, x * scale + scale // 2 - T, sy * scale + scale // 2 - T, sx * scale + scale // 2 - T
        if min(y0, x0, a0, b0) < 0 or max(y0, a0) + 2 * T > h or max(x0, b0) + 2 * T > w:
            continue
        acc[y0:y0 + 2 * T, x0:x0 + 2 * T] += img[a0:a0 + 2 * T, b0:b0 + 2 * T] * win
        n[y0:y0 + 2 * T, x0:x0 + 2 * T] += win
    full = acc / np.maximum(n, 1e-5)
    k = blur(hole.astype(np.float32), 2.5)[..., None]
    k = np.clip(k * 2, 0, 1) * (n > 1e-4)
    return img * (1 - k) + full * k


def cached(fn, *arrays):
    """Remember a slow result between runs; any change to the pixels or this file starts afresh."""
    k = hashlib.sha1(open(__file__, 'rb').read())
    for a in arrays:
        k.update(np.ascontiguousarray(a).tobytes())
    f = os.path.join(tempfile.gettempdir(), f'food-{k.hexdigest()[:16]}.npy')
    if os.path.exists(f):
        return np.load(f)
    out = fn(*arrays).astype(np.float32)
    tmp = f'{f}.{os.getpid()}.npy'
    np.save(tmp, out)
    os.replace(tmp, f)
    return out


def lum(a):
    return a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11


def normal_map(height, du, dv, wrap_x=False):
    """`height`, `du` and `dv` (the size of one texel) all in world units."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * du)
    if not wrap_x:
        dx[:, 0] = dx[:, -1] = 0
    dy = np.zeros_like(height)
    dv = np.broadcast_to(np.asarray(dv, np.float32), height.shape)
    dy[1:-1] = -(height[2:] - height[:-2]) / (2 * dv[1:-1])
    n = np.dstack([-dx, -dy, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 127.5 + 127.5


def save(name, a, q=86, size=None):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(OUT + name + '.webp', quality=q, method=6)


def save_grid(name, a, span):
    """Vertex data as 16-bit integers, `span` being the largest value they can hold."""
    np.clip(np.round(a / span * 32767), -32767, 32767).astype('<i2').tofile(OUT + name + '.bin')
