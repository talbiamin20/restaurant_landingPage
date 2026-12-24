import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { HERO, ITEMS } from '../data';
import { enter, onScreen, scrollTo, view, world } from '../lib/motion';
import { AddButton, useScene } from './shared';

const mod = (n: number) => ((n % HERO.length) + HERO.length) % HERO.length;
const PICK = ['Pizza', 'Steak', 'Taco', 'Burger'];

export default function Hero() {
  const [turn, setTurn] = useState(0);
  const [under, setUnder] = useState(HERO[0].bg);
  const drag = useRef<{ x: number; y: number; from: number; id: number; live: boolean } | null>(null);
  const word = useRef<HTMLDivElement>(null);
  const active = mod(turn);
  const dish = HERO[active];
  const item = ITEMS.get(dish.item)!;

  const goTo = useCallback((next: number) => {
    world.ring = next;
    setTurn((prev) => {
      if (mod(prev) !== mod(next)) setUnder(HERO[mod(prev)].bg);
      return next;
    });
  }, []);

  /** Shortest way round the ring to a given dish. */
  const pick = (i: number) => {
    let d = i - active;
    if (d > 2) d -= 4;
    if (d < -1) d += 4;
    goTo(turn + d);
  };

  const ref = useScene<HTMLElement>('hero', () => {
    const e = enter('slice');
    if (e < 1 && word.current) {
      word.current.style.transform = `translate3d(${world.pointer.x * -8}px, ${e * view.h * 0.28}px, 0) scale(${1 + e * 0.12})`;
    }
    // The pizza carries on down the page, so the ring settles on it on the way out.
    if (e > 0.3 && mod(world.ring) !== 0) goTo(Math.round(world.ring / 4) * 4);
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!onScreen('hero') || enter('slice') > 0.3 || document.querySelector('dialog[open]')) return;
      if (e.key === 'ArrowRight') goTo(world.ring + 1);
      else if (e.key === 'ArrowLeft') goTo(world.ring - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo]);

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('a,button')) return;
    drag.current = { x: e.clientX, y: e.clientY, from: turn, id: e.pointerId, live: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.live && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
      d.live = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (d.live) world.ringDrag = d.from - (dx / Math.min(view.w * 0.55, 620)) * 1.2;
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.live) return;
    const moved = (world.ringDrag ?? d.from) - d.from;
    world.ringDrag = null;
    // A short flick is enough to turn one plate.
    goTo(d.from + (e.type === 'pointercancel' ? 0 : Math.abs(moved) > 0.12 ? Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved))) : 0));
  };

  return (
    <section
      id="hero"
      ref={ref}
      className="hero"
      style={{ backgroundColor: under }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div key={turn} className="hero-flood" style={{ backgroundColor: dish.bg }} aria-hidden="true" />
      <h1 className="sr-only">CraveHub. Fired fresh to order.</h1>
      <div ref={word} className="hero-word" aria-hidden="true">
        {[...'Delicioso'].map((c, i) => (
          <span key={i} style={{ '--i': i } as React.CSSProperties}>{c}</span>
        ))}
      </div>

      <img className="hero-flat" data-dish={dish.dish} src={`/${dish.dish}.webp`} alt="" draggable={false} {...{ fetchpriority: 'high' }} />

      <div className="hero-front">
        <div className="hero-info">
          <div key={dish.dish} className="hero-dish" aria-live="polite">
            <p className="hero-name">{item.name}</p>
            <p className="hero-note">{item.note}</p>
          </div>
          <div className="hero-buy">
            <span className="price">${item.price}</span>
            <AddButton id={item.id} wide />
          </div>
        </div>

        <div className="hero-side">
          <div className="hero-pick" role="group" aria-label="Choose a dish">
            <button type="button" className="round" aria-label="Previous dish" onClick={() => goTo(turn - 1)}>
              <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
            <ul>
              {HERO.map((h, i) => (
                <li key={h.dish}>
                  <button type="button" aria-pressed={i === active} onClick={() => pick(i)}>{PICK[i]}</button>
                </li>
              ))}
            </ul>
            <button type="button" className="round" aria-label="Next dish" onClick={() => goTo(turn + 1)}>
              <ArrowRight size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
          <a
            href="#menu"
            className="hero-menu"
            onClick={(e) => {
              e.preventDefault();
              scrollTo('#menu');
            }}
          >
            See the menu <ArrowDown strokeWidth={2.6} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
