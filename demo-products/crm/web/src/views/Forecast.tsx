// The forecast: what is won this quarter, what each rep commits, what could
// land, a what-if for best case, goals, and the forecast analyst's read. Reps
// change a deal's category right here, the way a forecast call works.

import { useEffect, useMemo, useState } from 'react';
import { currentQuarter, dealHealth, forecast } from '../../../src/shared/agents.ts';
import { dealStage, FORECAST_LABELS, forecastOf, isOpen, isWon } from '../../../src/shared/objects.ts';
import type { Forecast as Category, Goal } from '../../../src/shared/types.ts';
import { update } from '../actions.ts';
import { aiInstead, forecastCommentary, useAi } from '../ai.ts';
import { HEALTH_LABEL, HEALTH_TONE } from '../fields.tsx';
import { dayLabel, money, pct } from '../format.ts';
import { aiErrorText } from '../platform.ts';
import { hrefOf } from '../records.ts';
import { member, newId, store, useSnap } from '../store.ts';
import { SegmentBar } from '../ui/charts.tsx';
import { Avatar, Badge, Button, Card, Field, Icon, Modal, PageHead, Progress, Stat } from '../ui/kit.tsx';

const CATS: Category[] = ['commit', 'best_case', 'pipeline', 'omitted'];
const METRIC: Record<Goal['metric'], string> = { revenue: 'Revenue won', deals_won: 'Deals won', calls: 'Calls made', meetings: 'Meetings held' };

export function Forecast() {
  const snap = useSnap();
  const ai = useAi();
  const [pipeline, setPipeline] = useState(snap.config.pipelines[0].id);
  const [owner, setOwner] = useState('');
  const [landing, setLanding] = useState(50);
  const [story, setStory] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [err, setErr] = useState('');
  const [goalFor, setGoalFor] = useState<string | null>(null);
  const ctx = store().ctx();
  const f = useMemo(() => forecast(ctx, { pipeline, owner: owner || undefined }), [snap.version, pipeline, owner]);
  const q = currentQuarter(snap.today, snap.config.fiscal_start);
  const reps = snap.config.team.filter((m) => m.quota > 0);
  const projected = f.wonQuarter + f.commit + (f.best_case * landing) / 100;
  const deals = snap.data.deals.filter((d) => d.pipeline === pipeline && isOpen(snap.config, d) && d.close <= q.end && (!owner || d.owner === owner)).sort((a, b) => CATS.indexOf(forecastOf(snap.config, a) as Category) - CATS.indexOf(forecastOf(snap.config, b) as Category) || b.value - a.value);

  const write = async () => {
    setStreaming(true);
    setErr('');
    try {
      setStory(await forecastCommentary((whole) => setStory(whole)));
    } catch (e) {
      setErr(aiErrorText(e));
    } finally {
      setStreaming(false);
    }
  };
  useEffect(() => { void write(); }, [ai]);

  return (
    <div className="page-inner">
      <PageHead title="Forecast" lede={`${q.label}, ${dayLabel(q.start)} to ${dayLabel(q.end)}. Commit is what reps are sure of; best case is what could land. Change a deal’s category below, as you would on a forecast call.`} actions={
        <>
          {snap.config.pipelines.length > 1 && <select className="select" style={{ width: 190 }} value={pipeline} onChange={(e) => setPipeline(e.target.value)} aria-label="Pipeline">{snap.config.pipelines.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>}
          <select className="select" style={{ width: 190 }} value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Whose forecast">
            <option value="">The whole team</option>
            {reps.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </>
      } />
      <div className="grid g-4">
        <Card><Stat label="Won this quarter" value={money(f.wonQuarter, true)} icon="trophy" hint={f.target ? `${pct((f.wonQuarter / f.target) * 100)} of ${money(f.target, true)}` : undefined} />{f.target > 0 && <div className="mt-8"><Progress value={Math.min(100, (f.wonQuarter / f.target) * 100)} tone={f.wonQuarter >= f.target ? 'ok' : undefined} /></div>}</Card>
        <Card><Stat label="Commit" value={money(f.commit, true)} icon="check" hint="Closing this quarter" /></Card>
        <Card><Stat label="Best case" value={money(f.best_case, true)} icon="target" hint="Could land this quarter" /></Card>
        <Card><Stat label="Win rate" value={`${f.winRate}%`} icon="percent" hint="Last twelve months" /></Card>
      </div>
      <div className="grid g-main mt-16">
        <Card title="The quarter so far" icon="forecast" sub={f.target ? `Target ${money(f.target)}` : 'No quota set'}>
          <SegmentBar parts={[{ label: 'Won', value: f.wonQuarter }, { label: 'Commit', value: f.commit }, { label: 'Best case', value: f.best_case }, { label: 'Pipeline', value: f.pipeline }]} target={f.target || undefined} unit="money" height={18} />
          <div className="inset mt-16" style={{ padding: 14, borderRadius: 14 }}>
            <div className="row wrap" style={{ gap: 12 }}>
              <span className="small grow">If <b>{landing}%</b> of best case lands, the quarter ends at <b className="num">{money(projected)}</b>{f.target ? <> : <b style={{ color: projected >= f.target ? 'var(--status-good)' : 'var(--danger)' }}>{projected >= f.target ? `${money(projected - f.target)} over target` : `${money(f.target - projected)} short`}</b></> : null}.</span>
              <input type="range" min={0} max={100} step={5} value={landing} onChange={(e) => setLanding(Number(e.target.value))} aria-label="How much of best case lands" style={{ width: 200 }} />
            </div>
          </div>
        </Card>
        <section className="ai-card">
          <div className="row" style={{ marginBottom: 8 }}><span className="ai-mark"><Icon name="spark" size={13} />Forecast analyst</span><span className="spacer" /><Button small kind="ghost" icon="refresh" busy={streaming} onClick={write}>Again</Button></div>
          <div className={`ai-text small${streaming ? ' streaming' : ''}`}>{story}</div>
          {err && <p className="xsmall faint mt-8">{err}</p>}
          <p className="xsmall faint mt-8">{ai === 'on' ? 'Written by the AI from the numbers on this page.' : `From the forecast rules. ${aiInstead('writes it up')}`}</p>
        </section>
      </div>
      {!owner && reps.length > 0 && (
        <Card flush className="mt-16" title="By rep" icon="users">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Rep</th><th className="right">Won</th><th className="right">Commit</th><th className="right">Best case</th><th>To quota</th><th className="right">Coverage</th><th>Goals</th></tr></thead>
              <tbody>
                {reps.map((m) => {
                  const r = forecast(ctx, { pipeline, owner: m.id });
                  const left = Math.max(0, m.quota - r.wonQuarter);
                  const cover = left ? (r.commit + r.best_case + r.pipeline) / left : null;
                  const goals = snap.data.goals.filter((g) => g.member === m.id);
                  return (
                    <tr key={m.id}>
                      <td><span className="row" style={{ gap: 8 }}><Avatar name={m.name} colour={m.colour} size={26} /><span><b className="small">{m.name}</b><span className="sub">{m.role}</span></span></span></td>
                      <td className="right num">{money(r.wonQuarter, true)}</td>
                      <td className="right num">{money(r.commit, true)}</td>
                      <td className="right num">{money(r.best_case, true)}</td>
                      <td style={{ minWidth: 150 }}><div className="row" style={{ gap: 8 }}><div className="grow"><Progress value={Math.min(100, (r.wonQuarter / m.quota) * 100)} tone={r.wonQuarter >= m.quota ? 'ok' : undefined} /></div><span className="xsmall num">{pct((r.wonQuarter / m.quota) * 100)}</span></div></td>
                      <td className="right num" title="Open pipeline this quarter against what is left of the quota">{cover === null ? <Badge tone="ok">Done</Badge> : <span style={{ color: cover < 2 ? 'var(--danger)' : cover < 3 ? 'var(--warn)' : undefined }}>{cover.toFixed(1)}×</span>}</td>
                      <td><Button small kind="ghost" onClick={() => setGoalFor(m.id)}>{goals.length ? `${goals.length} goal${goals.length === 1 ? '' : 's'}` : 'Set goals'}</Button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Card flush className="mt-16" title={`Closing by ${dayLabel(q.end)}`} icon="deals" sub={`${deals.length} open`}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{snap.config.terms.deal}</th><th>Owner</th><th>Stage</th><th className="right">Value</th><th>Close</th><th>Health</th><th>Category</th></tr></thead>
            <tbody>
              {deals.map((d) => {
                const h = dealHealth(d, ctx);
                const cat = forecastOf(snap.config, d);
                return (
                  <tr key={d.id}>
                    <td className="primary-cell"><a href={hrefOf('deals', d.id)}>{d.name}</a></td>
                    <td>{member(snap, d.owner)?.name}</td>
                    <td>{dealStage(snap.config, d)?.label}</td>
                    <td className="right num">{money(d.value)}</td>
                    <td style={d.close < snap.today ? { color: 'var(--danger)' } : undefined}>{dayLabel(d.close, snap.today)}</td>
                    <td><Badge tone={HEALTH_TONE[h.health]} dot title={h.reasons.join('; ')}>{HEALTH_LABEL[h.health]}</Badge></td>
                    <td>
                      <select className="select input-sm" style={{ width: 130 }} value={d.forecast ?? ''} onChange={(e) => update('deals', d.id, { forecast: (e.target.value || null) as Category | null }, { toast: `${d.name}: ${e.target.value ? FORECAST_LABELS[e.target.value as Category] : 'from its stage'}` })} aria-label="Forecast category">
                        <option value="">{FORECAST_LABELS[cat]} (stage)</option>
                        {CATS.map((c) => <option key={c} value={c}>{FORECAST_LABELS[c]}</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {goalFor && <Goals memberId={goalFor} onClose={() => setGoalFor(null)} />}
    </div>
  );
}

function actual(g: Goal, snapData: ReturnType<typeof useSnap>): number {
  const { data, config, today } = snapData;
  const q = currentQuarter(today, config.fiscal_start);
  const start = g.period === 'month' ? `${today.slice(0, 7)}-01` : q.start;
  const inPeriod = (s: string) => s.slice(0, 10) >= start && s.slice(0, 10) <= today;
  switch (g.metric) {
    case 'revenue': return data.deals.filter((d) => d.owner === g.member && isWon(config, d) && inPeriod(d.close)).reduce((s, d) => s + d.value, 0);
    case 'deals_won': return data.deals.filter((d) => d.owner === g.member && isWon(config, d) && inPeriod(d.close)).length;
    case 'calls': return data.activities.filter((a) => a.by === g.member && a.kind === 'call' && inPeriod(a.at)).length;
    case 'meetings': return data.meetings.filter((m) => m.owner === g.member && m.status === 'done' && inPeriod(m.start)).length;
  }
}

function Goals({ memberId, onClose }: { memberId: string; onClose: () => void }) {
  const snap = useSnap();
  const m = member(snap, memberId);
  const goals = snap.data.goals.filter((g) => g.member === memberId);
  const [metric, setMetric] = useState<Goal['metric']>('calls');
  const [period, setPeriod] = useState<Goal['period']>('month');
  const [target, setTarget] = useState(40);
  return (
    <Modal title={`Goals for ${m?.name}`} onClose={onClose} footer={<Button kind="primary" onClick={onClose}>Done</Button>}>
      <div className="col" style={{ gap: 12 }}>
        {goals.map((g) => {
          const a = actual(g, snap);
          return (
            <div key={g.id} className="col" style={{ gap: 4 }}>
              <div className="row"><b className="small grow">{METRIC[g.metric]} this {g.period}</b><span className="small num">{g.metric === 'revenue' ? `${money(a, true)} of ${money(g.target, true)}` : `${a} of ${g.target}`}</span><Button small kind="ghost" icon="close" onClick={() => store().remove('goals', g.id, 'Goal removed')} title="Remove" /></div>
              <Progress value={Math.min(100, (a / Math.max(1, g.target)) * 100)} tone={a >= g.target ? 'ok' : undefined} />
            </div>
          );
        })}
        {!goals.length && <p className="small faint">No goals yet.</p>}
        <div className="inset" style={{ padding: 12, borderRadius: 12 }}>
          <div className="grid g-3" style={{ gap: 8 }}>
            <Field label="Goal"><select className="select" value={metric} onChange={(e) => setMetric(e.target.value as Goal['metric'])}>{Object.entries(METRIC).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Each"><select className="select" value={period} onChange={(e) => setPeriod(e.target.value as Goal['period'])}><option value="month">Month</option><option value="quarter">Quarter</option></select></Field>
            <Field label="Target"><input className="input num" type="number" min={1} value={target} onChange={(e) => setTarget(Math.max(1, Number(e.target.value)))} /></Field>
          </div>
          <Button small kind="primary" icon="plus" className="mt-8" onClick={() => store().put('goals', { id: newId('gl'), member: memberId, metric, period, target }, 'Goal set')}>Add goal</Button>
        </div>
      </div>
    </Modal>
  );
}
