// Who is on the team: someone signed in to n.abl's own site (its Supabase
// login) with an account marked as the team's. This replaced the console's
// password, so there is one sign-in for everything internal. The site's
// internal portal (nabl.agency/crm) sends its session as a bearer token. The
// board, where we ring our own demo businesses, gets a cookie made from that
// token, because a WebSocket and an EventSource cannot carry a header.

import { createHmac, createPublicKey, timingSafeEqual, verify, type JsonWebKey, type KeyObject } from 'node:crypto';

export interface TeamAuth {
  /** The site's Supabase Auth address, which is also its tokens' issuer: https://<ref>.supabase.co/auth/v1. */
  url: string;
  /**
   * Accounts let in by address, beside those whose app_metadata says
   * { "team": true }. Only the site's service role can set app_metadata, so
   * an account someone signs up for themselves is never the team's.
   */
  emails: string[];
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
  // The site signs with ES256. A token signed with a shared secret could not
  // be checked here without holding that secret, so it is refused.
  if ((header.alg !== 'ES256' && header.alg !== 'RS256') || typeof header.kid !== 'string') return null;
  const key = await keyFor(auth, header.kid, now);
  if (!key) return null;
  const signed = Buffer.from(`${parts[0]}.${parts[1]}`);
  const good = header.alg === 'ES256'
    ? verify('sha256', signed, { key, dsaEncoding: 'ieee-p1363' }, unb64(parts[2]))
    : verify('sha256', signed, key, unb64(parts[2]));
  if (!good) return null;
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== auth.url || !aud.includes('authenticated') || claims.role !== 'authenticated' || claims.is_anonymous === true) return null;
  // Half a minute's grace for the two clocks.
  if (typeof claims.exp !== 'number' || claims.exp * 1000 + 30_000 < now || typeof claims.sub !== 'string') return null;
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
