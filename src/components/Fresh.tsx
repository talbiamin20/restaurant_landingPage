import { useEffect, useRef, useState } from 'react';

const INK = '#17110E';
const CREAM = '#F4EBDF';

/**
 * Applied on top of every plate's own `fit`, so the three stay equalised
 * against each other while all three grow against the paint behind them.
 *
 * It is needed because two separate things shrink the food inside its card.
 * The sources are 1600x1196 but the card is square, so `contain` fits them by
 * width and leaves the remaining quarter of the height empty; and the food
 * itself only covers 46-67% of its own frame, the rest being transparent
 * margin. Multiplied out, an unscaled plate covered barely 45% of the brush
 * width and 30% of its height — a small dish marooned in a large red circle.
 * At 1.32 the widest plate spans about 90% of the stroke and the other two
 * around 78%, which leaves the paint reading as a halo rather than a field.
 */
const PLATE_SCALE = 1.32;

type Plate = {
  src: string;
  alt: string;
  index: string;
  name: string;
  note: string;
  /**
   * The same alpha-bounding-box correction the hero uses: each source bakes in
   * a different amount of transparent margin, so an identical box renders the
   * food at a different visual size. Without it the burger reads a third
   * smaller than the steak sitting right next to it.
   */
  fit: number;
  /** Red family for the brush blob, paired tone/deep so no two repeat. */
  tone: string;
  deep: string;
  /** Seed for the turbulence filter, so no two strokes are the same shape. */
  seed: number;
  tilt: number;
};

const PLATES: Plate[] = [
  {
    src: '/steak.webp',
    alt: 'Grilled ribeye steak with herb butter and rosemary',
    index: '01',
    name: 'Ribeye',
    note: 'Off the flame, still spitting',
    fit: 1.006,
    tone: '#C2261A',
    deep: '#8E140D',
    seed: 4,
    tilt: -7,
  },
  {
    src: '/taco.webp',
    alt: 'Crispy beef taco with cheddar, tomato and onion',
    index: '02',
    name: 'Taco',
    note: 'Shell fried to order',
    fit: 0.877,
    tone: '#D6371C',
    deep: '#A11B10',
    seed: 11,
    tilt: 5,
  },
  {
    src: '/burger.webp',
    alt: 'Double cheeseburger with lettuce, tomato and red onion',
    index: '03',
    name: 'Double',
    note: 'Smashed, never pressed',
    fit: 1.191,
    tone: '#B81F16',
    deep: '#7E0F0A',
    seed: 27,
    tilt: -4,
  },
];

const TICKER = ['Fired to order', 'No heat lamps', 'Straight off the pass', 'Served in nine'];

/**
 * One wave period is 600 units — a crest and a trough, each a symmetric cubic.
 * Both halves end level with where they began and their tangents meet, so the
 * periods chain into a continuous line with no visible joint.
 *
 * Four periods across a track laid out at 200% width means the drift animation
 * can travel exactly -50%, landing period 3 precisely where period 1 started.
 * That is what makes the loop seamless: any translation that is not a whole
 * number of periods would jump at the moment the animation restarts.
 *
 * The skirt runs to y=130 inside a 120-tall viewBox. The overflow is clipped
 * away, and it guarantees the fill reaches the bottom edge rather than leaving
 * a hairline of the colour above showing through when the band's height lands
 * on a fractional pixel.
 */
const WAVE_D = (() => {
  let d = 'M0,60';
  for (let i = 0; i < 4; i++) d += ' c100,-40 200,-40 300,0 c100,40 200,40 300,0';
  return `${d} L2400,130 L0,130 Z`;
})();

function Wave() {
  return (
    <svg
      viewBox="0 0 2400 120"
      // The wave is decoration, not a diagram: letting it stretch to whatever
      // the band and viewport are keeps the crests full-width instead of
      // letterboxing them to preserve a ratio nobody is measuring.
      preserveAspectRatio="none"
      className="block h-full w-full"
      aria-hidden="true"
    >
      <path d={WAVE_D} fill={CREAM} />
    </svg>
  );
}

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.08'/%3E%3C/svg%3E\")";

/**
 * A painted blob rather than a circle: a plain ellipse is run through
 * fractal-noise displacement, which chews the edge into the ragged, uneven
 * border a loaded brush leaves behind. Hand-authoring the same silhouette
 * would take dozens of control points per shape and would still be identical
 * three times over; here the `seed` alone makes each one unique.
 */
function Brush({ id, tone, deep, seed }: { id: string; tone: string; deep: string; seed: number }) {
  const blob = `brush-${id}`;
  const fleck = `fleck-${id}`;
  return (
    <svg
      viewBox="0 0 300 300"
      className="absolute inset-0 h-full w-full"
      style={{ overflow: 'visible' }}
      aria-hidden="true"
    >
      <defs>
        {/* Generous filter region: displacement pushes pixels well past the
            ellipse's own box, and the default -10% would clip the bristles. */}
        <filter id={blob} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.016"
            numOctaves="4"
            seed={seed}
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="34"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        {/* The flecks are a tenth the size of the blob, so they need their own
            far gentler displacement or they simply dissolve. */}
        <filter id={fleck} x="-60%" y="-60%" width="220%" height="220%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.08"
            numOctaves="3"
            seed={seed + 5}
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="7"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>

      <g filter={`url(#${blob})`}>
        <ellipse cx="150" cy="150" rx="120" ry="114" fill={tone} />
        <ellipse cx="146" cy="156" rx="84" ry="76" fill={deep} opacity="0.5" />
      </g>

      <g filter={`url(#${fleck})`} fill={tone}>
        <circle cx="22" cy="96" r="8" />
        <circle cx="46" cy="242" r="5" />
        <circle cx="272" cy="88" r="6" />
        <circle cx="256" cy="252" r="9" />
        <circle cx="150" cy="14" r="4" />
      </g>
    </svg>
  );
}

/** The same brush treatment stretched flat, to sit behind a single word. */
function Swipe() {
  return (
    <svg
      viewBox="0 0 400 120"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full"
      style={{ overflow: 'visible' }}
      aria-hidden="true"
    >
      <defs>
        <filter id="swipe-brush" x="-20%" y="-45%" width="140%" height="190%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.022 0.05"
            numOctaves="4"
            seed="19"
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="22"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <rect x="6" y="14" width="388" height="92" rx="46" fill="#D6371C" filter="url(#swipe-brush)" />
    </svg>
  );
}

/**
 * One observer for the whole section. Revealing per card would let a tall
 * phone scroll two of them into view before the first ever intersects, which
 * reads as three unrelated pops instead of one staggered entrance.
 */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, shown };
}

export default function Fresh() {
  const { ref, shown } = useReveal<HTMLElement>();
  const on = shown ? ' is-in' : '';

  return (
    <section
      // The hero's ORDER NOW used to land here, on three plates and no prices.
      // `#menu` now belongs to the section that actually is one; this keeps its
      // own anchor so the teaser stays linkable.
      id="fresh"
      ref={ref}
      className="relative w-full"
      style={{
        backgroundColor: CREAM,
        color: INK,
        fontFamily: 'Inter, sans-serif',
        // `clip`, not `hidden`. Both contain the tilted brush strokes, but
        // `overflow: hidden` makes this section a scroll container, and the
        // title's `view()` timeline resolves against the nearest scroll
        // container — it would have latched onto a box that never scrolls and
        // frozen the headline at its start state. `clip` never becomes one.
        overflow: 'clip',
      }}
    >
      {/*
        Wave divider. The band is painted in the hero's live dish colour and
        the crests are cream, so the colour above appears to run down into this
        section and the cream rises into it — rather than the two meeting at a
        ruled line.
        Two layers drifting opposite ways at different speeds: one pass reads
        as a sliding shape, two reading against each other read as water. The
        back layer is the same cream at 45%, which over the dish colour lands
        as a lighter tint of whichever dish is showing, so it restyles itself
        along with the carousel instead of needing four hand-picked tints.
      */}
      <div className="fresh-wave" aria-hidden="true">
        <div className="fresh-wave-track fresh-wave-back">
          <Wave />
        </div>
        <div className="fresh-wave-track fresh-wave-front">
          <Wave />
        </div>
      </div>

      {/* The hero's film grain, dialled back — on cream it reads as paper
          tooth rather than as the hero's projector flicker. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          zIndex: 4,
          backgroundImage: GRAIN,
          backgroundRepeat: 'repeat',
          backgroundSize: '200px 200px',
          opacity: 0.35,
        }}
      />

      <div
        className="relative mx-auto w-full"
        style={{
          zIndex: 2,
          maxWidth: '1400px',
          paddingLeft: 'max(clamp(1rem, 5vw, 4rem), env(safe-area-inset-left))',
          paddingRight: 'max(clamp(1rem, 5vw, 4rem), env(safe-area-inset-right))',
          paddingTop: 'clamp(4rem, 11vw, 9rem)',
          paddingBottom: 'clamp(3rem, 8vw, 6rem)',
        }}
      >
        {/* Kicker */}
        <div
          className={`fresh-reveal${on} flex items-center justify-center gap-3`}
          style={{ marginBottom: 'clamp(1.25rem, 3vw, 2rem)' }}
        >
          <span
            style={{
              width: '9px',
              height: '9px',
              borderRadius: '999px',
              backgroundColor: '#D6371C',
              display: 'inline-block',
            }}
          />
          <span
            className="font-semibold uppercase"
            style={{
              letterSpacing: '0.24em',
              fontSize: 'clamp(10px, 1.3vw, 12px)',
              opacity: 0.7,
            }}
          >
            Nothing sits under a lamp
          </span>
        </div>

        {/* Three words, three treatments: solid ink, cream on a brush swipe,
            outline only. */}
        <h2
          className="flex flex-wrap items-center justify-center text-center"
          style={{
            fontFamily: 'Anton, sans-serif',
            fontWeight: 400,
            fontSize: 'clamp(44px, 11vw, 132px)',
            lineHeight: 0.95,
            letterSpacing: '-0.02em',
            textTransform: 'uppercase',
            margin: 0,
            columnGap: 'clamp(0.4rem, 1.6vw, 1.2rem)',
          }}
        >
          <span className={`fresh-title-word fresh-reveal${on}`} style={{ transitionDelay: '60ms' }}>
            Fresh
          </span>

          <span
            className={`fresh-title-word fresh-reveal${on} relative inline-block`}
            style={{
              transitionDelay: '160ms',
              color: CREAM,
              padding: '0 clamp(0.5rem, 1.6vw, 1.1rem)',
            }}
          >
            <span className="absolute" style={{ inset: '4% -4%' }} aria-hidden="true">
              <Swipe />
            </span>
            <span className="relative">Hot</span>
          </span>

          <span
            className={`fresh-title-word fresh-reveal${on} fresh-outline`}
            style={{ transitionDelay: '260ms' }}
          >
            Now
          </span>
        </h2>

        {/* Plates: steak left, taco centre, burger right. */}
        <div
          className="fresh-grid"
          style={{
            marginTop: 'clamp(3rem, 8vw, 6rem)',
            columnGap: 'clamp(0.5rem, 1.6vw, 2rem)',
            rowGap: 'clamp(3.5rem, 9vw, 4rem)',
          }}
        >
          {PLATES.map((plate, i) => (
            <article
              key={plate.src}
              className={`fresh-card fresh-reveal${on} mx-auto w-full`}
              style={{
                // The middle plate is deliberately the largest. Under
                // `items-end` the extra height pushes it up out of the row,
                // which is what breaks the three boxes out of a flat grid.
                maxWidth: i === 1 ? 'min(500px, 100%)' : 'min(410px, 100%)',
                transitionDelay: `${340 + i * 110}ms`,
              }}
            >
              <div className="relative w-full" style={{ aspectRatio: '1 / 1' }}>
                <div
                  className="fresh-brush absolute inset-0"
                  style={{ transform: `rotate(${plate.tilt}deg)` }}
                >
                  <Brush id={plate.index} tone={plate.tone} deep={plate.deep} seed={plate.seed} />
                </div>

                <img
                  src={plate.src}
                  alt={plate.alt}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="fresh-plate absolute inset-0 h-full w-full"
                  style={{
                    objectFit: 'contain',
                    objectPosition: 'center',
                    padding: '6%',
                    transform: `scale(${(plate.fit * PLATE_SCALE).toFixed(3)})`,
                    filter: 'drop-shadow(0 20px 26px rgba(23, 17, 14, 0.38))',
                  }}
                />
              </div>

              <div
                className="flex items-baseline justify-center gap-3 text-center"
                style={{ marginTop: 'clamp(1rem, 2.5vw, 1.75rem)' }}
              >
                <span
                  className="font-bold"
                  style={{
                    fontSize: 'clamp(11px, 1.4vw, 13px)',
                    color: '#C2261A',
                    letterSpacing: '0.1em',
                  }}
                >
                  {plate.index}
                </span>
                <span
                  style={{
                    fontFamily: 'Anton, sans-serif',
                    fontWeight: 400,
                    fontSize: 'clamp(20px, 3vw, 30px)',
                    letterSpacing: '-0.01em',
                    textTransform: 'uppercase',
                    lineHeight: 1,
                  }}
                >
                  {plate.name}
                </span>
              </div>
              <p
                className="text-center"
                style={{
                  marginTop: '0.5rem',
                  marginBottom: 0,
                  fontSize: 'clamp(12px, 1.2vw, 14px)',
                  opacity: 0.62,
                  lineHeight: 1.5,
                }}
              >
                {plate.note}
              </p>
            </article>
          ))}
        </div>
      </div>

      {/* Full-bleed ticker: the seam between this section and whatever follows. */}
      <div
        className="relative w-full overflow-hidden"
        style={{
          zIndex: 3,
          backgroundColor: INK,
          paddingTop: 'clamp(0.7rem, 1.6vw, 1.1rem)',
          paddingBottom: 'clamp(0.7rem, 1.6vw, 1.1rem)',
        }}
      >
        {/* The track holds the list twice and travels exactly half its own
            width, so the second copy lands where the first began. */}
        <div className="fresh-marquee flex w-max" aria-hidden="true">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0">
              {TICKER.map((phrase) => (
                <span
                  key={phrase}
                  className="flex shrink-0 items-center"
                  style={{
                    fontFamily: 'Anton, sans-serif',
                    fontWeight: 400,
                    color: CREAM,
                    fontSize: 'clamp(16px, 2.2vw, 26px)',
                    textTransform: 'uppercase',
                    lineHeight: 1,
                    paddingLeft: 'clamp(1rem, 2.5vw, 2rem)',
                    paddingRight: 'clamp(1rem, 2.5vw, 2rem)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {phrase}
                  <span
                    style={{
                      display: 'inline-block',
                      width: 'clamp(7px, 0.9vw, 10px)',
                      height: 'clamp(7px, 0.9vw, 10px)',
                      borderRadius: '999px',
                      backgroundColor: '#D6371C',
                      marginLeft: 'clamp(1rem, 2.5vw, 2rem)',
                    }}
                  />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
