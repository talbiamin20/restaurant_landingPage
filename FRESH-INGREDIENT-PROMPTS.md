# CRAVEHUB — ingredient cut-outs for the Fresh hover

Twelve small cut-outs, four per plate. On hover they burst out from behind the
dish, tumble, and settle — then get pulled back in when the pointer leaves.

Each one drops into `public/` under the filename listed with it.

---

## 1. The house style block

**Prepend this to every one of the twelve prompts.** These have to look like they
were cut from the same shoot as `burger.webp`, `taco.webp` and `steak.webp` —
which are bright clean product shots, *not* the low-key editorial look the
gallery images use. Don't reuse the gallery block here.

```
Commercial food product photograph, isolated cut-out on a fully transparent
background. Bright clean appetising light from the upper left, soft fill, no
background, no surface, no plate, no board, no props, no hands. Camera slightly
above eye level, about 15 degrees down. Rich natural food colour, crisp focus
edge to edge, real photographic texture with visible detail — not a 3D render,
not an illustration. One single object, centred, filling about 70% of the frame
width, with generous empty margin on all four sides.
```

And this at the end of every prompt:

```
--no background, surface, table, plate, board, cast shadow, ground shadow,
reflection, hands, cutlery, text, watermark, logo, motion blur, depth-of-field
blur, illustration, 3D render, cartoon, plastic look, cool blue tones, multiple
separate objects, cropped edges, garnish pile
```

> No `--no` support? Write it as "Avoid: background, surface, cast shadow, …".
> Midjourney: add `--style raw --ar 1:1`.

**If your generator can't do alpha:** generate on flat pure white `#FFFFFF`,
evenly lit, no drop shadow, subject clearly separated from the edges — and hand
them over as PNGs. I cut the background here with a border-seeded flood fill,
which removes only background connected to the frame edge and so leaves the
interior whites intact (the onion ring's centre, the tomato's pale core, the
herb butter, the white onion dice would all be punched full of holes by a plain
brightness threshold).

**Four of the twelve should not come to me on white.** `ing-steak-rosemary`,
`ing-taco-cheddar`, `ing-taco-lettuce-shred` and `ing-burger-lettuce` are
needles, strands and ruffled edges — the exact case where threshold cutting eats
thin detail and leaves a bright halo, which will glow against the red brush blob
behind them. Use a real matting tool for those four if the generator won't do
alpha: remove.bg, Photopea, or Canva's background remover.

---

## 2. Ribeye — `fresh-card` 01

### `ing-steak-slice.webp`
```
A single slice of dry-aged ribeye, cut about one centimetre thick, lying at a
slight angle so both the dark seared crust and the rosy medium-rare centre are
visible. Juice glistening on the cut face. Slight natural curl to the slice.
```

### `ing-steak-rosemary.webp`
```
One sprig of fresh rosemary, about eight centimetres long, angled diagonally
across the frame. Deep green needles, woody stem, a faint sheen of oil on it.
Every needle sharp and separated.
```

### `ing-steak-butter.webp`
```
A single pat of herb butter, a thick square with the corners softening as it
melts, flecked with chopped parsley and cracked pepper. One glossy melted edge
running down the side. Warm pale yellow.
```

### `ing-steak-pepper.webp` — *optional*
```
A small tight cluster of coarsely cracked black peppercorns, roughly seven or
eight fragments touching each other so they read as one shape. Matte black with
grey-brown broken interiors catching the light.
```

---

## 3. Taco — `fresh-card` 02

### `ing-taco-tomato-dice.webp`
```
A small cluster of diced fresh tomato, five or six cubes about one centimetre
each, pressed together into one loose group. Bright red skin on the outer faces,
pale seedy flesh on the cut faces, wet and glistening.
```

### `ing-taco-cheddar.webp`
```
A loose tangle of coarsely shredded orange cheddar, eight or nine strands
overlapping into one clump. Bright orange, slightly uneven strand thickness, dry
grated texture — not melted.
```

### `ing-taco-lettuce-shred.webp`
```
A small tuft of finely shredded crisp iceberg lettuce, a handful of ribbons
curling together into one clump. Pale green at the core, brighter green at the
edges, crisp cut lines.
```

### `ing-taco-onion-dice.webp` — *optional*
```
A small cluster of diced white onion, six or seven translucent cubes about one
centimetre each, grouped so they read as one shape. Wet, slightly translucent
edges catching the light, faint concentric layer lines visible on the cut faces.
```

---

## 4. Double — `fresh-card` 03

### `ing-burger-tomato.webp`  ← the one you asked for
```
One thick slice of beefsteak tomato, cut about one centimetre, seen almost
face-on and tilted maybe fifteen degrees. Bright red outer ring, pale radiating
core, glistening seed pockets clearly visible. Clean straight-cut edge all the
way round.
```

### `ing-burger-lettuce.webp`
```
A single leaf of green leaf lettuce, ruffled and wavy along its edge, laid at a
diagonal. Vivid green, crisp white rib running through it, a few water droplets
on the surface. The whole leaf inside the frame, edges not touching the border.
```

### `ing-burger-onion.webp`
```
One single ring of red onion, seen face-on and tilted slightly, so the ring hole
reads clearly as a hole. Deep magenta-purple outer edge fading to white at the
centre, translucent, glossy.
```

### `ing-burger-pickle.webp` — *optional*
```
One crinkle-cut dill pickle slice, seen face-on, tilted slightly. Deep olive
green skin round the rim, paler translucent seedy centre, the wavy cut edge
clearly defined all the way round. Wet and glossy.
```

> **Alternative for the fourth burger piece:** a single square of American cheese
> half-melted and folded over one corner. It reads well at colour but its
> silhouette is weak at small size — the pickle is the safer pick.

---

## 5. Rules that matter for how the page uses these

**No baked shadow. At all.** The code puts a `drop-shadow` filter on each piece
in flight and rotates them as they tumble. A shadow inside the file rotates with
the piece and immediately looks wrong.

**Silhouette over detail.** These render at roughly 50–110px on screen — a fifth
the size the dish images do. If a piece can't be identified from its outline
alone, it becomes a brown smudge. That's the whole reason the small items
(peppercorns, dice, shreds) are specified as *clusters* rather than single
grains: one clump has a silhouette, one grain has none.

**Watch the red.** The pieces launch from over the brush blob, which is painted
`#C2261A` / `#D6371C` / `#B81F16`. A dark red tomato disappears against that for
the first ~120ms of the toss. So for every tomato piece, push toward a **bright,
slightly cool red with clearly visible pale seeds and a white core** — the light
interior is what separates it from the maroon paint. Greens, creams and the
onion's purple-white separate on their own, no special handling.

**Margin is not optional.** Ask for ~15% empty on every side. The pieces get
scaled and rotated in flight; anything touching the frame edge shows a hard
straight cut when it spins.

**One object per file.** A cluster counts as one object — the pieces must be
touching so they fly as a single body. Two separated fragments in one file will
look like a rendering bug once it rotates.

**Nine is enough.** The three marked *optional* are the fourth piece on each
plate. Skip them and the effect still works — I'll drive whatever files exist.

---

## 6. Export

**Deliver PNG at 1024x1024 or larger, alpha if you have it, flat white if you
don't.** Don't convert anything — `sharp` is already in this project's
`node_modules`, so I resize and encode the set myself, which keeps the twelve
files consistent instead of depending on whatever quality setting each tool
picked.

Target output, for reference only: 512 x 512 WebP, q80, alpha preserved. 512 is
deliberate — at ~110px on a 2x screen a piece needs about 220 real pixels, so
512 leaves room for the hover scale-up and nothing more. Bigger is wasted bytes
on a section that already loads three dish images. The twelve should land under
~250KB total.

Filenames must match exactly - they go into a lookup array keyed per plate, so a
typo silently drops that piece from the toss. `.png` on delivery is fine; I
rename to `.webp` on conversion.
