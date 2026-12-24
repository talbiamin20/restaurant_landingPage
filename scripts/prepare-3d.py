"""Turns the flat dish cut-outs in public/ into textures the 3D stage can use.

  pizza  -> the tilted ellipse is squashed back into a circle seen from directly
            above, plus the true radius of its crust at 128 angles
  steak, taco -> a trimmed cut-out plus a soft "inflated" height map

Run from the project root:  python scripts/prepare-3d.py   (needs pillow, numpy)
"""
import json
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


def pizza():
    im = Image.open('public/pizza.webp').convert('RGBA')
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()
    size = 1280
    # A touch of air round the crust, so the bleed has somewhere to go.
    side = int(size / 1.06)
    crop = im.crop((x0, y0, x1, y1)).resize((side, side), Image.LANCZOS)
    sq = Image.new('RGBA', (size, size))
    sq.paste(crop, ((size - side) // 2,) * 2)
    a = np.asarray(sq)
    mask = a[..., 3] > 200
    c = size / 2
    radii = []
    for k in range(128):
        t = k / 128 * 2 * np.pi
        r = np.arange(int(c * .7), int(c) - 1)
        xs, ys = (c + r * np.cos(t)).astype(int), (c - r * np.sin(t)).astype(int)
        inside = np.nonzero(mask[ys, xs])[0]
        radii.append(float(r[inside[-1]] / c))
    radii = np.array(radii)
    radii = sum(np.roll(radii, s) * w for s, w in ((-1, .25), (0, .5), (1, .25)))
    rgb = bleed(a[..., :3], mask)
    Image.fromarray(rgb.clip(0, 255).astype(np.uint8)).save(OUT + 'pizza-top.webp', quality=88, method=6)
    json.dump([round(float(v) * .985, 4) for v in radii], open('src/stage/pizza-radii.json', 'w'))
    print('pizza', size, radii.min().round(3), radii.max().round(3))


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


pizza()
relief('steak')
relief('taco')
