import { useEffect, useRef, useState } from 'react';

const INK = '#17110E';

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.08'/%3E%3C/svg%3E\")";

type Shot = {
  /**
   * Its cell in the mosaic. The layout is written as `grid-template-areas` at
   * three widths, so re-hanging the wall is a matter of redrawing an ASCII map
   * in the stylesheet rather than recomputing seven pairs of spans.
   */
  area: string;
  n: string;
  src: string;
  alt: string;
  /** Anton line in the caption. */
  name: string;
  /** Kaushan line under it. Lowercase, never set in caps. */
  note: string;
  /** Shown on the placeholder — the shot this frame is waiting for. */
  brief: string;
  /**
   * The tint the greyscaled photograph is washed with at rest, and the head of
   * the placeholder's gradient. Every one is lifted from a dish: the wall is
   * the same colours the rest of the page is built from, so seven photographs
   * taken under seven different white balances still read as one set.
   */
  tone: string;
  /** Darker sibling of `tone`, for the foot of the placeholder gradient. */
  paint: string;
  /**
   * Degrees. Small on purpose — the rotation has to stay inside the grid gutter
   * or a lifted corner clips its neighbour. At these sizes 1.2deg moves a
   * corner about 4px against an 18px gap.
   */
  tilt: number;
  /** A torn strip of tape across one corner, or none. */
  tape: 'left' | 'right' | null;
  /** Single-column aspect ratio. The desktop shape comes from the grid. */
  ratio: string;
};

const SHOTS: Shot[] = [
  {
    area: 'a',
    n: '01',
    src: '/gallery-01.webp',
    alt: 'The dining room mid-service, every table taken, the open kitchen glowing at the back',
    name: 'The Room',
    note: 'sixty covers, one fire',
    brief: 'Wide dining room, full house',
    tone: '#C2261A',
    paint: '#5A1A1F',
    tilt: 0,
    tape: null,
    /* Squarer than the 2:1 the grid gives it above 640px. A phone is 338px
       wide, and 2:1 would hand the flagship shot 169px of height — less than
       the two frames under it. */
    ratio: '4 / 3',
  },
  {
    area: 'b',
    n: '02',
    src: '/gallery-02.webp',
    alt: 'A full table shot from directly overhead — four dishes, bread, glasses and hands reaching in',
    name: 'The Table',
    note: 'everything, at once',
    brief: 'Overhead table, four dishes',
    tone: '#D6371C',
    paint: '#9C2810',
    tilt: 0,
    tape: 'right',
    ratio: '3 / 2',
  },
  {
    area: 'c',
    n: '03',
    src: '/gallery-03.webp',
    alt: 'Two pairs of hands finishing a plate on the pass under the heat lamps',
    name: 'The Pass',
    note: 'where it leaves us',
    brief: 'Hands plating on the pass',
    tone: '#E8A93A',
    paint: '#6E4208',
    tilt: -1.1,
    tape: null,
    ratio: '4 / 5',
  },
  {
    area: 'd',
    n: '04',
    src: '/gallery-04.webp',
    alt: 'Flame coming up through the grill bars around a steak, sparks in the dark',
    name: 'The Fire',
    note: 'on since six',
    brief: 'Flame through the grill bars',
    tone: '#D6371C',
    paint: '#8E140D',
    tilt: 0,
    tape: 'left',
    ratio: '1 / 1',
  },
  {
    area: 'e',
    n: '05',
    src: '/gallery-05.webp',
    alt: 'A two-top by the window at dusk, one candle lit, street light behind the glass',
    name: 'The Two-Top',
    note: 'best seat in the house',
    brief: 'Two-top by the window, dusk',
    tone: '#B81F16',
    paint: '#4A342A',
    tilt: 1.2,
    tape: null,
    ratio: '1 / 1',
  },
  {
    area: 'f',
    n: '06',
    src: '/gallery-06.webp',
    alt: 'A drink being poured at the bar, the stream caught mid-fall',
    name: 'The Pour',
    note: 'poured heavy',
    brief: 'Pour at the bar, caught mid-fall',
    tone: '#E8A93A',
    paint: '#6E4208',
    tilt: -0.9,
    tape: null,
    ratio: '4 / 5',
  },
  {
    area: 'g',
    n: '07',
    src: '/gallery-07.webp',
    alt: 'Front of house crossing the floor with plates up, the room blurred around them',
    name: 'Service',
    note: 'seven till eleven',
    brief: 'Staff crossing the floor, plates up',
    tone: '#C2261A',
    paint: '#3A0F13',
    tilt: 0,
    tape: 'right',
    /* The banner is 4.3:1 on the wall, but at 21/9 a phone gives it 145px —
       not enough to carry the caption block without the scrim swallowing the
       photograph. */
    ratio: '16 / 9',
  },
];

/** Drifts behind the wall, cropped by the section's own bottom edge. */
const GHOST = 'SERVICE';

/**
 * The Menu's torn edge, flipped by the stylesheet and laid along the bottom of
 * the hero frame. It is the one place on this wall where a photograph is not
 * squared off: the biggest image tears away into the ink instead of ending on a
 * rule, which is the move the Menu already makes between two courses.
 *
 * Deliberately used once. Seven torn frames would read as a filter applied to
 * the section rather than as an edge that means something.
 */
function Tear({ id, seed }: { id: string; seed: number }) {
  const filter = `gal-tear-${id}`;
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
      <path d="M0,46 H1200 V320 H0 Z" fill={INK} filter={`url(#${filter})`} />
    </svg>
  );
}

/**
 * A frame with no photograph in it yet.
 *
 * The swap is driven by the image's own `onError` rather than by a flag someone
 * has to remember to flip: every `src` above points at a file that does not
 * exist yet, the request 404s, and the frame paints itself instead. Dropping
 * `gallery-01.webp` into `public/` is then the entire deploy step — no edit
 * here, no list to keep in sync, and a frame whose file goes missing later
 * degrades to a labelled placeholder rather than to a broken-image glyph.
 *
 * Painted rather than left grey so the wall can be judged as a composition
 * now: each gradient is that shot's own tone over its paint, so the mosaic
 * already carries the colour rhythm the photographs will inherit.
 */
function Holder({ shot }: { shot: Shot }) {
  return (
    <div
      className="gal-holder"
      style={{ background: `linear-gradient(155deg, ${shot.tone} 0%, ${shot.paint} 100%)` }}
    >
      <div className="gal-holder-grain" style={{ backgroundImage: GRAIN }} aria-hidden="true" />
      <span className="gal-holder-n" aria-hidden="true">
        {shot.n}
      </span>
      <span className="gal-holder-brief">{shot.brief}</span>
      <span className="gal-holder-file">{shot.src.slice(1)}</span>
    </div>
  );
}

function Frame({ shot, i }: { shot: Shot; i: number }) {
  const [missing, setMissing] = useState(false);

  return (
    <figure
      className="gal-tile"
      style={
        {
          gridArea: shot.area,
          '--i': i,
          '--tilt': `${shot.tilt}deg`,
          '--tone': shot.tone,
          '--ratio': shot.ratio,
          /* Alternating wipe direction, so the wall assembles from both sides
             instead of sweeping across it like a progress bar. */
          '--from': i % 2 === 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)',
        } as React.CSSProperties
      }
    >
      {/* Half off the corner and printed on the ink rather than on the
          photograph: a plate number pencilled beside a contact sheet, not a
          caption sitting on the image. */}
      <span className="gal-n" aria-hidden="true">
        {shot.n}
      </span>

      <div className="gal-shot">
        {missing ? (
          <Holder shot={shot} />
        ) : (
          <img
            className="gal-img"
            src={shot.src}
            alt={shot.alt}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setMissing(true)}
          />
        )}

        {/* Greyscale plus a tint through `mix-blend-mode: color` is a duotone,
            and a duotone is what lets seven photographs from seven different
            rooms sit on one wall. It lifts on hover, so the frame being looked
            at is the only one in full colour. Both halves are gated on a fine
            pointer in the stylesheet — a touchscreen has no hover to lift it
            with, and would be left with seven permanently washed-out photos. */}
        <div className="gal-wash" aria-hidden="true" />
        <div className="gal-grain" style={{ backgroundImage: GRAIN }} aria-hidden="true" />

        {shot.area === 'a' ? (
          <div className="gal-tear" aria-hidden="true">
            <Tear id={shot.n} seed={43} />
          </div>
        ) : null}

        <figcaption className="gal-cap">
          <span className="gal-cap-name">{shot.name}</span>
          <span className="gal-cap-note">{shot.note}</span>
        </figcaption>
      </div>

      {/* Outside the frame, so it hangs off the edge onto the ink rather than
          reading as a pale rectangle printed in the corner of the photograph. */}
      {shot.tape ? <span className={`gal-tape gal-tape-${shot.tape}`} aria-hidden="true" /> : null}
    </figure>
  );
}

export default function Gallery() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [armed, setArmed] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const io = new IntersectionObserver(
      (entries) => {
        /**
         * Armed from inside the callback, never on mount — the same guard the
         * Menu's rows use. Observer callbacks are delivered from the rendering
         * steps, so a background tab or a headless capture constructs this
         * observer and then never hears back; arming on mount there would hide
         * all seven frames behind a wipe that has no way to fire. Because the
         * hidden state is only applied once the observer has actually reported,
         * it cannot outlive the thing that clears it.
         */
        setArmed(true);
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );

    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <section className="gal-section" id="gallery" aria-labelledby="gal-title">
      <div className="gal-field-grain" style={{ backgroundImage: GRAIN }} aria-hidden="true" />

      {/* Cropped by the section's bottom edge, exactly as the Menu's ghost word
          is cropped by its panel — printed ground the wall is hung on. */}
      <div className="gal-ghost" aria-hidden="true">
        <div className="gal-ghost-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="gal-ghost-word">
              {`${GHOST} `.repeat(3)}
            </span>
          ))}
        </div>
      </div>

      <div className="gal-head">
        <div className="gal-headline">
          <p className="gal-kicker">
            <span>The room</span>
            <span className="gal-kicker-dot" />
            <span>the pass</span>
            <span className="gal-kicker-dot" />
            <span>the fire</span>
          </p>
          <h2 className="gal-title" id="gal-title">
            <span className="gal-title-line">Come see</span>
            <span className="gal-title-line gal-outline">the place</span>
          </h2>
          <p className="gal-script">shot on a tuesday, nothing styled</p>
        </div>

        {/* Anton is condensed, so two short lines of it reach barely a third of
            the way across a wide container and leave the rest of the row as bare
            ink. Sizing the type up to close that gap would take it past 300px
            and leave the headline shouting over the wall it is introducing —
            so the second column carries the weight instead, bottom-aligned to
            the script line so the two blocks sit on one baseline. */}
        <div className="gal-aside">
          <p className="gal-aside-copy">
            One service, door to pass. Nobody cleared a table for us and nobody moved a plate.
            The room is as loud as it looks.
          </p>

          {/* Two lines of support copy closed the gap along the baseline and
              left the top of the column bare. The index fills it with the one
              thing a wall of seven numbered frames is missing — a way to read
              what is on it without hovering every tile. Built from SHOTS rather
              than typed out again, so it cannot drift from the wall. */}
          <ol className="gal-index">
            {SHOTS.map((shot) => (
              <li key={shot.src} className="gal-index-item">
                <span className="gal-index-n">{shot.n}</span>
                <span className="gal-index-name">{shot.name}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* The gutters are the wall's, not the grid's — see the stylesheet: the
          grid's aspect ratio is measured across its own border box, so padding
          on it would stop the cells being square. */}
      <div className="gal-wall">
        <div ref={ref} className={`gal-grid${armed ? ' is-armed' : ''}${inView ? ' is-in' : ''}`}>
          {SHOTS.map((shot, i) => (
            <Frame key={shot.src} shot={shot} i={i} />
          ))}
        </div>
      </div>

      <p className="gal-foot">
        <span>Seven frames, no retouching</span>
        <span className="gal-foot-count">07</span>
      </p>
    </section>
  );
}
