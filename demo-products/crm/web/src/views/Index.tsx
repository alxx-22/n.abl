// The index of contacts, companies, deals or tickets: saved views, filters,
// columns, a board for deals and tickets, bulk changes, CSV in and out.

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import { dealHealth, leadScore, scoreBand, slaState, winScore } from '../../../src/shared/insights.ts';
import { allProps, aOrAn, OBJECT_LABELS, pipelineOf, PRIORITY_LABELS, stagesOf, ticketStage } from '../../../src/shared/objects.ts';
import { daysBetween } from '../../../src/shared/random.ts';
import type { Company, Contact, Deal, Filter, ObjectType, PropDef, Ticket, Value } from '../../../src/shared/types.ts';
import { create, enrol, moveDeal, removeRecords, update, updateMany } from '../actions.ts';
import { useUi } from '../context.ts';
import { DEFAULT_COLUMNS, defaultViews, fieldsFor, HEALTH_LABEL, HEALTH_TONE, PRIORITY_TONE, type FieldDef } from '../fields.tsx';
import { count, money, relDay } from '../format.ts';
import { setPrefs, tick, usePrefs, type View } from '../prefs.ts';
import { hrefOf, listOf, titleOf, type AnyRecord } from '../records.ts';
import { setQuery, useRoute } from '../router.ts';
import { byId, member, store, useSnap } from '../store.ts';
import { ColumnPicker, FilterBar } from '../ui/filters.tsx';
import { Avatar, Badge, Button, CompanyTile, Confirm, Empty, Field, Icon, Menu, Modal, PageHead, SearchInput, Segmented, Stat } from '../ui/kit.tsx';
import { PropInput } from '../ui/props.tsx';
import { applyView, DataTable, download, parseCsv, toCsv } from '../ui/table.tsx';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function ObjectIndex({ object }: { object: ObjectType }) {
  const snap = useSnap();
  const prefs = usePrefs();
  const route = useRoute();
  const ui = useUi();
  const ctx = store().ctx();
  const labels = OBJECT_LABELS(snap.config)[object];
  const fields = useMemo(() => fieldsFor(object, snap, ctx), [snap.version, object]);
  const views = useMemo(() => [...defaultViews(object, snap), ...(prefs.views[object] ?? [])], [prefs.views, object, snap.config.terms]);
  const activeId = route.query.get('view') ?? prefs.active[object] ?? views[0].id;
  const active = views.find((v) => v.id === activeId) ?? views[0];
  const [draft, setDraft] = useState<View>(active);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<null | 'save' | 'import' | 'delete' | 'edit'>(null);
  useEffect(() => { setDraft(active); setSelected(new Set()); }, [active.id, object]);
  useEffect(() => { ui.setContext(`the ${labels.many.toLowerCase()} list, view "${active.name}"`); }, [active.id]);

  const columns = draft.columns ?? DEFAULT_COLUMNS[object];
  const rows = useMemo(() => applyView(listOf(snap, object), fields, draft, { today: snap.today, me: snap.config.me, search }), [snap.version, fields, draft, search]);
  const dirty = !same({ f: draft.filters, s: draft.sort, c: draft.columns, l: draft.layout, p: draft.pipeline }, { f: active.filters, s: active.sort, c: active.columns, l: active.layout, p: active.pipeline });
  const boardable = object === 'deals' || object === 'tickets';
  const meName = member(snap, snap.config.me)?.name ?? 'me';

  const choose = (id: string) => {
    setPrefs((p) => ({ active: { ...p.active, [object]: id } }));
    setQuery({ view: null });
  };
  const saveView = (name: string, asNew: boolean) => {
    const custom = prefs.views[object] ?? [];
    if (!asNew && !active.fixed) {
      setPrefs({ views: { ...prefs.views, [object]: custom.map((v) => (v.id === active.id ? { ...draft, name: name || v.name } : v)) } });
      store().toast('View saved', false);
      return;
    }
    const v: View = { ...draft, id: `v${Date.now().toString(36)}`, name: name || 'My view', fixed: false };
    setPrefs({ views: { ...prefs.views, [object]: [...custom, v] }, active: { ...prefs.active, [object]: v.id } });
    store().toast(`View "${v.name}" saved`, false);
  };
  const deleteView = (id: string) => {
    setPrefs({ views: { ...prefs.views, [object]: (prefs.views[object] ?? []).filter((v) => v.id !== id) }, active: { ...prefs.active, [object]: views[0].id } });
  };
  const exportCsv = (list: AnyRecord[]) => {
    download(`${labels.many.toLowerCase()}-${snap.today}.csv`, toCsv(list, fields, columns));
    store().toast(`${count(list.length)} rows exported`, false);
  };

  return (
    <>
      <PageHead
        title={labels.many}
        lede={<>{count(listOf(snap, object).length)} in the CRM{draft.filters.length || search ? `, ${count(rows.length)} shown` : ''}.</>}
        actions={<>
          <Menu align="right" trigger={(open) => <Button icon="more" onClick={open}>More</Button>} items={[
            { label: 'Import from a CSV file', icon: 'upload', onClick: () => setModal('import') },
            { label: `Export ${count(rows.length)} rows`, icon: 'download', onClick: () => exportCsv(rows) },
            { kind: 'sep', label: '' },
            { label: 'Fields', icon: 'sliders', onClick: () => { location.hash = `#/settings/properties?object=${object}`; } },
          ]} />
          <Button kind="primary" icon="plus" onClick={() => ui.create(object)}>Create {labels.one.toLowerCase()}</Button>
        </>}
      />
      <Insights object={object} onFilter={(filters) => setDraft({ ...draft, filters })} />

      <div className="card flush" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="row" style={{ padding: '10px 12px 0', gap: 4 }}>
          <div className="view-tabs grow">
            {views.map((v) => (
              <button key={v.id} className={`view-tab${v.id === active.id ? ' on' : ''}`} onClick={() => choose(v.id)}>
                {v.layout === 'board' && <Icon name="board" size={14} />}{v.name}
                {v.id === active.id && !v.fixed && (
                  <span onClick={(e) => e.stopPropagation()}>
                    <Menu trigger={(open) => <span role="button" tabIndex={0} className="faint" onClick={open} aria-label="View options" style={{ display: 'inline-flex' }}><Icon name="chevron" size={13} /></span>} items={[
                      { label: 'Rename', icon: 'edit', onClick: () => setModal('save') },
                      { label: 'Delete view', icon: 'trash', danger: true, onClick: () => deleteView(v.id) },
                    ]} />
                  </span>
                )}
              </button>
            ))}
          </div>
          <Button small kind="ghost" icon="plus" onClick={() => setModal('save')}>Add view</Button>
        </div>
        <div className="toolbar" style={{ padding: '10px 12px', borderBottom: '1px solid var(--line)' }}>
          <SearchInput value={search} onChange={setSearch} placeholder={`Search ${labels.many.toLowerCase()}`} />
          <FilterBar fields={fields} filters={draft.filters} onChange={(filters) => setDraft({ ...draft, filters })} meName={meName} />
          <span className="spacer" />
          {dirty && <><Button small kind="ghost" onClick={() => setDraft(active)}>Reset</Button><Button small kind="primary" onClick={() => (active.fixed ? setModal('save') : saveView(active.name, false))}>{active.fixed ? 'Save as view' : 'Save view'}</Button></>}
          {object === 'deals' && draft.layout === 'board' && snap.config.pipelines.length > 1 && (
            <select className="select input-sm" style={{ width: 170 }} value={draft.pipeline ?? snap.config.pipelines[0].id} onChange={(e) => setDraft({ ...draft, pipeline: e.target.value })} aria-label="Pipeline">
              {snap.config.pipelines.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          )}
          {draft.layout === 'table' && <ColumnPicker fields={fields} columns={columns} onChange={(c) => setDraft({ ...draft, columns: c })} />}
          {boardable && <Segmented label="Layout" value={draft.layout} onChange={(layout) => setDraft({ ...draft, layout })} options={[{ id: 'table', label: '', icon: 'table' }, { id: 'board', label: '', icon: 'board' }]} />}
        </div>
        {selected.size > 0 && draft.layout === 'table' && (
          <div style={{ padding: '10px 12px 0' }}>
            <BulkBar object={object} ids={[...selected]} onDone={() => setSelected(new Set())} onEdit={() => setModal('edit')} onDelete={() => setModal('delete')} onExport={() => exportCsv(rows.filter((r) => selected.has(r.id)))} />
          </div>
        )}
        {!rows.length ? (
          <Empty icon={object} title={search || draft.filters.length ? 'Nothing matches' : `No ${labels.many.toLowerCase()} yet`} action={search || draft.filters.length ? <Button onClick={() => { setSearch(''); setDraft({ ...draft, filters: [] }); }}>Clear filters</Button> : <Button kind="primary" icon="plus" onClick={() => ui.create(object)}>Create one</Button>}>
            {search || draft.filters.length ? 'Try fewer filters, or another search.' : undefined}
          </Empty>
        ) : draft.layout === 'board' && object === 'deals' ? (
          <div style={{ padding: 12 }}><DealBoard rows={rows as Deal[]} pipeline={draft.pipeline ?? snap.config.pipelines[0].id} /></div>
        ) : draft.layout === 'board' && object === 'tickets' ? (
          <div style={{ padding: 12 }}><TicketBoard rows={rows as Ticket[]} /></div>
        ) : (
          <DataTable rows={rows} fields={fields} columns={columns} selected={selected} onSelect={setSelected} sort={draft.sort} onSort={(sort) => setDraft({ ...draft, sort })} onOpen={(r) => { location.hash = hrefOf(object, r.id); }} />
        )}
      </div>

      {modal === 'save' && <SaveView initial={active.fixed ? '' : active.name} onSave={(n) => { saveView(n, active.fixed || !dirty ? true : false); setModal(null); }} onClose={() => setModal(null)} />}
      {modal === 'import' && <ImportCsv object={object} onClose={() => setModal(null)} />}
      {modal === 'delete' && <Confirm title={`Delete ${selected.size} ${selected.size === 1 ? labels.one.toLowerCase() : labels.many.toLowerCase()}?`} danger confirm="Delete" onConfirm={() => { removeRecords(object, [...selected]); setSelected(new Set()); }} onClose={() => setModal(null)}>They go from the demo straight away. Undo brings them back.</Confirm>}
      {modal === 'edit' && <BulkEdit object={object} ids={[...selected]} onClose={() => { setModal(null); setSelected(new Set()); }} />}
    </>
  );
}

// ── The numbers above the table ─────────────────────────────────────────

function Insights({ object, onFilter }: { object: ObjectType; onFilter: (f: Filter[]) => void }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const { data, config, today } = snap;
  const tiles = useMemo(() => {
    if (object === 'deals') {
      const open = data.deals.filter((d) => config.pipelines.some((p) => p.id === d.pipeline && p.stages.find((s) => s.id === d.stage)?.kind === 'open'));
      const weighted = open.reduce((s, d) => s + (d.value * (stagesOf(config, d.pipeline).find((x) => x.id === d.stage)?.probability ?? 0)) / 100, 0);
      const closing = open.filter((d) => daysBetween(today, d.close) <= 30 && d.close >= today);
      const risk = open.filter((d) => dealHealth(d, ctx).health === 'risk');
      return [
        { label: 'Open pipeline', value: money(open.reduce((s, d) => s + d.value, 0), true), hint: `${open.length} open`, icon: 'deals', filters: [{ prop: 'status', op: 'is', value: 'open' }] as Filter[] },
        { label: 'Weighted by stage', value: money(weighted, true), hint: 'value × likelihood', icon: 'percent', filters: null },
        { label: 'Closing in 30 days', value: money(closing.reduce((s, d) => s + d.value, 0), true), hint: `${closing.length} ${config.terms.deals.toLowerCase()}`, icon: 'flag', filters: [{ prop: 'close', op: 'next_days', value: 30 }, { prop: 'status', op: 'is', value: 'open' }] as Filter[] },
        { label: 'At risk', value: String(risk.length), hint: money(risk.reduce((s, d) => s + d.value, 0), true), icon: 'alert', filters: [{ prop: 'health', op: 'is', value: 'risk' }] as Filter[] },
      ];
    }
    if (object === 'contacts') {
      const hot = data.contacts.filter((c) => c.lifecycle !== 'customer' && scoreBand(leadScore(c, ctx).score, config) === 'hot');
      return [
        { label: config.terms.contacts, value: count(data.contacts.length), hint: `${data.contacts.filter((c) => c.owner === config.me).length} yours`, icon: 'contacts', filters: [] as Filter[] },
        { label: 'New in 30 days', value: count(data.contacts.filter((c) => daysBetween(c.created, today) <= 30).length), hint: 'from every source', icon: 'plus', filters: [{ prop: 'created', op: 'last_days', value: 30 }] as Filter[] },
        { label: 'Hot leads', value: count(hot.length), hint: 'scored 70 or more', icon: 'target', filters: [{ prop: 'score', op: 'gt', value: 69 }, { prop: 'lifecycle', op: 'is_not', value: 'customer' }] as Filter[] },
        { label: 'Customers', value: count(data.contacts.filter((c) => c.lifecycle === 'customer').length), hint: 'lifecycle stage', icon: 'trophy', filters: [{ prop: 'lifecycle', op: 'is', value: 'customer' }] as Filter[] },
      ];
    }
    if (object === 'companies') {
      const customers = data.companies.filter((c) => c.type === 'customer');
      const renewing = customers.filter((c) => c.renewal && c.renewal >= today && daysBetween(today, c.renewal) <= 90);
      return [
        { label: 'Customers', value: count(customers.length), hint: `of ${count(data.companies.length)}`, icon: 'companies', filters: [{ prop: 'type', op: 'is', value: 'customer' }] as Filter[] },
        { label: config.terms.annual ?? 'Annual recurring revenue', value: money(customers.reduce((s, c) => s + c.arr, 0), true), hint: 'from customers', icon: 'pound', filters: null },
        { label: 'Renewing in 90 days', value: count(renewing.length), hint: money(renewing.reduce((s, c) => s + c.arr, 0), true), icon: 'refresh', filters: [{ prop: 'renewal', op: 'next_days', value: 90 }] as Filter[] },
        { label: 'Health at risk', value: count(customers.filter((c) => (fieldsFor('companies', snap, ctx).find((f) => f.id === 'health')!.get(c) as number) < 45).length), hint: 'scored under 45', icon: 'alert', filters: [{ prop: 'health', op: 'lt', value: 45 }] as Filter[] },
      ];
    }
    const open = data.tickets.filter((t) => ticketStage(config, t.stage)?.kind !== 'closed');
    const rated = data.tickets.filter((t) => t.csat !== null && daysBetween(t.created.slice(0, 10), today) <= 90);
    return [
      { label: 'Open', value: count(open.length), hint: `${open.filter((t) => t.priority === 'urgent').length} urgent`, icon: 'tickets', filters: [{ prop: 'open', op: 'is', value: 'open' }] as Filter[] },
      { label: 'Unassigned', value: count(open.filter((t) => !t.owner).length), hint: 'need an owner', icon: 'users', filters: [{ prop: 'owner', op: 'empty' }, { prop: 'open', op: 'is', value: 'open' }] as Filter[] },
      { label: 'Reply overdue', value: count(data.tickets.filter((t) => slaState(t, ctx) === 'breached').length), hint: 'past the promised time', icon: 'clock', filters: [{ prop: 'sla', op: 'is', value: 'breached' }] as Filter[] },
      { label: 'Satisfaction', value: rated.length ? (rated.reduce((s, t) => s + (t.csat ?? 0), 0) / rated.length).toFixed(1) : '—', hint: `out of 5, ${rated.length} ratings`, icon: 'smile', filters: null },
    ];
  }, [snap.version, object]);
  return (
    <div className="grid g-4">
      {tiles.map((t) => (
        <button key={t.label} className="card" style={{ textAlign: 'left', cursor: t.filters ? 'pointer' : 'default', font: 'inherit', color: 'inherit' }} onClick={() => t.filters && onFilter(t.filters)} disabled={!t.filters} title={t.filters ? 'Show these' : undefined}>
          <Stat icon={t.icon} label={t.label} value={t.value} hint={t.hint} />
        </button>
      ))}
    </div>
  );
}

// ── Boards ──────────────────────────────────────────────────────────────

export function LostReason({ deal, onPick, onClose }: { deal: Deal; onPick: (reason: string) => void; onClose: () => void }) {
  const snap = useSnap();
  const [reason, setReason] = useState(snap.config.lost_reasons[0] ?? 'Other');
  return (
    <Modal title={`Why was ${deal.name} lost?`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="danger" onClick={() => { onPick(reason); onClose(); }}>Mark as lost</Button></>}>
      <p className="muted small">The reason feeds the win and loss reports and the coach agent.</p>
      <div className="col mt-12" style={{ gap: 6 }}>
        {snap.config.lost_reasons.map((r) => <label key={r} className="row"><input type="radio" name="lost" checked={reason === r} onChange={() => setReason(r)} />{r}</label>)}
      </div>
    </Modal>
  );
}

function DealBoard({ rows, pipeline }: { rows: Deal[]; pipeline: string }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const [over, setOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [lost, setLost] = useState<{ deal: Deal; stage: string } | null>(null);
  const pipe = pipelineOf(snap.config, pipeline);
  const inPipe = rows.filter((d) => d.pipeline === pipe.id);
  const open = pipe.stages.filter((s) => s.kind === 'open');
  const closed = pipe.stages.filter((s) => s.kind !== 'open');
  const max = Math.max(1, ...open.map((s) => inPipe.filter((d) => d.stage === s.id).reduce((n, d) => n + d.value, 0)));
  const drop = (e: DragEvent, stageId: string) => {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData('text/deal') || dragging;
    setDragging(null);
    const d = byId(snap.data.deals, id);
    if (!d || d.stage === stageId) return;
    const st = pipe.stages.find((s) => s.id === stageId);
    if (st?.kind === 'lost') return setLost({ deal: d, stage: stageId });
    moveDeal(d.id, stageId, { pipeline: pipe.id });
    tick('board');
  };
  const lane = (stageId: string) => ({
    onDragOver: (e: DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== stageId) setOver(stageId); },
    onDragLeave: () => setOver((o) => (o === stageId ? null : o)),
    onDrop: (e: DragEvent) => drop(e, stageId),
  });
  return (
    <div className="board" role="list" aria-label={`${pipe.label} board`}>
      {open.map((s) => {
        const list = inPipe.filter((d) => d.stage === s.id).sort((a, b) => b.value - a.value);
        const total = list.reduce((n, d) => n + d.value, 0);
        return (
          <div key={s.id} className={`lane${over === s.id ? ' over' : ''}`} {...lane(s.id)} role="listitem">
            <div className="lane-head"><h4>{s.label}</h4><Badge tone="line">{list.length}</Badge><span className="total num">{money(total, true)}</span></div>
            <div className="lane-bar" title={`${s.probability}% likely · weighted ${money((total * s.probability) / 100, true)}`}><i style={{ width: `${(total / max) * 100}%` }} /></div>
            <div className="lane-cards">
              {list.map((d) => {
                const h = dealHealth(d, ctx);
                const company = byId(snap.data.companies, d.company);
                const owner = member(snap, d.owner);
                return (
                  <a key={d.id} href={hrefOf('deals', d.id)} className={`bcard${dragging === d.id ? ' dragging' : ''}`} draggable onDragStart={(e) => { e.dataTransfer.setData('text/deal', d.id); e.dataTransfer.effectAllowed = 'move'; setDragging(d.id); }} onDragEnd={() => { setDragging(null); setOver(null); }} style={{ color: 'inherit', textDecoration: 'none', display: 'block' }}>
                    <div className="row" style={{ alignItems: 'flex-start' }}>
                      <h5 className="grow">{d.name}</h5>
                      <span className="dot" title={`${HEALTH_LABEL[h.health]}${h.reasons.length ? `: ${h.reasons.join('; ')}` : ''}`} style={{ width: 8, height: 8, borderRadius: 8, marginTop: 5, flex: 'none', background: h.health === 'good' ? 'var(--status-good)' : h.health === 'watch' ? 'var(--status-warning)' : 'var(--status-critical)' }} />
                    </div>
                    <div className="meta"><CompanyTile name={company?.name ?? '?'} size={18} /><span className="ellipsis">{company?.name}</span></div>
                    <div className="meta">
                      <span className="value num">{money(d.value)}</span>
                      <span className="spacer" />
                      <span style={d.close < snap.today ? { color: 'var(--danger)', fontWeight: 600 } : undefined} title="Close date"><Icon name="flag" size={12} /> {relDay(d.close, snap.today)}</span>
                      {owner && <Avatar name={owner.name} colour={owner.colour} size={20} />}
                    </div>
                    {h.health !== 'good' && <div className="xsmall mt-4" style={{ color: h.health === 'risk' ? 'var(--danger)' : 'var(--ink-3)' }}>{h.reasons[0]}</div>}
                  </a>
                );
              })}
              {!list.length && <div className="faint small" style={{ textAlign: 'center', padding: '18px 0' }}>Drop {aOrAn(snap.config.terms.deal)} {snap.config.terms.deal.toLowerCase()} here</div>}
            </div>
          </div>
        );
      })}
      <div className="col" style={{ flex: '0 0 200px', gap: 8 }}>
        {closed.map((s) => (
          <div key={s.id} className={`lane${over === s.id ? ' over' : ''}`} {...lane(s.id)} style={{ maxHeight: 'none', minHeight: 120, justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed', background: s.kind === 'won' ? 'var(--ok-soft)' : 'var(--danger-soft)' }}>
            <Icon name={s.kind === 'won' ? 'trophy' : 'close'} size={20} />
            <b>{s.label}</b>
            <span className="xsmall faint">Drop to close</span>
          </div>
        ))}
      </div>
      {lost && <LostReason deal={lost.deal} onClose={() => setLost(null)} onPick={(r) => { moveDeal(lost.deal.id, lost.stage, { pipeline: pipe.id, lost_reason: r }); tick('board'); }} />}
    </div>
  );
}

function TicketBoard({ rows }: { rows: Ticket[] }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const [over, setOver] = useState<string | null>(null);
  const SLA: Record<string, [string, string]> = { breached: ['Overdue', 'var(--status-critical)'], due_soon: ['Due soon', 'var(--status-warning)'], missed: ['Missed', 'var(--status-serious)'] };
  return (
    <div className="board">
      {snap.config.ticket_stages.map((s) => {
        const list = rows.filter((t) => t.stage === s.id).sort((a, b) => ['urgent', 'high', 'medium', 'low'].indexOf(a.priority) - ['urgent', 'high', 'medium', 'low'].indexOf(b.priority));
        return (
          <div key={s.id} className={`lane${over === s.id ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(s.id); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/ticket'); if (id) update('tickets', id, { stage: s.id } as Partial<Ticket>, { toast: `Moved to ${s.label}` }); }}>
            <div className="lane-head"><h4>{s.label}</h4><Badge tone="line">{list.length}</Badge></div>
            <div className="lane-cards">
              {list.slice(0, 60).map((t) => {
                const sla = slaState(t, ctx);
                const owner = member(snap, t.owner);
                return (
                  <a key={t.id} href={hrefOf('tickets', t.id)} className="bcard" draggable onDragStart={(e) => e.dataTransfer.setData('text/ticket', t.id)} style={{ color: 'inherit', textDecoration: 'none', display: 'block' }}>
                    <h5>{t.subject}</h5>
                    <div className="meta"><span className="faint">#{t.number}</span><span className="ellipsis">{byId(snap.data.companies, t.company)?.name}</span></div>
                    <div className="meta">
                      <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>
                      {SLA[sla] && <span className="xsmall strong" style={{ color: SLA[sla][1] }}><Icon name="clock" size={11} /> {SLA[sla][0]}</span>}
                      <span className="spacer" />
                      {owner ? <Avatar name={owner.name} colour={owner.colour} size={20} /> : <span className="xsmall faint">Unassigned</span>}
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Bulk changes ────────────────────────────────────────────────────────

function BulkBar({ object, ids, onDone, onEdit, onDelete, onExport }: { object: ObjectType; ids: string[]; onDone: () => void; onEdit: () => void; onDelete: () => void; onExport: () => void }) {
  const snap = useSnap();
  return (
    <div className="bulkbar">
      <b>{ids.length} selected</b>
      <span className="spacer" />
      <Menu trigger={(open) => <Button small icon="users" onClick={open}>Assign</Button>} items={snap.config.team.map((m) => ({ label: m.name, hint: m.role, onClick: () => { updateMany(object, ids, 'owner', m.id); onDone(); } }))} />
      {object === 'deals' && <Menu trigger={(open) => <Button small icon="stage" onClick={open}>Move stage</Button>} items={snap.config.pipelines.flatMap((p) => [{ kind: 'label' as const, label: p.label }, ...p.stages.filter((s) => s.kind === 'open').map((s) => ({ label: s.label, onClick: () => { store().batch(() => ids.forEach((id) => moveDeal(id, s.id, { pipeline: p.id })), `${ids.length} moved to ${s.label}`); onDone(); } }))])} />}
      {object === 'tickets' && <Menu trigger={(open) => <Button small icon="stage" onClick={open}>Status</Button>} items={snap.config.ticket_stages.map((s) => ({ label: s.label, onClick: () => { updateMany('tickets', ids, 'stage', s.id); onDone(); } }))} />}
      {object === 'contacts' && snap.config.modules.sequences && <Menu trigger={(open) => <Button small icon="sequences" onClick={open}>Enrol</Button>} items={snap.data.sequences.map((q) => ({ label: q.name, hint: `${q.steps.length} steps`, onClick: () => { enrol(ids, q.id); onDone(); } }))} />}
      <Button small icon="edit" onClick={onEdit}>Edit</Button>
      <Button small icon="download" onClick={onExport}>Export</Button>
      <Button small icon="trash" onClick={onDelete}>Delete</Button>
      <Button small kind="ghost" icon="close" title="Clear the selection" onClick={onDone} />
    </div>
  );
}

function BulkEdit({ object, ids, onClose }: { object: ObjectType; ids: string[]; onClose: () => void }) {
  const snap = useSnap();
  const defs = allProps(object, snap.config).filter((d) => !d.readonly && !['first', 'last', 'name', 'subject', 'email', 'stage', 'pipeline', 'company', 'contact'].includes(d.id));
  const [prop, setProp] = useState<PropDef>(defs[0]);
  const [value, setValue] = useState<Value>(null);
  return (
    <Modal title={`Edit ${ids.length} records`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={() => { updateMany(object, ids, prop.id, value); onClose(); }}>Update {ids.length}</Button></>}>
      <Field label="Field">
        <select className="select" value={prop.id} onChange={(e) => { setProp(defs.find((d) => d.id === e.target.value)!); setValue(null); }}>{defs.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
      </Field>
      <div className="mt-12"><Field label="New value"><PropInput key={prop.id} object={object} def={prop} value={value} snap={snap} onCommit={setValue} onCancel={() => {}} autoFocus={false} /></Field></div>
      <p className="faint small mt-12">Each change is logged on its record, and one Undo reverses them all.</p>
    </Modal>
  );
}

function SaveView({ initial, onSave, onClose }: { initial: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(initial);
  return (
    <Modal title="Save this view" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" disabled={!name.trim()} onClick={() => onSave(name.trim())}>Save</Button></>}>
      <Field label="Name"><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && onSave(name.trim())} placeholder="e.g. My hot leads in Leeds" /></Field>
      <p className="faint small mt-8">Saved in this browser, with its filters, sort and columns.</p>
    </Modal>
  );
}

// ── Import ──────────────────────────────────────────────────────────────

const SAMPLE: Record<ObjectType, string> = {
  contacts: 'First name,Last name,Email,Job title,Phone\nPriya,Shah,priya.shah@rowanhill.example,Operations Director,07700 900123\nTom,Fletcher,tom.fletcher@marlowfreight.example,Finance Manager,07700 900456',
  companies: 'Name,Web address,Sector,Employees,Town\nRowan Hill Dental,rowanhill.example,Healthcare,34,Leeds\nMarlow Freight,marlowfreight.example,Logistics,120,Bristol',
  deals: 'Deal name,Value,Close date\nRowan Hill: new contract,12000,2027-02-15\nMarlow Freight: pilot,8000,2027-01-30',
  tickets: 'Subject,Priority,Category\nCannot log in after the update,high,\nQuestion about our last invoice,low,',
};

function ImportCsv({ object, onClose }: { object: ObjectType; onClose: () => void }) {
  const snap = useSnap();
  const labels = OBJECT_LABELS(snap.config)[object];
  const [text, setText] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const table = useMemo(() => (text.trim() ? parseCsv(text) : []), [text]);
  const header = table[0] ?? [];
  const defs = allProps(object, snap.config).filter((d) => !d.readonly && d.type !== 'owner');
  const guess = (h: string) => {
    const k = h.toLowerCase().replace(/[^a-z]/g, '');
    return defs.find((d) => d.label.toLowerCase().replace(/[^a-z]/g, '') === k || d.id.replace(/_/g, '') === k)?.id ?? (k.includes('first') ? 'first' : k.includes('last') || k.includes('surname') ? 'last' : k.includes('mail') ? 'email' : k.includes('phone') ? 'phone' : k.includes('title') || k.includes('role') ? 'title' : k.includes('amount') ? 'value' : '');
  };
  const [map, setMap] = useState<string[]>([]);
  useEffect(() => setMap(header.map(guess)), [text]);
  const body = table.slice(1);
  const doImport = () => {
    store().batch(() => {
      for (const row of body) {
        const fields: Record<string, unknown> = {};
        const custom: Record<string, Value> = {};
        map.forEach((prop, i) => {
          if (!prop) return;
          const def = defs.find((d) => d.id === prop)!;
          const raw = (row[i] ?? '').trim();
          if (!raw) return;
          const v: Value = def.type === 'number' || def.type === 'currency' || def.type === 'percent' ? Number(raw.replace(/[£,]/g, '')) || 0 : def.type === 'checkbox' ? /^(y|yes|true|1)$/i.test(raw) : def.type === 'multi' ? raw.split(/[;,]/).map((x) => x.trim()).filter(Boolean) : raw;
          if (def.custom) custom[prop] = v;
          else fields[prop] = v;
        });
        if (Object.keys(custom).length) fields.custom = custom;
        if (object === 'deals' && !fields.company) {
          const name = String(fields.name ?? '').split(':')[0].trim();
          const co = snap.data.companies.find((c) => c.name.toLowerCase() === name.toLowerCase());
          if (co) fields.company = co.id;
        }
        create(object, fields as never, { toast: false });
      }
    }, `${body.length} ${labels.many.toLowerCase()} imported`);
    onClose();
  };
  return (
    <Modal wide title={`Import ${labels.many.toLowerCase()}`} onClose={onClose} footer={<><span className="faint small grow">Workflows listening for new records run on each one.</span><Button onClick={onClose}>Cancel</Button><Button kind="primary" disabled={!body.length || !map.some(Boolean)} onClick={doImport}>Import {body.length || ''}</Button></>}>
      {!table.length ? (
        <div className="col" style={{ gap: 12 }}>
          <div className="inset row" style={{ gap: 12 }}>
            <Icon name="upload" size={22} />
            <div className="grow"><b>Choose a CSV file</b><div className="small muted">The first row names the columns. You match them to fields next.</div></div>
            <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
            <Button kind="primary" onClick={() => file.current?.click()}>Choose file</Button>
          </div>
          <Field label="Or paste rows" hint={<button className="btn btn-ghost btn-sm" style={{ marginLeft: -10 }} onClick={() => setText(SAMPLE[object])}>Use a sample</button>}>
            <textarea className="textarea" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={SAMPLE[object]} />
          </Field>
        </div>
      ) : (
        <div className="col" style={{ gap: 12 }}>
          <p className="small muted">{body.length} rows. Match each column to a field; columns set to “Skip” are left out.</p>
          <div className="table-wrap" style={{ maxHeight: 340 }}>
            <table className="table">
              <thead><tr>{header.map((h, i) => <th key={i}><div className="col" style={{ gap: 4, padding: '6px 0' }}><span>{h}</span><select className="select input-sm" value={map[i] ?? ''} onChange={(e) => setMap(map.map((m, j) => (j === i ? e.target.value : m)))}><option value="">Skip</option>{defs.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select></div></th>)}</tr></thead>
              <tbody>{body.slice(0, 6).map((r, i) => <tr key={i}>{header.map((_, j) => <td key={j}>{r[j]}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <Button small kind="ghost" icon="close" onClick={() => setText('')}>Start again</Button>
        </div>
      )}
    </Modal>
  );
}

