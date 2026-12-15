// The CRM on n.abl's demo service (nabl.agency/demo/crm/), beside the
// claude.ai artifact it started as. The code opens a session shared with
// the receptionist demo; the server keeps every change the prospect's team
// makes, so everyone with the code sees the same CRM, and answers the AI
// through Gemini. This file is the page's side of that: the API, which
// browser this is, and who on the team is using it.

/** Served by the demo service rather than inside claude.ai. */
export const HOSTED = typeof location !== 'undefined' && /^\/demo\/crm(\/|$)/.test(location.pathname);

const API = '/demo/api';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly go: string | null;
  constructor(status: number, message: string, code: string | null = null, go: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.go = go;
  }
}

/** Called when the session has gone (an expired or switched-off code): the page goes back to the door. */
let onSignedOut: (() => void) | null = null;
export const whenSignedOut = (fn: (() => void) | null) => (onSignedOut = fn);

export async function api<T>(path: string, opts: { method?: string; body?: unknown; signal?: AbortSignal; keepalive?: boolean } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method: opts.method ?? 'GET',
      headers: opts.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      credentials: 'same-origin',
      signal: opts.signal,
      keepalive: opts.keepalive,
      cache: 'no-store',
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'You seem to be offline. Changes are kept on this page and saved when you are back.', 'offline');
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const e = new ApiError(res.status, String(data.error ?? 'Something went wrong. Try again in a moment.'), typeof data.code === 'string' ? data.code : null, typeof data.go === 'string' ? data.go : null);
    if (res.status === 401 && path !== '/session') onSignedOut?.();
    throw e;
  }
  return data as T;
}

// ── This browser, and who on the team is using it ─────────────────────────

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* no storage: kept for this visit */
  }
}

let browser = stored('nabl-crm2-browser');
/** A random id for this browser, so the team's "here now" counts it once. */
export function browserId(): string {
  if (!browser || !/^[A-Za-z0-9_-]{8,40}$/.test(browser)) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    browser = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    store('nabl-crm2-browser', browser);
  }
  return browser;
}

export interface Picked {
  id: string;
  name: string;
}

/** The team member this browser is, in one CRM: their id in its team, and their name for the rest of the team to see. */
export function pickedMember(workspace: string): Picked | null {
  try {
    const v = JSON.parse(stored(`nabl-crm2-me:${workspace}`) ?? 'null') as Partial<Picked> | null;
    return v && typeof v.id === 'string' && typeof v.name === 'string' ? { id: v.id, name: v.name } : null;
  } catch {
    return null;
  }
}
export const pickMember = (workspace: string, m: Picked | null) => store(`nabl-crm2-me:${workspace}`, m ? JSON.stringify(m) : null);

/** The CRM this browser last opened, so the first request can already say who is asking. Its id, never the code. */
export const lastWorkspace = () => stored('nabl-crm2-last');
export const rememberWorkspace = (id: string | null) => store('nabl-crm2-last', id);

// ── What the server sends ─────────────────────────────────────────────────

export interface ServerChange {
  k: string;
  v: unknown | null;
  t: number;
  by: string | null;
  seq: number;
}

export interface ScanView {
  url: string;
  status: 'running' | 'done' | 'failed';
  stage: string | null;
  error: string | null;
  at: string;
  found: {
    name: string; site: string | null; logo: string | null; accent: string | null; primary: string | null; tagline: string | null;
    kind: string; products: number; priced: number; policies: number; faqs: number; notes: string[];
  } | null;
}

export interface ServerState {
  workspace: {
    id: string;
    generation: number;
    setup: 'todo' | 'done' | 'skipped';
    file: import('../../src/shared/types.ts').WorkspaceFile;
    meta: { anchor: string; seed: number; seed_config: import('../../src/shared/types.ts').CrmConfig | null };
    scan: ScanView | null;
  };
  changes: ServerChange[];
  seq: number;
  ai: boolean;
  products: string[];
  here?: { member: string | null }[];
}

// ── The AI, through the server ────────────────────────────────────────────
// The same shape as claude.ai's `sample` (platform.ts), so ai.ts is
// unchanged: a prompt or messages in, text out, with the CRM's own tools run
// here on the page between the model's turns.

type Turn = { role: 'user' | 'model' | 'tool'; text?: string; parts?: unknown[]; results?: { name: string; response: unknown }[] };
interface Tool { name: string; description?: string; inputSchema?: unknown; execute: (args: never) => unknown }
interface SampleOpts { tools?: Tool[]; onText?: (x: { text: string }) => void; signal?: AbortSignal; modelTier?: string; cache?: boolean }

/** Errors as claude.ai's sample gives them, so ai.ts falls back the same way; the words are the server's. */
function aiError(e: unknown): unknown {
  if (!(e instanceof ApiError)) return e;
  if (e.code === 'daily_limit') return { code: 'rate_limited', reason: 'usage_limit', message: e.message, hosted: true };
  if (e.code === 'busy') return { code: 'rate_limited', message: e.message, hosted: true };
  if (e.code === 'unavailable') return { code: 'sampling_disabled', message: e.message, hosted: true };
  return { code: e.code ?? 'failed', message: e.message, hosted: true };
}

async function ask(body: Record<string, unknown>, signal?: AbortSignal) {
  try {
    return await api<{ text: string; calls: { name: string; args: unknown }[]; parts: unknown[] }>('/crm/ai', { method: 'POST', body, signal });
  } catch (e) {
    throw aiError(e);
  }
}

/** Neighbouring user turns become one: the model takes turns in order. */
function turnsOf(input: string | { role: string; content: string }[]): Turn[] {
  const list = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
  const out: Turn[] = [];
  for (const m of list) {
    const role = m.role === 'assistant' ? 'model' : 'user';
    const last = out[out.length - 1];
    if (last && last.role === role && role === 'user') last.text = `${last.text}\n\n${m.content}`;
    else out.push({ role, text: m.content });
  }
  return out;
}

const MAX_ROUNDS = 8;

export function hostedSample() {
  const sample = async (input: string | { role: string; content: string }[], opts: SampleOpts = {}) => {
    const turns = turnsOf(input);
    const tools = opts.tools?.map((t) => ({ name: t.name, description: t.description ?? '', parameters: t.inputSchema ?? { type: 'object', properties: {} } }));
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const r = await ask({ turns, tools }, opts.signal);
      if (!r.calls?.length || !opts.tools?.length) {
        opts.onText?.({ text: r.text });
        return { text: r.text };
      }
      turns.push({ role: 'model', parts: r.parts });
      const results: { name: string; response: unknown }[] = [];
      for (const c of r.calls) {
        const tool = opts.tools.find((t) => t.name === c.name);
        let response: unknown;
        try {
          response = tool ? await tool.execute(c.args as never) : { error: `There is no tool called ${c.name}.` };
        } catch (err) {
          response = { error: (err as Error).message || 'That did not work.' };
        }
        // What a tool found goes back as JSON, kept to a size the model reads in one go.
        const text = JSON.stringify(response ?? null);
        results.push({ name: c.name, response: text.length > 40_000 ? { truncated: text.slice(0, 40_000) } : response ?? null });
      }
      turns.push({ role: 'tool', results });
    }
    const r = await ask({ turns: [...turns, { role: 'user', text: 'Answer now, from what you have found so far.' }] }, opts.signal);
    opts.onText?.({ text: r.text });
    return { text: r.text };
  };
  sample.json = async (prompt: string, _opts: SampleOpts = {}) => {
    const r = await ask({ turns: [{ role: 'user', text: prompt }], json: true });
    try {
      return JSON.parse(r.text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    } catch {
      throw { code: 'invalid_json', message: 'The AI did not give a usable answer. Try again.', hosted: true };
    }
  };
  return sample;
}
