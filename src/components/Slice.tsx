import { useRef } from 'react';
import { ITEMS } from '../data';
import { easeIn, easeOut, enter, pin, reducedMotion, seg, smooth, view } from '../lib/motion';
import { AddButton, Tear, useScene } from './shared';

const show = (el: HTMLElement | null, o: number, y = 0) => {
  if (!el) return;
  el.style.opacity = o.toFixed(3);
  el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
};

export default function Slice() {
  const words = useRef<HTMLHeadingElement>(null);
  const facts = useRef<HTMLDivElement>(null);
  const yours = useRef<HTMLDivElement>(null);
  const flat = useRef<HTMLImageElement>(null);
  const item = ITEMS.get('pepperoni')!;

  const ref = useScene<HTMLElement>('slice', () => {
    const p = pin('slice'), e = enter('slice');
    if (e === 0) return;
    const out = easeIn(seg(p, 0.6, 0.76));
    [...(words.current?.children ?? [])].forEach((w, i) => {
      // They leave the way they are read: one after another, up and away.
      const o = reducedMotion ? 0 : easeIn(seg(p, 0.58 + i * 0.03, 0.72 + i * 0.03));
      (w as HTMLElement).style.transform = `translate3d(${(i - 1) * -o * 30}vw, ${-o * view.h * 0.9}px, 0) rotate(${(i - 1) * o * 14}deg)`;
      (w as HTMLElement).style.visibility = o < 1 ? 'visible' : 'hidden';
    });
    show(words.current, reducedMotion ? 1 - out : 1);
    show(facts.current, smooth(seg(e + p, 0.85, 1.05)) * (1 - smooth(seg(p, 0.3, 0.42))), (1 - easeOut(seg(e + p, 0.85, 1.1))) * 40);
    if (flat.current) flat.current.style.opacity = smooth(seg(p, 0.7, 0.82)).toFixed(3);
    show(yours.current, smooth(seg(p, 0.74, 0.86)), (1 - easeOut(seg(p, 0.74, 0.9))) * 60);
  });

  return (
    <section id="slice" ref={ref} className="scene slice">
      <Tear fill="#F4EBDF" seed={3} />
      <div className="pin pin-back">
        <h2 ref={words} className="slice-words">
          <span>Fresh</span> <span>Hot</span> <span>Now</span>
        </h2>
      </div>
      <div className="pin pin-front">
        <div ref={facts} className="slice-facts">
          <p><b>48 hours</b> for the dough to prove</p>
          <p><b>90 seconds</b> in the wood oven</p>
        </div>
        <img ref={flat} className="slice-flat gl-off" src="/pizza.webp" alt="" />
        <div ref={yours} className="offer offer-ink">
          <h3>This one’s<br />yours</h3>
          <p>{item.name}. Straight off the pass, no heat lamps.</p>
          <div className="offer-buy">
            <span className="price">${item.price}</span>
            <AddButton id="pepperoni" wide />
          </div>
        </div>
      </div>
    </section>
  );
}
