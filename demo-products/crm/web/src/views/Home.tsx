// Today: what the agents did, what needs a person, and the numbers.

import { briefing, contactName, forecast, stageOf } from '../../../src/shared/agents.ts';
import { daysBetween } from '../../../src/shared/random.ts';
import { Card, useUi } from '../App.tsx';
import { useAi } from '../ai.ts';
import { approve, toggleTask } from '../actions.ts';
import { byId, personName, store, useSnap } from '../store.ts';
import { ACTIVITY_ICON, Badge, Button, Empty, Icon, money, when } from '../ui.tsx';

export function Home() {
  const snap = useSnap();
  const ui = useUi();
  const ai = useAi();
  const ctx = store().ctx();
  const me = snap.config.team.find((m) => m.id === snap.config.me)!;
  const f = forecast(ctx);
  const top = briefing(ctx);
  const pending = snap.approvals.filter((a) => a.status === 'pending');
  const agentActs = snap.data.activities.filter((a) => a.by.startsWith('agent:') && daysBetween(a.at.slice(0, 10), snap.today) <= 7);
  const due = snap.data.tasks.filter((t) => !t.done && t.due <= snap.today).sort((a, b) => a.due.localeCompare(b.due));
  const won = snap.data.deals.filter((d) => stageOf(snap.config, d.stage)?.kind === 'won').length;
  const lost = snap.data.deals.filter((d) => stageOf(snap.config, d.stage)?.kind === 'lost').length;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const recent = [...snap.data.activities].reverse().slice(0, 7);

  return (
    <>
      <div className="hello">
        <h1>{greet}, {me.name.split(' ')[0]}</h1>
        <p className="muted">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · {snap.ws.profile.name}</p>
      </div>

      <section className="card agent-strip">
        <span className="pulse" aria-hidden="true" />
        <div className="grow">
          <b>Your agents this week:</b> logged {agentActs.filter((a) => a.by === 'agent:logger').length} calls and meetings, found {pending.filter((a) => a.agent === 'chaser').length} {snap.config.terms.deals.toLowerCase()} gone quiet and {pending.filter((a) => a.agent === 'hygiene').length} records to tidy.
          <div className="small muted">Nothing goes out without your approval. {ai === 'on' ? 'AI is on: drafts are written in your voice.' : ai === 'off' ? 'AI is off in this view: drafts use templates.' : ''}</div>
        </div>
        <Button kind="primary" onClick={() => ui.go('approvals')}>Review {pending.length} {pending.length === 1 ? 'item' : 'items'}</Button>
      </section>

      <div className="stats">
        <Stat label="Open pipeline" value={money(f.open, true)} note={`${f.count} ${snap.config.terms.deals.toLowerCase()}`} />
        <Stat label="Weighted forecast" value={money(f.weighted, true)} note="by stage probability" />
        <Stat label="Won this month" value={money(f.wonThisMonth, true)} note={`${money(f.wonQuarter, true)} in 90 days`} />
        <Stat label="Win rate" value={`${won + lost ? Math.round((won / (won + lost)) * 100) : 0}%`} note={`${won} won, ${lost} lost`} />
      </div>

      <section className="stack">
        <div className="spread"><h2>Worth your time today</h2><Button small kind="ghost" icon="spark" onClick={() => ui.openCopilot('What should I focus on today, and why?')}>Ask why</Button></div>
        <div className="brief">
          {top.map(({ deal, why }) => {
            const company = byId(snap.data.companies, deal.company);
            return (
              <button key={deal.id} type="button" className="card brief-item" onClick={() => ui.openRecord('deal', deal.id)}>
                <div className="spread"><span className="cell-main">{company?.name}</span><span className="num cell-main">{money(deal.value)}</span></div>
                <div className="small muted">{deal.name} · {stageOf(snap.config, deal.stage)?.label}</div>
                <div className="brief-why"><Icon name="spark" size={14} /> {why}</div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="cols">
        <Card title="Waiting for your approval" action={<Button small kind="ghost" onClick={() => ui.go('approvals')}>See all</Button>}>
          {pending.length === 0 ? <Empty>Nothing waiting. Your agents will put drafts here.</Empty> : (
            <div className="list">
              {pending.slice(0, 4).map((a) => (
                <div className="list-item" key={a.id}>
                  <span className="feed-icon agent"><Icon name={a.kind === 'send_email' ? 'mail' : 'agent'} size={16} /></span>
                  <div className="grow">
                    <div>{a.title}</div>
                    <div className="small muted">{a.why}</div>
                  </div>
                  {a.kind === 'send_email' ? <Button small onClick={() => ui.go('approvals')}>Review</Button> : <Button small kind="primary" onClick={() => approve(a)}>Approve</Button>}
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title="Tasks due" action={<Button small kind="ghost" onClick={() => ui.go('tasks')}>All tasks</Button>}>
          {due.length === 0 ? <Empty>Nothing due today.</Empty> : (
            <div className="list">
              {due.slice(0, 6).map((t) => (
                <div className="list-item" key={t.id}>
                  <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} aria-label={`Done: ${t.title}`} style={{ width: 20, height: 20, marginTop: 2 }} />
                  <div className="grow">
                    <div>{t.title}</div>
                    <div className="small muted">{t.due < snap.today ? <Badge tone="danger">Overdue</Badge> : <Badge tone="accent">Today</Badge>} {t.by_agent ? `· set by the ${t.by_agent} agent` : ''}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Latest activity">
        <div className="list">
          {recent.map((a) => {
            const contact = byId(snap.data.contacts, a.contact);
            return (
              <div className="list-item" key={a.id}>
                <span className={`feed-icon${a.by.startsWith('agent:') ? ' agent' : ''}`}><Icon name={ACTIVITY_ICON[a.kind]} size={16} /></span>
                <div className="grow">
                  <div>{a.subject}</div>
                  <div className="small muted">{personName(snap, a.by)}{contact ? ` · ${contactName(contact)}` : ''} · {when(a.at, snap.today)}</div>
                </div>
                {a.deal && <Button small kind="ghost" onClick={() => ui.openRecord('deal', a.deal!)}>Open</Button>}
              </div>
            );
          })}
        </div>
      </Card>
    </>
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
