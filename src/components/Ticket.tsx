import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { PHONE_DISPLAY, PHONE_HREF } from '../data';
import { holdScroll, scrollTo } from '../lib/motion';
import { clearOrder, useOrder } from '../lib/order';
import { AddButton } from './shared';

/** The order, printed the way the kitchen would see it. */
export default function Ticket({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { lines, count, total } = useOrder();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) {
      d.showModal();
      holdScroll(true);
    } else if (!open && d.open) d.close();
    if (!open) holdScroll(false);
    setCopied(false);
  }, [open]);

  const copy = async () => {
    const text = [...lines.map((l) => `${l.qty} x ${l.item.name}  $${l.qty * l.item.price}`), `Total  $${total}`].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <dialog
      ref={ref}
      className="ticket-wrap"
      aria-labelledby="ticket-title"
      data-lenis-prevent
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="ticket">
        <button type="button" className="ticket-x" onClick={onClose} aria-label="Close your order">
          <X size={22} aria-hidden="true" />
        </button>
        <h2 id="ticket-title">Your order</h2>
        {count === 0 ? (
          <div className="ticket-empty">
            <p>Nothing on the ticket yet. Pick a plate and it prints here.</p>
            <button type="button" className="ticket-main" onClick={() => { onClose(); scrollTo('#menu'); }}>See the menu</button>
          </div>
        ) : (
          <>
            <ul className="ticket-lines">
              {lines.map(({ item, qty }) => (
                <li key={item.id}>
                  <span className="ticket-name">{item.name}</span>
                  <span className="ticket-price">${qty * item.price}</span>
                  <AddButton id={item.id} />
                </li>
              ))}
            </ul>
            <p className="ticket-total"><span>Total</span><b>${total}</b></p>
            <a className="ticket-main" href={PHONE_HREF}>Call to order<b>{PHONE_DISPLAY}</b></a>
            <p className="ticket-help">Read the ticket to whoever picks up. We take orders by phone.</p>
            <div className="ticket-more">
              <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy order'}</button>
              <button type="button" onClick={clearOrder}>Clear ticket</button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
