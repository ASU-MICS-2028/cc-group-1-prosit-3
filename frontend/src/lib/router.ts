import { useSyncExternalStore } from 'react';

/**
 * A small hash router: `#/resident/report?state=offline`.
 * Hash routes keep the static build working behind the existing proxy without
 * server rewrites.
 */
export interface Route {
  path: string;
  segments: string[];
  query: URLSearchParams;
}

function read(): string {
  return window.location.hash.replace(/^#/, '') || '/';
}

function subscribe(cb: () => void): () => void {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

export function parseRoute(raw: string): Route {
  const [p, q = ''] = raw.split('?');
  const path = p.startsWith('/') ? p : `/${p}`;
  return { path, segments: path.split('/').filter(Boolean), query: new URLSearchParams(q) };
}

export function useRoute(): Route {
  const raw = useSyncExternalStore(subscribe, read, () => '/');
  return parseRoute(raw);
}

/** Builds a hash link and keeps a forced `state=` so reviewers stay in the state they picked. */
export function href(path: string, keepState = true): string {
  const current = parseRoute(read()).query.get('state');
  return keepState && current ? `#${path}?state=${current}` : `#${path}`;
}

export function navigate(path: string): void {
  window.location.hash = href(path).slice(1);
}
