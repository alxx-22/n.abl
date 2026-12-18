// Who is on the team: someone signed in to n.abl's own site (its Supabase
// login) with an account marked as the team's. This replaced the console's
// password, so there is one sign-in for everything internal. The site's
// internal portal (nabl.agency/crm) sends its session as a bearer token. The
// board, where we ring our own demo businesses, gets a cookie made from that
// token, because a WebSocket and an EventSource cannot carry a header.

import { createHash, createHmac, createPublicKey, timingSafeEqual, verify, type JsonWebKey, type KeyObject } from 'node:crypto';

export interface TeamAuth {
  /** The site's Supabase Auth address, which is also its tokens' issuer: https://<ref>.supabase.co/auth/v1. */
  url: string;
  /**
   * Accounts let in by address, beside those whose app_metadata says
   * { "team": true }. Only the site's service role can set app_metadata, so
   * an account someone signs up for themselves is never the team's.
   */
  emails: string[];
  /**
   * The site's public (anon) key, which Supabase's gateway wants on every
   * Auth call. With it, a session signed with the site's older shared secret
   * (HS256), which this server cannot check itself, is checked by asking the
   * site's Auth whose it is.
   */
  apiKey?: string;
  /** Keys to trust instead of fetching the site's (tests). */
  keys?: JsonWebKey[];
}

export interface TeamMember {
  id: string;
  email: string;
}

/** A real session, but not a team account: told apart so the portal can say so. */
export const NOT_TEAM = 'not-team';

const SESSION_HOURS = 12;
export const SESSION_SECONDS = SESSION_HOURS * 3600;

const unb64 = (s: string) => Buffer.from(s, 'base64url');
const b64 = (s: string) => Buffer.from(s).toString('base64url');

function keyMap(jwks: JsonWebKey[]): Map<string, KeyObject> {
  const keys = new Map<string, KeyObject>();
  for (const jwk of jwks) {
    const kid = (jwk as { kid?: unknown }).kid;
    if (typeof kid !== 'string' || (jwk.kty !== 'EC' && jwk.kty !== 'RSA')) continue;
    try {
      keys.set(kid, createPublicKey({ key: jwk, format: 'jwk' }));
    } catch {
      // A key this server cannot use is skipped; tokens signed with it fail.
    }
  }
  return keys;
}

// The site's public keys, fetched when first needed and kept for ten minutes.
// A token signed with a key not seen yet (the site rotated) fetches them
// again, but at most every half minute, so junk tokens cannot make the server
// hammer the site.
let cached: { url: string; at: number; keys: Map<string, KeyObject> } | null = null;

async function keyFor(auth: TeamAuth, kid: string, now: number): Promise<KeyObject | undefined> {
  if (auth.keys) return keyMap(auth.keys).get(kid);
  const mine = cached?.url === auth.url ? cached : null;
  if (mine && (mine.keys.has(kid) ? now - mine.at < 600_000 : now - mine.at < 30_000)) return mine.keys.get(kid);
  try {
    const res = await fetch(`${auth.url}/.well-known/jwks.json`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const body = (await res.json()) as { keys?: JsonWebKey[] };
    cached = { url: auth.url, at: now, keys: keyMap(body.keys ?? []) };
  } catch (err) {
    // Unreachable for a moment: keep using what we had, and try again later.
    console.warn(`The site's sign-in keys did not load (${(err as Error).message}).`);
    if (mine) mine.at = now - 570_000;
    return mine?.keys.get(kid);
  }
  return cached.keys.get(kid);
}

interface AuthUser {
  id?: unknown;
  email?: unknown;
  app_metadata?: { team?: unknown };
}

// What the site's Auth said of a token, for a minute: the portal sends the
// same token with every request. Only clear answers are kept, so a moment's
// network trouble does not shut anyone out for a minute.
const answers = new Map<string, { at: number; user: AuthUser | null }>();
let asked: number[] = [];

async function askAuth(auth: TeamAuth, token: string, now: number): Promise<AuthUser | null> {
  if (!auth.apiKey) return null;
  const id = createHash('sha256').update(token).digest('base64url');
  const known = answers.get(id);
  if (known && now - known.at < 60_000) return known.user;
  // At most thirty questions a minute, so made-up tokens cannot make this
  // server hammer the site's Auth.
  asked = asked.filter((t) => now - t < 60_000);
  if (asked.length >= 30) return null;
  asked.push(now);
  try {
    const res = await fetch(`${auth.url}/user`, { headers: { authorization: `Bearer ${token}`, apikey: auth.apiKey }, signal: AbortSignal.timeout(5000) });
    if (res.status >= 500) throw new Error(`status ${res.status}`);
    const user = res.ok ? ((await res.json()) as AuthUser) : null;
    if (answers.size > 500) answers.clear();
    answers.set(id, { at: now, user });
    return user;
  } catch (err) {
    console.warn(`The site's Auth did not answer (${(err as Error).message}).`);
    return null;
  }
}

/**
 * The person a site session belongs to, if it is a team account. Null for
 * anything that is not a current, genuine session from the site.
 */
export async function memberFromToken(token: string, auth: TeamAuth, now = Date.now()): Promise<TeamMember | typeof NOT_TEAM | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let header: { alg?: unknown; kid?: unknown };
  let claims: Record<string, any>;
  try {
    header = JSON.parse(unb64(parts[0]).toString('utf8'));
    claims = JSON.parse(unb64(parts[1]).toString('utf8'));
  } catch {
    return null;
  }
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== auth.url || !aud.includes('authenticated') || claims.role !== 'authenticated' || claims.is_anonymous === true) return null;
  // Half a minute's grace for the two clocks.
  if (typeof claims.exp !== 'number' || claims.exp * 1000 + 30_000 < now || typeof claims.sub !== 'string') return null;

  // Signed with the site's shared secret, which this server does not hold:
  // the site's Auth is asked instead, and its answer is the account's own.
  if (header.alg === 'HS256') {
    const user = await askAuth(auth, token, now);
    if (!user || user.id !== claims.sub) return null;
    const email = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
    const team = user.app_metadata?.team === true || (email !== '' && auth.emails.includes(email));
    return team ? { id: claims.sub, email } : NOT_TEAM;
  }

  // The site's keys are public (ES256), so the token is checked here.
  if ((header.alg !== 'ES256' && header.alg !== 'RS256') || typeof header.kid !== 'string') return null;
  const key = await keyFor(auth, header.kid, now);
  if (!key) return null;
  const signed = Buffer.from(`${parts[0]}.${parts[1]}`);
  const good = header.alg === 'ES256'
    ? verify('sha256', signed, { key, dsaEncoding: 'ieee-p1363' }, unb64(parts[2]))
    : verify('sha256', signed, key, unb64(parts[2]));
  if (!good) return null;
  const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
  const team = claims.app_metadata?.team === true || (email !== '' && auth.emails.includes(email));
  return team ? { id: claims.sub, email } : NOT_TEAM;
}

function sign(secret: string, body: string): string {
  return createHmac('sha256', secret).update(`team:${body}`).digest('base64url');
}

/** The board's cookie: who, until when, signed with the server's session secret. */
export function sessionValue(secret: string, m: TeamMember, now = Date.now()): string {
  const body = `${b64(m.id)}.${b64(m.email)}.${Math.floor(now / 1000) + SESSION_SECONDS}`;
  return `${body}.${sign(secret, body)}`;
}

export function memberFromSession(secret: string, value: string, now = Date.now()): TeamMember | null {
  const parts = value.split('.');
  if (parts.length !== 4) return null;
  const body = parts.slice(0, 3).join('.');
  const got = Buffer.from(parts[3]);
  const want = Buffer.from(sign(secret, body));
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  if (Number(parts[2]) * 1000 < now) return null;
  return { id: unb64(parts[0]).toString('utf8'), email: unb64(parts[1]).toString('utf8') };
}
