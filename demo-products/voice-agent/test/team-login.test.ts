// The team signs in with n.abl's site login, not a password: which site
// sessions count, the board's cookie made from one, and the site's keys
// fetched (and refetched) from its Supabase.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateKeyPairSync, sign } from 'node:crypto';
import { NOT_TEAM, memberFromSession, memberFromToken, sessionValue } from '../src/server/team.ts';
import { TEAM_ISSUER, siteToken, teamAuth } from './team-auth.ts';

test('team login: a current session on a team account is let in, as that person', async () => {
  assert.deepEqual(await memberFromToken(siteToken(), teamAuth), { id: 'user-alex', email: 'alex@example.test' });
});

test('team login: a site account that is not the team\'s is told apart, unless its address is listed', async () => {
  const stranger = siteToken({ sub: 'user-x', email: 'Someone@Example.test', app_metadata: { provider: 'email' } });
  assert.equal(await memberFromToken(stranger, teamAuth), NOT_TEAM);
  assert.deepEqual(await memberFromToken(stranger, { ...teamAuth, emails: ['someone@example.test'] }), { id: 'user-x', email: 'someone@example.test' });
  // user_metadata is the user's own to write, so it never counts.
  assert.equal(await memberFromToken(siteToken({ app_metadata: {}, user_metadata: { team: true } }), teamAuth), NOT_TEAM);
});

test('team login: anything that is not a genuine, current site session is refused', async () => {
  const now = Math.floor(Date.now() / 1000);
  const refused: [string, string][] = [
    ['expired', siteToken({ exp: now - 120 })],
    ['another issuer', siteToken({ iss: 'https://elsewhere.supabase.co/auth/v1' })],
    ['not for signed-in users', siteToken({ aud: 'anon' })],
    ['the anon role', siteToken({ role: 'anon' })],
    ['an anonymous sign-in', siteToken({ is_anonymous: true })],
    ['an unknown key', siteToken({}, { kid: 'other-key' })],
    ['a shared-secret token', siteToken({}, { alg: 'HS256' })],
    ['no subject', siteToken({ sub: undefined })],
    ['rubbish', 'not.a.token'],
    ['two parts', 'abc.def'],
  ];
  for (const [what, token] of refused) assert.equal(await memberFromToken(token, teamAuth), null, what);
  // Claims edited after signing.
  const [h, , s] = siteToken().split('.');
  const forged = Buffer.from(JSON.stringify({ iss: TEAM_ISSUER, aud: 'authenticated', role: 'authenticated', sub: 'mallory', exp: now + 3600, app_metadata: { team: true } })).toString('base64url');
  assert.equal(await memberFromToken(`${h}.${forged}.${s}`, teamAuth), null, 'forged claims');
  // Half a minute's grace for the clocks, no more.
  assert.ok(await memberFromToken(siteToken({ exp: now - 10 }), teamAuth));
});

test("team login: the board's cookie carries who, for twelve hours, and cannot be made without the secret", () => {
  const m = { id: 'user-alex', email: 'alex@example.test' };
  const v = sessionValue('server-secret', m, Date.UTC(2026, 11, 18, 9));
  assert.deepEqual(memberFromSession('server-secret', v, Date.UTC(2026, 11, 18, 20)), m);
  assert.equal(memberFromSession('server-secret', v, Date.UTC(2026, 11, 18, 21, 1)), null, 'twelve hours on');
  assert.equal(memberFromSession('another-secret', v, Date.UTC(2026, 11, 18, 10)), null);
  const [id, email, exp, mac] = v.split('.');
  const longer = `${id}.${email}.${Number(exp) + 86400}.${mac}`;
  assert.equal(memberFromSession('server-secret', longer, Date.UTC(2026, 11, 18, 10)), null, 'an edited expiry');
  assert.equal(memberFromSession('server-secret', '', Date.UTC(2026, 11, 18, 10)), null);
});

test("team login: the site's keys are fetched once, and again when the site rotates them", async () => {
  // A fake site: its JWKS endpoint, counting requests, with a key that changes.
  const pair = () => generateKeyPairSync('ec', { namedCurve: 'P-256' });
  let current = { kid: 'k1', ...pair() };
  let fetches = 0;
  const site = createServer((req, res) => {
    if (req.url !== '/auth/v1/.well-known/jwks.json') return void res.writeHead(404).end();
    fetches++;
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ keys: [{ ...current.publicKey.export({ format: 'jwk' }), kid: current.kid, alg: 'ES256' }] }));
  });
  await new Promise<void>((r) => site.listen(0, r));
  const url = `http://localhost:${(site.address() as AddressInfo).port}/auth/v1`;
  const token = (kid: string, key: typeof current.privateKey) => {
    const now = Math.floor(Date.now() / 1000);
    const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const data = `${enc({ alg: 'ES256', kid })}.${enc({ iss: url, aud: 'authenticated', role: 'authenticated', sub: 'u1', email: 'a@b.test', exp: now + 600, app_metadata: { team: true } })}`;
    return `${data}.${sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
  };
  try {
    const auth = { url, emails: [] };
    const t0 = Date.now();
    assert.ok(await memberFromToken(token('k1', current.privateKey), auth, t0));
    assert.ok(await memberFromToken(token('k1', current.privateKey), auth, t0 + 1000));
    assert.equal(fetches, 1, 'kept, not fetched per request');
    // Junk kids do not make it fetch again and again.
    assert.equal(await memberFromToken(token('nope', current.privateKey), auth, t0 + 2000), null);
    assert.equal(fetches, 1);
    // The site rotates: a new kid, seen after the half-minute pause, is fetched.
    current = { kid: 'k2', ...pair() };
    assert.ok(await memberFromToken(token('k2', current.privateKey), auth, t0 + 40_000));
    assert.equal(fetches, 2);
  } finally {
    site.close();
  }
});
