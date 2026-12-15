// Saved lists: segments of contacts, companies, deals or tickets that keep
// themselves up to date. Describe who should be in one in plain words and the
// builder turns it into filters (the AI inside claude.ai, patterns elsewhere);
// then export it, enrol it in a sequence or change it in bulk.

import { useMemo, useState } from 'react';
import { OBJECT_LABELS } from '../../../src/shared/objects.ts';
import { presetFor, typicalDeal } from '../../../src/shared/presets.ts';
import type { CrmConfig, Filter, ListDef, ObjectType } from '../../../src/shared/types.ts';
import { enrol, updateMany } from '../actions.ts';
import { filtersFromWords, useAi } from '../ai.ts';
import { DEFAULT_COLUMNS, fieldsFor } from '../fields.tsx';
import { plural, when } from '../format.ts';
import { listOf } from '../records.ts';
import { go, setQuery, useRoute } from '../router.ts';
import { member, newId, store, useSnap } from '../store.ts';
import { FilterBar } from '../ui/filters.tsx';
import { Badge, Button, Card, Confirm, Empty, Icon, Menu, PageHead, Segmented } from '../ui/kit.tsx';
import { applyView, DataTable, download, toCsv } from '../ui/table.tsx';

const OBJECTS: ObjectType[] = ['contacts', 'companies', 'deals', 'tickets'];
/** Lists to try, in the business's words and at its prices: "Open bookings over £17k", not £10k for a letting agent. */
function examples(object: ObjectType, config: CrmConfig): string[] {
  const deals = config.terms.deals.toLowerCase();
  const sector = Boolean(presetFor(config.preset, config.niche).private);
  const big = sector ? Math.max(1, Math.round((typicalDeal(config.preset, config.products) * 2) / 1000)) : 10;
  switch (object) {
    case 'contacts': return ['Hot leads with no owner', 'Customers who agreed to marketing emails', 'Leads quiet for 30 days'];
    case 'companies': return ['Customers renewing in 90 days', sector ? `Customers worth over £${big}k a year` : 'Prospects with over 50 staff', 'Customers at risk'];
    case 'deals': return [`My ${deals} closing in 30 days`, `Open ${deals} over £${big}k quiet for 14 days`, `${config.terms.deals} at risk`];
    case 'tickets': return ['Urgent tickets with no owner', 'Tickets created in the last 7 days'];
  }
}

export function Lists() {
  const snap = useSnap();
  const route = useRoute();
  const openId = route.query.get('open') ?? snap.data.lists[0]?.id ?? null;
  const [creating, setCreating] = useState(route.query.get('new') === '1');
  const list = snap.data.lists.find((l) => l.id === openId);
  const ctx = store().ctx();
  const counts = useMemo(() => new Map(snap.data.lists.map((l) => {
    const fields = fieldsFor(l.object, snap, ctx);
    return [l.id, applyView(listOf(snap, l.object), fields, { filters: l.filters, sort: null }, { today: snap.today, me: snap.config.me }).length];
  })), [snap.version]);
  const sorted = [...snap.data.lists].sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name));
  return (
    <div className="page-inner">
      <PageHead title="Lists" lede="Segments that keep themselves up to date as records change. Describe one in plain words, then export it, enrol it or change it in bulk." actions={<Button kind="primary" icon="plus" onClick={() => setCreating(true)}>New list</Button>} />
      <div className="grid" style={{ gridTemplateColumns: '280px minmax(0, 1fr)', alignItems: 'start' }}>
        <Card flush>
          <div style={{ padding: 6 }}>
            {sorted.map((l) => (
              <button key={l.id} className={`nav-item${l.id === openId && !creating ? ' on' : ''}`} style={{ width: '100%' }} onClick={() => { setCreating(false); setQuery({ open: l.id, new: null }); }}>
                <Icon name={l.object} size={15} /><span className="grow ellipsis" style={{ textAlign: 'left' }}>{l.name}</span>{l.pinned && <Icon name="star" size={12} />}<span className="count">{counts.get(l.id) ?? 0}</span>
              </button>
            ))}
            {!sorted.length && <p className="small faint" style={{ padding: 10 }}>No lists yet.</p>}
          </div>
        </Card>
        {creating ? <ListEditor key="new" onDone={(id) => { setCreating(false); setQuery({ open: id, new: null }); }} onCancel={() => { setCreating(false); setQuery({ new: null }); }} /> : list ? <ListEditor key={list.id} list={list} /> : <Card><Empty icon="lists" title="Make your first list" action={<Button kind="primary" icon="plus" onClick={() => setCreating(true)}>New list</Button>}>For example: customers renewing this quarter, or hot leads nobody owns.</Empty></Card>}
      </div>
    </div>
  );
}

function ListEditor({ list, onDone, onCancel }: { list?: ListDef; onDone?: (id: string) => void; onCancel?: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const [object, setObject] = useState<ObjectType>(list?.object ?? 'contacts');
  const [name, setName] = useState(list?.name ?? '');
  const [filters, setFilters] = useState<Filter[]>(list?.filters ?? []);
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const [by, setBy] = useState<'ai' | 'rules' | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<{ prop: string; dir: 'asc' | 'desc' } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const ctx = store().ctx();
  const fields = useMemo(() => fieldsFor(object, snap, ctx), [object, snap.version]);
  const rows = useMemo(() => applyView(listOf(snap, object), fields, { filters, sort }, { today: snap.today, me: snap.config.me }), [fields, filters, sort]);
  const labels = OBJECT_LABELS(snap.config)[object];
  const meName = member(snap, snap.config.me)?.name ?? 'Me';
  const dirty = !list || list.name !== name || JSON.stringify(list.filters) !== JSON.stringify(filters) || list.object !== object;
  const ids = sel.size ? [...sel] : rows.map((r) => r.id);

  const build = async (text = words) => {
    if (!text.trim()) return;
    setBusy(true);
    const brief = fields.map((f) => ({ id: f.id, label: f.label, type: f.type, options: f.type === 'owner' ? undefined : f.options?.map((o) => ({ value: o.value, label: o.label })) }));
    const out = await filtersFromWords(text, brief, snap.config.team);
    setBusy(false);
    setBy(out.by);
    setFilters(out.filters);
    if (!name) setName(text.trim().replace(/^./, (c) => c.toUpperCase()).slice(0, 60));
  };
  const save = () => {
    const next: ListDef = { id: list?.id ?? newId('l'), name: name.trim() || `${labels.many} list`, object, filters, created: list?.created ?? snap.today, owner: list?.owner ?? snap.config.me, pinned: list?.pinned ?? false };
    store().put('lists', next, list ? 'List saved' : 'List created');
    onDone?.(next.id);
  };

  return (
    <div className="col" style={{ gap: 'var(--gap)', minWidth: 0 }}>
      <Card>
        <div className="row wrap" style={{ gap: 10 }}>
          <input className="input grow" style={{ fontSize: 17, fontWeight: 600, minWidth: 220 }} value={name} placeholder="Name this list" onChange={(e) => setName(e.target.value)} aria-label="List name" />
          {!list && <Segmented label="Of" value={object} onChange={(o) => { setObject(o); setFilters([]); setSel(new Set()); }} options={OBJECTS.map((o) => ({ id: o, label: OBJECT_LABELS(snap.config)[o].many, icon: o }))} />}
          {list && <Badge tone="line"><Icon name={object} size={12} /> {labels.many}</Badge>}
        </div>
        <div className="ai-card mt-12" style={{ padding: 14 }}>
          <div className="row" style={{ marginBottom: 8 }}><span className="ai-mark"><Icon name="wand" size={13} />Describe who belongs in it</span>{by && <span className="xsmall faint">{by === 'ai' ? 'Built by the AI' : 'Built by pattern'}: check the filters below</span>}</div>
          <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void build(); }}>
            <input className="input grow" value={words} onChange={(e) => setWords(e.target.value)} placeholder={examples(object, snap.config)[0]} aria-label="Describe the list" />
            <Button kind="ai" icon="spark" type="submit" busy={busy} disabled={!words.trim()}>{ai === 'on' ? 'Build' : 'Try'}</Button>
          </form>
          <div className="row wrap mt-8" style={{ gap: 6 }}>{examples(object, snap.config).map((x) => <button key={x} type="button" className="chip" onClick={() => { setWords(x); void build(x); }}>{x}</button>)}</div>
        </div>
        <div className="mt-12"><FilterBar fields={fields} filters={filters} onChange={setFilters} meName={meName} /></div>
        <div className="row wrap mt-16" style={{ gap: 8 }}>
          <b>{plural(rows.length, labels.one.toLowerCase(), labels.many.toLowerCase())}</b>
          {list && <span className="xsmall faint">Made {when(list.created, snap.today)} by {member(snap, list.owner)?.name}</span>}
          <span className="spacer" />
          {list && <Button small kind="ghost" icon="star" onClick={() => store().put('lists', { ...list, pinned: !list.pinned }, list.pinned ? 'Unpinned' : 'Pinned')}>{list.pinned ? 'Unpin' : 'Pin'}</Button>}
          {list && <Button small kind="ghost" icon="trash" onClick={() => setConfirm(true)}>Delete</Button>}
          {onCancel && <Button small onClick={onCancel}>Cancel</Button>}
          <Button small kind="primary" icon="check" disabled={!dirty} onClick={save}>{list ? 'Save changes' : 'Save list'}</Button>
        </div>
      </Card>
      <Card flush>
        <div className="row wrap" style={{ padding: '12px 16px', gap: 8, borderBottom: '1px solid var(--line)' }}>
          <span className="small muted">{sel.size ? `${sel.size} selected` : 'Act on the whole list'}</span>
          <span className="spacer" />
          <Button small icon="download" onClick={() => download(`${(name || 'list').replace(/[^\w]+/g, '-').toLowerCase()}.csv`, toCsv(rows.filter((r) => ids.includes(r.id)), fields, DEFAULT_COLUMNS[object]))}>Export CSV</Button>
          {object === 'contacts' && snap.config.modules.sequences && snap.data.sequences.length > 0 && (
            <Menu align="right" trigger={(open) => <Button small icon="sequences" onClick={open}>Enrol in a sequence</Button>} items={snap.data.sequences.map((q) => ({ label: q.name, hint: `${q.steps.length} steps`, onClick: () => enrol(ids, q.id) }))} />
          )}
          <Menu align="right" trigger={(open) => <Button small icon="users" onClick={open}>Assign owner</Button>} items={snap.config.team.map((m) => ({ label: m.name, hint: m.role, onClick: () => updateMany(object, ids, 'owner', m.id) }))} />
        </div>
        <DataTable rows={rows} fields={fields} columns={DEFAULT_COLUMNS[object]} selected={sel} onSelect={setSel} sort={sort} onSort={setSort} onOpen={(r) => go(`${object}/${r.id}`)} />
        {!rows.length && <Empty icon="filter" title="No one matches yet">Lists update themselves: records join as soon as they match.</Empty>}
      </Card>
      {confirm && list && <Confirm title={`Delete “${list.name}”?`} danger confirm="Delete" onClose={() => setConfirm(false)} onConfirm={() => { store().remove('lists', list.id, 'List deleted'); setQuery({ open: null }); }}>The records stay; only the list goes. Undo brings it back.</Confirm>}
    </div>
  );
}
