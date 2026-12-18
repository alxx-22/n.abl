// Fetch helpers for the two sides of the app.
//
// The team's pages (the board, /demo/admin/board) call /demo/api/admin with
// the cookie the site's portal set when it opened them. A 401 or 403 there
// means that cookie is missing or spent, so the page says to open it from the
// portal again. Prospects (/demo/reception) call /demo/api: a 401 means their
// session ended, so the page goes back to the key entry.

type Listener = () => void;

export const BASE = import.meta.env.BASE_URL.replace(/\/$/, ''); // '/demo'
export const ADMIN_API = `${BASE}/api/admin`;
export const DEMO_API = `${BASE}/api`;

/** Where the team's tools are: the site's internal portal, signed in with the site login. */
export const PORTAL = 'https://nabl.agency/crm?view=demos';

const teamListeners = new Set<(status: number) => void>();
const sessionListeners = new Set<Listener>();

/** The team's cookie is missing or spent (401), or the account is not the team's (403). */
export function onTeamNeeded(fn: (status: number) => void): () => void {
  teamListeners.add(fn);
  return () => teamListeners.delete(fn);
}

/** The prospect's session ended (expired, revoked, or never started). */
export function onSessionEnded(fn: Listener): () => void {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
}

function teamNeeded(status: number): void {
  for (const fn of teamListeners) fn(status);
}

export class ApiError extends Error {
  readonly status: number;
  readonly data: any;
  constructor(status: number, message: string, data: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/** The team's API. */
export async function api<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...opts,
    headers: { 'content-type': 'application/json', ...(opts.headers ?? {}) },
    credentials: 'same-origin',
  });
  if (res.status === 401 || res.status === 403) teamNeeded(res.status);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `The server said ${res.status}.`, data);
  return data as T;
}

/** The prospect's API: paths are relative to /demo/api. */
export async function demoApi<T = any>(path: string, opts: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = opts;
  const res = await fetch(`${DEMO_API}${path}`, {
    ...rest,
    body: json === undefined ? rest.body : JSON.stringify(json),
    headers: { 'content-type': 'application/json', ...(rest.headers ?? {}) },
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/session') for (const fn of sessionListeners) fn();
  if (!res.ok) throw new ApiError(res.status, data.error ?? `The server said ${res.status}.`, data);
  return data as T;
}

export async function audioBlob(path: string, body: unknown, team = true): Promise<Blob> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  if (team && (res.status === 401 || res.status === 403)) teamNeeded(res.status);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'The preview failed.');
  return res.blob();
}

export function when(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}
