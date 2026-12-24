import { useEffect, useMemo, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ITEMS } from '../data';
import { addItem, setQty, useOrder } from '../lib/order';
import { onTick, registerSection } from '../lib/motion';

/** Registers a section with the scroll loop and runs `tick` once per frame. */
export function useScene<T extends HTMLElement>(id: string, tick?: (now: number, dt: number) => void) {
  const ref = useRef<T>(null);
  const fn = useRef(tick);
  fn.current = tick;
  useEffect(() => {
    const offSection = registerSection(id, ref.current!);
    const offTick = onTick((now, dt) => fn.current?.(now, dt));
    return () => {
      offSection();
      offTick();
    };
  }, [id]);
  return ref;
}

/**
 * Torn paper along the top of a section. The rip is a plain path worked out
 * once, so it costs nothing to scroll past.
 */
export function Tear({ fill, seed }: { fill: string; seed: number }) {
  const d = useMemo(() => {
    let s = seed * 9301 + 7;
    const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    let y = 40, out = 'M0,101 L0,40';
    for (let x = 0; x <= 1600; x += 5 + r() * 13) {
      y += (r() - 0.5) * 15 + (46 + Math.sin(x * 0.006 + seed) * 22 - y) * 0.16;
      out += ` L${x.toFixed(1)},${y.toFixed(1)}`;
    }
    return `${out} L1600,40 L1600,101 Z`;
  }, [seed]);
  return (
    <svg className="tear" viewBox="0 0 1600 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill={fill} opacity="0.45" transform="translate(9 -13)" />
      <path d={d} fill={fill} />
    </svg>
  );
}

/** Add button that turns into a stepper once the item is on the ticket. */
export function AddButton({ id, wide = false }: { id: string; wide?: boolean }) {
  const { qty } = useOrder();
  const n = qty[id] ?? 0;
  const name = ITEMS.get(id)!.name;
  const cls = `add${wide ? ' add-wide' : ''}`;

  if (!n)
    return (
      <button type="button" className={cls} onClick={() => addItem(id)} aria-label={`Add ${name} to your order`}>
        <Plus size={wide ? 20 : 18} strokeWidth={2.5} aria-hidden="true" />
        <span>{wide ? 'Add to order' : 'Add'}</span>
      </button>
    );
  return (
    <div className={`${cls} add-on`} role="group" aria-label={`${name}, ${n} on your order`}>
      <button type="button" onClick={() => setQty(id, n - 1)} aria-label={`One less ${name}`}>
        <Minus size={18} strokeWidth={2.5} aria-hidden="true" />
      </button>
      <output key={n}>{n}</output>
      <button type="button" onClick={() => addItem(id)} aria-label={`One more ${name}`}>
        <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </div>
  );
}
