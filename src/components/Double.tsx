import { useRef } from 'react';
import { ITEMS } from '../data';
import { easeIn, easeOut, enter, pin, seg, smooth, view, world } from '../lib/motion';
import { AddButton, Tear, useScene } from './shared';

/** Bottom to top, matching the order the 3D stage stacks them. */
const LAYERS = ['Toasted heel', 'Lettuce', 'Patty one', 'The one slice', 'Patty two', 'Tomato', 'Red onion', 'Sesame crown'];

const show = (el: HTMLElement | null, o: number, y = 0) => {
  if (!el) return;
  el.style.opacity = o.toFixed(3);
  el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
};

export default function Double() {
  const open = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLUListElement>(null);
  const item = ITEMS.get('double')!;

  const ref = useScene<HTMLElement>('double', () => {
    const e = enter('double'), p = pin('double');
    if (e === 0) return;
    const q = e * 0.22 + p;
    show(open.current, smooth(seg(q, 0.12, 0.26)) * (1 - smooth(seg(q, 0.68, 0.76))), (1 - easeOut(seg(q, 0.12, 0.3))) * 70 - easeIn(seg(q, 0.68, 0.78)) * 90);
    show(done.current, smooth(seg(q, 0.93, 1.01)), (1 - easeOut(seg(q, 0.93, 1.04))) * 60);

    const column = view.w * (view.w < 900 ? 0.64 : 0.8);
    [...(labels.current?.children ?? [])].forEach((el, i) => {
      const a = world.anchors[i], node = el as HTMLElement;
      if (!a) return;
      const on = smooth(seg(q, 0.24 + i * 0.045, 0.32 + i * 0.045)) * (1 - smooth(seg(q, 0.7, 0.76)));
      node.style.opacity = on.toFixed(3);
      node.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0)`;
      node.style.setProperty('--line', `${Math.max(14, (column - a.x) * easeOut(on)).toFixed(1)}px`);
    });
  });

  return (
    <section id="double" ref={ref} className="scene double">
      <Tear fill="#A81E14" seed={8} />
      <div className="pin pin-front">
        <div ref={open} className="double-open">
          <h2>Two patties.<br />One slice.</h2>
          <p>Eight things in the right order. Nothing else gets in.</p>
        </div>
        <ul ref={labels} className="double-labels gl-only">
          {LAYERS.map((l) => <li key={l}><i aria-hidden="true" />{l}</li>)}
        </ul>
        <img className="double-flat gl-off" src="/burger.webp" alt="" />
        <div ref={done} className="offer">
          <h3>Smashed,<br />never pressed</h3>
          <p>{item.name}. Take it with two hands.</p>
          <div className="offer-buy">
            <span className="price">${item.price}</span>
            <AddButton id="double" wide />
          </div>
        </div>
      </div>
    </section>
  );
}
