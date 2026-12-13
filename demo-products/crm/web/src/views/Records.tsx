// The three record lists: deals, contacts and companies. Sortable, filterable,
// and each row opens its record.

import { useMemo, useState } from 'react';
import { contactName, contactScore, dealHealth, isOpen, lastTouch, stageOf } from '../../../src/shared/agents.ts';
import { useUi } from '../App.tsx';
import { byId, store, useSnap } from '../store.ts';
import { Avatar, Badge, Button, Health, money, when } from '../ui.tsx';
import { NewCompany, NewContact, NewDeal } from './Panels.tsx';

type Dir = 1 | -1;

function useSort<T>(rows: T[], keys: Record<string, (r: T) => string | number>, initial: string, dir: Dir = -1) {
  const [sort, setSort] = useState<{ key: string; dir: Dir }>({ key: initial, dir });
  const sorted = useMemo(() => {
    const f = keys[sort.key];
    return [...rows].sort((a, b) => {
      const x = f(a), y = f(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [rows, sort, keys]);
  const head = (key: string, label: string, className?: string) => (
    <th className={className} aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
      <button type="button" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (-s.dir as Dir) : -1 }))}>{label}{sort.key === key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}</button>
    </th>
  );
  return { sorted, head };
}

export function Deals() {
  const snap = useSnap();
  const ui = useUi();
  const ctx = store().ctx();
  const [view, setView] = useState<'open' | 'won' | 'lost' | 'all'>('open');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const rows = snap.data.deals.filter((d) => {
    const kind = stageOf(snap.config, d.stage)?.kind;
    if (view !== 'all' && kind !== view) return false;
    const company = byId(snap.data.companies, d.company);
    return !q || `${d.name} ${company?.name}`.toLowerCase().includes(q.toLowerCase());
  });
  const keys = useMemo(() => ({
    name: (d: (typeof rows)[number]) => d.name.toLowerCase(),
    value: (d: (typeof rows)[number]) => d.value,
    stage: (d: (typeof rows)[number]) => snap.config.stages.findIndex((s) => s.id === d.stage),
    close: (d: (typeof rows)[number]) => d.close,
    touch: (d: (typeof rows)[number]) => lastTouch(d, snap.data.activities) ?? '',
  }), [snap]);
  const { sorted, head } = useSort(rows, keys, 'value');
  const total = rows.reduce((n, d) => n + d.value, 0);
  return (
    <>
      <div className="spread">
        <div className="filters">
          <div className="seg" role="group" aria-label="Show">
            {(['open', 'won', 'lost', 'all'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
          </div>
          <input type="search" placeholder={`Filter ${snap.config.terms.deals.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter" />
          <span className="small muted">{rows.length} · {money(total)}</span>
        </div>
        <Button kind="primary" icon="plus" onClick={() => setAdding(true)}>New {snap.config.terms.deal.toLowerCase()}</Button>
      </div>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>{head('name', snap.config.terms.deal)}{head('stage', 'Stage')}{head('value', snap.config.terms.value)}{head('close', 'Close')}<th className="hide-sm">Health</th>{head('touch', 'Last activity', 'hide-sm')}<th className="hide-sm">Owner</th></tr>
          </thead>
          <tbody>
            {sorted.map((d) => {
              const company = byId(snap.data.companies, d.company);
              const h = dealHealth(d, ctx);
              const member = snap.config.team.find((m) => m.id === d.owner);
              const touch = lastTouch(d, snap.data.activities);
              const kind = stageOf(snap.config, d.stage)?.kind;
              return (
                <tr key={d.id} onClick={() => ui.openRecord('deal', d.id)}>
                  <td><div className="cell-main">{company?.name}</div><div className="cell-sub">{d.name}</div></td>
                  <td><Badge tone={kind === 'won' ? 'ok' : kind === 'lost' ? 'danger' : 'accent'}>{stageOf(snap.config, d.stage)?.label}</Badge></td>
                  <td className="num cell-main">{money(d.value)}</td>
                  <td className="num">{when(d.close, snap.today)}</td>
                  <td className="hide-sm">{isOpen(snap.config, d) ? <Health health={h.health} reasons={h.reasons} /> : null}</td>
                  <td className="hide-sm small muted">{touch ? when(touch, snap.today) : 'Never'}</td>
                  <td className="hide-sm">{member && <Avatar name={member.name} colour={member.colour} size={24} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <NewDeal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

export function Contacts() {
  const snap = useSnap();
  const ui = useUi();
  const ctx = store().ctx();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const rows = snap.data.contacts.filter((c) => !q || `${c.first} ${c.last} ${c.email} ${c.title} ${byId(snap.data.companies, c.company)?.name}`.toLowerCase().includes(q.toLowerCase()));
  const scores = useMemo(() => new Map(snap.data.contacts.map((c) => [c.id, contactScore(c, ctx).score])), [snap]);
  const keys = useMemo(() => ({
    name: (c: (typeof rows)[number]) => `${c.last} ${c.first}`.toLowerCase(),
    company: (c: (typeof rows)[number]) => (byId(snap.data.companies, c.company)?.name ?? '').toLowerCase(),
    score: (c: (typeof rows)[number]) => scores.get(c.id) ?? 0,
  }), [snap, scores]);
  const { sorted, head } = useSort(rows, keys, 'score');
  return (
    <>
      <div className="spread">
        <div className="filters">
          <input type="search" placeholder={`Filter ${snap.config.terms.contacts.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter" />
          <span className="small muted">{rows.length} · scored by fit and engagement</span>
        </div>
        <Button kind="primary" icon="plus" onClick={() => setAdding(true)}>New {snap.config.terms.contact.toLowerCase()}</Button>
      </div>
      <div className="card table-wrap">
        <table>
          <thead><tr>{head('name', 'Name')}{head('company', snap.config.terms.company)}<th className="hide-sm">Email</th><th className="hide-sm">Phone</th>{head('score', 'Score')}</tr></thead>
          <tbody>
            {sorted.map((c) => {
              const s = scores.get(c.id) ?? 0;
              return (
                <tr key={c.id} onClick={() => ui.openRecord('contact', c.id)}>
                  <td><div className="cell-main">{contactName(c)}</div><div className="cell-sub">{c.title}</div></td>
                  <td>{byId(snap.data.companies, c.company)?.name}</td>
                  <td className="hide-sm small">{c.email}</td>
                  <td className="hide-sm small num">{c.phone}</td>
                  <td><Badge tone={s >= 70 ? 'ok' : s >= 45 ? 'accent' : 'plain'}>{s}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <NewContact open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

export function Companies() {
  const snap = useSnap();
  const ui = useUi();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const rows = snap.data.companies.filter((c) => !q || `${c.name} ${c.sector} ${c.town}`.toLowerCase().includes(q.toLowerCase()));
  const openValue = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of snap.data.deals) if (isOpen(snap.config, d)) m.set(d.company, (m.get(d.company) ?? 0) + d.value);
    return m;
  }, [snap]);
  const keys = useMemo(() => ({
    name: (c: (typeof rows)[number]) => c.name.toLowerCase(),
    staff: (c: (typeof rows)[number]) => c.staff,
    open: (c: (typeof rows)[number]) => openValue.get(c.id) ?? 0,
  }), [openValue]);
  const { sorted, head } = useSort(rows, keys, 'open');
  return (
    <>
      <div className="spread">
        <div className="filters">
          <input type="search" placeholder={`Filter ${snap.config.terms.companies.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter" />
          <span className="small muted">{rows.length}</span>
        </div>
        <Button kind="primary" icon="plus" onClick={() => setAdding(true)}>New {snap.config.terms.company.toLowerCase()}</Button>
      </div>
      <div className="card table-wrap">
        <table>
          <thead><tr>{head('name', 'Name')}<th>Sector</th>{head('staff', 'Staff', 'hide-sm')}<th className="hide-sm">Town</th>{head('open', 'Open value')}</tr></thead>
          <tbody>
            {sorted.map((c) => (
              <tr key={c.id} onClick={() => ui.openRecord('company', c.id)}>
                <td><div className="cell-main">{c.name}</div><div className="cell-sub">{c.domain}</div></td>
                <td>{c.sector}{snap.config.icp.sectors.includes(c.sector) ? <> <Badge tone="ok">Fit</Badge></> : null}</td>
                <td className="hide-sm num">{c.staff}</td>
                <td className="hide-sm">{c.town}</td>
                <td className="num cell-main">{openValue.get(c.id) ? money(openValue.get(c.id)!) : <span className="muted">None</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <NewCompany open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
