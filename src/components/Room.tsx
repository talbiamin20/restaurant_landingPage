import { useRef } from 'react';
import { SHOTS } from '../data';
import { clamp, damp, easeInOut, pin, enter, reducedMotion, seg, smooth, view, world } from '../lib/motion';
import { Tear, useScene } from './shared';

/** Distance between one photograph and the next, in px of depth. */
const STEP = 720;
const LENS = 1000;
/** Which side of the aisle each one hangs on: x and y as shares of the screen, and its turn. */
const HANG = [[-0.27, 0.02, 14], [0.27, -0.03, -12], [-0.27, 0.02, 12], [0.28, 0.02, -14], [-0.27, -0.02, 12], [0.27, 0.02, -12], [0, 0, 0]];

export default function Room() {
  const walk = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const look = useRef({ x: 0, y: 0 });

  const ref = useScene<HTMLElement>('room', (_, dt) => {
    if (reducedMotion || enter('room') === 0 || !walk.current) return;
    const p = pin('room'), narrow = view.w < 900;
    const last = SHOTS.length - 1;
    const cam = seg(p, 0, 0.88) * (STEP * last + 900);
    const reach = easeInOut(seg(p, 0.84, 0.99));
    look.current.x = damp(look.current.x, world.pointer.x, 3, dt);
    look.current.y = damp(look.current.y, world.pointer.y, 3, dt);
    walk.current.style.transform = `rotateY(${look.current.x * 2.2 * (1 - reach)}deg) rotateX(${look.current.y * -1.4 * (1 - reach)}deg)`;

    if (title.current) {
      const t = seg(p, 0, 0.13);
      title.current.style.transform = `translate(-50%, -50%) translateZ(${t * 760}px)`;
      title.current.style.opacity = (1 - smooth(seg(t, 0.55, 1))).toFixed(3);
      title.current.style.visibility = t < 1 ? 'visible' : 'hidden';
    }

    walk.current.querySelectorAll<HTMLElement>('.shot').forEach((el, i) => {
      const z = cam - i * STEP - 900;
      const [hx, hy, turn] = HANG[i];
      const near = i === last ? 0 : smooth(seg(z, 330, 680));
      const o = smooth(seg(z, -3400, -900)) * (1 - near);
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      if (o <= 0.01) return;
      el.style.opacity = o.toFixed(3);
      el.style.zIndex = String(100 - i);
      const cap = el.lastElementChild as HTMLElement;
      cap.style.opacity = smooth(seg(z, -760, -330)).toFixed(3);
      if (i === last) {
        // The walk ends at the fire: the last frame opens until it is the whole room.
        const w = el.offsetWidth, h = el.offsetHeight;
        const cover = Math.max(view.w / w, view.h / h) * 1.04;
        const depth = Math.min(z, 0);
        const s = 1 + (cover - 1) * reach;
        el.style.transform = `translate(-50%, -50%) translate3d(0, 0, ${depth}px) scale(${s})`;
        cap.style.opacity = (Number(cap.style.opacity) * (1 - seg(p, 0.82, 0.86))).toFixed(3);
        return;
      }
      const spread = narrow ? 0.34 : 1;
      el.style.transform = `translate(-50%, -50%) translate3d(${hx * view.w * spread}px, ${hy * view.h}px, ${z}px) rotateY(${turn * (narrow ? 0.5 : 1)}deg)`;
    });
    walk.current.parentElement!.style.setProperty('--glow', clamp(p / 0.85).toFixed(3));
  });

  return (
    <section id="room" ref={ref} className="scene room" data-still={reducedMotion || undefined}>
      <Tear fill="#17110E" seed={13} />
      <div className="pin pin-back" style={{ perspective: `${LENS}px` }}>
        <div ref={walk} className="walk">
          <div ref={title} className="room-title">
            <h2>Come see<br /><span>the place</span></h2>
            <p>door to pass, one tuesday, nothing styled</p>
          </div>
          {SHOTS.map((s) => (
            <figure key={s.src} className="shot" style={{ '--ratio': s.ratio } as React.CSSProperties}>
              <img src={s.src} alt={s.alt} loading="lazy" decoding="async" draggable={false} />
              <figcaption><b>{s.name}</b> <span>{s.note}</span></figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
