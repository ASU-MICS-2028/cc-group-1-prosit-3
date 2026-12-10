/** localStorage with JSON and a namespace; never throws (private mode, quota). */
const NS = 'sc:';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(NS + key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(NS + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the screen still works for this visit */
  }
}

export function remove(key: string): void {
  try {
    window.localStorage.removeItem(NS + key);
  } catch {
    /* ignore */
  }
}
