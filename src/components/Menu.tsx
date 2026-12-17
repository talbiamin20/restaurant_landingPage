import { useEffect, useRef, useState } from 'react';

const CREAM = '#F4EBDF';

/**
 * Applied on top of each plate's own `fit`, so the four stay equalised against
 * each other while all four grow against the paint behind them — the same
 * correction Fresh makes, for the same two reasons. Three of the sources are
 * 1600x1196 inside a square box, so `contain` fits them by width and leaves a
 * quarter of the height empty; and the food covers only 46-67% of its own
 * frame, the rest being transparent margin.
 *
 * Above Fresh's 1.32, and it has to be, because the two numbers are answering
 * the same question about different geometry. What matters is the ratio of food
 * to paint, and Fresh lands its widest plate at about 92% of the blob: content
 * box 0.88 of the card, alpha width 0.63, fit 1.006, scale 1.32, against a blob
 * 0.80 of the card wide. Here the padding is 7% rather than 6% and the blob is
 * drawn wider (rx 124 against 120), so the same 1.32 would have put the steak
 * at 84% — the paint reading as a field around a small dish instead of the halo
 * Fresh tuned it to. 1.40 restores the ratio: 0.86 x 0.63 x 1.006 x 1.40 is
 * 0.763 of the box, against a blob of 0.827.
 */
const PLATE_SCALE = 1.4;

type Item = {
  name: string;
  /** US dollars. Rendered bare — the currency is stated once, in the closing block. */
  price: number;
  note: string;
};

type Course = {
  id: string;
  name: string;
  /** Rail label. Short enough that four of them fit a 360px phone in one row. */
  short: string;
  /** The Kaushan line under the course name. Lowercase, never set in caps. */
  script: string;
  /**
   * Each course is painted in a deepened version of its own dish's colour from
   * the hero carousel — pizza's #C7431A becomes #9C2810, steak's #6E2B30
   * becomes #5A1A1F, and so on. The section therefore reads as the same four
   * dishes turned up, rather than as four colours picked to look good together.
   *
   * Every paint is dark enough to carry cream body copy at 4.5:1. That is the
   * binding constraint, not taste: the ochre started at #A36410 — the taco's
   * own hero colour — and had to come down to #6E4208, because cream at the 85%
   * opacity the notes use only reached 4.06:1 against the original.
   */
  paint: string;
  /** A darker sibling of `paint`, for the blob behind the plate. */
  deep: string;
  /**
   * Brighter sibling. Only ever used on type 24px and over, where the 3:1
   * large-text threshold applies — all four land between 3.9:1 and 6.1:1 on
   * their own paint, so none of them may be used for the notes.
   */
  accent: string;
  img: string;
  alt: string;
  /**
   * The alpha-bounding-box correction the hero and Fresh both carry: each
   * source bakes in a different amount of transparent margin, so an identical
   * box renders the food at a different visual size.
   */
  fit: number;
  /** Seed for the turbulence filters, so no two torn edges repeat. */
  seed: number;
  /** Float period. Four different values so the plates never beat in sync. */
  float: string;
  items: Item[];
};

const COURSES: Course[] = [
  {
    id: 'course-small-plates',
    name: 'Small Plates',
    short: 'Small',
    script: 'start here',
    paint: '#6E4208',
    deep: '#4A2C05',
    accent: '#E8A93A',
    img: '/taco.webp',
    alt: 'Crispy beef taco with cheddar, tomato and onion',
    fit: 0.877,
    seed: 3,
    float: '3.4s',
    items: [
      { name: 'Street Taco', price: 7, note: 'Two corn shells, fried the second you order' },
      { name: 'Bone Marrow', price: 14, note: 'Split, roasted, served with the spoon it needs' },
      {
        name: 'Wings, Dry-Rubbed',
        price: 11,
        note: 'Twelve hours in the rub. Nine minutes in the fryer.',
      },
      { name: 'Charred Corn Ribs', price: 9, note: 'Cut on the bone, blistered over the coals' },
    ],
  },
  {
    id: 'course-from-the-flame',
    name: 'From the Flame',
    short: 'Flame',
    script: 'the whole point',
    paint: '#5A1A1F',
    deep: '#3A0F13',
    accent: '#D96A62',
    img: '/steak.webp',
    alt: 'Grilled ribeye steak with herb butter and rosemary',
    fit: 1.006,
    seed: 17,
    float: '3.9s',
    items: [
      { name: 'Ribeye', price: 38, note: 'Dry-aged forty-five days. Bone in. Herb butter.' },
      { name: 'Lamb Chops', price: 34, note: 'Four of them, pink, rosemary and salt' },
      { name: 'Sirloin Cap', price: 29, note: 'Sliced against the grain, chimichurri' },
      { name: 'Whole Branzino', price: 32, note: 'Scored, salted, straight onto the bars' },
    ],
  },
  {
    id: 'course-wood-fired',
    name: 'Wood-Fired',
    short: 'Fired',
    script: 'ninety seconds',
    paint: '#9C2810',
    deep: '#6B1A0A',
    accent: '#FFA85E',
    img: '/pizza.webp',
    alt: 'Wood-fired pepperoni and basil pizza',
    /**
     * Not the hero's 0.975, and this is the one number here that is not simply
     * inherited. `fit` corrects for transparent margin, but it is only portable
     * between boxes of the same aspect ratio, because `object-fit: contain`
     * decides the frame before the margin correction ever applies.
     *
     * pizza.webp is the odd source: 1600x1600, where the other three are
     * 1600x1196. In the hero's 1.35:1 box every source is fitted by height, so
     * the square pizza is drawn at 1/1.35 = 0.741 of the box width while the
     * 1.338:1 plates get 0.991 — the hero's `fit` values were measured against
     * that. In a square box `contain` fits all four by width instead, and they
     * all land at a full 1.0. The three wide sources gain 0.9%, which is why
     * Fresh could carry their hero values across untouched; the pizza gains
     * 1.0 / 0.741 = 1.337, and would have rendered a third larger than the
     * plates it is supposed to match. 0.975 / 1.337 puts it back in the row.
     */
    fit: 0.729,
    seed: 31,
    float: '3.1s',
    items: [
      {
        name: 'Pepperoni & Basil',
        price: 21,
        note: 'Forty-eight hour proof. Ninety seconds in the oven.',
      },
      { name: 'Margherita', price: 18, note: 'Three ingredients. Nowhere to hide.' },
      { name: 'Nduja & Honey', price: 23, note: 'Hot sausage, hotter oven, cold honey' },
      { name: 'White Clam', price: 24, note: 'No tomato, no apology. All garlic.' },
    ],
  },
  {
    id: 'course-handhelds',
    name: 'Handhelds',
    short: 'Hands',
    script: 'two hands',
    paint: '#3A2118',
    deep: '#24140E',
    accent: '#D19A6C',
    img: '/burger.webp',
    alt: 'Double cheeseburger with lettuce, tomato and red onion',
    fit: 1.191,
    seed: 44,
    float: '4.2s',
    items: [
      { name: 'The Double', price: 19, note: 'Smashed, never pressed. Two patties, one slice.' },
      { name: 'Fried Chicken Sando', price: 17, note: 'Buttermilk overnight, pickles, hot honey' },
      { name: 'Short Rib Melt', price: 21, note: 'Braised eight hours, griddled on rye' },
      { name: 'The Single', price: 14, note: 'Same patty. Less argument.' },
    ],
  },
];

/** Sides live in the closing block: they belong to every course, not to one. */
const SIDES: { name: string; price: number }[] = [
  { name: 'Fat Fries', price: 7 },
  { name: 'Charred Greens', price: 8 },
  { name: 'Buttermilk Slaw', price: 5 },
  { name: 'Grilled Flatbread', price: 6 },
  { name: 'House Pickles', price: 4 },
];

/** Reserved fictional range (555-01xx), so no real line ever rings. */
const PHONE_DISPLAY = '(212) 555-0147';
const PHONE_HREF = 'tel:+12125550147';

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.08'/%3E%3C/svg%3E\")";

/**
 * The leading edge of a panel. The wave divider between the hero and Fresh
 * exists so those two sections do not meet at a ruled line; four panels sliding
 * over one another need the same courtesy, and four more waves would have read
 * as the same joint repeated.
 *
 * A straight edge is displaced by fractal noise instead — the treatment the
 * plate blobs use, stretched flat. `baseFrequency` is deliberately asymmetric:
 * 0.009 across gives a wavelength of roughly 110 user units, so about eleven
 * tears span the 1200-unit box, while 0.02 down stops each tear from
 * straightening into a smooth curve.
 *
 * The path runs to y=320 inside a 90-tall viewBox for the same reason the wave
 * carries a skirt: the overflow is clipped, and it guarantees the fill reaches
 * the bottom of the strip rather than leaving a hairline of whatever is beneath
 * showing through when the strip height lands on a fractional pixel.
 */
function Tear({ id, paint, seed }: { id: string; paint: string; seed: number }) {
  const filter = `menu-tear-${id}`;
  return (
    <svg
      viewBox="0 0 1200 90"
      preserveAspectRatio="none"
      className="block h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <filter id={filter} x="-4%" y="-70%" width="108%" height="280%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.009 0.02"
            numOctaves="4"
            seed={seed}
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="44"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <path d="M0,46 H1200 V320 H0 Z" fill={paint} filter={`url(#${filter})`} />
    </svg>
  );
}

/**
 * The painted ground behind a plate. Fresh sets its blobs in a contrasting red
 * on cream, which cannot work here: the panel is already saturated, and a
 * second hue over it would fight the drench the section is built on. This one
 * is a darker shade of the panel's own paint, so it reads as depth rather than
 * as a second object.
 */
function Blob({ id, deep, seed }: { id: string; deep: string; seed: number }) {
  const filter = `menu-blob-${id}`;
  return (
    <svg
      viewBox="0 0 300 300"
      className="absolute inset-0 h-full w-full"
      style={{ overflow: 'visible' }}
      aria-hidden="true"
    >
      <defs>
        {/* Displacement pushes pixels well past the ellipse's own box; the
            default -10% filter region would clip the bristles off. */}
        <filter id={filter} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.014"
            numOctaves="4"
            seed={seed}
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="38"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <g filter={`url(#${filter})`}>
        <ellipse cx="150" cy="150" rx="124" ry="118" fill={deep} />
      </g>
    </svg>
  );
}

/** The row highlight: a flat brush stroke, wide enough to overhang the text. */
function Stroke({ id, seed }: { id: string; seed: number }) {
  const filter = `menu-stroke-${id}`;
  return (
    <svg
      viewBox="0 0 600 120"
      preserveAspectRatio="none"
      className="block h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <filter id={filter} x="-8%" y="-40%" width="116%" height="180%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.018 0.06"
            numOctaves="3"
            seed={seed}
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="16"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <rect x="4" y="10" width="592" height="100" rx="30" fill={CREAM} filter={`url(#${filter})`} />
    </svg>
  );
}

/**
 * Two facts about the stack, from one pair of observers.
 *
 * `active` drives the rail. Its root margin collapses the viewport to a 1px
 * band along the top edge, so a panel counts as intersecting exactly while it
 * is stuck there — which, once panels begin covering each other, is true of
 * every panel at or below the current one. The highest index in the set is
 * therefore the one on top. Scrolling back up unsticks a panel, drops it out of
 * the band, and the maximum falls again on its own; no scroll handler, no
 * measured offsets, nothing to recompute on resize.
 *
 * `arrived` drives the row entrance and fires far earlier. A panel travels a
 * full viewport height between first showing at the bottom edge and locking to
 * the top, and the rows want to be laying themselves down during that travel
 * rather than after it.
 */
function useStack(count: number) {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [armed, setArmed] = useState(false);
  const [arrived, setArrived] = useState<boolean[]>(() => Array(count).fill(false));

  useEffect(() => {
    const nodes = refs.current.filter((n): n is HTMLElement => Boolean(n));
    if (!nodes.length || typeof IntersectionObserver === 'undefined') return;

    const stuck = new Set<number>();
    const top = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const i = nodes.indexOf(entry.target as HTMLElement);
          if (i < 0) continue;
          if (entry.isIntersecting) stuck.add(i);
          else stuck.delete(i);
        }
        setActive(stuck.size ? Math.max(...stuck) : 0);
      },
      { rootMargin: '0px 0px -99% 0px' }
    );

    const enter = new IntersectionObserver(
      (entries) => {
        /**
         * Arming happens here rather than on mount, and that placement is the
         * whole safety net. `IntersectionObserver` callbacks are delivered from
         * the rendering steps, so a document that never renders — a background
         * tab, a headless capture, a print — constructs the observer, observes
         * every panel, and then never hears back. Arming on mount in that case
         * would hide all sixteen rows behind a reveal that has no way to fire.
         *
         * Because this only runs once the observer has actually reported, the
         * hidden state cannot outlive the thing that clears it: no delivery, no
         * arming, and the section renders finished.
         */
        setArmed(true);

        const hit: number[] = [];
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const i = nodes.indexOf(entry.target as HTMLElement);
          if (i < 0) continue;
          hit.push(i);
          enter.unobserve(entry.target);
        }
        if (!hit.length) return;
        setArrived((prev) => {
          const next = [...prev];
          for (const i of hit) next[i] = true;
          return next;
        });
      },
      { threshold: 0.2 }
    );

    for (const node of nodes) {
      top.observe(node);
      enter.observe(node);
    }
    return () => {
      top.disconnect();
      enter.disconnect();
    };
  }, [count]);

  return { refs, active, armed, arrived };
}

export default function Menu() {
  const { refs, active, armed, arrived } = useStack(COURSES.length);

  return (
    <section id="menu" className="menu-section">
      <h2 className="sr-only">CraveHub menu</h2>

      <div className="menu-stack">
        {COURSES.map((course, index) => (
          <article
            key={course.id}
            id={course.id}
            ref={(node) => {
              refs.current[index] = node;
            }}
            className="menu-panel"
            data-armed={armed || undefined}
            data-in={arrived[index] || undefined}
            style={
              {
                '--paint': course.paint,
                '--accent': course.accent,
                '--float': course.float,
              } as React.CSSProperties
            }
          >
            <div className="menu-fieldcolor" aria-hidden="true" />
            <div className="menu-tear" aria-hidden="true">
              <Tear id={course.id} paint={course.paint} seed={course.seed} />
            </div>

            {/* The course name at poster scale, cropped by the panel's own
                bottom edge and drifting slowly across it. It is the only thing
                here that moves without being asked to, which is what keeps a
                stuck panel from reading as a still image. */}
            <div className="menu-ghost" aria-hidden="true">
              <div className="menu-ghost-track">
                {[0, 1].map((copy) => (
                  <span key={copy} className="menu-ghost-word">
                    {course.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="menu-grain" aria-hidden="true" style={{ backgroundImage: GRAIN }} />

            <div className="menu-inner">
              {/*
                An indicator, not a control. Every panel draws it at the same
                offset, so as the stack slides it reads as one element holding
                still while the colour changes behind it. It is hidden from
                assistive technology because it says nothing the course headings
                below it do not already say, and four live copies of the same
                four links would be sixteen tab stops to four destinations.
              */}
              <div className="menu-rail" aria-hidden="true">
                {COURSES.map((c, i) => (
                  <span key={c.id} className="menu-rail-item" data-on={i === active || undefined}>
                    <span className="menu-rail-dot" />
                    {c.short}
                  </span>
                ))}
              </div>

              <div className="menu-cols">
                <div className="menu-listcol">
                  <div className="menu-head">
                    <h3 className="menu-course">{course.name}</h3>
                    <p className="menu-script">{course.script}</p>
                  </div>

                  <ul className="menu-list">
                    {course.items.map((item, i) => (
                      <li
                        key={item.name}
                        className="menu-row"
                        style={{ '--i': i } as React.CSSProperties}
                      >
                        {/* Paint, not a rectangle. The stroke is rasterised
                            once and then uncovered by a clip-path on this
                            wrapper — animating inside the filtered element
                            would re-run the turbulence on every frame. */}
                        <span className="menu-fill" aria-hidden="true">
                          <Stroke id={`${course.id}-${i}`} seed={course.seed + i * 7} />
                        </span>

                        <span className="menu-line">
                          <span className="menu-name">{item.name}</span>
                          <span className="menu-price">{item.price}</span>
                        </span>
                        <span className="menu-note">{item.note}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="menu-dishcol">
                  <div className="menu-dish">
                    <div className="menu-blob" aria-hidden="true">
                      <Blob id={course.id} deep={course.deep} seed={course.seed + 2} />
                    </div>
                    <div className="menu-floater">
                      <img
                        src={course.img}
                        alt={course.alt}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="menu-plate"
                        style={{ transform: `scale(${(course.fit * PLATE_SCALE).toFixed(3)})` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* The cream is the full stop. Four saturated panels resolve back onto the
          paper Fresh is printed on, which says the menu is over without needing
          a rule or a label to say it. */}
      <div className="menu-close">
        <div className="menu-tear" aria-hidden="true">
          <Tear id="close" paint={CREAM} seed={61} />
        </div>
        <div className="menu-grain" aria-hidden="true" style={{ backgroundImage: GRAIN }} />

        <div className="menu-close-inner">
          <h3 className="menu-close-title">Come hungry</h3>

          <a className="menu-cta" href={PHONE_HREF}>
            <span className="menu-cta-label">Call the pass</span>
            <span className="menu-cta-number">{PHONE_DISPLAY}</span>
          </a>

          <p className="menu-hours">Kitchen open till eleven, seven days.</p>

          <div className="menu-sides">
            <h4 className="menu-sides-title">Also on the pass</h4>
            <ul className="menu-sides-list">
              {SIDES.map((side) => (
                <li key={side.name}>
                  {side.name} <b>{side.price}</b>
                </li>
              ))}
            </ul>
          </div>

          <p className="menu-fineprint">All prices in US dollars.</p>
        </div>
      </div>
    </section>
  );
}
