// A stand-in for n.abl's site login in tests: its own key pair, and tokens
// signed the way the site's Supabase signs a session (ES256, with the claims
// server/team.ts checks).

import { generateKeyPairSync, sign } from 'node:crypto';
import type { TeamAuth } from '../src/server/team.ts';

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const KID = 'site-test-key';

export const TEAM_ISSUER = 'https://site.test/auth/v1';
export const teamAuth: TeamAuth = { url: TEAM_ISSUER, emails: [], keys: [{ ...publicKey.export({ format: 'jwk' }), kid: KID, alg: 'ES256', use: 'sig' }] };

/** A server config's team side as on the public server: the site login, nothing open. */
export const teamSide = { adminOpen: false, teamAuth };

const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** A site session; claims override the defaults (a team account, valid for an hour). */
export function siteToken(claims: Record<string, unknown> = {}, header: Record<string, unknown> = {}): string {
  const now = Math.floor(Date.now() / 1000);
  const body = {
    iss: TEAM_ISSUER, aud: 'authenticated', role: 'authenticated', sub: 'user-alex', email: 'alex@example.test',
    iat: now, exp: now + 3600, is_anonymous: false, app_metadata: { provider: 'email', providers: ['email'], team: true }, ...claims,
  };
  const data = `${enc({ alg: 'ES256', kid: KID, typ: 'JWT', ...header })}.${enc(body)}`;
  return `${data}.${sign('sha256', Buffer.from(data), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}

/** Signs a test client in as the portal does: its site session swapped for the board's cookie. */
export async function signInTeam(origin: string, jar: Map<string, string>, token = siteToken()): Promise<number> {
  const res = await fetch(`${origin}/demo/api/admin/session`, { method: 'POST', headers: { authorization: `Bearer ${token}`, origin } });
  for (const c of res.headers.getSetCookie()) {
    const [k, v] = c.split(';')[0].split('=');
    if (v) jar.set(k, v);
  }
  return res.status;
}
