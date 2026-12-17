import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

type Dish = {
  src: string;
  alt: string;
  bg: string;
  panel: string;
  /**
   * Each source has a different amount of transparent margin baked in, so an
   * identical box renders the food at different visual sizes. `fit` equalises
   * the perceived footprint and `nudge` (% of element height) centres the
   * opaque pixels rather than the transparent frame. Both are derived from
   * measuring the alpha bounding box of each asset.
   */
  fit: number;
  nudge: number;
};

const IMAGES: Dish[] = [
  {
    src: '/pizza.webp',
    alt: 'Wood-fired pepperoni and basil pizza',
    bg: '#C7431A',
    panel: '#DA5F35',
    fit: 0.975,
    nudge: -1.7,
  },
  {
    src: '/steak.webp',
    alt: 'Grilled ribeye steak with herb butter and rosemary',
    bg: '#6E2B30',
    panel: '#8E4048',
    fit: 1.006,
    nudge: -4.34,
  },
  {
    src: '/taco.webp',
    alt: 'Crispy beef taco with cheddar, tomato and onion',
    bg: '#A36410',
    panel: '#C4832A',
    fit: 0.877,
    nudge: -1.56,
  },
  {
    src: '/burger.webp',
    alt: 'Double cheeseburger with lettuce, tomato and red onion',
    bg: '#4A342A',
    panel: '#6B4E3E',
    fit: 1.191,
    nudge: 0.52,
  },
];

const DURATION = 650;
const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
const SWIPE_THRESHOLD = 45;

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.08'/%3E%3C/svg%3E\")";

type Role = 'center' | 'left' | 'right' | 'back';

/**
 * Two measured layouts — the tightest phone and a roomy desktop — that every
 * other screen is interpolated between. A single breakpoint used to hand
 * tablets and landscape phones the desktop numbers, which either overflowed
 * the viewport or left the plates marooned in the middle of it.
 */
type Metrics = {
  centerH: number;
  centerBottom: number;
  centerScale: number;
  sideH: number;
  sideBottom: number;
  /** Distance of the flanking plates from the centre line, in % of width. */
  sideOffset: number;
  backH: number;
  backBottom: number;
};

const COMPACT: Metrics = {
  centerH: 38,
  centerBottom: 24,
  centerScale: 1.25,
  sideH: 17,
  sideBottom: 33,
  sideOffset: 30,
  backH: 13,
  backBottom: 33,
};

/**
 * `centerBottom` is negative on purpose: the plate box hangs past the bottom
 * edge so the food settles onto the controls row instead of floating above it.
 * How far it can hang is set by the *tallest* set of opaque pixels, not the
 * steak it was eyeballed against — the taco fills 66.6% of its frame against
 * the steak's 49.2%, so a value tuned on the steak alone shaves the bottom off
 * the other three. At -2 the worst case (taco) loses under 4% of its height,
 * which reads as the plate resting on the edge rather than as a crop.
 */
const WIDE: Metrics = {
  centerH: 57,
  centerBottom: -2,
  centerScale: 1.72,
  sideH: 27,
  sideBottom: 9,
  sideOffset: 22,
  backH: 20,
  backBottom: 9,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const norm = (v: number, lo: number, hi: number) =>
  Math.min(1, Math.max(0, (v - lo) / (hi - lo)));

/**
 * Darkens a dish colour. The wordmark's outline is derived from the active
 * background rather than being a fixed dark tone: two of the four dishes are
 * already very dark (#4A342A, #6E2B30), so a single hard-coded keyline would
 * disappear on those and shout on the light amber taco.
 */
const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `rgb(${ch[0]}, ${ch[1]}, ${ch[2]})`;
};

const ANCHOR_RATIO = 1280 / 820;

function metricsFor(w: number, h: number): Metrics {
  const tw = norm(w, 360, 1280);
  // Plate sizes follow the width the height can actually support at the two
  // anchors' aspect ratio. A landscape phone is 844px wide but only 390px tall,
  // so it is served the metrics of a ~610px screen: large enough not to look
  // marooned on a wide viewport, small enough that the plate still fits above
  // the copy. Horizontal placement keeps following raw width.
  const g = norm(Math.min(w, h * ANCHOR_RATIO), 360, 1280);
  return {
    centerH: lerp(COMPACT.centerH, WIDE.centerH, g),
    centerBottom: lerp(COMPACT.centerBottom, WIDE.centerBottom, g),
    centerScale: lerp(COMPACT.centerScale, WIDE.centerScale, g),
    sideH: lerp(COMPACT.sideH, WIDE.sideH, g),
    sideBottom: lerp(COMPACT.sideBottom, WIDE.sideBottom, g),
    sideOffset: lerp(COMPACT.sideOffset, WIDE.sideOffset, tw),
    backH: lerp(COMPACT.backH, WIDE.backH, g),
    backBottom: lerp(COMPACT.backBottom, WIDE.backBottom, g),
  };
}

/**
 * Measures the hero frame rather than the window. The frame is sized in `svh`,
 * so it stays put while `window.innerHeight` shifts by ~60px every time a
 * mobile URL bar slides — reading the window would re-animate all four plates
 * on a gesture that changed nothing. The initial window guess only has to
 * survive the first frame, before the observer's first callback.
 */
function useFrameSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState(() => ({
    w: typeof window === 'undefined' ? 1280 : window.innerWidth,
    h: typeof window === 'undefined' ? 800 : window.innerHeight,
  }));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize((prev) =>
        Math.abs(prev.w - w) < 1 && Math.abs(prev.h - h) < 1 ? prev : { w, h });
    };

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // The observer covers everything on its own, but it only delivers on a
    // rendering tick. These re-measure the same element (never the window), so
    // a URL bar sliding still resolves to no change and nothing re-animates.
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [ref]);

  return size;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export default function Hero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const frameRef = useRef<HTMLDivElement>(null);
  const { w, h } = useFrameSize(frameRef);
  const reducedMotion = useReducedMotion();
  const m = metricsFor(w, h);
  const duration = reducedMotion ? 0 : DURATION;

  const isAnimating = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Preload every dish so role swaps never flash an empty frame.
  useEffect(() => {
    IMAGES.forEach(({ src }) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const navigate = useCallback(
    (dir: 'next' | 'prev') => {
      if (isAnimating.current) return;
      isAnimating.current = true;
      setActiveIndex((prev) =>
        dir === 'next' ? (prev + 1) % IMAGES.length : (prev + IMAGES.length - 1) % IMAGES.length
      );
      timer.current = window.setTimeout(() => {
        isAnimating.current = false;
      }, duration);
    },
    [duration]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') navigate('next');
      else if (e.key === 'ArrowLeft') navigate('prev');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  /*
    The wave divider that opens the next section paints in the hero's current
    dish colour, so the two edges stay welded together as the carousel turns.
    Publishing the colour as a custom property rather than lifting activeIndex
    into App keeps the carousel's state where it is used — the divider needs
    one colour, not the index, the metrics or the navigation.
    `:root` carries a default matching IMAGES[0] so the divider is never
    unpainted on the first frame, before this effect runs.
  */
  useEffect(() => {
    document.documentElement.style.setProperty('--dish', IMAGES[activeIndex].bg);
  }, [activeIndex]);

  // Swipe is the only discoverable gesture on a phone, so it is bound to the
  // whole hero rather than the plate layer (the copy and CTA sit above it).
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return;
    navigate(dx < 0 ? 'next' : 'prev');
  };

  const roleFor = (i: number): Role => {
    if (i === activeIndex) return 'center';
    if (i === (activeIndex + IMAGES.length - 1) % IMAGES.length) return 'left';
    if (i === (activeIndex + 1) % IMAGES.length) return 'right';
    return 'back';
  };

  // Landscape plates instead of the original tall figurines: the box is wider
  // than tall, so heights/scales are re-proportioned to keep the same silhouette.
  const styleFor = (role: Role, dish: Dish): React.CSSProperties => {
    // translateY sits after scale so the centring nudge scales with the role.
    const t = (s: number) =>
      `translateX(-50%) scale(${(s * dish.fit).toFixed(3)}) translateY(${dish.nudge}%)`;

    switch (role) {
      case 'center':
        return {
          transform: t(m.centerScale),
          filter: 'none',
          opacity: 1,
          zIndex: 20,
          left: '50%',
          height: `${m.centerH}%`,
          bottom: `${m.centerBottom}%`,
        };
      case 'left':
        return {
          transform: t(1),
          filter: 'blur(2px)',
          opacity: 0.85,
          zIndex: 10,
          left: `${50 - m.sideOffset}%`,
          height: `${m.sideH}%`,
          bottom: `${m.sideBottom}%`,
        };
      case 'right':
        return {
          transform: t(1),
          filter: 'blur(2px)',
          opacity: 0.85,
          zIndex: 10,
          left: `${50 + m.sideOffset}%`,
          height: `${m.sideH}%`,
          bottom: `${m.sideBottom}%`,
        };
      case 'back':
        return {
          transform: t(1),
          filter: 'blur(4px)',
          opacity: 1,
          zIndex: 5,
          left: '50%',
          height: `${m.backH}%`,
          bottom: `${m.backBottom}%`,
        };
    }
  };

  return (
    <div
      className="hero-root relative w-full overflow-hidden"
      style={{
        backgroundColor: IMAGES[activeIndex].bg,
        transition: `background-color ${duration}ms ${EASE}`,
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div
        ref={frameRef}
        className="hero-frame relative w-full"
        style={{ overflow: 'hidden', touchAction: 'pan-y' }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="group"
        aria-roledescription="carousel"
        aria-label="Signature dishes"
      >
        {/* Film grain */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            zIndex: 50,
            backgroundImage: GRAIN,
            backgroundRepeat: 'repeat',
            backgroundSize: '200px 200px',
            opacity: 0.4,
          }}
        />

        {/* Giant ghost wordmark behind the plates */}
        <div
          className="absolute inset-x-0 flex items-center justify-center pointer-events-none select-none"
          style={{ zIndex: 2, top: '11%' }}
          aria-hidden="true"
        >
          <span
            className="hero-wordmark"
            style={{
              fontFamily: "'Kaushan Script', cursive",
              // Set as drawn rather than uppercased — see `textTransform`.
              // "Delicioso" advances 3.55em in Kaushan Script, but a script
              // face overhangs its advances: the final o's exit stroke carries
              // ink to 3.60em while the D starts 0.16em in. Measured from the
              // centre of a centred box the binding half-width is therefore
              // 1.825em, not half of 3.55 — so the real footprint is 3.65em,
              // plus 0.045em for the outline. 0.93/3.695 allows 25vw; this
              // takes 24vw for margin, landing the word at ~89% of the
              // viewport.
              // The same word in caps advances 5.24em and would force this
              // down to 16vw — a third smaller — which is the measurable half
              // of why it is not set in caps.
              fontSize: 'clamp(44px, min(24vw, 62vh), 420px)',
              // Kaushan Script ships one weight (400), as Anton does. Asking
              // for more makes the browser synthesise bold, which thickens a
              // brush script uniformly and flattens the stroke modulation.
              fontWeight: 400,
              color: '#FFFFFF',
              opacity: 1,
              lineHeight: 1,
              // Anton and Permanent Marker were both set in caps. A script is
              // not: its capitals are drawn as initial letters, with entry and
              // exit strokes shaped to lead into lowercase. Set nine of them
              // in a row and those strokes collide with the next capital
              // instead of joining anything, which is why all-caps script is
              // the standard example of misusing the genre. The JSX already
              // reads "Delicioso"; this just stops the CSS shouting it.
              textTransform: 'none',
              // Never track a script. The letters are drawn to meet, and any
              // added space breaks the joins into disconnected fragments —
              // the same reason Anton's -0.02em could not be carried over.
              letterSpacing: '0',
              whiteSpace: 'nowrap',
              // Optical centring. `justify-content: center` centres the layout
              // box, but this face does not sit centred inside its own box:
              // the D opens with a 0.16em left side bearing while the final o
              // throws its exit stroke 0.05em past the last advance. That
              // leaves 43px of air on the left and -20px on the right at
              // desktop size, drifting the word ~3% right of a composition
              // that is otherwise symmetrical. Half the difference, in em so
              // it holds at every viewport. Anton needed none of this; its two
              // bearings matched to within 0.01em.
              transform: 'translateX(-0.1em)',
              WebkitTextStrokeColor: shade(IMAGES[activeIndex].bg, 0.45),
              transition: `-webkit-text-stroke-color ${duration}ms ${EASE}`,
            }}
          >
            Delicioso
          </span>
        </div>

        {/* Brand */}
        <div
          className="hero-brand absolute font-semibold uppercase"
          style={{
            zIndex: 60,
            color: '#FFFFFF',
            opacity: 0.9,
            letterSpacing: '0.18em',
            fontSize: 'clamp(10px, 1.6vw, 12px)',
          }}
        >
          CraveHub
        </div>

        {/* Carousel */}
        <div className="absolute inset-0" style={{ zIndex: 3 }}>
          {IMAGES.map((dish, i) => {
            const role = roleFor(i);
            return (
              <div
                key={dish.src}
                style={{
                  position: 'absolute',
                  aspectRatio: '1.35 / 1',
                  ...styleFor(role, dish),
                  transition: [
                    `transform ${duration}ms ${EASE}`,
                    `filter ${duration}ms ${EASE}`,
                    `opacity ${duration}ms ${EASE}`,
                    `left ${duration}ms ${EASE}`,
                    `height ${duration}ms ${EASE}`,
                    `bottom ${duration}ms ${EASE}`,
                  ].join(', '),
                  willChange: 'transform, filter, opacity',
                }}
              >
                {/*
                  The float lives on its own layer because the parent's
                  transform is the layout (position, scale, centring nudge) and
                  a keyframe animation on `transform` would replace it outright.
                  Only the centre plate floats: the other three carry a blur
                  filter, and animating inside a filtered element forces the
                  blur to re-rasterise every frame.
                */}
                <div
                  className={role === 'center' ? 'hero-float' : undefined}
                  style={{ width: '100%', height: '100%' }}
                >
                  <img
                    src={dish.src}
                    alt={role === 'center' ? dish.alt : ''}
                    draggable={false}
                    decoding="async"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      objectPosition: 'center',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/*
          Copy stacked over a single controls row pinned to the bottom edge.
          As two absolutely positioned corners the copy and the CTA collided
          below ~340px wide, with nothing to stop the overlap.
        */}
        <div
          className="hero-bar absolute inset-x-0 bottom-0 flex flex-col"
          style={{
            zIndex: 60,
            // The centred dish reaches past this column on narrower desktops and
            // the copy paints on top of it, so the text carries its own contrast.
            textShadow: '0 1px 2px rgba(0,0,0,0.30), 0 4px 24px rgba(0,0,0,0.45)',
          }}
        >
          <div
            style={{
              minWidth: 0,
              maxWidth: 'min(340px, 100%)',
              marginBottom: 'clamp(12px, 2.2vh, 20px)',
            }}
          >
            <p
              className="font-bold uppercase tracking-widest"
              style={{
                color: '#FFFFFF',
                opacity: 0.95,
                letterSpacing: '0.02em',
                fontSize: 'clamp(14px, min(1.8vw, 3vh), 22px)',
                marginBottom: 'clamp(6px, 1.2vh, 12px)',
              }}
            >
              CraveHub Signatures
            </p>
            <p
              className="hero-lede"
              style={{
                color: '#FFFFFF',
                opacity: 0.85,
                lineHeight: 1.6,
                fontSize: 'clamp(12px, min(1.1vw, 1.9vh), 14px)',
                margin: 0,
              }}
            >
              Fired fresh to order, plated the moment it leaves the pass. Every cut is
              dry-aged in house, every base proofed for 48 hours. Come hungry. Order now.
            </p>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <NavButton label="Previous dish" onClick={() => navigate('prev')}>
                <ArrowLeft className="w-[45%] h-[45%]" strokeWidth={2.25} />
              </NavButton>
              <NavButton label="Next dish" onClick={() => navigate('next')}>
                <ArrowRight className="w-[45%] h-[45%]" strokeWidth={2.25} />
              </NavButton>
            </div>

            {/* Call to action */}
            <a
              href="#menu"
              className="flex shrink-0 items-center gap-2 no-underline"
              style={{
                color: '#FFFFFF',
                opacity: 0.95,
                transition: `opacity 200ms ${EASE}`,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.95')}
            >
              <span
                style={{
                  fontFamily: 'Anton, sans-serif',
                  fontSize: 'clamp(20px, min(4vw, 7vh), 56px)',
                  fontWeight: 400,
                  letterSpacing: '-0.02em',
                  lineHeight: 1,
                  textTransform: 'uppercase',
                  whiteSpace: 'nowrap',
                }}
              >
                Order Now
              </span>
              <ArrowRight
                style={{ width: 'clamp(20px, min(2.6vw, 4.5vh), 32px)', height: 'auto' }}
                strokeWidth={2.25}
              />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function NavButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="rounded-full flex items-center justify-center cursor-pointer shrink-0"
      style={{
        // Never below 44px: the iOS/Android minimum comfortable tap target.
        width: 'clamp(2.75rem, 8vmin, 4rem)',
        height: 'clamp(2.75rem, 8vmin, 4rem)',
        backgroundColor: 'transparent',
        border: '2px solid #FFFFFF',
        color: '#FFFFFF',
        WebkitTapHighlightColor: 'transparent',
        transition: `transform 150ms ${EASE}, background-color 150ms ${EASE}`,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'scale(1.08)';
        e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.12)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'scale(1)';
        e.currentTarget.style.backgroundColor = 'transparent';
      }}
    >
      {children}
    </button>
  );
}
