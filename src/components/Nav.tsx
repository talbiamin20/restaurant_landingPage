import { useEffect, useRef, useState } from 'react';
import { onTick, scrollTo, sectionAt } from '../lib/motion';
import { useOrder } from '../lib/order';

const LINKS = [
  { id: 'double', label: 'The Double' },
  { id: 'room', label: 'The room' },
  { id: 'menu', label: 'Menu' },
];

export default function Nav({ onOrder }: { onOrder: () => void }) {
  const { count, total } = useOrder();
  const [at, setAt] = useState('hero');
  const last = useRef(at);

  useEffect(
    () =>
      onTick(() => {
        const s = sectionAt(40) ?? 'hero';
        if (s !== last.current) setAt((last.current = s));
      }),
    []
  );

  const go = (e: React.MouseEvent, to: string) => {
    e.preventDefault();
    scrollTo(to);
  };

  return (
    <header className="nav" data-tone={at === 'slice' ? 'ink' : 'cream'} data-solid={at === 'menu' || undefined}>
      <a href="#hero" className="nav-brand" onClick={(e) => go(e, '#hero')}>CraveHub</a>
      <nav className="nav-links" aria-label="Sections">
        {LINKS.map((l) => (
          <a key={l.id} href={`#${l.id}`} aria-current={at === l.id ? 'true' : undefined} onClick={(e) => go(e, `#${l.id}`)}>
            {l.label}
          </a>
        ))}
      </nav>
      <button type="button" className="nav-order" onClick={onOrder} data-full={count > 0 || undefined}>
        <span>Your order</span>
        {count > 0 ? <b key={count}>{count} · ${total}</b> : null}
      </button>
    </header>
  );
}
