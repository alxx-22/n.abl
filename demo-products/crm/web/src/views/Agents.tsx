// The AI agents: what each watches for, whether it only suggests or may act
// on low-risk changes by itself, its own settings, and everything it has done.
// Emails and replies always wait for a person, whatever the setting.

import { useState } from 'react';
import { AGENTS, AGENT_NAMES } from '../../../src/shared/agents.ts';
import { addDays, day } from '../../../src/shared/random.ts';
import type { AgentMode, AgentSettings } from '../../../src/shared/types.ts';
import { setConfig } from '../actions.ts';
import { useAi } from '../ai.ts';
import { plural, when } from '../format.ts';
import { hrefOf } from '../records.ts';
import { useSnap } from '../store.ts';
import { Badge, Card, Empty, Icon, PageHead, Segmented, Stat, Toggle } from '../ui/kit.tsx';
import { AGENT_ICON } from './Approvals.tsx';

/** Minutes a person would have spent doing it by hand: a deliberately modest guess. */
/** Rough minutes a person would spend on one piece of each agent's work, for "Time saved". */
const MINUTES: Record<string, number> = { chaser: 6, hygiene: 1, qualifier: 3, triage: 2, renewals: 4, steward: 15, coach: 3, logger: 5, prep: 10, forecaster: 30 };
/** Agents that only ever draft or write: no "act on its own" switch. */
const DRAFT_ONLY = new Set(['chaser', 'prep', 'forecaster']);

export function Agents() {
  const snap = useSnap();
  const ai = useAi();
  const [log, setLog] = useState<string>('all');
  const agents = snap.config.agents;
  const on = AGENTS.filter((a) => agents[a.id].on).length;
  const pending = snap.approvals.filter((a) => a.status === 'pending');
  const weekAgo = day(addDays(snap.today, -7));
  const monthAgo = day(addDays(snap.today, -30));
  const logs = snap.data.logs.filter((l) => l.actor.startsWith('agent:')).sort((a, b) => b.at.localeCompare(a.at));
  // Everything an agent did counts, whether it acted alone or a person approved it; the seeded
  // history is the work done before the visitor arrived. Dismissed suggestions saved no one anything.
  const work = logs.filter((l) => l.action !== 'dismissed');
  const ownWeek = work.filter((l) => l.action !== 'approved' && l.at.slice(0, 10) >= weekAgo).length;
  const done = work.filter((l) => l.at.slice(0, 10) >= monthAgo);
  const saved = done.reduce((s, l) => s + (MINUTES[l.actor.slice(6)] ?? 2), 0);
  const set = <K extends keyof AgentSettings>(id: K, patch: Partial<AgentSettings[K]>, toast: string) => setConfig((c) => ({ ...c, agents: { ...c.agents, [id]: { ...c.agents[id], ...patch } } }), toast);
  const shownLogs = logs.filter((l) => log === 'all' || l.actor === `agent:${log}`).slice(0, 40);

  return (
    <div className="page-inner">
      <PageHead title="AI agents" lede="Ten agents watch the CRM as things change. Each either suggests, and you approve, or acts on its own for small, safe changes you can undo. Emails and replies always wait for you, and nothing is ever sent from the demo." actions={<a className="btn btn-primary" href="#/approvals"><Icon name="approvals" size={15} />{plural(pending.length, 'suggestion')} waiting</a>} />
      <div className="grid g-4">
        <Card><Stat label="Agents on" value={`${on} of ${AGENTS.length}`} icon="agents" hint={ai === 'on' ? 'Drafts written by the AI' : 'Drafts from templates in this view'} /></Card>
        <Card><Stat label="Waiting for you" value={pending.length} icon="approvals" hint={`${pending.filter((a) => a.risk === 'low').length} are small, safe changes`} /></Card>
        <Card><Stat label="Done on their own, 7 days" value={ownWeek} icon="spark" hint="Small changes, each undoable" /></Card>
        <Card><Stat label="Time saved, 30 days" value={saved >= 60 ? `${(saved / 60).toFixed(1)} h` : `${saved} min`} icon="clock" hint={`An estimate, from ${plural(done.length, 'action')}`} /></Card>
      </div>
      <div className="grid g-2 mt-16">
        {AGENTS.map((a) => {
          const s = agents[a.id];
          const waiting = pending.filter((x) => x.agent === a.id).length;
          const last = logs.find((l) => l.actor === `agent:${a.id}`);
          return (
            <section key={a.id} className="card col" style={{ gap: 12, opacity: s.on ? 1 : 0.72 }}>
              <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
                <span className="who" style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', color: 'var(--accent-ink)', flex: 'none' }}><Icon name={AGENT_ICON[a.id] ?? 'agent'} size={19} /></span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}><b>{a.name}</b>{s.on && s.mode === 'auto' && !DRAFT_ONLY.has(a.id) && <Badge tone="accent">Acts on its own</Badge>}</div>
                  <p className="small muted mt-4">{a.does}</p>
                </div>
                <Toggle on={s.on} label={`${a.name} on`} onChange={(v) => set(a.id, { on: v } as never, `${a.name} ${v ? 'on' : 'off'}`)} />
              </div>
              {s.on && (
                <>
                  <div className="row wrap" style={{ gap: 10 }}>
                    {!DRAFT_ONLY.has(a.id) && <Segmented label="Mode" value={s.mode} onChange={(m: AgentMode) => set(a.id, { mode: m } as never, m === 'auto' ? `${a.name} now acts on small changes itself` : `${a.name} now only suggests`)} options={[{ id: 'suggest', label: 'Suggest' }, { id: 'auto', label: 'Act' }]} />}
                    {a.id === 'chaser' && <Setting label="Quiet after" unit="days" value={agents.chaser.quiet_days} min={3} max={60} onChange={(v) => set('chaser', { quiet_days: v }, 'Saved')} />}
                    {a.id === 'hygiene' && <Setting label="Stuck after" unit="days in a stage" value={agents.hygiene.stuck_days} min={7} max={120} onChange={(v) => set('hygiene', { stuck_days: v }, 'Saved')} />}
                    {a.id === 'renewals' && <Setting label="Open renewals" unit="days ahead" value={agents.renewals.days} min={30} max={180} onChange={(v) => set('renewals', { days: v }, 'Saved')} />}
                    {a.id === 'qualifier' && (
                      <label className="row small" style={{ gap: 6 }}>New leads go to
                        <select className="select input-sm" style={{ width: 150 }} value={agents.qualifier.assign} onChange={(e) => set('qualifier', { assign: e.target.value as 'round_robin' | 'me' }, 'Saved')}>
                          <option value="round_robin">the sales team in turn</option><option value="me">me</option>
                        </select>
                      </label>
                    )}
                  </div>
                  <p className="xsmall faint"><Icon name="shield" size={11} /> {a.acts}</p>
                </>
              )}
              <div className="row wrap xsmall" style={{ gap: 10, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                {waiting > 0 ? <a href={`#/approvals?agent=${a.id}`}><b>{waiting} waiting</b></a> : <span className="faint">Nothing waiting</span>}
                <span className="spacer" />
                <span className="faint ellipsis" style={{ maxWidth: '60%' }}>{last ? `Last: ${last.detail} · ${when(last.at, snap.today)}` : 'No actions yet'}</span>
              </div>
            </section>
          );
        })}
      </div>
      <Card className="mt-16" title="What the agents did" icon="activity" actions={
        <select className="select input-sm" style={{ width: 200 }} value={log} onChange={(e) => setLog(e.target.value)} aria-label="Agent">
          <option value="all">Every agent</option>
          {AGENTS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      }>
        {shownLogs.map((l) => (
          <div key={l.id} className="list-item">
            <Icon name={AGENT_ICON[l.actor.slice(6)] ?? 'agent'} size={15} />
            <span className="grow" style={{ minWidth: 0 }}>
              <span className="small ellipsis" style={{ display: 'block' }}><b>{AGENT_NAMES[l.actor.slice(6)] ?? l.actor}</b> {l.action === 'applied' ? 'did' : l.action} · {l.object && l.object !== 'conversations' && l.record ? <a href={hrefOf(l.object, l.record)}>{l.detail}</a> : l.detail}</span>
            </span>
            <Badge tone={l.action === 'applied' ? 'accent' : l.action === 'dismissed' ? 'plain' : 'ok'}>{l.action === 'applied' ? 'On its own' : l.action === 'approved' ? 'You approved' : l.action}</Badge>
            <span className="xsmall faint" style={{ width: 90, textAlign: 'right' }}>{when(l.at, snap.today)}</span>
          </div>
        ))}
        {!shownLogs.length && <Empty icon="activity" title="Nothing yet">Approve a suggestion, or set an agent to act, and its work shows here.</Empty>}
      </Card>
    </div>
  );
}

function Setting({ label, unit, value, min, max, onChange }: { label: string; unit: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [v, setV] = useState(String(value));
  return (
    <label className="row small" style={{ gap: 6 }}>{label}
      <input className="input input-sm num" type="number" min={min} max={max} style={{ width: 64 }} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { const n = Math.min(max, Math.max(min, Number(v) || value)); setV(String(n)); if (n !== value) onChange(n); }} />
      <span className="faint">{unit}</span>
    </label>
  );
}

