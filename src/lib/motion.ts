import Lenis from 'lenis';

/* ---------- maths ---------- */
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where `v` sits between a and b, clamped to 0..1. */
export const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t: number) => t * t * t;
export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
/** Frame-rate independent approach towards a target. */
export const damp = (v: number, to: number, rate: number, dt: number) =>
  lerp(v, to, 1 - Math.exp(-rate * dt));

/* ---------- environment ---------- */
export const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- sections ---------- */
type Section = { el: HTMLElement; top: number; height: number };
const sections = new Map<string, Section>();

export const view = { w: 1280, h: 800, y: 0, vel: 0 };

export function measure() {
  view.w = document.documentElement.clientWidth;
  // The sticky pins are sized in svh, so progress is measured against the same
  // height. window.innerHeight would jump every time a phone hides its URL bar.
  const probe = document.getElementById('svh-probe');
  view.h = probe?.offsetHeight || window.innerHeight;
  view.y = window.scrollY;
  for (const s of sections.values()) {
    const r = s.el.getBoundingClientRect();
    s.top = r.top + window.scrollY;
    s.height = r.height;
  }
}

export function registerSection(id: string, el: HTMLElement) {
  sections.set(id, { el, top: 0, height: 0 });
  measure();
  return () => {
    sections.delete(id);
  };
}

/** 0 while the section is still below the screen, 1 once its top reaches the top. */
export const enter = (id: string) => {
  const s = sections.get(id);
  return s ? clamp((view.y - (s.top - view.h)) / view.h) : 0;
};
/** Progress through the pinned part of a section, 0..1. */
export const pin = (id: string) => {
  const s = sections.get(id);
  return s ? clamp((view.y - s.top) / Math.max(1, s.height - view.h)) : 0;
};
/** Screens scrolled past the point where the section's bottom left the bottom edge. */
export const leave = (id: string) => {
  const s = sections.get(id);
  return s ? clamp((view.y - (s.top + s.height - view.h)) / view.h) : 0;
};
/** Is any part of the section on screen? */
export const onScreen = (id: string) => {
  const s = sections.get(id);
  return !!s && view.y + view.h > s.top && view.y < s.top + s.height;
};
export const sectionAt = (offset: number) => {
  const y = view.y + offset;
  for (const [id, s] of sections) if (y >= s.top && y < s.top + s.height) return id;
  return null;
};

/* ---------- one loop for the whole page ---------- */
type Tick = (time: number, dt: number) => void;
const ticks: { fn: Tick; order: number }[] = [];

/** order 0 = the 3D stage, order 1 = anything that reads what the stage projected. */
export function onTick(fn: Tick, order = 1) {
  const entry = { fn, order };
  ticks.push(entry);
  ticks.sort((a, b) => a.order - b.order);
  return () => {
    const i = ticks.indexOf(entry);
    if (i >= 0) ticks.splice(i, 1);
  };
}

let lenis: Lenis | null = null;
let started = false;

export function startLoop() {
  if (started) return;
  started = true;
  if (!reducedMotion) {
    // Only the wheel is smoothed. Touch keeps the phone's own scrolling, which
    // nobody has ever improved on.
    lenis = new Lenis({ lerp: 0.12, smoothWheel: true, autoRaf: false });
  }
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  new ResizeObserver(measure).observe(document.body);

  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    lenis?.raf(now);
    const y = window.scrollY;
    view.vel = damp(view.vel, dt > 0 ? (y - view.y) / view.h / dt : 0, 8, dt);
    view.y = y;
    for (const t of [...ticks]) t.fn(now / 1000, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

export function scrollTo(target: string | number) {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : null;
  if (typeof target === 'string' && !el) return;
  if (lenis) lenis.scrollTo(el ?? (target as number), { duration: 1.6 });
  else window.scrollTo({ top: el ? el.getBoundingClientRect().top + window.scrollY : (target as number) });
}
export const holdScroll = (hold: boolean) => (hold ? lenis?.stop() : lenis?.start());

/* ---------- what the page and the stage tell each other ---------- */
export const world = {
  ready: false,
  /** Hero ring position the user asked for. Whole numbers are dishes; it may exceed 0..3. */
  ring: 0,
  /** Set while the user is dragging the ring. */
  ringDrag: null as number | null,
  /** Course the menu is showing. */
  course: 0,
  pointer: { x: 0, y: 0 },
  /** Screen-space points on the burger that the ingredient labels attach to. */
  anchors: [] as { x: number; y: number }[],
  /** Time each dish was last added, for the little jump. */
  hops: {} as Record<string, number>,
};
