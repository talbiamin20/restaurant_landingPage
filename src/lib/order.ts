import { useSyncExternalStore } from 'react';
import { ITEMS } from '../data';
import { world } from './motion';

type Order = Record<string, number>;
const KEY = 'cravehub-order';

function load(): Order {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Order;
    return Object.fromEntries(
      Object.entries(raw).filter(([id, n]) => ITEMS.has(id) && Number.isInteger(n) && n > 0)
    );
  } catch {
    return {};
  }
}

let order: Order = load();
const listeners = new Set<() => void>();

export function setQty(id: string, n: number) {
  const next = { ...order };
  if (n <= 0) delete next[id];
  else next[id] = Math.min(n, 99);
  order = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    /* Private windows can refuse storage; the order still works for this visit. */
  }
  listeners.forEach((l) => l());
}

export function addItem(id: string) {
  setQty(id, (order[id] ?? 0) + 1);
  const dish = ITEMS.get(id)?.dish;
  if (dish) world.hops[dish] = performance.now() / 1000;
}

export function clearOrder() {
  order = {};
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* see above */
  }
  listeners.forEach((l) => l());
}

export function useOrder() {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => order
  );
  const lines = Object.entries(current).map(([id, qty]) => ({ item: ITEMS.get(id)!, qty }));
  return {
    qty: current,
    lines,
    count: lines.reduce((n, l) => n + l.qty, 0),
    total: lines.reduce((n, l) => n + l.qty * l.item.price, 0),
  };
}
