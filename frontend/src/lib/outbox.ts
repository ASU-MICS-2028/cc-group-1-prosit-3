import { useCallback, useEffect, useState } from 'react';
import { load, save } from './storage';

/**
 * Things done offline (reports, collections) wait here and send when the
 * connection is back (spec 6.3 sync indicator, 15.5 offline behaviour).
 */
export interface OutboxItem<P = unknown> {
  id: string;
  kind: string;
  label: string;
  payload: P;
  createdAt: number;
}

const KEY = 'outbox';
const EVENT = 'sc-outbox';

export function outboxItems(): OutboxItem[] {
  return load<OutboxItem[]>(KEY, []);
}

function write(items: OutboxItem[]): void {
  save(KEY, items);
  window.dispatchEvent(new Event(EVENT));
}

export function enqueue<P>(kind: string, label: string, payload: P): OutboxItem<P> {
  const item: OutboxItem<P> = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    label,
    payload,
    createdAt: Date.now(),
  };
  write([...outboxItems(), item]);
  return item;
}

export function dequeue(id: string): void {
  write(outboxItems().filter((i) => i.id !== id));
}

export type Sender = (item: OutboxItem) => Promise<void>;

/** Sends every waiting item of the given kinds, oldest first; stops at the first failure. */
export async function flush(senders: Record<string, Sender>): Promise<number> {
  let sent = 0;
  for (const item of outboxItems()) {
    const send = senders[item.kind];
    if (!send) continue;
    try {
      await send(item);
      dequeue(item.id);
      sent += 1;
    } catch {
      break;
    }
  }
  return sent;
}

export function useOutbox(kinds?: string[]): { items: OutboxItem[]; refresh: () => void } {
  const pick = useCallback(
    () => outboxItems().filter((i) => !kinds || kinds.includes(i.kind)),
    // kinds is a short literal list; join keeps the dependency stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kinds?.join(',')],
  );
  const [items, setItems] = useState(pick);
  useEffect(() => {
    const on = () => setItems(pick());
    on();
    window.addEventListener(EVENT, on);
    window.addEventListener('storage', on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.removeEventListener('storage', on);
    };
  }, [pick]);
  return { items, refresh: () => setItems(pick()) };
}
