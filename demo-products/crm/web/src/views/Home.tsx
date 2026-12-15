// Home: what needs the signed-in person today. The priorities are the
// agents' own (shared/agents.ts briefing), the numbers come from the same
// report rules as the dashboards, and the AI can write the day up in words.

import { useMemo, useState } from 'react';
import { AGENT_NAMES, briefing, forecast } from '../../../src/shared/agents.ts';
import { dealHealth } from '../../../src/shared/insights.ts';
import { run } from '../../../src/shared/reports.ts';
import { toggleTask } from '../actions.ts';
import { aiOn, useAi } from '../ai.ts';
import { HOSTED } from '../hosted.ts';
import { useUi } from '../context.ts';
import { ago, count, firstName, greeting, money, pct, relDay, timeLabel } from '../format.ts';
import { setPrefs, usePrefs } from '../prefs.ts';
import { hrefOf } from '../records.ts';
import { byId, member, personName, store, useSnap } from '../store.ts';
import { BarList, ColumnChart } from '../ui/charts.tsx';
import { Badge, Button, Card, Empty, Icon, PageHead, Progress, Stat } from '../ui/kit.tsx';
import { HEALTH_LABEL, HEALTH_TONE } from '../fields.tsx';
import { ApprovalCard } from './Approvals.tsx';
import { PrepModal } from './Meetings.tsx';

export const CHECKLIST: { id: string; label: string; href?: string; copilot?: string }[] = [
  { id: 'board', label: 'Drag a deal to its next stage', href: '#/deals' },
  { id: 'approve', label: 'Approve, edit or dismiss an agent’s draft', href: '#/approvals' },
  { id: 'log', label: 'Log a call on a deal and let the AI file it', href: '#/deals' },
  { id: 'copilot', label: 'Ask the Copilot what to work on', copilot: 'What should I work on today, and why?' },
  { id: 'report', label: 'Ask a question of your data', href: '#/reports?ask=1' },
  { id: 'workflow', label: 'Describe a workflow and let the AI build it', href: '#/workflows?new=1' },
  { id: 'brand', label: 'Change your look in Settings', href: '#/settings/branding' },
];

export function Home() {
  const snap = useSnap();
  const ui = useUi();
  const ai = useAi();
  const prefs = usePrefs();
  const ctx = store().ctx();
  const { config, data, today } = snap;
  const me = member(snap, config.me);
  const [prep, setPrep] = useState<string | null>(null);

  const f = useMemo(() => forecast(ctx, { pipeline: config.pipelines[0].id }), [snap.version]);
  const mine = useMemo(() => forecast(ctx, { pipeline: config.pipelines[0].id, owner: config.me }), [snap.version]);
  const top = useMemo(() => briefing(ctx, config.me, 4), [snap.version]);
  const tasks = data.tasks.filter((t) => !t.done && t.owner === config.me && t.due <= today).sort((a, b) => a.due.localeCompare(b.due) || (a.priority === 'high' ? -1 : 1));
  const overdue = tasks.filter((t) => t.due < today).length;
  const pending = snap.approvals.filter((a) => a.status === 'pending');
  const meetings = data.meetings.filter((m) => m.status === 'scheduled' && m.start.slice(0, 10) >= today && m.owner === config.me).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 4);
  const logs = [...data.logs].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  const target = mine.target || f.target;
  const won = mine.target ? mine.wonQuarter : f.wonQuarter;
  const progress = target ? (won / target) * 100 : 0;
  const pipe = config.pipelines[0];
  const byStage = useMemo(() => run({ title: 'Open pipeline by stage', source: 'deals', measure: 'sum', field: 'value', group: 'stage', filter: { status: 'open', pipeline: pipe.id }, chart: 'bar' }, ctx), [snap.version]);
  const wonByMonth = useMemo(() => run({ title: 'Won by month', source: 'deals', measure: 'sum', field: 'value', group: 'month', filter: { status: 'won', range: '12m', pipeline: pipe.id }, chart: 'column' }, ctx), [snap.version]);
  const done = CHECKLIST.filter((c) => prefs.checklist[c.id]).length;
  const word = snap.config.terms.deal.toLowerCase();
  const aDeal = `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`;
  const openTickets = data.tickets.filter((t) => config.ticket_stages.find((s) => s.id === t.stage)?.kind !== 'closed');

  return (
    <>
      <PageHead
        title={`${greeting()}, ${firstName(me?.name ?? '')}`}
        lede={<>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at {snap.ws.profile.name}. {pending.length ? <>Your agents have <a href="#/approvals">{pending.length} things</a> waiting for you.</> : 'Your agents are up to date.'}</>}
        actions={<Button kind="ai" icon="spark" onClick={() => ui.copilot('Write my briefing for today: what needs me most, and what should I do first?')}>{ai === 'on' ? 'Brief me' : 'Plan my day'}</Button>}
      />

      <div className="grid g-4">
        <div className="card">
          <Stat icon="trophy" label={`Won in ${f.quarter.label}`} value={money(won, true)} hint={target ? `of ${money(target, true)} target` : undefined} />
          <div className="mt-12"><Progress value={progress} tone={progress >= 70 ? 'ok' : progress >= 40 ? 'warn' : 'danger'} /></div>
        </div>
        <div className="card"><Stat icon="forecast" label="Weighted pipeline" value={money(mine.weighted || f.weighted, true)} hint={`${count(mine.count || f.count)} open · win rate ${pct(f.winRate)}`} /></div>
        <a className="card" href="#/tasks" style={{ color: 'inherit', textDecoration: 'none' }}><Stat icon="tasks" label="Tasks due" value={count(tasks.length)} hint={overdue ? `${overdue} overdue` : 'none overdue'} /></a>
        {config.modules.service
          ? <a className="card" href="#/tickets" style={{ color: 'inherit', textDecoration: 'none' }}><Stat icon="tickets" label="Open tickets" value={count(openTickets.length)} hint={`${openTickets.filter((t) => t.priority === 'urgent' || t.priority === 'high').length} high or urgent`} /></a>
          : <a className="card" href="#/approvals" style={{ color: 'inherit', textDecoration: 'none' }}><Stat icon="approvals" label="Waiting for you" value={count(pending.length)} hint="agent suggestions" /></a>}
      </div>

      <div className="grid g-main">
        <div className="col" style={{ gap: 'var(--gap)' }}>
          <section className="ai-card">
            <div className="row" style={{ marginBottom: 12 }}>
              <span className="ai-mark"><Icon name="spark" size={13} />Your priorities</span>
              <span className="spacer" />
              <span className="faint small">{ai === 'on' ? 'Ranked by the agents, by value and risk' : 'Ranked by the agents’ rules'}</span>
            </div>
            {!top.length && <p className="muted">Nothing urgent: every open deal is moving.</p>}
            <div className="list">
              {top.map(({ deal, why }) => {
                const h = dealHealth(deal, ctx);
                const company = byId(data.companies, deal.company);
                return (
                  <a key={deal.id} href={hrefOf('deals', deal.id)} className="list-item click" style={{ color: 'inherit', textDecoration: 'none' }}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row"><b className="ellipsis">{deal.name}</b><Badge tone={HEALTH_TONE[h.health]} dot>{HEALTH_LABEL[h.health]}</Badge></div>
                      <div className="small muted ellipsis">{why}</div>
                    </div>
                    <div className="col" style={{ alignItems: 'flex-end', gap: 0 }}>
                      <b className="num">{money(deal.value)}</b>
                      <span className="small faint">{company?.name}</span>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>

          <div className="grid g-2">
            <Card title="Open pipeline by stage" sub={pipe.label} icon="deals" actions={<a href="#/deals" className="small">Board</a>}>
              <BarList points={byStage.rows.map((r) => ({ label: r.label, full: r.full, value: r.value, count: r.count }))} unit="money" onPick={(i) => ui.drill(`Open: ${byStage.rows[i].full}`, 'deals', byStage.rows[i].ids)} />
            </Card>
            <Card title="Won by month" sub="last 12 months" icon="trophy">
              <ColumnChart points={wonByMonth.rows.map((r) => ({ label: r.label, full: r.full, value: r.value, count: r.count }))} unit="money" height={170} label="Won by month" onPick={(i) => ui.drill(`Won: ${wonByMonth.rows[i].full}`, 'deals', wonByMonth.rows[i].ids)} />
            </Card>
          </div>

          <Card title="Due today" sub={overdue ? `${overdue} overdue` : undefined} icon="tasks" actions={<a href="#/tasks" className="small">All tasks</a>}>
            {!tasks.length && <p className="muted small">Nothing due. Nice.</p>}
            <div className="list">
              {tasks.slice(0, 7).map((t) => {
                const deal = byId(data.deals, t.deal);
                return (
                  <div key={t.id} className="list-item">
                    <input type="checkbox" className="cbox" checked={t.done} onChange={() => toggleTask(t.id)} aria-label={`Done: ${t.title}`} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="ellipsis">{t.title}</div>
                      {deal && <a className="small" href={hrefOf('deals', deal.id)}>{deal.name}</a>}
                    </div>
                    {t.by_agent && <Badge tone="accent"><Icon name="spark" size={11} />{AGENT_NAMES[t.by_agent] ?? 'Agent'}</Badge>}
                    <span className="small" style={t.due < today ? { color: 'var(--danger)', fontWeight: 600 } : { color: 'var(--ink-3)' }}>{relDay(t.due, today)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="col" style={{ gap: 'var(--gap)' }}>
          {prefs.dismissed.checklist !== true && done < CHECKLIST.length && (
            <Card title="Try it out" sub={`${done} of ${CHECKLIST.length}`} icon="rocket" actions={<Button kind="ghost" small icon="close" title="Hide" onClick={() => setPrefs((p) => ({ dismissed: { ...p.dismissed, checklist: true } }))} />}>
              <Progress value={(done / CHECKLIST.length) * 100} />
              <div className="check-list mt-12">
                {CHECKLIST.map((c) => (
                  <a key={c.id} className={`check-item${prefs.checklist[c.id] ? ' done' : ''}`} href={c.href ?? '#/home'} onClick={(e) => { if (c.copilot) { e.preventDefault(); ui.copilot(c.copilot); } }} style={{ color: 'inherit', textDecoration: 'none' }}>
                    <span className="tick">{prefs.checklist[c.id] && <Icon name="check" size={12} stroke={3} />}</span><span className="small">{c.label.replace(/\ba deal\b/, aDeal)}</span>
                  </a>
                ))}
              </div>
            </Card>
          )}

          <Card title="Waiting for you" icon="approvals" actions={pending.length ? <a href="#/approvals" className="small">All {pending.length}</a> : undefined}>
            {!pending.length && <Empty icon="check" title="All clear">The agents have nothing waiting.</Empty>}
            {pending.slice(0, 3).map((a) => <ApprovalCard key={a.id} a={a} compact />)}
          </Card>

          <Card title="Coming up" icon="meetings" actions={<a href="#/meetings" className="small">Calendar</a>}>
            {!meetings.length && <p className="muted small">No meetings booked.</p>}
            <div className="list">
              {meetings.map((m) => {
                const company = byId(data.companies, m.company);
                return (
                  <div key={m.id} className="list-item">
                    <div className="col" style={{ gap: 0, width: 62, flex: 'none' }}><b className="small">{relDay(m.start, today)}</b><span className="small faint">{timeLabel(m.start)}</span></div>
                    <div className="grow" style={{ minWidth: 0 }}><div className="ellipsis strong small">{m.title}</div><div className="small faint ellipsis">{company?.name ?? ''}</div></div>
                    <Button small kind="ai" icon="spark" onClick={() => setPrep(m.id)}>Prep</Button>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="What the agents did" icon="agents" actions={<a href="#/agents" className="small">Agents</a>}>
            {!logs.length && <p className="muted small">Nothing yet today.</p>}
            <div className="list">
              {logs.map((l) => (
                <div key={l.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                  <span className="tl-icon agent" style={{ width: 28, height: 28 }}><Icon name={l.actor.startsWith('workflow:') ? 'workflows' : 'spark'} size={13} /></span>
                  <div className="grow small" style={{ minWidth: 0 }}><b>{personName(snap, l.actor)}</b> <span className="faint">{l.action}</span><div className="muted" style={{ whiteSpace: 'normal' }}>{l.detail}</div></div>
                  <span className="xsmall faint">{ago(l.at)}</span>
                </div>
              ))}
            </div>
          </Card>
          {!aiOn() && <p className="faint xsmall" style={{ padding: '0 6px' }}>{HOSTED ? 'The AI is off just now, so every agent works from its rules and templates, and says so.' : 'The AI writes inside claude.ai. Here, every agent works from its rules and templates, and says so.'}</p>}
        </div>
      </div>
      {prep && <PrepModal meetingId={prep} onClose={() => setPrep(null)} />}
    </>
  );
}
