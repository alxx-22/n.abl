// Queries for the CRM demo (demo-products/crm): one CRM per key (per person
// on a shared key) and the changes its people make. The practice data itself
// is never stored; see voice_0015_crm.sql. Like repo.ts, nothing outside
// src/db writes SQL.

import type { Db } from './db.ts';
import type { BrandProfile, CrmConfig } from '../../../crm/src/shared/types.ts';

export type CrmSetup = 'todo' | 'done' | 'skipped';

export interface CrmScan {
  url: string;
  status: 'running' | 'done' | 'failed';
  stage?: string;
  error?: string;
  at: string;
  /** When done: what was read, waiting for "Use this". */
  profile?: BrandProfile;
}

export interface CrmWorkspace {
  id: string;
  key_id: string;
  owner_visitor: string | null;
  profile: BrandProfile;
  config: CrmConfig;
  seed: number;
  anchor: string;
  seed_config: CrmConfig | null;
  generation: number;
  setup: CrmSetup;
  scan: CrmScan | null;
  created_at: Date;
  updated_at: Date;
  expires_at: Date | null;
}

export interface CrmChange {
  k: string;
  v: unknown | null;
  t: number;
  by: string | null;
  seq: number;
}

/** What one browser sends: the record's key, its new value (null: deleted) and when it changed there. */
export interface CrmChangeIn {
  k: string;
  v: unknown | null;
  t: number;
}

const COLUMNS = 'id, key_id, owner_visitor, profile, config, seed, anchor, seed_config, generation, setup, scan, created_at, updated_at, expires_at';

function mapWorkspace(r: any): CrmWorkspace {
  return {
    id: r.id,
    key_id: r.key_id,
    owner_visitor: r.owner_visitor ?? null,
    profile: r.profile,
    config: r.config,
    seed: Number(r.seed),
    anchor: r.anchor,
    seed_config: r.seed_config ?? null,
    generation: Number(r.generation),
    setup: r.setup,
    scan: r.scan ?? null,
    created_at: new Date(r.created_at),
    updated_at: new Date(r.updated_at),
    expires_at: r.expires_at ? new Date(r.expires_at) : null,
  };
}

const mapChange = (r: any): CrmChange => ({ k: r.k, v: r.v ?? null, t: Number(r.t), by: r.by_name ?? null, seq: Number(r.seq) });

/** Thrown when a page saves to data the team has since replaced: it must load afresh. */
export class StaleGeneration extends Error {}

export class CrmRepo {
  readonly db: Db;
  constructor(db: Db) {
    this.db = db;
  }

  /** The key's CRM; on a shared key, the person's own (null visitor: the one made when the key was issued). */
  async workspaceFor(keyId: string, visitor: string | null): Promise<CrmWorkspace | null> {
    const rows = await this.db.query(
      `select ${COLUMNS} from public.voice_crm_workspaces where key_id = $1 and coalesce(owner_visitor, '') = coalesce($2::text, '')`,
      [keyId, visitor],
    );
    return rows[0] ? mapWorkspace(rows[0]) : null;
  }

  async getWorkspace(id: string): Promise<CrmWorkspace | null> {
    if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    const rows = await this.db.query(`select ${COLUMNS} from public.voice_crm_workspaces where id = $1`, [id]);
    return rows[0] ? mapWorkspace(rows[0]) : null;
  }

  /** Makes the key's CRM, or returns the one a second browser made a moment before. */
  async createWorkspace(w: {
    keyId: string; visitor: string | null; profile: BrandProfile; config: CrmConfig; seed: number; anchor: string;
    setup?: CrmSetup; scan?: CrmScan | null; expiresAt?: Date | null;
  }): Promise<CrmWorkspace> {
    await this.db.query(
      `insert into public.voice_crm_workspaces (key_id, owner_visitor, profile, config, seed, anchor, setup, scan, expires_at)
       values ($1, $2, $3::jsonb, $4::jsonb, $5, $6, $7, $8::jsonb, $9)
       on conflict (key_id, (coalesce(owner_visitor, ''))) do nothing`,
      [w.keyId, w.visitor, JSON.stringify(w.profile), JSON.stringify(w.config), w.seed, w.anchor, w.setup ?? 'todo',
        w.scan ? JSON.stringify(w.scan) : null, w.expiresAt ?? null],
    );
    return (await this.workspaceFor(w.keyId, w.visitor))!;
  }

  async setScan(id: string, scan: CrmScan | null): Promise<void> {
    await this.db.query('update public.voice_crm_workspaces set scan = $2::jsonb, updated_at = now() where id = $1', [id, scan ? JSON.stringify(scan) : null]);
  }

  async setSetup(id: string, setup: CrmSetup): Promise<void> {
    await this.db.query('update public.voice_crm_workspaces set setup = $2, updated_at = now() where id = $1', [id, setup]);
  }

  /**
   * Replaces the whole team's data at once: every change goes, the data is
   * made again from `seed` and `anchor` (and `seedConfig`, the settings it is
   * made from), and the settings themselves are kept as the one change left.
   * A new profile and base config come with a new website read.
   */
  async replaceData(id: string, r: {
    seed: number; anchor: string; seedConfig: CrmConfig | null; keepConfig: CrmConfig | null; by: string | null;
    setup?: CrmSetup; profile?: BrandProfile; config?: CrmConfig; scan?: CrmScan | null;
  }): Promise<CrmWorkspace> {
    return this.db.tx(async (q) => {
      await q.query('delete from public.voice_crm_changes where workspace_id = $1', [id]);
      if (r.keepConfig) {
        await q.query(
          `insert into public.voice_crm_changes (workspace_id, k, v, t, by_name) values ($1, 'config', $2::jsonb, $3, $4)`,
          [id, JSON.stringify(r.keepConfig), Date.now(), r.by],
        );
      }
      const rows = await q.query(
        `update public.voice_crm_workspaces set seed = $2, anchor = $3, seed_config = $4::jsonb, generation = generation + 1,
           setup = coalesce($5, setup), profile = coalesce($6::jsonb, profile), config = coalesce($7::jsonb, config),
           scan = case when $8::boolean then $9::jsonb else scan end, updated_at = now()
         where id = $1 returning ${COLUMNS}`,
        [id, r.seed, r.anchor, r.seedConfig ? JSON.stringify(r.seedConfig) : null, r.setup ?? null,
          r.profile ? JSON.stringify(r.profile) : null, r.config ? JSON.stringify(r.config) : null,
          r.scan !== undefined, r.scan ? JSON.stringify(r.scan) : null],
      );
      return mapWorkspace(rows[0]);
    });
  }

  // ── Changes ─────────────────────────────────────────────────────────────

  /** Changes newer than `since`, oldest first, and the newest seq of all. */
  async changesSince(id: string, since: number, limit = 20000): Promise<{ changes: CrmChange[]; seq: number }> {
    const rows = await this.db.query(
      'select k, v, t, by_name, seq from public.voice_crm_changes where workspace_id = $1 and seq > $2 order by seq limit $3',
      [id, since, limit],
    );
    const changes = rows.map(mapChange);
    return { changes, seq: changes.length ? changes[changes.length - 1].seq : since };
  }

  /** One record's change, if anyone has changed it. */
  async change(id: string, k: string): Promise<CrmChange | null> {
    const rows = await this.db.query('select k, v, t, by_name, seq from public.voice_crm_changes where workspace_id = $1 and k = $2', [id, k]);
    return rows[0] ? mapChange(rows[0]) : null;
  }

  async countChanges(id: string): Promise<number> {
    const rows = await this.db.query<{ n: number }>('select count(*)::int as n from public.voice_crm_changes where workspace_id = $1', [id]);
    return Number(rows[0]?.n ?? 0);
  }

  /**
   * Saves a page's changes, the last to arrive winning. Refused with
   * StaleGeneration when the team's data has been replaced since the page
   * loaded it, so an old page cannot write into new data.
   */
  async putChanges(id: string, generation: number, list: CrmChangeIn[], by: string | null): Promise<number> {
    return this.db.tx(async (q) => {
      // The row lock orders saves and replacements on one workspace.
      const ws = await q.query<{ generation: number }>('select generation from public.voice_crm_workspaces where id = $1 for update', [id]);
      if (!ws[0] || Number(ws[0].generation) !== generation) throw new StaleGeneration();
      let seq = 0;
      for (const c of list) {
        const rows = await q.query<{ seq: string }>(
          `insert into public.voice_crm_changes (workspace_id, k, v, t, by_name) values ($1, $2, $3::jsonb, $4, $5)
           on conflict (workspace_id, k) do update set v = excluded.v, t = excluded.t, by_name = excluded.by_name,
             seq = nextval('public.voice_crm_change_seq'), at = now()
           returning seq`,
          [id, c.k, c.v === null ? null : JSON.stringify(c.v), c.t, by],
        );
        seq = Math.max(seq, Number(rows[0].seq));
      }
      await q.query('update public.voice_crm_workspaces set updated_at = now() where id = $1', [id]);
      return seq;
    });
  }

  // ── Clean-up ────────────────────────────────────────────────────────────

  /**
   * Deletes CRMs on the receptionist's rules (sweeper.ts): a shared key's
   * person's CRM once its time is up, and any CRM whose key expired or was
   * switched off more than `retentionDays` ago. Returns how many went.
   */
  async deleteDue(retentionDays: number): Promise<number> {
    const rows = await this.db.query(
      `delete from public.voice_crm_workspaces w using public.voice_demo_keys k
       where k.id = w.key_id and (
         (w.expires_at is not null and w.expires_at <= now())
         or k.expires_at < now() - make_interval(days => $1::int)
         or (k.revoked_at is not null and k.revoked_at < now() - make_interval(days => $1::int)))
       returning w.id`,
      [retentionDays],
    );
    return rows.length;
  }

  // ── For the team ────────────────────────────────────────────────────────

  /** When a key was first and last opened, from how many browsers, by whom, and how often each thing was done. */
  async activity(keyId: string): Promise<{
    first_opened_at: string | null; last_opened_at: string | null; browsers: number; members: string[]; counts: Record<string, number>;
  }> {
    const [span] = await this.db.query<any>(
      `select min(at) as first_at, max(at) as last_at,
         count(distinct data->>'browser') filter (where kind = 'crm_opened')::int as browsers
       from public.voice_demo_usage where key_id = $1 and kind in ('opened', 'crm_opened')`,
      [keyId],
    );
    const members = await this.db.query<{ member: string }>(
      `select distinct data->>'member' as member from public.voice_demo_usage
       where key_id = $1 and kind = 'crm_opened' and coalesce(data->>'member', '') <> '' order by 1 limit 20`,
      [keyId],
    );
    const counts = await this.db.query<{ kind: string; n: number }>(
      'select kind, count(*)::int as n from public.voice_demo_usage where key_id = $1 group by kind',
      [keyId],
    );
    return {
      first_opened_at: span?.first_at ? new Date(span.first_at).toISOString() : null,
      last_opened_at: span?.last_at ? new Date(span.last_at).toISOString() : null,
      browsers: Number(span?.browsers ?? 0),
      members: members.map((m) => m.member),
      counts: Object.fromEntries(counts.map((c) => [c.kind, Number(c.n)])),
    };
  }

  /** How a key's CRM has been used, for the team portal and n.abl's own CRM. */
  async summary(keyId: string): Promise<{
    workspaces: number; name: string | null; industry: string | null; niche: string | null; setup: CrmSetup | null;
    changes: number; people: string[]; last_change_at: string | null;
  }> {
    const ws = await this.db.query<any>(
      `select w.id, w.profile->>'name' as name, coalesce(w.config->>'preset', w.profile->>'industry') as industry, w.config->>'niche' as niche, w.setup,
         (select count(*) from public.voice_crm_changes c where c.workspace_id = w.id)::int as changes,
         (select max(c.at) from public.voice_crm_changes c where c.workspace_id = w.id) as last_change_at
       from public.voice_crm_workspaces w where w.key_id = $1 order by w.created_at`,
      [keyId],
    );
    const people = await this.db.query<{ by_name: string }>(
      `select distinct c.by_name from public.voice_crm_changes c join public.voice_crm_workspaces w on w.id = c.workspace_id
       where w.key_id = $1 and c.by_name is not null order by c.by_name limit 20`,
      [keyId],
    );
    const first = ws.find((w) => w.setup !== 'todo') ?? ws[0];
    const last = ws.map((w) => (w.last_change_at ? new Date(w.last_change_at).getTime() : 0)).reduce((a, b) => Math.max(a, b), 0);
    return {
      workspaces: ws.length,
      name: first?.name ?? null,
      industry: first?.industry ?? null,
      niche: first?.niche ?? null,
      setup: first?.setup ?? null,
      changes: ws.reduce((a, w) => a + Number(w.changes), 0),
      people: people.map((p) => p.by_name),
      last_change_at: last ? new Date(last).toISOString() : null,
    };
  }
}
