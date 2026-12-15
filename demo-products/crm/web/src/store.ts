// The workspace in the browser. The base data is made from the workspace's
// seed (shared/seed.ts), never stored; what the visitor changes is kept as
// overrides, one per record, in this browser and, inside a claude.ai
// artifact, in their own private db path as well. Reset throws the overrides
// away. Every change can be undone. The agents (shared/agents.ts) run again
// after every change, and those set to act on their own apply their low-risk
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
  synced: 'local' | 'account' | 'memory';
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

  constructor(ws: WorkspaceFile) {
    this.ws = ws;
    this.fallback = normaliseConfig(ws.config, defaultConfig(ws.config?.preset ?? ws.profile.industry, ws.config?.products ?? null, {}, ws.profile, ws.config?.niche ?? null));
    const local = readLocal(ws.id);
    this.saved = local ?? { v: 2, anchor: day(new Date()), seed: ws.seed, overrides: {} };
    if (local) this.synced = 'local';
    this.base = this.seed(this.saved.seed_config, this.saved.seed, this.saved.anchor);
    this.persistLocal();
    this.build();
    void this.connect();
  }

  private seed(config: CrmConfig | undefined, seed: number, anchor: string): Data {
    return seedData(config ? normaliseConfig(config, this.fallback) : this.fallback, { seed, today: anchor, profile: this.ws.profile });
  }

  // ── Reading ────────────────────────────────────────────────────────────

  private build() {
    const ov = this.saved.overrides;
    const config = ov.config?.v ? normaliseConfig(ov.config.v as CrmConfig, this.fallback) : this.fallback;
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
    this.snap = { ws: this.ws, config, data, approvals, today, version: (this.snap?.version ?? 0) + 1, synced: this.synced };
    // Agents set to act on their own: their low-risk proposals apply once, after this render.
    const auto = approvals.filter((a) => a.status === 'pending' && a.risk === 'low' && !this.tried.has(a.id) && (config.agents as unknown as Record<string, { on: boolean; mode: string }>)[a.agent]?.mode === 'auto');
    if (auto.length && this.onAuto) {
      for (const a of auto) this.tried.add(a.id);
      queueMicrotask(() => this.onAuto?.(auto));
    }
  }

  get = () => this.snap;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  private emit() {
    this.build();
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
    this.write('config', config);
    this.done(toast);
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
    if (!this.db) return Promise.resolve();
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
