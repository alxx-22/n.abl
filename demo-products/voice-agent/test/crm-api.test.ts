// The CRM demo on the demo service, over HTTP: the team issues a CRM code,
// two people on the prospect's team open it and see each other's changes,
// the set-up and a reset replace everyone's data at once, the website is
// read and used, the AI goes through Gemini (stood in for here), and n.abl's
// own CRM follows the code with its issuer secret. A throwaway PGlite database.

import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from '../src/config.ts';
import { startServer, type App } from '../src/server/main.ts';
import { sweep } from '../src/demo/sweeper.ts';
import { inviteEmail, productLinks, productsOf } from '../src/demo/invite.ts';
import { serveDir } from '../../crm/src/build/serve.ts';

let app: App;
let dir: string;
let origin: string;
let site: Awaited<ReturnType<typeof serveDir>>;
const ISSUER = 'issuer-secret-0123456789abcdef0123456789';

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'va-crm-api-'));
  site = await serveDir(join(import.meta.dirname, '..', '..', 'crm', 'fixtures', 'site'));
  const base = loadConfig();
  app = await startServer(
    { ...base, port: 0, pgliteDir: dir, databaseUrl: undefined, consolePassword: 'team-pass', sessionSecret: 'crm-api-test', demoProxySecret: 'proxy-secret',
      twilio: undefined, issuerSecret: ISSUER, keys: { ...base.keys, text: 'test-text-key' }, textModel: ['stand-in-model'] },
    { sweep: false, scoutTest: { allowPrivate: true, paceMs: 0 } },
  );
  origin = `http://localhost:${app.port}`;
});

after(async () => {
  await app.close();
  await site.close();
  rmSync(dir, { recursive: true, force: true });
});

function client(ip: string) {
  const jar = new Map<string, string>();
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await fetch(`${origin}${path}`, {
      method,
      headers: {
        'content-type': 'application/json', origin, 'x-nabl-client-ip': ip, 'x-nabl-proxy': 'proxy-secret',
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
    });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const [k, v] = kv.split('=');
      if (v) jar.set(k, v);
      else jar.delete(k);
    }
    const type = res.headers.get('content-type') ?? '';
    return { status: res.status, headers: res.headers, data: type.includes('json') ? ((await res.json()) as any) : await res.text() };
  };
  return { call };
}

const team = client('10.1.0.1');
const sam = client('10.1.0.2');
const priya = client('10.1.0.3');
let code = '';
let keyId = '';

const until = async <T>(fn: () => Promise<T | null | undefined | false>, ms = 15000): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error('Timed out waiting.');
    await new Promise((r) => setTimeout(r, 100));
  }
};

test('crm: the email draft names each product, the code, the team and Gemini', () => {
  assert.deepEqual(productsOf(['crm']), ['crm']);
  assert.deepEqual(productsOf('reception,crm'), ['reception', 'crm']);
  assert.deepEqual(productsOf(['nonsense']), ['reception']);
  const links = productLinks('https://nabl.agency', 'DEMO-AAAA-BBBB-CCCC', ['reception', 'crm']);
  assert.equal(links.crm, 'https://nabl.agency/demo/crm/#key=DEMO-AAAA-BBBB-CCCC');
  assert.equal(links.reception, 'https://nabl.agency/demo/reception#key=DEMO-AAAA-BBBB-CCCC');
  const e = inviteEmail({ person_name: 'Sam Price', company: 'Halden Ltd', products: ['reception', 'crm'], links, key: 'DEMO-AAAA-BBBB-CCCC', expires_at: new Date('2027-01-05T12:00:00Z') });
  assert.equal(e.subject, 'Your AI receptionist and AI CRM demo for Halden Ltd');
  assert.match(e.body, /^Hi Sam,/);
  assert.match(e.body, /AI CRM: https:\/\/nabl\.agency\/demo\/crm\/#key=DEMO-AAAA-BBBB-CCCC/);
  assert.match(e.body, /Your code: DEMO-AAAA-BBBB-CCCC/);
  assert.match(e.body, /Anyone on your team can open it with the same code/);
  assert.match(e.body, /Gemini/);
  assert.match(e.body, /until 5 January/);
});

test('crm: the team issues a CRM code, with links and an email draft for their own mailbox', async () => {
  assert.equal((await team.call('POST', '/demo/api/admin/login', { password: 'team-pass' })).status, 200);
  const r = await team.call('POST', '/demo/api/admin/keys', { person_name: 'Sam Price', company: 'Halden Ltd', email: 'sam@halden.example', products: ['crm'] });
  assert.equal(r.status, 201);
  code = r.data.key;
  keyId = r.data.record.id;
  assert.deepEqual(r.data.record.products, ['crm']);
  assert.equal(r.data.links.crm, `/demo/crm/#key=${code}`);
  assert.equal(r.data.magic_link, r.data.links.crm);
  assert.equal(r.data.links.reception, undefined);
  assert.match(r.data.email.mailto, /^mailto:sam@halden\.example\?subject=Your%20AI%20CRM%20demo%20for%20Halden%20Ltd&body=Hi%20Sam%2C/);
  assert.equal(r.data.crm_building, false);
});

test('crm: a receptionist-only code does not open the CRM, and no code opens nothing', async () => {
  const other = await team.call('POST', '/demo/api/admin/keys', { person_name: 'Jo', company: 'Jo Cafe' });
  assert.deepEqual(other.data.record.products, ['reception']);
  const jo = client('10.1.0.9');
  assert.equal((await jo.call('GET', '/demo/api/crm/workspace')).status, 401);
  assert.equal((await jo.call('POST', '/demo/api/session', { key: other.data.key })).status, 200);
  const r = await jo.call('GET', '/demo/api/crm/workspace');
  assert.equal(r.status, 403);
  assert.equal(r.data.code, 'product');
  assert.equal(r.data.go, '/demo/reception');
});

let gen = 0;
let wsId = '';

test('crm: everyone with the code opens the same CRM, made in the company\'s name', async () => {
  const s = await sam.call('POST', '/demo/api/session', { key: code });
  assert.equal(s.status, 200);
  assert.deepEqual(s.data.products, ['crm']);
  const a = await sam.call('GET', '/demo/api/crm/workspace?browser=browser-sam-1&member=Sam%20Price');
  assert.equal(a.status, 200);
  assert.equal(a.data.workspace.file.profile.name, 'Halden Ltd');
  assert.equal(a.data.workspace.file.key_prefix, `DEMO-${code.slice(5, 9)}`);
  assert.equal(a.data.workspace.setup, 'todo');
  assert.match(a.data.workspace.meta.anchor, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(a.data.ai, true);
  assert.deepEqual(a.data.changes, []);
  gen = a.data.workspace.generation;
  wsId = a.data.workspace.id;

  assert.equal((await priya.call('POST', '/demo/api/session', { key: code.toLowerCase() })).status, 200);
  const b = await priya.call('GET', '/demo/api/crm/workspace?browser=browser-priya-1&member=Priya');
  assert.equal(b.data.workspace.id, wsId);
  assert.equal(b.data.workspace.meta.seed, a.data.workspace.meta.seed);
  // Each sees the other is in.
  assert.deepEqual(b.data.here, [{ member: 'Sam Price' }]);
});

test("crm: one person's changes reach the other's page; the newest wins", async () => {
  const deal = { id: 'd-new-1', name: 'Halden fit-out', stage: 's1', value: 12000 };
  const put = await sam.call('PUT', '/demo/api/crm/changes', { gen, by: 'Sam Price', changes: [{ k: 'deals:d-new-1', v: deal, t: Date.now() }, { k: 'tasks:t1', v: null, t: Date.now() }] });
  assert.equal(put.status, 200);
  assert.ok(put.data.seq > 0);
  const poll = await priya.call('GET', `/demo/api/crm/changes?since=0&gen=${gen}&browser=browser-priya-1&member=Priya`);
  assert.equal(poll.status, 200);
  assert.deepEqual(poll.data.changes.map((c: any) => [c.k, c.by]), [['deals:d-new-1', 'Sam Price'], ['tasks:t1', 'Sam Price']]);
  assert.deepEqual(poll.data.changes[0].v, deal);
  assert.equal(poll.data.changes[1].v, null);
  const seq = poll.data.seq;
  // Priya edits the same deal: one row, newer.
  await priya.call('PUT', '/demo/api/crm/changes', { gen, by: 'Priya', changes: [{ k: 'deals:d-new-1', v: { ...deal, value: 15000 }, t: Date.now() }] });
  const next = await sam.call('GET', `/demo/api/crm/changes?since=${seq}&gen=${gen}`);
  assert.deepEqual(next.data.changes.map((c: any) => [c.k, c.v.value, c.by]), [['deals:d-new-1', 15000, 'Priya']]);
  // Nothing new: an empty answer.
  assert.deepEqual((await sam.call('GET', `/demo/api/crm/changes?since=${next.data.seq}&gen=${gen}`)).data.changes, []);
});

test('crm: what a page sends is checked', async () => {
  const bad = async (changes: unknown) => (await sam.call('PUT', '/demo/api/crm/changes', { gen, changes })).status;
  assert.equal(await bad([{ k: 'passwords:1', v: {} }]), 400);
  assert.equal(await bad([{ k: 'deals', v: {} }]), 400);
  assert.equal(await bad([{ k: 'deals:x', v: 'a string' }]), 400);
  assert.equal(await bad([{ k: 'deals:x', v: { big: 'x'.repeat(260_000) } }]), 400);
  assert.equal(await bad(Array.from({ length: 501 }, (_, i) => ({ k: `deals:${i}`, v: {} }))), 400);
  // From another site: refused.
  const r = await sam.call('PUT', '/demo/api/crm/changes', { gen, changes: [] }, { origin: 'https://evil.example' });
  assert.equal(r.status, 403);
});

test("crm: finishing the set-up replaces the team's data at once; an old page must reload", async () => {
  const first = await sam.call('GET', '/demo/api/crm/workspace');
  const config = { ...first.data.workspace.file.config, team: first.data.workspace.file.config.team.map((m: any, i: number) => (i === 0 ? { ...m, name: 'Sam Price' } : m)) };
  const r = await sam.call('POST', '/demo/api/crm/setup', { config, by: 'Sam Price' });
  assert.equal(r.status, 200);
  assert.equal(r.data.workspace.setup, 'done');
  assert.equal(r.data.workspace.generation, gen + 1);
  assert.deepEqual(r.data.changes.map((c: any) => c.k), ['config']);
  assert.equal(r.data.changes[0].v.team[0].name, 'Sam Price');
  assert.equal(r.data.workspace.meta.seed_config.team[0].name, 'Sam Price');
  // Priya's page still holds the old data: her save is refused, her next poll says reload.
  const stale = await priya.call('PUT', '/demo/api/crm/changes', { gen, by: 'Priya', changes: [{ k: 'deals:d-new-1', v: { id: 'd-new-1' }, t: Date.now() }] });
  assert.equal(stale.status, 409);
  assert.equal(stale.data.code, 'reload');
  assert.deepEqual((await priya.call('GET', `/demo/api/crm/changes?since=0&gen=${gen}`)).data, { reload: true, generation: gen + 1 });
  gen += 1;
});

test('crm: a reset keeps the settings; new data changes the seed', async () => {
  await sam.call('PUT', '/demo/api/crm/changes', { gen, by: 'Sam Price', changes: [{ k: 'contacts:c1', v: { id: 'c1', first: 'Changed' }, t: Date.now() }] });
  const before = (await sam.call('GET', '/demo/api/crm/workspace')).data.workspace.meta.seed;
  const reset = await sam.call('POST', '/demo/api/crm/reset', { gen, fresh: false });
  assert.equal(reset.status, 200);
  assert.equal(reset.data.workspace.meta.seed, before);
  assert.deepEqual(reset.data.changes.map((c: any) => c.k), ['config']);
  gen = reset.data.workspace.generation;
  const fresh = await sam.call('POST', '/demo/api/crm/reset', { gen, fresh: true });
  assert.notEqual(fresh.data.workspace.meta.seed, before);
  assert.equal(fresh.data.workspace.setup, 'done');
  gen = fresh.data.workspace.generation;
  assert.equal((await sam.call('POST', '/demo/api/crm/reset', { gen: gen - 1, fresh: true })).status, 409);
});

test("crm: the CRM is built from the prospect's website on request", async () => {
  const start = await sam.call('POST', '/demo/api/crm/scout', { url: site.url });
  assert.equal(start.status, 200);
  assert.equal(start.data.scan.status, 'running');
  const done = await until(async () => {
    const r = await sam.call('GET', '/demo/api/crm/scout');
    return r.data.scan?.status !== 'running' && r.data.scan;
  });
  assert.equal(done.status, 'done', done.error);
  assert.equal(done.found.name, 'Quillfield IT');
  assert.ok(done.found.products > 0);
  const used = await sam.call('POST', '/demo/api/crm/scout/apply', { gen, by: 'Sam Price' });
  assert.equal(used.status, 200);
  assert.equal(used.data.workspace.file.profile.name, 'Quillfield IT');
  assert.equal(used.data.workspace.file.config.preset, 'msp');
  assert.equal(used.data.workspace.setup, 'todo');
  assert.deepEqual(used.data.changes, []);
  assert.equal(used.data.workspace.scan, null);
  gen = used.data.workspace.generation;
  // A site that is not there fails in words.
  await sam.call('POST', '/demo/api/crm/scout', { url: 'http://127.0.0.1:9/' });
  const failed = await until(async () => {
    const r = await sam.call('GET', '/demo/api/crm/scout');
    return r.data.scan?.status === 'failed' && r.data.scan;
  });
  assert.ok(failed.error.length > 10);
});

test('crm: a code issued with a website opens already built from it', async () => {
  const r = await team.call('POST', '/demo/api/admin/keys', { person_name: 'Ana Lima', company: 'Quillfield', products: ['reception', 'crm'], website: site.url });
  assert.equal(r.status, 201);
  assert.equal(r.data.crm_building, true);
  assert.match(r.data.email.body, /AI receptionist: .*\/demo\/reception#key=/);
  const ana = client('10.1.0.4');
  assert.equal((await ana.call('POST', '/demo/api/session', { key: r.data.key })).status, 200);
  const ws = await until(async () => {
    const w = await ana.call('GET', '/demo/api/crm/workspace');
    return w.data.workspace.file.profile.name === 'Quillfield IT' && w.data.workspace;
  });
  assert.equal(ws.setup, 'todo');
  assert.equal(ws.file.config.preset, 'msp');
});

test('crm: the AI goes through Gemini, tools and all, within the daily allowance', async () => {
  const real = globalThis.fetch;
  const sent: any[] = [];
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.includes('generativelanguage.googleapis.com')) return real(input, init);
    const body = JSON.parse(init.body);
    sent.push({ url, body, key: init.headers['x-goog-api-key'] });
    const answered = body.contents.some((c: any) => c.parts.some((p: any) => p.functionResponse));
    const parts = answered ? [{ text: 'Halden has two open deals.' }] : [{ functionCall: { name: 'search', args: { query: 'Halden' } }, thoughtSignature: 'sig-1' }];
    return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  try {
    const tools = [{ name: 'search', description: 'Find records', parameters: { type: 'object', properties: { query: { type: 'string', description: 'Words' } }, required: ['query'] } }];
    const one = await sam.call('POST', '/demo/api/crm/ai', { system: 'You are the Copilot.', turns: [{ role: 'user', text: 'How is Halden doing?' }], tools });
    assert.equal(one.status, 200);
    assert.deepEqual(one.data.calls, [{ name: 'search', args: { query: 'Halden' } }]);
    assert.equal(sent[0].key, 'test-text-key');
    assert.match(sent[0].url, /stand-in-model:generateContent$/);
    assert.equal(sent[0].body.systemInstruction.parts[0].text, 'You are the Copilot.');
    assert.deepEqual(sent[0].body.tools[0].functionDeclarations[0].parameters, { type: 'OBJECT', properties: { query: { type: 'STRING', description: 'Words' } }, required: ['query'] });
    const two = await sam.call('POST', '/demo/api/crm/ai', {
      turns: [{ role: 'user', text: 'How is Halden doing?' }, { role: 'model', parts: one.data.parts }, { role: 'tool', results: [{ name: 'search', response: { deals: 2 } }] }], tools,
    });
    assert.equal(two.data.text, 'Halden has two open deals.');
    // The model's own parts went back as they came, signature included; the tool's answer as a function response.
    assert.deepEqual(sent[1].body.contents[1], { role: 'model', parts: [{ functionCall: { name: 'search', args: { query: 'Halden' } }, thoughtSignature: 'sig-1' }] });
    assert.deepEqual(sent[1].body.contents[2], { role: 'user', parts: [{ functionResponse: { name: 'search', response: { result: { deals: 2 } } } }] });
    // JSON answers ask for JSON.
    await sam.call('POST', '/demo/api/crm/ai', { turns: [{ role: 'user', text: 'Give JSON' }], json: true });
    assert.equal(sent[2].body.generationConfig.responseMimeType, 'application/json');
    // The day's allowance, then a plain refusal the page falls back from.
    await app.demo.db.query(`update public.voice_demo_keys set limits = limits || '{"ai_per_day": 3}'::jsonb where id = $1`, [keyId]);
    const capped = await sam.call('POST', '/demo/api/crm/ai', { turns: [{ role: 'user', text: 'Again' }] });
    assert.equal(capped.status, 429);
    assert.equal(capped.data.code, 'daily_limit');
  } finally {
    globalThis.fetch = real;
  }
});

test("crm: n.abl's own CRM follows the code with its secret, and nothing else", async () => {
  const site = client('10.1.0.5');
  const auth = { authorization: `Bearer ${ISSUER}` };
  const r = await site.call('GET', `/demo/api/admin/keys/${keyId}/summary`, undefined, auth);
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.key.products, ['crm']);
  assert.deepEqual(r.data.activity.members, ['Priya', 'Sam Price']);
  assert.equal(r.data.activity.browsers, 2);
  assert.ok(r.data.activity.counts.crm_setup >= 1);
  assert.equal(r.data.crm.name, 'Quillfield IT');
  assert.equal(r.data.crm.workspaces, 1);
  assert.equal(r.data.reception, null);
  // The issuer can issue and extend; it cannot reach the rest of the console.
  const issued = await site.call('POST', '/demo/api/admin/keys', { person_name: 'Lee', products: ['crm'], crm_lead_id: 'lead-42', issued_by: 'crm' }, auth);
  assert.equal(issued.status, 201);
  assert.equal(issued.data.record.crm_lead_id, 'lead-42');
  assert.equal((await site.call('POST', `/demo/api/admin/keys/${issued.data.record.id}/extend`, { days: 7 }, auth)).status, 200);
  assert.equal((await site.call('GET', '/demo/api/admin/tenants', undefined, auth)).status, 401);
  assert.equal((await site.call('GET', '/demo/api/admin/keys', undefined, auth)).status, 200);
  assert.equal((await site.call('GET', `/demo/api/admin/keys/${keyId}/usage`, undefined, auth)).status, 401);
  assert.equal((await site.call('GET', `/demo/api/admin/keys/${keyId}/summary`, undefined, { authorization: 'Bearer wrong' })).status, 401);
});

test('crm: the app is served under /demo/crm/, never the artifact\'s key files', async () => {
  const r = await fetch(`${origin}/demo/crm`, { redirect: 'manual' });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), '/demo/crm/');
  const w = await fetch(`${origin}/demo/crm/w/0123456789abcdef01234567.json`);
  assert.notEqual(w.status, 200);
  const page = await fetch(`${origin}/demo/crm/`);
  if (page.status === 200) {
    assert.match(await page.text(), /<div id="root">/);
    assert.match(page.headers.get('content-security-policy') ?? '', /font-src 'self' data: https:\/\/fonts\.gstatic\.com/);
    assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');
  } else assert.equal(page.status, 503);
});

test('crm: a code past its keeping time takes its CRM and every change with it', async () => {
  await app.demo.db.query(`update public.voice_demo_keys set expires_at = now() - interval '40 days' where id = $1`, [keyId]);
  await sweep({ demo: app.demo, bus: app.bus });
  const left = await app.demo.db.query<{ n: number }>('select count(*)::int as n from public.voice_crm_workspaces where key_id = $1', [keyId]);
  assert.equal(left[0].n, 0);
  const changes = await app.demo.db.query<{ n: number }>('select count(*)::int as n from public.voice_crm_changes where workspace_id = $1', [wsId]);
  assert.equal(changes[0].n, 0);
});
