// Reports: where the pipeline sits, what was won, who is doing the work and
// where good deals come from. Each chart is one series in the brand's accent,
// with its numbers written beside the marks.

import { useMemo, useState } from 'react';
import { forecast, stageOf } from '../../../src/shared/agents.ts';
import { addDays, day, daysBetween } from '../../../src/shared/random.ts';
import { Card, useUi } from '../App.tsx';
import { store, useSnap } from '../store.ts';
import { Button, money } from '../ui.tsx';

export function Reports() {
  const snap = useSnap();
  const ui = useUi();
  const ctx = store().ctx();
  const f = forecast(ctx);
  const [owner, setOwner] = useState('');
  const deals = snap.data.deals.filter((d) => !owner || d.owner === owner);
  const kind = (id: string) => stageOf(snap.config, id)?.kind;

  const byStage = snap.config.stages.filter((s) => s.kind === 'open').map((s) => {
    const list = deals.filter((d) => d.stage === s.id);
    return { label: s.label, value: list.reduce((n, d) => n + d.value, 0), note: `${list.length}` };
  });

  const months = useMemo(() => {
    const out: { label: string; key: string; value: number; count: number }[] = [];
    const base = new Date(`${snap.today.slice(0, 7)}-01T12:00`);
    for (let i = 5; i >= 0; i--) {
      const m = new Date(base.getFullYear(), base.getMonth() - i, 1, 12);
      out.push({ label: m.toLocaleDateString('en-GB', { month: 'short' }), key: day(m).slice(0, 7), value: 0, count: 0 });
    }
    for (const d of deals) {
      if (kind(d.stage) !== 'won') continue;
      const o = out.find((x) => x.key === d.close.slice(0, 7));
      if (o) { o.value += d.value; o.count++; }
    }
    return out;
  }, [snap, owner]);

  const since = day(addDays(snap.today, -30));
  const work = snap.config.team.map((m) => {
    const acts = snap.data.activities.filter((a) => a.by === m.id && a.at.slice(0, 10) >= since && a.kind !== 'stage');
    return { label: m.name, value: acts.length, note: `${acts.filter((a) => a.kind === 'call').length} calls` };
  });
  const agentWork = snap.data.activities.filter((a) => a.by.startsWith('agent:') && a.at.slice(0, 10) >= since).length;

  const sources = snap.config.sources.map((s) => {
    const won = deals.filter((d) => d.source === s && kind(d.stage) === 'won');
    return { label: s, value: won.reduce((n, d) => n + d.value, 0), note: `${won.length} won` };
  }).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);

  const won = deals.filter((d) => kind(d.stage) === 'won');
  const lost = deals.filter((d) => kind(d.stage) === 'lost');
  const avg = won.length ? won.reduce((n, d) => n + d.value, 0) / won.length : 0;
  const cycle = won.length ? Math.round(won.reduce((n, d) => n + Math.max(0, daysBetween(d.created, d.close)), 0) / won.length) : 0;
  const reasons = snap.config.lost_reasons.map((r) => ({ label: r, value: lost.filter((d) => d.lost_reason === r).length, note: '' })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);

  return (
    <>
      <div className="spread">
        <div className="filters">
          <select value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Owner">
            <option value="">Whole team</option>
            {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <Button icon="spark" kind="ghost" onClick={() => ui.openCopilot('Write me a short forecast for this month: what is likely to close, what is at risk and what changed.')}>Write my forecast</Button>
      </div>
      <div className="stats">
        <Stat label="Weighted forecast" value={money(f.weighted, true)} note={`of ${money(f.open, true)} open`} />
        <Stat label="Win rate" value={`${won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0}%`} note={`${won.length} won, ${lost.length} lost`} />
        <Stat label={`Average ${snap.config.terms.deal.toLowerCase()} won`} value={money(avg, true)} note="value" />
        <Stat label="Sales cycle" value={`${cycle} days`} note="created to won, on average" />
      </div>
      <div className="cols">
        <Card title="Open pipeline by stage"><Bars rows={byStage} format={(n) => money(n, true)} /></Card>
        <Card title="Won, last six months">
          <div className="months" role="img" aria-label={months.map((m) => `${m.label}: ${money(m.value)}`).join(', ')}>
            {(() => {
              const max = Math.max(1, ...months.map((m) => m.value));
              return months.map((m) => (
                <div className="month" key={m.key} title={`${m.label}: ${money(m.value)} from ${m.count} ${m.count === 1 ? snap.config.terms.deal.toLowerCase() : snap.config.terms.deals.toLowerCase()}`}>
                  <i style={{ height: `${(m.value / max) * 100}%` }} />
                  <b>{m.value ? money(m.value, true) : '£0'}</b>
                  <span>{m.label}</span>
                </div>
              ));
            })()}
          </div>
        </Card>
      </div>
      <div className="cols">
        <Card title="Activity logged, last 30 days">
          <Bars rows={work} format={(n) => String(n)} />
          <div className="small muted" style={{ marginTop: 10 }}>Plus {agentWork} things the agents logged or changed, so nobody had to.</div>
        </Card>
        <Card title="Won value by source">{sources.length ? <Bars rows={sources} format={(n) => money(n, true)} /> : <div className="small muted">Nothing won yet.</div>}</Card>
      </div>
      {reasons.length > 0 && <Card title="Why we lose"><Bars rows={reasons} format={(n) => String(n)} /></Card>}
    </>
  );
}

function Bars({ rows, format }: { rows: { label: string; value: number; note: string }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="bars">
      {rows.map((r) => (
        <div className="bar-row" key={r.label} title={`${r.label}: ${format(r.value)}${r.note ? ` (${r.note})` : ''}`}>
          <span className="bar-label">{r.label}</span>
          <span className="bar-track"><span className="bar-fill" style={{ width: `${(r.value / max) * 100}%`, display: 'block' }} /></span>
          <span className="num small" style={{ textAlign: 'right' }}><b>{format(r.value)}</b>{r.note ? <span className="muted"> · {r.note}</span> : null}</span>
        </div>
      ))}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="card stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}
