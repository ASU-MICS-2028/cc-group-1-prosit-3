/** Number, date and time formats from spec 7.3 and 7.4. */

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number): string => String(n).padStart(2, '0');

export const toDate = (d: Date | string | number): Date => (d instanceof Date ? d : new Date(d));

/** 18:40 */
export function fmtTime(d: Date | string | number): string {
  const x = toDate(d);
  return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

/** Wed 9 Dec */
export function fmtDay(d: Date | string | number): string {
  const x = toDate(d);
  return `${DAYS[x.getDay()]} ${x.getDate()} ${MONTHS[x.getMonth()]}`;
}

/** 9 Dec 2026 */
export function fmtDate(d: Date | string | number): string {
  const x = toDate(d);
  return `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`;
}

/** 2 h 40 min, 42 min */
export function fmtDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h} h` : `${h} h ${r} min`;
}

export const fmtPct = (n: number): string => `${Math.round(n)}%`;
export const fmtKmh = (n: number): string => `${Math.round(n)} km/h`;
export const fmtVolts = (n: number): string => `${Math.round(n)} V`;
export const fmtKw = (n: number): string => `${n.toFixed(1)} kW`;

/** GH₵ 45, GH₵ 45.50 */
export function fmtGhs(n: number): string {
  return Number.isInteger(n) ? `GH₵ ${n}` : `GH₵ ${n.toFixed(2)}`;
}

/** 0241234567 -> 024 123 4567 */
export function fmtPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').replace(/^233/, '0');
  const local = d.startsWith('0') ? d : `0${d}`;
  if (local.length !== 10) return raw;
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

export function isGhanaMobile(raw: string): boolean {
  const d = raw.replace(/\D/g, '').replace(/^233/, '0');
  const local = d.startsWith('0') ? d : `0${d}`;
  return /^0[25]\d{8}$/.test(local);
}

export type FreshKind = 'live' | 'recent' | 'stale';

/** Freshness mark buckets: live < 1 min, recent 1 to 15 min, stale > 15 min. */
export function freshKind(ageMs: number): FreshKind {
  if (ageMs < 60_000) return 'live';
  if (ageMs <= 15 * 60_000) return 'recent';
  return 'stale';
}

/** "40 s ago", "6 min ago", "2 h 10 min ago", or the time when older than a day. */
export function fmtAgo(d: Date | string | number, now: number = Date.now()): string {
  const ms = now - toDate(d).getTime();
  if (ms < 0) return 'just now';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${Math.max(1, s)} s ago`;
  const min = Math.floor(s / 60);
  if (min < 24 * 60) return `${fmtDuration(min)} ago`;
  return `on ${fmtDay(d)}, ${fmtTime(d)}`;
}

/** "today", "tomorrow" or "Sat 12 Dec" relative to now. */
export function relDay(d: Date, now: Date = new Date()): string {
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((b - a) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return fmtDay(d);
}
