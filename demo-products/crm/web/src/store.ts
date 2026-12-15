// The workspace in the browser. The base data is made from the workspace's
// seed (shared/seed.ts), never stored; what the visitor changes is kept as
// overrides, one per record, in this browser and, inside a claude.ai
// artifact, in their own private db path as well. On n.abl's demo service
// (hosted.ts) the overrides live on the server instead, shared by everyone
// with the code: each change is sent within a moment, and every few seconds
// the page asks for the team's newer ones. Reset throws the overrides away.
// Every change can be undone. The agents (shared/agents.ts) run again after
// every change, and those set to act on their own apply their low-risk
// changes straight away (BUILD-PLAN D9).

import { useSyncExternalStore } from 'react';
import { seedData } from '../../src/shared/seed.ts';
import { runAgents, type Ctx } from '../../src/shared/agents.ts';
import { firstOpen } from '../../src/shared/objects.ts';
import { defaultConfig, normaliseConfig } from '../../src/shared/presets.ts';
import { day } from '../../src/shared/random.ts';
import { KINDS } from '../../src/shared/types.ts';
import type { Activity, Approval, Company, Contact, CrmConfig, Data, Deal, Kind, Task, WorkspaceFile } from '../../src/shared/types.ts';
import { getDb } from './platform.ts';
import { ApiError, api, browserId, type ServerChange, type ServerState } from './hosted.ts';

interface Override {
  t: number;
  /** null: deleted. */
  v: unknown | null;
}

interface Saved {
  v: 2;
  anchor: string;
  seed: number;
  /** The settings the data was made from, when a reset made it from changed settings. */
  seed_config?: CrmConfig;
  overrides: Record<string, Override>;
}

export interface Snapshot {
  ws: WorkspaceFile;
  config: CrmConfig;
  data: Data;
  /** Approvals saved plus those the agents propose now. */
  approvals: Approval[];
  today: string;
  version: number;
  synced: 'local' | 'account' | 'memory' | 'team';
  /** On the demo service: whether the team has been through the set-up, and how saving is going. Null in an artifact. */
  team: TeamState | null;
}

export type Setup = 'todo' | 'done' | 'skipped';

export interface TeamState {
  setup: Setup;
  /** Goes up each time the team's data is made again (set-up, reset, a website read). */
  generation: number;
  status: 'saved' | 'saving' | 'offline';
  /** Who else has it open now, by the names they picked. */
  here: string[];
}

/** A change that puts a record back as the data first had it (the server keeps one row per record, so this is a row too). */
const AS_MADE = { __as_made: 1 } as const;
const asMade = (v: unknown) => Boolean(v && typeof v === 'object' && (v as Record<string, unknown>).__as_made === 1);

/** Which team member this browser is, by id and name: the CRM's "you", and who made each change. */
export interface Who {
  id: string | null;
  name: string | null;
}

/** On the demo service: the team's state as the server has it, who this page is, and how to change that. */
export interface Hosted {
  state: ServerState;
  who: () => Who;
  pick: (m: { id: string; name: string }) => void;
}

interface Remote {
  generation: number;
  seq: number;
  setup: Setup;
  status: TeamState['status'];
  here: string[];
  member: () => Who;
  pick: Hosted['pick'];
}

export interface Toast {
  id: number;
  text: string;
  undo: boolean;
}

const storageKey = (id: string) => `nabl-crm2:${id}`;
const docId = (key: string) => key.replace(/[^A-Za-z0-9_-]/g, '~');

function readLocal(id: string): Saved | null {
  try {
    const raw = localStorage.getItem(storageKey(id));
    const s = raw ? (JSON.parse(raw) as Saved) : null;
    return s && s.v === 2 && typeof s.anchor === 'string' ? s : null;
  } catch {
    return null;
  }
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export class Store {
  ws: WorkspaceFile;
  private saved: Saved;
  private base: Data;
  private snap!: Snapshot;
  private listeners = new Set<() => void>();
  private undoStack: { key: string; prev: Override | undefined }[] = [];
  private db: { db: any; uid: string } | null = null;
  private synced: Snapshot['synced'] = 'memory';
  toasts: Toast[] = [];
  private toastListeners = new Set<() => void>();
  /** Set by actions.ts: applies what agents set to act on their own propose. */
  onAuto: ((list: Approval[]) => void) | null = null;
  private tried = new Set<string>();
  private fallback: CrmConfig;
  private remote: Remote | null = null;
  /** Hosted: changes not yet sent, and those on their way. */
  private queue = new Map<string, Override | undefined>();
  private sending = new Map<string, Override | undefined>();

  constructor(ws: WorkspaceFile, server?: Hosted) {
    this.ws = ws;
    this.fallback = fallbackOf(ws);
    if (server) {
      this.remote = { generation: 0, seq: 0, setup: 'todo', status: 'saved', here: [], member: server.who, pick: server.pick };
      this.synced = 'team';
      this.saved = { v: 2, anchor: day(new Date()), seed: ws.seed, overrides: {} };
      this.base = [] as unknown as Data;
      this.load(server.state, false);
      this.startSync();
      return;
    }
    const local = readLocal(ws.id);
    this.saved = local ?? { v: 2, anchor: day(new Date()), seed: ws.seed, overrides: {} };
    if (local) this.synced = 'local';
    this.base = this.seed(this.saved.seed_config, this.saved.seed, this.saved.anchor);
    this.persistLocal();
    this.build();
    void this.connect();
  }

  /** Hosted: the team's data as the server holds it, made afresh (at open, and when someone replaced it). */
  private load(state: ServerState, local: boolean) {
    const w = state.workspace;
    this.ws = w.file;
    this.fallback = fallbackOf(w.file);
    const overrides: Record<string, Override> = {};
    for (const c of state.changes) if (!asMade(c.v)) overrides[c.k] = { t: c.t, v: c.v };
    this.saved = { v: 2, anchor: w.meta.anchor, seed: w.meta.seed, seed_config: w.meta.seed_config ?? undefined, overrides };
    this.remote!.generation = w.generation;
    this.remote!.seq = state.seq;
    this.remote!.setup = w.setup;
    if (state.here) this.remote!.here = names(state.here);
    this.queue.clear();
    this.undoStack = [];
    this.tried.clear();
    this.base = this.seed(this.saved.seed_config, this.saved.seed, this.saved.anchor);
    this.build(local);
  }

  private seed(config: CrmConfig | undefined, seed: number, anchor: string): Data {
    return seedData(config ? normaliseConfig(config, this.fallback) : this.fallback, { seed, today: anchor, profile: this.ws.profile });
  }

  // ── Reading ────────────────────────────────────────────────────────────

  /** `local`: after a change made here. Agents act on their own only then, so two open pages never both act on the same thing. */
  private build(local = true) {
    const ov = this.saved.overrides;
    let config = ov.config?.v ? normaliseConfig(ov.config.v as CrmConfig, this.fallback) : this.fallback;
    // Hosted: "you" is whichever team member this browser picked.
    const mine = this.remote?.member().id;
    if (mine && config.team.some((m) => m.id === mine)) config = { ...config, me: mine };
    const data = {} as Data;
    for (const kind of KINDS) {
      const list = new Map<string, unknown>();
      for (const r of this.base[kind] as { id: string }[]) list.set(r.id, r);
      for (const [key, o] of Object.entries(ov)) {
        if (!key.startsWith(`${kind}:`)) continue;
        const id = key.slice(kind.length + 1);
        if (o.v === null) list.delete(id);
        else list.set(id, o.v);
      }
      (data as unknown as Record<string, unknown[]>)[kind] = [...list.values()];
    }
    data.activities.sort((a, b) => a.at.localeCompare(b.at));
    // A deal whose pipeline or stage was removed in Settings shows in the first open stage of what is left.
    data.deals = data.deals.map((d) => {
      const pipe = config.pipelines.find((p) => p.id === d.pipeline) ?? config.pipelines[0];
      if (pipe.id === d.pipeline && pipe.stages.some((s) => s.id === d.stage)) return d;
      return { ...d, pipeline: pipe.id, stage: firstOpen(config, pipe.id)?.id ?? d.stage };
    });
    const stages = new Set(config.ticket_stages.map((s) => s.id));
    data.tickets = data.tickets.map((t) => (stages.has(t.stage) ? t : { ...t, stage: config.ticket_stages[0].id }));
    const today = day(new Date());
    const ctx: Ctx = { data, config, today, profile: this.ws.profile };
    const approvals = [...data.approvals, ...runAgents(ctx)].sort((a, b) => b.created.localeCompare(a.created));
    this.snap = { ws: this.ws, config, data, approvals, today, version: (this.snap?.version ?? 0) + 1, synced: this.synced, team: this.teamState() };
    // Agents set to act on their own: their low-risk proposals apply once, after this render.
    const auto = approvals.filter((a) => a.status === 'pending' && a.risk === 'low' && !this.tried.has(a.id) && (config.agents as unknown as Record<string, { on: boolean; mode: string }>)[a.agent]?.mode === 'auto');
    if (auto.length && this.onAuto && (local || !this.remote)) {
      for (const a of auto) this.tried.add(a.id);
      queueMicrotask(() => this.onAuto?.(auto));
    }
  }

  get = () => this.snap;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  private emit(local = true) {
    this.build(local);
    for (const fn of this.listeners) fn();
  }

  private teamState(): TeamState | null {
    const r = this.remote;
    return r ? { setup: r.setup, generation: r.generation, status: r.status, here: r.here } : null;
  }

  /** Only the team line changed (saving, who is here): a new snapshot without making the data again. */
  private emitTeam() {
    this.snap = { ...this.snap, team: this.teamState() };
    for (const fn of this.listeners) fn();
  }

  ctx(): Ctx {
    return { data: this.snap.data, config: this.snap.config, today: this.snap.today, profile: this.ws.profile };
  }

  // ── Changing ───────────────────────────────────────────────────────────

  private write(key: string, v: unknown | null, undoable = true) {
    if (undoable) this.undoStack.push({ key, prev: this.saved.overrides[key] });
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.saved.overrides[key] = { t: Date.now(), v };
    this.persistLocal();
    void this.persistRemote(key);
    this.send(key);
  }

  private depth = 0;

  /** Several writes as one undo step, one render and one toast. Nested batches join the outer one. */
  /** Many writes as one undo step. A toast given as a function is read after they run, so it can say what happened. */
  batch(fn: () => void, toast?: string | (() => string | undefined)) {
    if (this.depth > 0) {
      fn();
      return;
    }
    const mark = this.undoStack.length;
    this.depth++;
    try {
      fn();
    } finally {
      this.depth--;
    }
    const steps = this.undoStack.splice(mark);
    if (steps.length) this.undoStack.push({ key: '__batch__', prev: { t: 0, v: steps } });
    this.emit();
    const text = typeof toast === 'function' ? toast() : toast;
    if (text) this.toast(text, steps.length > 0);
  }

  private done(toast?: string) {
    if (this.depth > 0) return;
    this.emit();
    if (toast) this.toast(toast, true);
  }

  put<K extends Kind>(kind: K, record: Data[K][number], toast?: string) {
    this.write(`${kind}:${(record as { id: string }).id}`, record);
    this.done(toast);
  }

  /** Inside batch(): a write without re-rendering. */
  stage<K extends Kind>(kind: K, record: Data[K][number]) {
    this.write(`${kind}:${(record as { id: string }).id}`, record);
  }

  remove(kind: Kind, id: string, toast?: string) {
    this.write(`${kind}:${id}`, null);
    this.done(toast);
  }

  setConfig(config: CrmConfig, toast?: string) {
    if (this.remote && config.me !== this.snap.config.me) {
      // On the demo service "you" belongs to the page, not to the team's settings.
      const m = config.team.find((x) => x.id === config.me);
      if (m) this.remote.pick({ id: m.id, name: m.name });
      if (same({ ...config, me: '' }, { ...this.snap.config, me: '' })) {
        this.emit(false);
        if (toast) this.toast(toast, false);
        return;
      }
    }
    this.write('config', config);
    this.done(toast);
  }

  /** Who this page is changed (hosted.ts): the CRM's "you" follows. */
  refresh() {
    this.emit(false);
  }

  undo() {
    const step = this.undoStack.pop();
    if (!step) return;
    const restore = (s: { key: string; prev: Override | undefined }): void => {
      if (s.key === '__batch__') {
        for (const x of [...(s.prev!.v as { key: string; prev: Override | undefined }[])].reverse()) restore(x);
        return;
      }
      if (s.prev === undefined) delete this.saved.overrides[s.key];
      else this.saved.overrides[s.key] = s.prev;
      void this.persistRemote(s.key);
      this.send(s.key);
    };
    restore(step);
    this.persistLocal();
    this.emit();
    this.toast('Undone', false);
  }

  /**
   * Back to the data as first seeded, from today; a new seed makes different
   * companies. Settings are kept, and the new data is made from them, so
   * edited products and stages show up across it.
   */
  async reset(fresh: boolean) {
    if (this.remote) {
      // The whole team's data: the server replaces it, and every open page loads it afresh.
      await this.flush();
      const state = await api<ServerState>('/crm/reset', { method: 'POST', body: { gen: this.remote.generation, fresh, by: this.remote.member().name } }).catch((e: ApiError) => {
        if (e.code === 'reload') return null;
        throw e;
      });
      if (state) this.applyState(state, true);
      else await this.reload();
      this.toast(fresh ? 'New demo data loaded for your team' : 'Demo data reset for your team', false);
      return;
    }
    const config = this.saved.overrides.config;
    const keys = Object.keys(this.saved.overrides).filter((k) => k !== 'config');
    const seedConfig = (config?.v as CrmConfig | undefined) ?? undefined;
    this.saved = { v: 2, anchor: day(new Date()), seed: fresh ? (Math.random() * 2 ** 31) >>> 0 : this.ws.seed, seed_config: seedConfig, overrides: config ? { config } : {} };
    this.undoStack = [];
    this.tried.clear();
    this.base = this.seed(seedConfig, this.saved.seed, this.saved.anchor);
    this.persistLocal();
    this.emit();
    this.toast(fresh ? 'New demo data loaded' : 'Demo data reset', false);
    if (this.db) {
      for (const k of keys) await this.dbDoc(k)?.delete().catch(() => {});
      await this.dbDoc('__meta')?.set({ k: '__meta', t: Date.now(), j: JSON.stringify(this.meta()) }).catch(() => {});
    }
  }

  // ── Toasts ─────────────────────────────────────────────────────────────

  toast(text: string, undo: boolean) {
    const t = { id: Date.now() + Math.random(), text, undo };
    this.toasts = [...this.toasts.slice(-2), t];
    for (const fn of this.toastListeners) fn();
    setTimeout(() => {
      this.toasts = this.toasts.filter((x) => x.id !== t.id);
      for (const fn of this.toastListeners) fn();
    }, 6000);
  }
  subscribeToasts = (fn: () => void) => {
    this.toastListeners.add(fn);
    return () => this.toastListeners.delete(fn);
  };
  getToasts = () => this.toasts;

  // ── Keeping it ─────────────────────────────────────────────────────────

  private persistLocal() {
    if (this.remote) return;
    try {
      localStorage.setItem(storageKey(this.ws.id), JSON.stringify(this.saved));
      if (this.synced === 'memory') this.synced = 'local';
    } catch {
      /* private mode or no storage: the demo still works for this visit */
    }
  }

  private meta() {
    return { anchor: this.saved.anchor, seed: this.saved.seed, seed_config: this.saved.seed_config };
  }

  private dbDoc(key: string) {
    if (!this.db) return null;
    return this.db.db.doc(`data/users/${this.db.uid}/crm2/${this.ws.id}/${docId(key)}`);
  }

  private writing = new Map<string, Promise<void>>();

  /** One write at a time per document, each sending whatever is newest when its turn comes. */
  private persistRemote(key: string): Promise<void> {
    if (!this.db || this.remote) return Promise.resolve();
    const next = (this.writing.get(key) ?? Promise.resolve()).then(async () => {
      const o = this.saved.overrides[key];
      try {
        if (!o) await this.dbDoc(key)!.delete();
        else await this.dbDoc(key)!.set({ k: key, t: o.t, j: JSON.stringify(o.v) });
      } catch {
        /* kept locally; the next change tries again */
      }
    });
    this.writing.set(key, next);
    void next.then(() => this.writing.get(key) === next && this.writing.delete(key));
    return next;
  }

  /** Inside claude.ai: the visitor's own saved changes, merged with this browser's, newest wins. */
  private async connect() {
    const conn = await getDb();
    if (!conn) return;
    this.db = conn;
    try {
      const col = conn.db.collection(`data/users/${conn.uid}/crm2/${this.ws.id}`);
      const snap = await Promise.race([col.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]) as { docs: any[]; metadata?: { fromCache?: boolean } };
      // A cached answer may be older than what another device saved: sync only against the real thing.
      if (snap.metadata?.fromCache) return;
      let meta: { anchor: string; seed: number; seed_config?: CrmConfig; t?: number } | null = null;
      const remote: Record<string, Override> = {};
      for (const d of snap.docs) {
        const v = d.data?.() ?? {};
        if (v.k === '__meta' || d.id === '__meta') {
          try { meta = { ...JSON.parse(v.j), t: v.t }; } catch { /* ignore */ }
          continue;
        }
        if (typeof v.k === 'string' && typeof v.t === 'number') {
          try { remote[v.k] = { t: v.t, v: JSON.parse(v.j) }; } catch { /* ignore */ }
        }
      }
      const hadRemote = Boolean(meta) || Object.keys(remote).length > 0;
      if (meta && (meta.anchor !== this.saved.anchor || meta.seed !== this.saved.seed)) {
        // Another device set this demo up first: its data is the one to keep.
        this.saved = { v: 2, anchor: meta.anchor, seed: meta.seed, seed_config: meta.seed_config, overrides: remote };
        this.base = this.seed(meta.seed_config, meta.seed, meta.anchor);
      } else {
        for (const [k, o] of Object.entries(remote)) if (!this.saved.overrides[k] || this.saved.overrides[k].t < o.t) this.saved.overrides[k] = o;
      }
      this.synced = 'account';
      this.persistLocal();
      this.emit();
      if (!hadRemote) await this.dbDoc('__meta')!.set({ k: '__meta', t: Date.now(), j: JSON.stringify(this.meta()) });
      for (const k of Object.keys(this.saved.overrides)) if (!remote[k] || remote[k].t < this.saved.overrides[k].t) await this.persistRemote(k);
    } catch {
      /* no saved data reachable: carry on in this browser */
    }
  }

  // ── Hosted: the team's changes, through the demo service ───────────────

  private sync: { flush?: ReturnType<typeof setTimeout>; poll?: ReturnType<typeof setInterval>; retryMs: number; flushing: boolean; polling: boolean; off?: () => void } = { retryMs: 0, flushing: false, polling: false };

  /** Queues a change for the server; a burst of changes goes as one request. */
  private send(key: string) {
    if (!this.remote) return;
    this.queue.set(key, this.saved.overrides[key]);
    this.setStatus('saving');
    clearTimeout(this.sync.flush);
    this.sync.flush = setTimeout(() => void this.flush(), 250);
  }

  private outgoing(list: [string, Override | undefined][]) {
    const r = this.remote!;
    return { gen: r.generation, by: r.member().name, changes: list.map(([k, o]) => ({ k, v: o === undefined ? AS_MADE : o.v, t: o?.t ?? Date.now() })) };
  }

  /** Sends what is queued. Offline or the server busy: keeps it and tries again, less often each time. */
  async flush(): Promise<void> {
    if (!this.remote || this.sync.flushing || !this.queue.size) return;
    this.sync.flushing = true;
    const batch = [...this.queue.entries()].slice(0, BATCH);
    for (const [k, o] of batch) {
      this.sending.set(k, o);
      this.queue.delete(k);
    }
    let retry = false;
    let reload = false;
    try {
      await api('/crm/changes', { method: 'PUT', body: this.outgoing(batch) });
      this.sync.retryMs = 0;
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'reload') {
        // Someone replaced the team's data meanwhile, so these changes were to records that are gone.
        this.queue.clear();
        this.toast(err.message, false);
        reload = true;
      } else if (err.status === 0 || err.status === 429 || err.status >= 500) {
        for (const [k, o] of batch) if (!this.queue.has(k)) this.queue.set(k, o);
        retry = true;
      } else if (err.status !== 401) {
        // 401 shows the code screen (hosted.ts), so a message here would only repeat it.
        this.toast(err.message || 'Some changes could not be saved.', false);
      }
    } finally {
      for (const [k] of batch) this.sending.delete(k);
      this.sync.flushing = false;
    }
    if (reload) await this.reload().catch(() => {});
    if (retry) {
      this.setStatus('offline');
      this.sync.retryMs = Math.min(30_000, Math.max(1000, this.sync.retryMs * 2));
      clearTimeout(this.sync.flush);
      this.sync.flush = setTimeout(() => void this.flush(), this.sync.retryMs);
    } else if (this.queue.size) await this.flush();
    else this.setStatus('saved');
  }

  private who() {
    return `browser=${encodeURIComponent(browserId())}&member=${encodeURIComponent(this.remote?.member().name ?? '')}`;
  }

  /** The whole workspace again: someone replaced the team's data, or this page fell behind. */
  async reload() {
    if (!this.remote) return;
    this.applyState(await api<ServerState>(`/crm/workspace?${this.who()}`), false);
  }

  /** `local`: this page asked for it (set-up, reset), so its agents may act on the new data. */
  applyState(state: ServerState, local: boolean) {
    this.load(state, local);
    for (const fn of this.listeners) fn();
  }

  /** The set-up wizard's "Build it": these settings become the team's, and the data is made again from them. */
  async finishSetup(config: CrmConfig) {
    if (!this.remote) {
      this.setConfig(config);
      await this.reset(false);
      return;
    }
    await this.flush();
    // Whoever set it up is the person they were in the wizard, whose name they may just have typed.
    const m = config.team.find((x) => x.id === config.me);
    if (m) this.remote.pick({ id: m.id, name: m.name });
    this.applyState(await api<ServerState>('/crm/setup', { method: 'POST', body: { config, by: m?.name ?? this.remote.member().name } }), true);
  }

  async skipSetup() {
    if (!this.remote) return;
    this.applyState(await api<ServerState>('/crm/setup', { method: 'POST', body: { skip: true } }), true);
  }

  private startSync() {
    const poll = () => {
      if (document.visibilityState === 'visible') void this.poll();
    };
    // Hidden pages may be closed without warning, so what is queued goes now.
    const onVisibility = () => (document.visibilityState === 'visible' ? poll() : void this.flush());
    // The last moment: whatever is still queued, as much as a closing page may send.
    const onHide = () => {
      if (!this.remote || !this.queue.size) return;
      let list = [...this.queue.entries()];
      let body = this.outgoing(list);
      while (list.length > 1 && JSON.stringify(body).length > KEEPALIVE_BYTES) body = this.outgoing((list = list.slice(0, Math.ceil(list.length / 2))));
      void api('/crm/changes', { method: 'PUT', keepalive: true, body }).catch(() => {});
    };
    this.sync.poll = setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', poll);
    window.addEventListener('pagehide', onHide);
    this.sync.off = () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', poll);
      window.removeEventListener('pagehide', onHide);
    };
  }

  /** The page is done with this workspace (signed out, or another opened): stop asking the server. */
  close() {
    clearInterval(this.sync.poll);
    clearTimeout(this.sync.flush);
    this.sync.off?.();
  }

  /**
   * The team's changes newer than this page's. A record this page is still
   * sending its own change to keeps that change: the server has the two in
   * the order they arrived, and the next poll brings the winner.
   */
  private async poll() {
    const r = this.remote;
    if (!r || this.sync.polling) return;
    this.sync.polling = true;
    try {
      const res = await api<ChangesReply>(`/crm/changes?since=${r.seq}&gen=${r.generation}&${this.who()}`);
      if (res.reload) {
        const site = this.ws.profile.site;
        await this.reload();
        // A website read that finished after the page opened (one started when the code was issued) rebuilds it too.
        this.toast(this.ws.profile.site && this.ws.profile.site !== site
          ? `We have read ${this.ws.profile.site}, so the CRM is built around it now.`
          : 'Someone on your team replaced the demo data, so this page has the new data now.', false);
        return;
      }
      let changed = false;
      for (const c of res.changes) {
        if (this.queue.has(c.k) || this.sending.has(c.k)) continue;
        const cur = this.saved.overrides[c.k];
        if (asMade(c.v)) {
          if (cur) {
            delete this.saved.overrides[c.k];
            changed = true;
          }
        } else if (!cur || !same(cur.v, c.v)) {
          this.saved.overrides[c.k] = { t: c.t, v: c.v };
          changed = true;
        }
      }
      r.seq = Math.max(r.seq, res.seq);
      if (res.setup !== r.setup) {
        r.setup = res.setup;
        changed = true;
      }
      const here = names(res.here ?? []);
      const moved = here.join('\n') !== r.here.join('\n');
      r.here = here;
      if (r.status === 'offline' && !this.queue.size) {
        r.status = 'saved';
        changed = true;
      }
      if (changed) this.emit(false);
      else if (moved) this.emitTeam();
    } catch (e) {
      if ((e as ApiError).status === 0) this.setStatus('offline');
    } finally {
      this.sync.polling = false;
    }
  }

  private setStatus(status: TeamState['status']) {
    if (!this.remote || this.remote.status === status) return;
    this.remote.status = status;
    this.emitTeam();
  }
}

// ── Hosted helpers ────────────────────────────────────────────────────────

const names = (here: { member: string | null }[]) => [...new Set(here.map((h) => h.member || 'Someone'))].sort();

function fallbackOf(ws: WorkspaceFile): CrmConfig {
  return normaliseConfig(ws.config, defaultConfig(ws.config?.preset ?? ws.profile.industry, ws.config?.products ?? null, {}, ws.profile, ws.config?.niche ?? null));
}

/** Equal as data. The server keeps records as jsonb, which reorders keys, so a change coming back is compared this way. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  if (ka.length !== Object.keys(b as object).length) return false;
  return ka.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** How often an open page asks for the team's changes, and the most changes one request carries. */
const POLL_MS = 3000;
const BATCH = 400;
/** A request sent as the page closes may carry about this much. */
const KEEPALIVE_BYTES = 60_000;

interface ChangesReply {
  reload?: boolean;
  generation: number;
  seq: number;
  changes: ServerChange[];
  setup: Setup;
  here: { member: string | null }[];
}

// ── React ─────────────────────────────────────────────────────────────────

let current: Store | null = null;
export const setStore = (s: Store | null) => (current = s);
export const store = () => current!;

export function useSnap(): Snapshot {
  const s = current!;
  return useSyncExternalStore(s.subscribe, s.get);
}

export function useToasts(): Toast[] {
  const s = current!;
  return useSyncExternalStore(s.subscribeToasts, s.getToasts);
}

// ── Lookups ───────────────────────────────────────────────────────────────

export const byId = <T extends { id: string }>(list: T[], id: string | null | undefined): T | undefined => (id ? list.find((x) => x.id === id) : undefined);

export function personName(snap: Snapshot, by: string | null | undefined): string {
  if (!by) return 'Nobody';
  if (by.startsWith('agent:')) return `${by.slice(6)[0].toUpperCase()}${by.slice(7)} agent`;
  if (by.startsWith('workflow:')) return `Workflow: ${snap.data.workflows.find((w) => w.id === by.slice(9))?.name ?? 'removed'}`;
  return snap.config.team.find((m) => m.id === by)?.name ?? snap.data.contacts.find((c) => c.id === by)?.first ?? 'Someone';
}

export const member = (snap: Snapshot, id: string | null | undefined) => (id ? snap.config.team.find((m) => m.id === id) : undefined);

export type { Activity, Approval, Company, Contact, Deal, Task };
