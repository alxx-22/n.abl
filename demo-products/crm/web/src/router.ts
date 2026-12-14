// Pages live in the hash: #/deals, #/deals/d12, #/settings/branding. The
// artifact host reserves a few hashes (settings, sidebar, customize, upgrade,
// downloads, comment-*), so every route starts with a slash and never matches one.

import { useSyncExternalStore } from 'react';

export interface Route {
  page: string;
  id: string | null;
  sub: string | null;
  query: URLSearchParams;
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [path, q = ''] = raw.split('?');
  const [page = 'home', id = null, sub = null] = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { page: page || 'home', id, sub, query: new URLSearchParams(q) };
}

let current = parse(location.hash);
const listeners = new Set<() => void>();
window.addEventListener('hashchange', () => {
  current = parse(location.hash);
  for (const fn of listeners) fn();
});

export function useRoute(): Route {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, () => current);
}

export const href = (path: string) => `#/${path.replace(/^\/+/, '')}`;

export function go(path: string) {
  const next = href(path);
  if (location.hash !== next) location.hash = next;
}

/** Changes the query without adding a history step: filters and tabs. */
export function setQuery(params: Record<string, string | null>) {
  const q = new URLSearchParams(current.query);
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === '') q.delete(k);
    else q.set(k, v);
  }
  const path = [current.page, current.id, current.sub].filter(Boolean).join('/');
  const qs = q.toString();
  history.replaceState(null, '', `#/${path}${qs ? `?${qs}` : ''}`);
  current = parse(location.hash);
  for (const fn of listeners) fn();
}
