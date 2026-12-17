# CRAVEHUB — gallery image prompts

Seven frames for the **Come See The Place** section. Each one drops into `public/`
under the filename listed with it, and the placeholder disappears on its own.

---

## 1. The house style block

**Prepend this to every one of the seven prompts.** It is the whole reason the
set will look like one restaurant instead of seven stock photos.

```
Editorial 35mm documentary photograph of a real working restaurant, shot handheld
on film during actual service. Warm low-key lighting from practical sources only —
open flame, heat lamps, candles, low pendant bulbs. Deep shadows, bright hot
highlights, no fill light, no softbox. Colour palette strictly warm: brick red,
burnt ochre, deep maroon, cream, near-black. Visible film grain, slight motion
blur where things are moving, natural imperfect focus. Nothing styled — crumbs on
the table, fingerprints on glass, used napkins, a plate already started.
```

And this at the end of every prompt:

```
--no cool blue tones, teal, cyan, purple, HDR, oversaturation, plastic-looking food,
studio lighting, posed smiling faces, watermark, text, logos, neon signage, empty
pristine dining room, garnish towers, excessive greenery
```

> If your tool doesn't take `--no`, phrase it as "Avoid: cool blue tones, teal, …".
> Midjourney users: add `--style raw --ar <ratio>` from the table below.

---

## 2. The seven prompts

### `gallery-01.webp` — The Room · **16:9** · export 1920 × 1080

```
Wide establishing shot of a packed dining room at full service, seen from the back
of the house. Every table taken, people leaning in, the open kitchen glowing hot
orange at the far end. Dark timber, brick, low pendant bulbs. Depth right through
the room to the fire. Nobody looking at the camera.
```

### `gallery-02.webp` — The Table · **16:9** · export 1600 × 900

```
Directly overhead, flat-lay of a full table mid-meal: a steak on a board, a taco
plate, a burger, a pizza, torn bread, glasses half drunk, two pairs of hands
reaching in from the edges of frame. Dark wood surface. Shot straight down, wide
enough to crop tight from either side.
```

### `gallery-03.webp` — The Pass · 1:1 · export 1200 × 1200

```
Close on the pass under the heat lamps. Two pairs of hands finishing a plate —
one spooning sauce, one wiping the rim with a cloth. Steam rising, tickets clipped
in a blurred row behind. Chef whites out of focus. Hands sharp, everything else
falling away.
```

### `gallery-04.webp` — The Fire · 1:1 · export 1200 × 1200

```
Flame coming up hard through the bars of a charcoal grill around a thick steak.
Sparks and embers in the dark, the only light in frame is the fire itself. Tongs
entering from the top edge. Almost silhouette, deep black background, orange core.
```

### `gallery-05.webp` — The Two-Top · 1:1 · export 1200 × 1200

```
A two-person table by a window at dusk. One candle lit, two glasses, a shared
plate. Blue-hour street light outside the glass balanced against the warm candle
inside — the interior stays warm, the window is the only cool note. Empty chair
opposite, coat over the back.
```

### `gallery-06.webp` — The Pour · 1:1 · export 1200 × 1200

```
A drink being poured at the bar, the stream caught mid-fall into the glass. Bottle
tilted, bartender's hand and forearm only. Backlit by warm bar lights so the
liquid glows amber. Wet bar top catching the light, bottles blurred behind.
```

### `gallery-07.webp` — Service · **16:9** · export 1920 × 1080

This one becomes a 4.3:1 letterbox on the wall, so **only the middle third
survives on desktop**. Compose it as a band: plates and body across the vertical
centre, nothing you care about near the top or bottom edge.

```
Front of house crossing the dining room floor with three plates up, caught in
motion blur. The room streaks warm around them, one still point somewhere in
frame. Shot low and wide, panning, subject centred across the middle of the frame
with empty room above and below. Body and plates readable, face not the subject.
```

---

## 3. Rules that matter for how the page uses these

**Don't grade them.** The section already applies a duotone wash and a film-grain
overlay, and lifts both when you hover a frame. Heavy contrast or a colour grade
baked into the file fights that treatment. Deliver them warm but flat-ish.

**Faces stay incidental.** Hands, backs, motion-blurred bodies. That is a real
photographic choice for a restaurant — and it sidesteps the one thing generators
still get uncanny.

**Every frame gets cropped twice.** The grid uses `object-fit: cover`, so each
image is cut to one shape on desktop and a different one on a phone — always from
the centre outward. Nothing needs to be generated at the exact cell ratio; it
needs to survive being trimmed to it. What each frame loses:

| File | Source | Desktop cell | Loses | Phone | Loses |
|---|---|---|---|---|---|
| 01 | 16:9 | 2.05:1 | 13% of height | 4:3 | 25% of width |
| 02 | 16:9 | 2.10:1 | 15% of height | 3:2 | 16% of width |
| 03–06 | 1:1 | 1:1 | nothing | 1:1 / 4:5 | up to 20% |
| 07 | 16:9 | 4.31:1 | **59% of height** | 16:9 | nothing |

Only frame 07 is a severe crop. Everywhere else, keeping the subject inside the
middle 80% is enough.

**The bottom edge of frame 01 is torn away** into the section's ink. Don't put
anything essential in the bottom ~8% of that shot.

**Frames 02, 04 and 07 carry a strip of tape** across their top edge, hanging
about 20px onto the image. Nothing critical in the top corners of those three.

---

## 4. Export

Generate at these ratios — all five are in the standard set, no 2:1 needed.

| File | Generate at | Export | Format |
|---|---|---|---|
| `gallery-01.webp` | 16:9 | 1920 × 1080 | WebP q80–85 |
| `gallery-02.webp` | 16:9 | 1600 × 900 | WebP q80–85 |
| `gallery-03.webp` | 1:1 | 1200 × 1200 | WebP q80–85 |
| `gallery-04.webp` | 1:1 | 1200 × 1200 | WebP q80–85 |
| `gallery-05.webp` | 1:1 | 1200 × 1200 | WebP q80–85 |
| `gallery-06.webp` | 1:1 | 1200 × 1200 | WebP q80–85 |
| `gallery-07.webp` | 16:9 | 1920 × 1080 | WebP q80–85 |

Optional, for frame 07 only: if you'd rather choose what survives than let the
browser choose, crop it yourself to **1920 × 446** before exporting. Then what
you see is exactly what the wall shows.

Drop them in `public/`. Nothing else to change — each frame swaps itself the
moment its file resolves. Budget: keep the seven under ~900KB total.

---

## 5. If you want to change the shot list

The names, captions and colours live in one array at the top of
`src/components/Gallery.tsx`. Swapping what a frame *is* means editing its
`name`, `note`, `brief`, `alt` and `tone` there — the layout doesn't care.
