// The CRM demo (demo-products/crm) on the demo service: everything under
// /demo/api/crm. A key whose products include 'crm' opens one CRM, the same
// for everyone who has the code, so a prospect shows it to their team by
// passing the code on (a shared key gives each person their own).
//
// The browser makes the practice data from the workspace's seed, the day it
// was made and its settings; this file keeps only what people change, hands
// each open page the changes newer than what it has, reads the prospect's
// website on request, and answers the CRM's AI through Gemini's free tier.
// The session is the receptionist's (demo.ts): one code, one cookie.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomInt } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Ctx } from './context.ts';
import { BASE, HttpError, json, readJson, sameOrigin } from './http.ts';
import { sessionWho, type Who } from './demo.ts';
import type { DemoKey } from '../db/demo-repo.ts';
import { CrmRepo, StaleGeneration, type CrmChangeIn, type CrmScan, type CrmWorkspace } from '../db/crm-repo.ts';
import { GeminiHttpError } from '../core/gemini.ts';
import { blankProfile, compileConfig } from '../../../crm/src/shared/compile.ts';
import { defaultConfig, normaliseConfig, presetLabel } from '../../../crm/src/shared/presets.ts';
import { day } from '../../../crm/src/shared/random.ts';
import { KINDS, type BrandProfile, type CrmConfig } from '../../../crm/src/shared/types.ts';
import { toProfile } from '../../../crm/src/scout/profile.ts';
import { scan as scanSite, ScoutError as CrmScoutError } from '../../../crm/src/scout/scan.ts';

export const CRM_API = `${BASE}/api/crm`;
/** Where the CRM app is served. */
export const CRM_APP = `${BASE}/crm/`;

/** A shared key's person keeps their CRM this long; a private key's lasts as long as the key. */
const SHARED_CRM_DAYS = 7;
/** Records changed per CRM: a busy team makes hundreds. */
const MAX_CHANGES = 25_000;
const MAX_BATCH = 500;
const MAX_RECORD_BYTES = 250_000;
/** All prospects together, so the free tier's per-minute limit is never the first thing a demo meets. */
const AI_PER_MINUTE = 20;
const SCANS_AT_ONCE = 2;

const repos = new WeakMap<Ctx, CrmRepo>();
const crmOf = (ctx: Ctx) => {
  let r = repos.get(ctx);
  if (!r) repos.set(ctx, (r = new CrmRepo(ctx.demo.db)));
  return r;
};

const opensCrm = (k: DemoKey) => k.products.includes('crm');

// ── Who is in, and what they did ──────────────────────────────────────────

/** Who has each CRM open: browser → the person they picked and when they were last seen. In memory: it is only for "here now". */
const presence = new Map<string, Map<string, { member: string | null; at: number }>>();
const HERE_MS = 30_000;

function seen(wsId: string, browser: string | null, member: string | null) {
  if (!browser) return;
  let m = presence.get(wsId);
  if (!m) presence.set(wsId, (m = new Map()));
  m.set(browser, { member, at: Date.now() });
  if (m.size > 50) for (const [b, v] of m) if (Date.now() - v.at > HERE_MS) m.delete(b);
}

function hereNow(wsId: string, except: string | null): { member: string | null }[] {
  const m = presence.get(wsId);
  if (!m) return [];
  const out: { member: string | null }[] = [];
  for (const [b, v] of m) {
    if (Date.now() - v.at > HERE_MS) m.delete(b);
    else if (b !== except) out.push({ member: v.member });
  }
  return out;
}

/** Usage rows, paced: an open counts once per browser per half hour; changes once per CRM per ten minutes, with a tally. */
const lastOpened = new Map<string, number>();
const tally = new Map<string, { n: number; by: Set<string>; kinds: Record<string, number>; logged: number }>();

function countChanges(ctx: Ctx, who: Who, ws: CrmWorkspace, list: CrmChangeIn[], by: string | null) {
  let t = tally.get(ws.id);
  if (!t) tally.set(ws.id, (t = { n: 0, by: new Set(), kinds: {}, logged: 0 }));
  t.n += list.length;
  if (by) t.by.add(by);
  for (const c of list) {
    const kind = c.k === 'config' ? 'settings' : c.k.split(':')[0];
    t.kinds[kind] = (t.kinds[kind] ?? 0) + 1;
  }
  if (Date.now() - t.logged < 10 * 60_000) return;
  void ctx.demo.recordUsage(who.key.id, null, 'crm_changes', { crm: ws.id, changes: t.n, kinds: t.kinds, by: [...t.by].slice(0, 10) }, who.visitor).catch(() => {});
  tally.set(ws.id, { n: 0, by: new Set(), kinds: {}, logged: Date.now() });
}

const cleanName = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 60) || null : null);
const cleanBrowser = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(v) ? v : null);

// ── The CRM itself ────────────────────────────────────────────────────────

/** A new CRM: from the website read when the key was issued (a shared key's own), else a blank one in the company's name. */
async function newWorkspace(ctx: Ctx, who: Who): Promise<CrmWorkspace> {
  const crm = crmOf(ctx);
  const k = who.key;
  const template = k.kind === 'shared' ? await crm.workspaceFor(k.id, null) : null;
  const profile = template?.profile ?? blankProfile(k.company?.trim() || 'Your company');
  const config = template?.config ?? compileConfig(profile, k.person_name, profile.niche ?? null);
  const ws = await crm.createWorkspace({
    keyId: k.id, visitor: who.visitor, profile, config, seed: randomInt(2 ** 31), anchor: day(new Date()),
    expiresAt: k.kind === 'shared' ? new Date(Date.now() + SHARED_CRM_DAYS * 86400000) : null,
  });
  return ws;
}

async function workspaceOf(ctx: Ctx, who: Who): Promise<CrmWorkspace> {
  const ws = await crmOf(ctx).workspaceFor(who.key.id, who.visitor);
  if (ws && ws.expires_at && ws.expires_at.getTime() <= Date.now()) throw new HttpError(410, 'This demo has ended. Enter the code again to start a fresh one.');
  return ws ?? newWorkspace(ctx, who);
}

/** What the page needs to make the CRM: the business, its settings and seed, and every change so far. */
async function state(ctx: Ctx, who: Who, ws: CrmWorkspace) {
  // All of them, so the first page shows the team's data whole.
  const { changes, seq } = await crmOf(ctx).changesSince(ws.id, 0, MAX_CHANGES);
  const k = who.key;
  return {
    workspace: {
      id: ws.id,
      generation: ws.generation,
      setup: ws.setup,
      file: {
        v: 2, id: ws.id, kind: k.kind, for: { name: k.person_name, company: k.company }, issued: k.created_at.toISOString(),
        expires: k.expires_at.toISOString(), key_prefix: `DEMO-${k.key_prefix}`, profile: ws.profile, config: ws.config, seed: ws.seed,
      },
      meta: { anchor: ws.anchor, seed: ws.seed, seed_config: ws.seed_config },
      scan: scanView(ws.scan),
    },
    changes,
    seq,
    ai: Boolean(ctx.config.keys.text),
    products: k.products,
  };
}

// ── The website read ──────────────────────────────────────────────────────

let scansRunning = 0;

function scanView(s: CrmScan | null) {
  if (!s) return null;
  const p = s.profile;
  return {
    url: s.url, status: s.status, stage: s.stage ?? null, error: s.error ?? null, at: s.at,
    found: p ? {
      name: p.name, site: p.site, logo: p.logo, accent: p.theme?.accent ?? null, primary: p.theme?.primary ?? null, tagline: p.tagline,
      kind: presetLabel(p.industry, p.niche ?? null), products: p.offering.length, priced: p.offering.filter((o) => o.price !== null).length,
      policies: p.policies.length, faqs: p.faqs.length, notes: p.notes,
    } : null,
  };
}

/** Reads the website in the background; the page polls GET /scout. Each write waits for the one before, so "done" is never overwritten by a late stage. */
function startCrmScan(ctx: Ctx, wsId: string, url: string, then?: (profile: BrandProfile) => Promise<void>) {
  const crm = crmOf(ctx);
  const at = new Date().toISOString();
  let chain: Promise<unknown> = crm.setScan(wsId, { url, status: 'running', stage: 'Reading your home page', at });
  const set = (s: CrmScan) => (chain = chain.then(() => crm.setScan(wsId, s)).catch(() => {}));
  let stageAt = 0;
  scansRunning++;
  void (async () => {
    try {
      const result = await scanSite(url, {
        cacheDir: ctx.scoutTest ? null : (process.env.CRM_SCAN_CACHE || join(tmpdir(), 'nabl-crm-scans')),
        model: { key: ctx.config.keys.scout, models: ctx.config.textModel },
        onStage: (stage) => {
          if (Date.now() - stageAt < 700) return;
          stageAt = Date.now();
          set({ url, status: 'running', stage, at });
        },
        ...(ctx.scoutTest ? { allowPrivate: ctx.scoutTest.allowPrivate, paceMs: 0, noRender: !ctx.scoutTest.render, noModel: true } : {}),
      });
      const profile = toProfile(result);
      await set({ url, status: 'done', at, profile });
      if (then) await then(profile);
    } catch (err) {
      if (!(err instanceof CrmScoutError)) console.warn(`crm scout ${url}: ${(err as Error).message.slice(0, 200)}`);
      await set({ url, status: 'failed', at, error: err instanceof CrmScoutError ? err.message : 'We could not read that website just now. Try again, or set the CRM up by hand.' });
    } finally {
      scansRunning--;
      await chain;
    }
  })();
  return chain;
}

/** The CRM rebuilt around what the website read found: its look, products and words, the set-up wizard to run again. */
async function useProfile(ctx: Ctx, ws: CrmWorkspace, profile: BrandProfile, forName: string | null, by: string | null) {
  const crm = crmOf(ctx);
  const config = compileConfig(profile, forName, profile.niche ?? null);
  // The settings come from the website; the people stay. Anyone renamed, or
  // who joined when they opened the demo, is still there to pick themselves.
  const saved = (await crm.change(ws.id, 'config'))?.v as CrmConfig | null | undefined;
  const before = saved?.team?.length ? saved.team : ws.config.team;
  const named = new Map(before.map((m) => [m.id, m]));
  config.team = [
    ...config.team.map((m) => (named.has(m.id) ? { ...m, name: named.get(m.id)!.name } : m)),
    ...before.filter((m) => !config.team.some((x) => x.id === m.id)).map((m) => ({ ...m, team: config.teams.includes(m.team) ? m.team : config.teams[0] ?? m.team })),
  ];
  return crm.replaceData(ws.id, {
    seed: ws.seed, anchor: day(new Date()), seedConfig: null, keepConfig: null, by, setup: 'todo', profile, config, scan: null,
  });
}

/**
 * When a key is issued with a website: its CRM is made at once and built
 * from the website as soon as the read finishes, so the prospect's first
 * look is already their own. A shared key's becomes the one each person's
 * copy starts from.
 */
export async function prepareCrm(ctx: Ctx, key: DemoKey, website: string): Promise<void> {
  const crm = crmOf(ctx);
  const blank = blankProfile(key.company?.trim() || 'Your company');
  const ws = (await crm.workspaceFor(key.id, null)) ?? await crm.createWorkspace({
    keyId: key.id, visitor: null, profile: blank, config: compileConfig(blank, key.person_name, null), seed: randomInt(2 ** 31), anchor: day(new Date()),
  });
  await startCrmScan(ctx, ws.id, website, async (profile) => {
    const fresh = await crm.getWorkspace(ws.id);
    if (fresh && fresh.setup === 'todo') await useProfile(ctx, fresh, profile, key.person_name, null);
  });
}

/**
 * The command line's way (src/demo/cli.ts): reads the website there and
 * then, and builds the key's CRM from it before the code is handed over.
 */
export async function buildCrmNow(ctx: Pick<Ctx, 'demo' | 'config'>, key: DemoKey, website: string, onStage?: (stage: string) => void): Promise<BrandProfile> {
  const result = await scanSite(website, {
    cacheDir: process.env.CRM_SCAN_CACHE || join(tmpdir(), 'nabl-crm-scans'), onStage,
    model: { key: ctx.config.keys.scout, models: ctx.config.textModel },
  });
  const profile = toProfile(result);
  const crm = new CrmRepo(ctx.demo.db);
  const config = compileConfig(profile, key.person_name, profile.niche ?? null);
  const ws = await crm.workspaceFor(key.id, null);
  if (ws) await crm.replaceData(ws.id, { seed: ws.seed, anchor: day(new Date()), seedConfig: null, keepConfig: null, by: null, setup: 'todo', profile, config, scan: null });
  else await crm.createWorkspace({ keyId: key.id, visitor: null, profile, config, seed: randomInt(2 ** 31), anchor: day(new Date()) });
  return profile;
}

// ── The AI ────────────────────────────────────────────────────────────────

const minute: number[] = [];

interface Turn {
  role: 'user' | 'model' | 'tool';
  text?: string;
  /** The model's own parts, sent back as they came (they can carry signatures the model needs). */
  parts?: unknown[];
  results?: { name: string; response: unknown }[];
}

/** JSON Schema (the CRM's tool definitions) to the subset Gemini reads. */
function geminiSchema(s: any, depth = 0): any {
  if (!s || typeof s !== 'object' || depth > 8) return { type: 'STRING' };
  const out: any = {};
  const type = Array.isArray(s.type) ? s.type.find((t: string) => t !== 'null') : s.type;
  if (typeof type === 'string') out.type = type.toUpperCase();
  if (typeof s.description === 'string') out.description = s.description.slice(0, 500);
  if (Array.isArray(s.enum)) out.enum = s.enum.map(String).slice(0, 50);
  if (s.properties && typeof s.properties === 'object') {
    out.type ??= 'OBJECT';
    out.properties = Object.fromEntries(Object.entries(s.properties).slice(0, 40).map(([k, v]) => [k, geminiSchema(v, depth + 1)]));
    if (Array.isArray(s.required)) out.required = s.required.filter((r: unknown) => typeof r === 'string' && r in out.properties);
  }
  if (s.items) out.items = geminiSchema(s.items, depth + 1);
  if (out.type === 'ARRAY' && !out.items) out.items = { type: 'STRING' };
  out.type ??= 'STRING';
  return out;
}

const PART_KEYS = new Set(['text', 'functionCall', 'thoughtSignature', 'thought']);
const cleanParts = (parts: unknown[]) =>
  parts.filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object')).slice(0, 20)
    .map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => PART_KEYS.has(k))));

function contentsOf(turns: Turn[]) {
  return turns.slice(-40).map((t) => {
    if (t.role === 'model') return { role: 'model', parts: Array.isArray(t.parts) && t.parts.length ? cleanParts(t.parts) : [{ text: String(t.text ?? '') }] };
    if (t.role === 'tool') {
      return { role: 'user', parts: (t.results ?? []).slice(0, 20).map((r) => ({ functionResponse: { name: String(r.name).slice(0, 64), response: { result: r.response } } })) };
    }
    return { role: 'user', parts: [{ text: String(t.text ?? '').slice(0, 60_000) }] };
  });
}

async function askGemini(ctx: Ctx, body: { system?: string; turns: Turn[]; tools?: any[]; json?: boolean }) {
  const key = ctx.config.keys.text;
  const req: Record<string, unknown> = {
    contents: contentsOf(body.turns),
    generationConfig: { temperature: body.json ? 0.2 : 0.5, ...(body.json ? { responseMimeType: 'application/json' } : {}) },
  };
  if (body.system) req.systemInstruction = { parts: [{ text: String(body.system).slice(0, 20_000) }] };
  if (Array.isArray(body.tools) && body.tools.length) {
    req.tools = [{
      functionDeclarations: body.tools.slice(0, 24).map((t) => ({
        name: String(t.name).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 64), description: String(t.description ?? '').slice(0, 1000), parameters: geminiSchema(t.parameters ?? { type: 'object', properties: {} }),
      })),
    }];
  }
  let last: Error | null = null;
  for (const model of ctx.config.textModel) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(req), signal: AbortSignal.timeout(60_000),
      });
      const raw = await res.text();
      if (!res.ok) throw new GeminiHttpError(res.status, `${model} ${res.status}: ${raw.slice(0, 200)}`);
      const parts: any[] = JSON.parse(raw).candidates?.[0]?.content?.parts ?? [];
      const text = parts.filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
      const calls = parts.filter((p) => p.functionCall?.name).map((p) => ({ name: String(p.functionCall.name), args: p.functionCall.args ?? {} }));
      if (!text && !calls.length) throw new GeminiHttpError(502, `${model} gave no answer`);
      return { text, calls, parts: cleanParts(parts) };
    } catch (err) {
      last = err as Error;
      const status = err instanceof GeminiHttpError ? err.status : 0;
      if (status && status !== 404 && status !== 429 && status < 500) break;
    }
  }
  throw last ?? new Error('No text model is configured.');
}

// ── Checking what pages send ──────────────────────────────────────────────

const KIND_SET = new Set<string>(KINDS);
const RECORD_KEY = /^([a-z]+):([A-Za-z0-9_.~:-]{1,100})$/;

function validChanges(raw: unknown): CrmChangeIn[] {
  if (!Array.isArray(raw) || raw.length > MAX_BATCH) throw new HttpError(400, 'Send at most 500 changes at a time.');
  return raw.map((c: any) => {
    const k = String(c?.k ?? '');
    const m = RECORD_KEY.exec(k);
    if (k !== 'config' && !(m && KIND_SET.has(m[1]))) throw new HttpError(400, 'One of those changes is not a CRM record.');
    const v = c.v === undefined ? null : c.v;
    if (v !== null && (typeof v !== 'object' || JSON.stringify(v).length > MAX_RECORD_BYTES)) throw new HttpError(400, 'One of those records is too large.');
    const t = Number(c.t);
    return { k, v, t: Number.isFinite(t) && t > 0 ? Math.floor(t) : Date.now() };
  });
}

/** Settings from a page, made whole: anything missing comes from the kind of business's own. */
function validConfig(raw: unknown, ws: CrmWorkspace): CrmConfig {
  if (!raw || typeof raw !== 'object' || JSON.stringify(raw).length > 400_000) throw new HttpError(400, 'Those settings are not valid.');
  return normaliseConfig(raw as CrmConfig, normaliseConfig(ws.config, defaultConfig(ws.profile.industry, null, {}, ws.profile, ws.config?.niche ?? null)));
}

// ── The routes ────────────────────────────────────────────────────────────

/** Returns false if the path is not a CRM route. */
export async function handleCrm(ctx: Ctx, req: IncomingMessage, res: ServerResponse, path: string, url: URL): Promise<boolean> {
  if (path !== CRM_API && !path.startsWith(`${CRM_API}/`)) return false;
  const p = path.slice(CRM_API.length) || '/';
  if (req.method !== 'GET' && req.method !== 'HEAD' && !sameOrigin(req)) throw new HttpError(403, 'Cross-site request refused.');
  const who = await sessionWho(ctx, req);
  if (!who) return json(res, 401, { error: 'Your session has ended. Enter your code again.', code: 'session' }), true;
  if (!opensCrm(who.key)) {
    return json(res, 403, { error: 'This code opens the AI receptionist demo, not the CRM.', code: 'product', go: `${BASE}/reception` }), true;
  }
  const crm = crmOf(ctx);
  const ws = await workspaceOf(ctx, who);
  const browser = cleanBrowser(url.searchParams.get('browser'));
  const member = cleanName(url.searchParams.get('member'));
  const gen = Number(url.searchParams.get('gen'));
  const usage = (kind: Parameters<typeof ctx.demo.recordUsage>[2], data: Record<string, unknown> = {}) =>
    ctx.demo.recordUsage(who.key.id, null, kind, { crm: ws.id, ...data }, who.visitor).catch(() => {});

  // An open counts once per browser and person each half hour. A page opened
  // before its person said who they are counts again when they do, so the
  // team's list of who has looked has their name.
  const opened = (again: boolean) => {
    const tag = `${ws.id}:${browser ?? 'none'}:${member ?? ''}`;
    const last = lastOpened.get(tag);
    if (last !== undefined && (!again || Date.now() - last <= 30 * 60_000)) return;
    if (lastOpened.size > 5000) lastOpened.clear();
    lastOpened.set(tag, Date.now());
    void usage('crm_opened', { member, browser });
  };

  // ── Opening it ────────────────────────────────────────────────────────
  if (p === '/workspace' && req.method === 'GET') {
    seen(ws.id, browser, member);
    opened(true);
    return json(res, 200, { ...(await state(ctx, who, ws)), here: hereNow(ws.id, browser) }), true;
  }

  // ── Keeping a team's pages in step ────────────────────────────────────
  if (p === '/changes' && req.method === 'GET') {
    seen(ws.id, browser, member);
    if (member) opened(false);
    if (gen !== ws.generation) return json(res, 200, { reload: true, generation: ws.generation }), true;
    const since = Math.max(0, Number(url.searchParams.get('since')) || 0);
    const { changes, seq } = await crm.changesSince(ws.id, since, 5000);
    return json(res, 200, { generation: ws.generation, seq, changes, setup: ws.setup, here: hereNow(ws.id, browser) }), true;
  }
  if (p === '/changes' && req.method === 'PUT') {
    const b = await readJson(req, 3_000_000);
    const list = validChanges(b.changes);
    if (!list.length) return json(res, 200, { seq: 0 }), true;
    if ((await crm.countChanges(ws.id)) + list.length > MAX_CHANGES) {
      throw new HttpError(409, 'This demo holds as many changes as it can. Reset the data in Settings to carry on.');
    }
    const by = cleanName(b.by);
    try {
      const seq = await crm.putChanges(ws.id, Number(b.gen), list, by);
      countChanges(ctx, who, ws, list, by);
      return json(res, 200, { seq }), true;
    } catch (err) {
      if (err instanceof StaleGeneration) return json(res, 409, { error: 'Someone on your team reset the data. Loading it afresh.', code: 'reload' }), true;
      throw err;
    }
  }

  // ── Replacing everyone's data: reset, new data, the set-up wizard ─────
  if (p === '/reset' && req.method === 'POST') {
    const b = await readJson(req, 10_000);
    if (Number(b.gen) !== ws.generation) return json(res, 409, { error: 'Someone on your team changed the data a moment ago. Loading it afresh.', code: 'reload' }), true;
    const kept = (await crm.changesSince(ws.id, 0)).changes.find((c) => c.k === 'config')?.v as CrmConfig | undefined;
    const settings = kept ? validConfig(kept, ws) : ws.seed_config;
    const next = await crm.replaceData(ws.id, {
      seed: b.fresh ? randomInt(2 ** 31) : ws.seed, anchor: day(new Date()), seedConfig: settings ?? null, keepConfig: kept ? settings : null, by: cleanName(b.by),
    });
    void usage('crm_reset', { fresh: Boolean(b.fresh) });
    return json(res, 200, await state(ctx, who, next)), true;
  }
  if (p === '/setup' && req.method === 'POST') {
    const b = await readJson(req, 1_000_000);
    if (b.skip) {
      await crm.setSetup(ws.id, 'skipped');
      return json(res, 200, await state(ctx, who, { ...ws, setup: 'skipped' })), true;
    }
    const config = validConfig(b.config, ws);
    const next = await crm.replaceData(ws.id, { seed: ws.seed, anchor: day(new Date()), seedConfig: config, keepConfig: config, by: cleanName(b.by), setup: 'done' });
    void usage('crm_setup', { preset: config.preset, niche: config.niche ?? null, by: cleanName(b.by) });
    return json(res, 200, await state(ctx, who, next)), true;
  }

  // ── Building it from their website ────────────────────────────────────
  if (p === '/scout' && req.method === 'GET') return json(res, 200, { scan: scanView(ws.scan) }), true;
  if (p === '/scout' && req.method === 'POST') {
    const { url: site } = await readJson(req, 10_000);
    if (typeof site !== 'string' || !site.trim()) throw new HttpError(400, 'Which website?');
    if (ws.scan?.status === 'running' && Date.now() - Date.parse(ws.scan.at) < 3 * 60_000) return json(res, 200, { scan: scanView(ws.scan) }), true;
    const n = await ctx.demo.countUsage(who.key.id, ['crm_scouted'], 24, who.visitor);
    if (n >= who.key.limits.scans_per_day) throw new HttpError(429, `That's the ${who.key.limits.scans_per_day} website reads this code has for today. Set the CRM up by hand, or try tomorrow.`);
    if (scansRunning >= SCANS_AT_ONCE) throw new HttpError(503, 'We are reading other websites just now. Try again in a minute.');
    const clean = site.trim().slice(0, 200);
    await startCrmScan(ctx, ws.id, clean);
    void usage('crm_scouted', { site: clean });
    return json(res, 200, { scan: scanView((await crm.getWorkspace(ws.id))?.scan ?? null) }), true;
  }
  if (p === '/scout/apply' && req.method === 'POST') {
    const b = await readJson(req, 10_000);
    if (Number(b.gen) !== ws.generation) return json(res, 409, { error: 'Someone on your team changed the data a moment ago. Loading it afresh.', code: 'reload' }), true;
    const profile = ws.scan?.status === 'done' ? ws.scan.profile : null;
    if (!profile) throw new HttpError(409, 'That website read has not finished.');
    const next = await useProfile(ctx, ws, profile, who.key.person_name, cleanName(b.by));
    return json(res, 200, await state(ctx, who, next)), true;
  }
  if (p === '/scout' && req.method === 'DELETE') {
    if (ws.scan?.status !== 'running') await crm.setScan(ws.id, null);
    return json(res, 200, { scan: null }), true;
  }

  // ── The AI ────────────────────────────────────────────────────────────
  if (p === '/ai' && req.method === 'POST') {
    if (!ctx.config.keys.text) return json(res, 503, { error: 'The AI is not switched on for this demo.', code: 'unavailable' }), true;
    const b = await readJson(req, 600_000);
    if (!Array.isArray(b.turns) || !b.turns.length) throw new HttpError(400, 'Nothing to ask.');
    if ((await ctx.demo.countUsage(who.key.id, ['crm_ai'], 24, who.visitor)) >= who.key.limits.ai_per_day) {
      return json(res, 429, { error: "That's all the AI this demo has for today. Everything else still works, with rules and templates instead.", code: 'daily_limit' }), true;
    }
    const now = Date.now();
    while (minute.length && now - minute[0] > 60_000) minute.shift();
    if (minute.length >= AI_PER_MINUTE) return json(res, 429, { error: 'The AI is busy for a moment. Try again in a minute.', code: 'busy' }), true;
    minute.push(now);
    void usage('crm_ai', { tools: Array.isArray(b.tools) && b.tools.length > 0, json: Boolean(b.json) });
    try {
      return json(res, 200, await askGemini(ctx, b)), true;
    } catch (err) {
      const status = err instanceof GeminiHttpError ? err.status : 0;
      console.warn(`crm ai: ${(err as Error).message.slice(0, 200)}`);
      if (status === 429) return json(res, 429, { error: 'The AI is busy for a moment. Try again in a minute.', code: 'busy' }), true;
      return json(res, 502, { error: 'The AI could not answer just now. Try again in a moment.', code: 'failed' }), true;
    }
  }

  throw new HttpError(404, 'Not found.');
}

/** For the team portal and a lead in n.abl's own CRM: how a key's CRM has been used. */
export const crmSummary = (ctx: Ctx, keyId: string) => crmOf(ctx).summary(keyId);
export const crmActivity = (ctx: Ctx, keyId: string) => crmOf(ctx).activity(keyId);
/** The sweeper's CRM half: same rules as the receptionist's demos. */
export const sweepCrm = (ctx: Pick<Ctx, 'demo'>, retentionDays: number) => new CrmRepo(ctx.demo.db).deleteDue(retentionDays);
