// Dashboards of reports, a builder for new ones, and "ask your data": a
// question in plain words becomes a report the engine runs (the AI writes the
// spec inside claude.ai, the rules elsewhere), answered in a sentence. Every
// bar and number opens the records behind it.

import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARTS, describe, RANGES, run, sanitise, SOURCES } from '../../../src/shared/reports.ts';
import type { Dashboard, ReportSource, ReportSpec, Widget } from '../../../src/shared/types.ts';
import { answerReport, reportFromQuestion, useAi } from '../ai.ts';
import { useUi } from '../context.ts';
import { setPrefs, tick, usePrefs } from '../prefs.ts';
import { setQuery, useRoute } from '../router.ts';
import { newId, store, useSnap } from '../store.ts';
import { ReportView } from '../ui/charts.tsx';
import { Badge, Button, Confirm, Field, Icon, Menu, Modal, PageHead } from '../ui/kit.tsx';

const QUESTIONS = ['How much did we win by month this year?', 'Which sources bring the most pipeline?', 'Win rate by owner over the last 90 days', 'How many tickets by category this month?', 'Average days to close a deal', 'New contacts by week'];

export function Reports() {
  const snap = useSnap();
  const prefs = usePrefs();
  const route = useRoute();
  const ui = useUi();
  const ai = useAi();
  const boards = snap.data.dashboards;
  const board = boards.find((d) => d.id === prefs.dashboard) ?? boards[0];
  const [edit, setEdit] = useState<{ widget: Widget | null; spec: ReportSpec } | null>(null);
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState<{ spec: ReportSpec; by: 'ai' | 'rules'; answer: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [rename, setRename] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (route.query.get('ask') === '1') { input.current?.focus(); setQuery({ ask: null }); }
  }, [route.query.get('ask')]);
  const ctx = store().ctx();
  const saveBoard = (d: Dashboard, toast?: string) => store().put('dashboards', d, toast);
  const ask = async (text = q) => {
    if (!text.trim()) return;
    setQ(text);
    setBusy(true);
    const r = await reportFromQuestion(text);
    const spec = { ...r.spec, question: text };
    setAsked({ spec, by: r.by, answer: '' });
    const answer = await answerReport(spec);
    setAsked({ spec, by: r.by, answer });
    setBusy(false);
    tick('report');
  };
  const addWidget = (spec: ReportSpec, size: Widget['size'] = 1) => {
    if (!board) {
      const d: Dashboard = { id: newId('db'), name: 'My dashboard', widgets: [{ id: newId('wg'), report: spec, size }], owner: snap.config.me, created: snap.today };
      saveBoard(d, 'Added to a new dashboard');
      setPrefs({ dashboard: d.id });
      return;
    }
    saveBoard({ ...board, widgets: [...board.widgets, { id: newId('wg'), report: spec, size }] }, `Added to ${board.name}`);
    tick('report');
  };
  const drill = (spec: ReportSpec) => (title: string, ids: string[]) => ui.drill(title, spec.source, ids);
  const move = (i: number, d: number) => {
    if (!board) return;
    const j = i + d;
    if (j < 0 || j >= board.widgets.length) return;
    const w = [...board.widgets];
    [w[i], w[j]] = [w[j], w[i]];
    saveBoard({ ...board, widgets: w }, 'Moved');
  };

  return (
    <div className="page-inner">
      <PageHead title="Dashboards" lede="Reports that update as the CRM changes. Ask a question in plain words, or build a report; click any bar or number for the records behind it." actions={
        <>
          <select className="select" style={{ width: 220 }} value={board?.id ?? ''} onChange={(e) => setPrefs({ dashboard: e.target.value })} aria-label="Dashboard">
            {boards.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <Menu align="right" trigger={(o) => <Button icon="more" onClick={o} title="Dashboard options" />} items={[
            { label: 'New dashboard', icon: 'plus', onClick: () => { const d: Dashboard = { id: newId('db'), name: 'New dashboard', widgets: [], owner: snap.config.me, created: snap.today }; saveBoard(d, 'Dashboard created'); setPrefs({ dashboard: d.id }); setRename(true); } },
            ...(board ? [{ label: 'Rename', icon: 'edit', onClick: () => setRename(true) }, { label: 'Delete this dashboard', icon: 'trash', danger: true, onClick: () => setConfirm(true) }] : []),
          ]} />
          <Button kind="primary" icon="plus" onClick={() => setEdit({ widget: null, spec: sanitise({ title: 'New report', source: 'deals', measure: 'sum', field: 'value', group: 'stage', filter: { status: 'open' }, chart: 'bar' }, ctx) })}>New report</Button>
        </>
      } />
      <section className="ai-card">
        <div className="row" style={{ marginBottom: 10 }}><span className="ai-mark"><Icon name="spark" size={13} />Ask your data</span><span className="xsmall faint">{ai === 'on' ? 'The AI turns it into a report the CRM runs: numbers never come from the AI' : 'Answered by the report rules in this view'}</span></div>
        <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void ask(); }}>
          <input ref={input} className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="How much pipeline did each source bring in the last 12 months?" aria-label="Question" />
          <Button kind="ai" icon="spark" type="submit" busy={busy} disabled={!q.trim()}>Ask</Button>
        </form>
        {!asked && <div className="row wrap mt-8" style={{ gap: 6 }}>{QUESTIONS.map((x) => <button key={x} className="chip" onClick={() => void ask(x)}>{x}</button>)}</div>}
        {asked && (
          <div className="mt-16">
            <div className="row wrap" style={{ gap: 8, marginBottom: 10 }}>
              <b>{asked.spec.title}</b><span className="small faint">{describe(asked.spec, ctx)}</span>
              <Badge tone={asked.by === 'ai' ? 'accent' : 'line'}>{asked.by === 'ai' ? 'Built by the AI' : 'Built by the rules'}</Badge>
              <span className="spacer" />
              <Button small icon="edit" onClick={() => setEdit({ widget: null, spec: asked.spec })}>Adjust</Button>
              <Button small kind="primary" icon="plus" onClick={() => addWidget(asked.spec, asked.spec.chart === 'number' ? 1 : 2)}>Add to {board?.name ?? 'a dashboard'}</Button>
              <Button small kind="ghost" icon="close" onClick={() => { setAsked(null); setQ(''); }} title="Clear" />
            </div>
            {asked.answer && <p className="ai-text" style={{ marginBottom: 12 }}>{asked.answer}</p>}
            <ReportView spec={asked.spec} height={220} onDrill={drill(asked.spec)} />
          </div>
        )}
      </section>
      {board && (
        <div className="grid g-3 mt-16">
          {board.widgets.map((w, i) => (
            <section key={w.id} className="card" style={{ gridColumn: `span ${w.size}`, minWidth: 0 }}>
              <div className="card-head">
                <div className="grow" style={{ minWidth: 0 }}>
                  <h3 className="ellipsis">{w.report.title}{w.report.ai && <Icon name="spark" size={11} />}</h3>
                  <div className="xsmall faint ellipsis">{describe(w.report, ctx)}</div>
                </div>
                <Menu align="right" trigger={(o) => <Button small kind="ghost" icon="more" onClick={o} title="Report options" />} items={[
                  { label: 'Edit', icon: 'edit', onClick: () => setEdit({ widget: w, spec: w.report }) },
                  { label: 'Records behind it', icon: 'table', onClick: () => { const r = run(w.report, ctx); ui.drill(w.report.title, w.report.source, r.rows.flatMap((x) => x.ids)); } },
                  { kind: 'sep', label: '' },
                  ...([1, 2, 3] as const).map((n) => ({ label: n === 1 ? 'Narrow' : n === 2 ? 'Wide' : 'Full width', icon: n === w.size ? 'check' : undefined, onClick: () => saveBoard({ ...board, widgets: board.widgets.map((x) => (x.id === w.id ? { ...x, size: n } : x)) }) })),
                  { label: 'Move earlier', icon: 'left', disabled: i === 0, onClick: () => move(i, -1) },
                  { label: 'Move later', icon: 'right', disabled: i === board.widgets.length - 1, onClick: () => move(i, 1) },
                  { kind: 'sep', label: '' },
                  { label: 'Remove', icon: 'trash', danger: true, onClick: () => saveBoard({ ...board, widgets: board.widgets.filter((x) => x.id !== w.id) }, 'Report removed') },
                ]} />
              </div>
              <ReportView spec={w.report} height={w.size === 1 ? 180 : 210} onDrill={drill(w.report)} />
            </section>
          ))}
          {!board.widgets.length && <section className="card" style={{ gridColumn: '1 / -1' }}><p className="muted">This dashboard is empty. Ask a question above, or add a report.</p></section>}
        </div>
      )}
      {edit && <Builder initial={edit.spec} onClose={() => setEdit(null)} onSave={(spec) => {
        if (edit.widget && board) saveBoard({ ...board, widgets: board.widgets.map((x) => (x.id === edit.widget!.id ? { ...x, report: spec } : x)) }, 'Report saved');
        else addWidget(spec, spec.chart === 'number' ? 1 : 2);
        setEdit(null);
      }} />}
      {rename && board && <Rename name={board.name} onClose={() => setRename(false)} onSave={(name) => { saveBoard({ ...board, name }, 'Renamed'); setRename(false); }} />}
      {confirm && board && <Confirm title={`Delete “${board.name}”?`} danger confirm="Delete" onClose={() => setConfirm(false)} onConfirm={() => { store().remove('dashboards', board.id, 'Dashboard deleted'); setPrefs({ dashboard: null }); }}>Its reports go with it. Undo brings it back.</Confirm>}
    </div>
  );
}

function Rename({ name, onSave, onClose }: { name: string; onSave: (n: string) => void; onClose: () => void }) {
  const [v, setV] = useState(name);
  return (
    <Modal title="Name this dashboard" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" disabled={!v.trim()} onClick={() => onSave(v.trim())}>Save</Button></>}>
      <input className="input" autoFocus value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && v.trim() && onSave(v.trim())} aria-label="Name" />
    </Modal>
  );
}

function Builder({ initial, onSave, onClose }: { initial: ReportSpec; onSave: (s: ReportSpec) => void; onClose: () => void }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const [raw, setRaw] = useState<ReportSpec>(initial);
  const spec = useMemo(() => sanitise(raw, ctx), [raw, snap.version]);
  const meta = SOURCES[spec.source];
  const set = (patch: Partial<ReportSpec>) => setRaw((r) => ({ ...r, ...patch }));
  const setFilter = (patch: Partial<NonNullable<ReportSpec['filter']>>) => setRaw((r) => ({ ...r, filter: { ...(r.filter ?? {}), ...patch } }));
  return (
    <Modal wide title="Report" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon="check" onClick={() => onSave(spec)}>Save to dashboard</Button></>}>
      <div className="grid" style={{ gridTemplateColumns: '300px minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        <div className="col" style={{ gap: 10 }}>
          <Field label="Title"><input className="input" value={raw.title} onChange={(e) => set({ title: e.target.value })} /></Field>
          <Field label="Report on">
            <select className="select" value={spec.source} onChange={(e) => { const source = e.target.value as ReportSource; set({ source, group: 'none', field: Object.keys(SOURCES[source].fields)[0], filter: {} }); }}>
              {(Object.keys(SOURCES) as ReportSource[]).map((s) => <option key={s} value={s}>{SOURCES[s].label}</option>)}
            </select>
          </Field>
          <div className="grid g-2" style={{ gap: 8 }}>
            <Field label="Measure">
              <select className="select" value={spec.measure} onChange={(e) => set({ measure: e.target.value as ReportSpec['measure'] })}>
                <option value="count">How many</option>
                {Object.keys(meta.fields).length > 0 && <><option value="sum">Total</option><option value="avg">Average</option></>}
              </select>
            </Field>
            {spec.measure !== 'count' && (
              <Field label="Of">
                <select className="select" value={spec.field} onChange={(e) => set({ field: e.target.value })}>{Object.entries(meta.fields).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}</select>
              </Field>
            )}
          </div>
          <Field label="Broken down by">
            <select className="select" value={spec.group} onChange={(e) => set({ group: e.target.value, chart: e.target.value === 'none' ? 'number' : raw.chart === 'number' ? 'bar' : raw.chart })}>{Object.entries(meta.groups).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </Field>
          <div className="grid g-2" style={{ gap: 8 }}>
            {meta.statuses.length > 1 && (
              <Field label="Which">
                <select className="select" value={spec.filter?.status ?? 'any'} onChange={(e) => setFilter({ status: e.target.value as 'any' })}>{meta.statuses.map((s) => <option key={s} value={s}>{s === 'any' ? 'All' : s[0].toUpperCase() + s.slice(1)}</option>)}</select>
              </Field>
            )}
            <Field label="When">
              <select className="select" value={spec.filter?.range ?? 'all'} onChange={(e) => setFilter({ range: e.target.value as '30d' })}>{Object.entries(RANGES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </Field>
            {spec.source === 'deals' && snap.config.pipelines.length > 1 && (
              <Field label="Pipeline">
                <select className="select" value={spec.filter?.pipeline ?? ''} onChange={(e) => setFilter({ pipeline: e.target.value || undefined })}><option value="">All</option>{snap.config.pipelines.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
              </Field>
            )}
            <Field label="Owner">
              <select className="select" value={spec.filter?.owner ?? ''} onChange={(e) => setFilter({ owner: e.target.value || undefined })}><option value="">Everyone</option><option value="me">Me</option>{snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
            </Field>
          </div>
          <Field label="Chart">
            <div className="row wrap" style={{ gap: 6 }}>{(Object.keys(CHARTS) as ReportSpec['chart'][]).map((c) => <button key={c} type="button" className={`chip${spec.chart === c ? ' on' : ''}`} onClick={() => set({ chart: c })}>{CHARTS[c]}</button>)}</div>
          </Field>
        </div>
        <div className="card" style={{ minWidth: 0 }}>
          <div className="card-head"><div className="grow"><h3>{spec.title}</h3><div className="xsmall faint">{describe(spec, ctx)}</div></div></div>
          <ReportView spec={spec} height={260} />
        </div>
      </div>
    </Modal>
  );
}
