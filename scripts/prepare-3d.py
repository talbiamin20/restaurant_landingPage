"""Turns the flat taco cut-out in public/ into a texture the 3D stage can use: a
trimmed cut-out plus a soft "inflated" height map.

The pizza and steak are baked by scripts/food/pizza.py and scripts/food/steak.py.

Run from the project root:  python scripts/prepare-3d.py   (needs pillow, numpy)
"""
import numpy as np
from PIL import Image, ImageFilter

OUT = 'public/3d/'


def bleed(rgb, mask, rounds=48):
    """Push edge colours outward so filtering never picks up a dark fringe."""
    rgb, known = rgb.astype(np.float32).copy(), mask.copy()
    rgb[~known] = 0
    for _ in range(rounds):
        acc, n = np.zeros_like(rgb), np.zeros(known.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            k = np.roll(known, (dy, dx), (0, 1))
            acc += np.roll(rgb, (dy, dx), (0, 1)) * k[..., None]
            n += k
        new = (~known) & (n > 0)
        rgb[new] = acc[new] / n[new][:, None]
        known |= new
    return rgb


def relief(name):
    im = Image.open(f'public/{name}.webp').convert('RGBA')
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()
    p = 14
    im = im.crop((x0 - p, y0 - p, x1 + p, y1 + p))
    a = np.asarray(im)
    rgb = bleed(a[..., :3], a[..., 3] > 200, 30).clip(0, 255).astype(np.uint8)
    alpha = a[..., 3].astype(np.float32)
    alpha = ((alpha - 40) / 215 * 255).clip(0, 255).astype(np.uint8)
    Image.fromarray(np.dstack([rgb, alpha])).save(OUT + f'{name}.webp', quality=88, method=6)

    # Solve a soap film over the silhouette: high in the middle, zero at the rim.
    w = 180
    h = round(w * im.height / im.width)
    m = np.asarray(Image.fromarray(alpha).resize((w, h), Image.BILINEAR)) > 128
    m[0, :] = m[-1, :] = m[:, 0] = m[:, -1] = False
    f = np.zeros((h, w), np.float32)
    for _ in range(5000):
        f = (np.roll(f, 1, 0) + np.roll(f, -1, 0) + np.roll(f, 1, 1) + np.roll(f, -1, 1)) / 4 + 1e-3
        f[~m] = 0
    f = np.sqrt(f / f.max())
    Image.fromarray((f * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)).save(OUT + f'{name}-height.png')
    print(name, im.size, (w, h))


relief('taco')
