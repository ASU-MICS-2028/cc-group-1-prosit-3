import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRoute } from './router';
import { load, save } from './storage';

/**
 * Screen states every Tier 1 screen supports. Normally they come from real
 * conditions (no network, no data, slow API, failed request). `?state=` in the
 * URL forces one so the team and QA can review each state (spec section 10).
 */
export type ForcedState = 'offline' | 'empty' | 'loading' | 'error' | null;

const FORCED: ForcedState[] = ['offline', 'empty', 'loading', 'error'];

export function useForcedState(): ForcedState {
  const q = useRoute().query.get('state');
  return FORCED.includes(q as ForcedState) ? (q as ForcedState) : null;
}

interface Connection {
  online: boolean;
  /** When the connection dropped, or the last good update when offline is forced. */
  since: Date | null;
}

const ConnectionContext = createContext<Connection>({ online: true, since: null });

export function ConnectionProvider({ children }: { children: ReactNode }) {
  const forced = useForcedState();
  const [browserOnline, setBrowserOnline] = useState(() => navigator.onLine);
  const [droppedAt, setDroppedAt] = useState<Date | null>(null);

  useEffect(() => {
    const up = () => {
      setBrowserOnline(true);
      setDroppedAt(null);
    };
    const down = () => {
      setBrowserOnline(false);
      setDroppedAt(new Date());
    };
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  const online = browserOnline && forced !== 'offline';
  const since = online ? null : (droppedAt ?? lastGoodUpdate());
  return (
    <ConnectionContext.Provider value={{ online, since }}>{children}</ConnectionContext.Provider>
  );
}

export function useConnection(): Connection {
  return useContext(ConnectionContext);
}

const LAST_GOOD = 'lastGoodUpdate';

function lastGoodUpdate(): Date | null {
  const t = load<number | null>(LAST_GOOD, null);
  return t ? new Date(t) : null;
}

export type Status = 'loading' | 'ready' | 'error';

export interface Resource<T> {
  status: Status;
  data: T | null;
  updatedAt: Date | null;
  /** True when the data is the copy saved on this device, not a fresh answer. */
  fromCache: boolean;
  reload: () => void;
}

interface CacheEntry<T> {
  data: T;
  at: number;
}

/**
 * Loads data, keeps the last good answer on the device, and falls back to it
 * when offline or when the request fails. Honours forced states.
 */
export function useResource<T>(
  key: string,
  loader: () => Promise<T>,
  options: { empty: T; refreshMs?: number },
): Resource<T> {
  const forced = useForcedState();
  const { online } = useConnection();
  const loaderRef = useRef(loader);
  const emptyRef = useRef(options.empty);
  loaderRef.current = loader;
  emptyRef.current = options.empty;
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<Omit<Resource<T>, 'reload'>>({
    status: 'loading',
    data: null,
    updatedAt: null,
    fromCache: false,
  });

  useEffect(() => {
    let alive = true;
    const cached = load<CacheEntry<T> | null>(`cache:${key}`, null);
    const fromCache = (): void => {
      if (!alive) return;
      if (cached) {
        setState({
          status: 'ready',
          data: cached.data,
          updatedAt: new Date(cached.at),
          fromCache: true,
        });
      } else {
        setState({ status: 'error', data: null, updatedAt: null, fromCache: false });
      }
    };

    if (forced === 'loading') {
      setState({ status: 'loading', data: null, updatedAt: null, fromCache: false });
      return;
    }
    if (forced === 'error') {
      setState({ status: 'error', data: null, updatedAt: null, fromCache: false });
      return;
    }
    if (forced === 'empty') {
      setState({
        status: 'ready',
        data: emptyRef.current,
        updatedAt: new Date(),
        fromCache: false,
      });
      return;
    }
    if (!online) {
      fromCache();
      return;
    }

    setState((s) => ({ ...s, status: s.data == null ? 'loading' : s.status }));
    loaderRef
      .current()
      .then((data) => {
        if (!alive) return;
        const at = Date.now();
        save<CacheEntry<T>>(`cache:${key}`, { data, at });
        save(LAST_GOOD, at);
        setState({ status: 'ready', data, updatedAt: new Date(at), fromCache: false });
      })
      .catch(fromCache);

    return () => {
      alive = false;
    };
  }, [key, forced, online, nonce]);

  useEffect(() => {
    if (!options.refreshMs || forced || !online) return;
    const t = window.setInterval(() => setNonce((n) => n + 1), options.refreshMs);
    return () => window.clearInterval(t);
  }, [options.refreshMs, forced, online]);

  return { ...state, reload: () => setNonce((n) => n + 1) };
}

/** Re-renders on an interval so relative times ("6 min ago") stay true. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(t);
  }, [everyMs]);
  return now;
}
