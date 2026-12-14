// A record's history and the box for adding to it. Notes, calls, emails,
// tasks and meetings are logged here; for a deal, call notes can go to the
// logging agent, which files a summary, the next step, a stage and tasks for
// a person to tick. Emails written here are logged, never sent.

import { useMemo, useState } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import { addDays, day, weekday } from '../../../src/shared/random.ts';
import type { Activity, ActivityKind, Deal, Meeting, ObjectType, Task } from '../../../src/shared/types.ts';
import { createMeeting, createTask, logActivity, nowStamp, toggleTask } from '../actions.ts';
import { aiFollowUp, applyPlan, aiOn, planFromNotes, planWithoutAi, templateFollowUp, useAi, type NotesPlan } from '../ai.ts';
import { dayLabel, relDay, timeLabel, when } from '../format.ts';
import { aiErrorText } from '../platform.ts';
import { tick } from '../prefs.ts';
import { byId, personName, useSnap, type Snapshot } from '../store.ts';
import { Badge, Button, Icon, Segmented, Tabs } from './kit.tsx';

const KIND_ICON: Record<ActivityKind, string> = { call: 'phone', email: 'mail', meeting: 'meetings', note: 'note', stage: 'stage', agent: 'spark', workflow: 'workflows', form: 'forms', sequence: 'sequences', quote: 'quotes', ticket: 'tickets' };
const KIND_LABEL: Record<ActivityKind, string> = { call: 'Call', email: 'Email', meeting: 'Meeting', note: 'Note', stage: 'Stage change', agent: 'Agent', workflow: 'Workflow', form: 'Form', sequence: 'Sequence', quote: 'Quote', ticket: 'Ticket' };

type TlFilter = 'all' | 'notes' | 'emails' | 'calls' | 'meetings' | 'updates';
const FILTERS: Record<TlFilter, ActivityKind[] | null> = { all: null, notes: ['note'], emails: ['email', 'sequence'], calls: ['call'], meetings: ['meeting'], updates: ['stage', 'agent', 'workflow', 'form', 'quote', 'ticket'] };

function linked(object: ObjectType, id: string) {
  return (a: { deal?: string | null; contact?: string | null; company?: string | null; ticket?: string | null }) =>
    object === 'deals' ? a.deal === id : object === 'contacts' ? a.contact === id : object === 'companies' ? a.company === id : a.ticket === id;
}

function Entry({ a, snap }: { a: Activity; snap: Snapshot }) {
  const [open, setOpen] = useState(false);
  const long = a.body.length > 280;
  const auto = a.by.startsWith('agent:') || a.by.startsWith('workflow:');
  const who = personName(snap, a.by);
  const contact = byId(snap.data.contacts, a.contact);
  return (
    <div className="tl-item">
      <span className={`tl-icon${auto ? ' agent' : ''}`}><Icon name={KIND_ICON[a.kind] ?? 'note'} size={15} /></span>
      <div className="tl-body">
        <div className="tl-title">
          <b>{a.subject || KIND_LABEL[a.kind]}</b>
          {a.kind === 'email' && a.direction && <Badge tone="line">{a.direction === 'in' ? 'Received' : 'Sent'}</Badge>}
          {a.kind === 'email' && a.opened && <Badge tone="ok">Opened</Badge>}
          {a.minutes ? <span className="faint small">{a.minutes} min</span> : null}
          <time title={`${dayLabel(a.at, snap.today)} ${timeLabel(a.at)}`}>{when(a.at, snap.today)}</time>
        </div>
        <div className="faint small">{KIND_LABEL[a.kind]} · {who}{contact && a.kind !== 'stage' ? ` · with ${contactName(contact)}` : ''}</div>
        {a.body && <div className="tl-text" style={!open && long ? { display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : undefined}>{a.body}</div>}
        {long && <button className="btn btn-ghost btn-sm" style={{ marginLeft: -10 }} onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Show more'}</button>}
      </div>
    </div>
  );
}

function Upcoming({ tasks, meetings, snap }: { tasks: Task[]; meetings: Meeting[]; snap: Snapshot }) {
  if (!tasks.length && !meetings.length) return null;
  return (
    <div className="inset col" style={{ gap: 6 }}>
      <span className="xsmall strong faint" style={{ textTransform: 'uppercase', letterSpacing: '.06em' }}>Coming up</span>
      {meetings.map((m) => (
        <div key={m.id} className="row small">
          <Icon name="meetings" size={14} /><span className="grow ellipsis"><b>{m.title}</b> · {relDay(m.start, snap.today)} {timeLabel(m.start)}</span><Badge tone="info">{m.where === 'video' ? 'Video' : m.where === 'phone' ? 'Phone' : 'On site'}</Badge>
        </div>
      ))}
      {tasks.map((t) => (
        <div key={t.id} className="row small">
          <input type="checkbox" className="cbox" checked={t.done} onChange={() => toggleTask(t.id)} aria-label={`Done: ${t.title}`} />
          <span className="grow ellipsis">{t.title}</span>
          {t.by_agent && <Badge tone="accent">Agent</Badge>}
          <span style={t.due < snap.today ? { color: 'var(--danger)', fontWeight: 600 } : { color: 'var(--ink-3)' }}>{relDay(t.due, snap.today)}</span>
        </div>
      ))}
    </div>
  );
}

export function Timeline({ object, id }: { object: ObjectType; id: string }) {
  const snap = useSnap();
  const [filter, setFilter] = useState<TlFilter>('all');
  const is = linked(object, id);
  const all = useMemo(() => snap.data.activities.filter(is).reverse(), [snap.version, object, id]);
  const shown = FILTERS[filter] ? all.filter((a) => FILTERS[filter]!.includes(a.kind)) : all;
  const tasks = snap.data.tasks.filter((t) => !t.done && is(t)).sort((a, b) => a.due.localeCompare(b.due));
  const meetings = snap.data.meetings.filter((m) => m.status === 'scheduled' && m.start.slice(0, 10) >= snap.today && is({ deal: m.deal, contact: m.contact, company: m.company })).sort((a, b) => a.start.localeCompare(b.start));
  const groups: [string, Activity[]][] = [];
  for (const a of shown) {
    const k = a.at.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last[0] === k) last[1].push(a);
    else groups.push([k, [a]]);
  }
  const monthName = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  return (
    <div className="col" style={{ gap: 14 }}>
      <Upcoming tasks={tasks} meetings={meetings} snap={snap} />
      <Tabs value={filter} onChange={setFilter} tabs={(Object.keys(FILTERS) as TlFilter[]).map((f) => ({ id: f, label: f === 'all' ? 'All activity' : f[0].toUpperCase() + f.slice(1), count: f === 'all' ? all.length : all.filter((a) => FILTERS[f]!.includes(a.kind)).length }))} />
      {!shown.length && <p className="muted small">Nothing logged yet.</p>}
      <div className="timeline">
        {groups.map(([k, list]) => (
          <div key={k}>
            <div className="day-sep">{k === snap.today.slice(0, 7) ? 'This month' : monthName(k)}</div>
            {list.map((a) => <Entry key={a.id} a={a} snap={snap} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Adding to it ─────────────────────────────────────────────────────────

export type ComposeTab = 'note' | 'call' | 'email' | 'task' | 'meeting';

const nextWorkday = (today: string, n: number) => day(weekday(addDays(today, n)));

function PlanReview({ plan, deal, kind, onDone, by }: { plan: NotesPlan; deal: Deal; kind: 'call' | 'meeting' | 'note'; onDone: () => void; by: 'ai' | 'rules' }) {
  const snap = useSnap();
  const [stage, setStage] = useState(Boolean(plan.stage));
  const [step, setStep] = useState(Boolean(plan.next_step));
  const [tasks, setTasks] = useState(plan.tasks.map(() => true));
  const stageLabel = snap.config.pipelines.flatMap((p) => p.stages).find((s) => s.id === plan.stage)?.label;
  return (
    <div className="ai-card col" style={{ gap: 10 }}>
      <span className="ai-mark"><Icon name="spark" size={13} />{by === 'ai' ? 'The logging agent read your notes' : 'Filed by the rules (AI not connected)'}</span>
      <div className="small"><b>Summary</b><div className="muted" style={{ whiteSpace: 'pre-wrap' }}>{plan.summary}</div></div>
      {plan.stage && <label className="row small"><input type="checkbox" className="cbox" checked={stage} onChange={() => setStage(!stage)} />Move to <b>{stageLabel}</b></label>}
      {plan.next_step && <label className="row small"><input type="checkbox" className="cbox" checked={step} onChange={() => setStep(!step)} />Next step: <b>{plan.next_step}</b>{plan.next_date && <span className="faint">by {dayLabel(plan.next_date, snap.today)}</span>}</label>}
      {plan.tasks.map((t, i) => <label key={i} className="row small"><input type="checkbox" className="cbox" checked={tasks[i]} onChange={() => setTasks(tasks.map((x, j) => (j === i ? !x : x)))} />Task: <b>{t.title}</b><span className="faint">due {relDay(t.due, snap.today)}</span></label>)}
      <div className="row"><Button kind="primary" icon="check" onClick={() => { applyPlan(deal, plan, { stage, step, tasks }, kind); tick('log'); onDone(); }}>Log it</Button><Button kind="ghost" onClick={onDone}>Cancel</Button></div>
    </div>
  );
}

/** The box at the top of a record: note, call, email, task or meeting. */
export function Composer({ object, id, tab, onTab }: { object: ObjectType; id: string; tab: ComposeTab; onTab: (t: ComposeTab) => void }) {
  const snap = useSnap();
  const ai = useAi();
  const rec = (snap.data[object] as { id: string }[]).find((r) => r.id === id) as Record<string, unknown> | undefined;
  const deal = object === 'deals' ? (rec as unknown as Deal) : null;
  const contactId = object === 'contacts' ? id : (rec?.contact as string | null) ?? null;
  const companyId = object === 'companies' ? id : (rec?.company as string | null) ?? null;
  const links = { deal: deal?.id ?? null, contact: contactId, company: companyId, ticket: object === 'tickets' ? id : null };
  const [body, setBody] = useState('');
  const [subject, setSubject] = useState('');
  const [outcome, setOutcome] = useState('Connected');
  const [minutes, setMinutes] = useState(15);
  const [due, setDue] = useState(nextWorkday(snap.today, 2));
  const [time, setTime] = useState('10:00');
  const [mkind, setMkind] = useState<Meeting['kind']>('call');
  const [where, setWhere] = useState<Meeting['where']>('video');
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<{ plan: NotesPlan; by: 'ai' | 'rules' } | null>(null);
  const [note, setNote] = useState('');
  const [to, setTo] = useState<string>(contactId ?? '');
  const reset = () => { setBody(''); setSubject(''); setPlan(null); setNote(''); };
  const people = object === 'companies' || object === 'deals' ? snap.data.contacts.filter((c) => c.company === companyId) : [];

  const fileIt = async () => {
    if (!deal || !body.trim()) return;
    setBusy(true);
    setNote('');
    try {
      if (aiOn()) setPlan({ plan: await planFromNotes(deal, body), by: 'ai' });
      else setPlan({ plan: planWithoutAi(deal, body), by: 'rules' });
    } catch (e) {
      setNote(aiErrorText(e));
      setPlan({ plan: planWithoutAi(deal, body), by: 'rules' });
    } finally {
      setBusy(false);
    }
  };
  const draft = async () => {
    setBusy(true);
    setNote('');
    try {
      if (deal && aiOn()) {
        const d = await aiFollowUp(deal);
        setSubject(d.subject);
        setBody(d.body);
      } else if (deal) {
        const d = templateFollowUp(deal, Math.floor(Math.random() * 3));
        setSubject(d.subject);
        setBody(d.body);
        setNote('Drafted from a template: the AI is not connected in this view.');
      } else {
        const c = byId(snap.data.contacts, to);
        const me = snap.config.team.find((m) => m.id === snap.config.me)?.name.split(' ')[0] ?? '';
        setSubject(`Following up from ${snap.ws.profile.name}`);
        setBody(`Hi ${c?.first ?? 'there'},\n\nThanks again for your time. I said I would follow up with a few details, so here they are.\n\nWould a short call next week help?\n\n${me}`);
      }
    } catch (e) {
      setNote(aiErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="row" style={{ marginBottom: 10 }}>
        <Segmented<ComposeTab> label="Add" value={tab} onChange={(t) => { onTab(t); setPlan(null); }} options={[
          { id: 'note', label: 'Note', icon: 'note' }, { id: 'call', label: 'Call', icon: 'phone' }, { id: 'email', label: 'Email', icon: 'mail' }, { id: 'task', label: 'Task', icon: 'tasks' }, { id: 'meeting', label: 'Meeting', icon: 'meetings' },
        ]} />
      </div>
      {plan && deal ? (
        <PlanReview plan={plan.plan} deal={deal} kind={tab === 'call' ? 'call' : tab === 'meeting' ? 'meeting' : 'note'} by={plan.by} onDone={reset} />
      ) : (
        <div className="col" style={{ gap: 8 }}>
          {tab === 'call' && (
            <div className="row wrap">
              <select className="select input-sm" style={{ width: 170 }} value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Outcome">{['Connected', 'Left a voicemail', 'No answer', 'Wrong number', 'Busy'].map((o) => <option key={o}>{o}</option>)}</select>
              <input className="input input-sm" style={{ width: 90 }} type="number" min={1} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} aria-label="Minutes" /><span className="faint small">minutes</span>
            </div>
          )}
          {tab === 'email' && (
            <>
              {people.length > 0 && <select className="select input-sm" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To"><option value="">Choose who it is to</option>{people.map((c) => <option key={c.id} value={c.id}>{contactName(c)} · {c.email}</option>)}</select>}
              <input className="input" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />
            </>
          )}
          {(tab === 'task' || tab === 'meeting') && <input className="input" placeholder={tab === 'task' ? 'What needs doing?' : 'Meeting title'} value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Title" />}
          {tab === 'task' && (
            <div className="row wrap"><span className="faint small">Due</span><input className="input input-sm" style={{ width: 160 }} type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due" /></div>
          )}
          {tab === 'meeting' && (
            <div className="row wrap">
              <input className="input input-sm" style={{ width: 150 }} type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Date" />
              <input className="input input-sm" style={{ width: 110 }} type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time" />
              <select className="select input-sm" style={{ width: 120 }} value={mkind} onChange={(e) => setMkind(e.target.value as Meeting['kind'])} aria-label="Kind">{(['discovery', 'demo', 'proposal', 'review', 'onboarding', 'qbr', 'call'] as const).map((k) => <option key={k} value={k}>{k === 'qbr' ? 'Quarterly review' : k[0].toUpperCase() + k.slice(1)}</option>)}</select>
              <select className="select input-sm" style={{ width: 110 }} value={where} onChange={(e) => setWhere(e.target.value as Meeting['where'])} aria-label="Where"><option value="video">Video</option><option value="phone">Phone</option><option value="onsite">On site</option></select>
              <select className="select input-sm" style={{ width: 90 }} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} aria-label="Length">{[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}</select>
            </div>
          )}
          {tab !== 'task' && <textarea className="textarea" rows={tab === 'email' ? 7 : 3} placeholder={tab === 'note' ? 'Write a note…' : tab === 'call' ? 'What was said? Start a line with "Next:" for the next step.' : tab === 'email' ? 'Write your email…' : 'Agenda (optional)'} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Body" />}
          {note && <p className="small faint">{note}</p>}
          <div className="row wrap">
            {tab === 'note' && <Button kind="primary" disabled={!body.trim()} onClick={() => { logActivity({ kind: 'note', subject: 'Note', body, ...links }); reset(); }}>Save note</Button>}
            {tab === 'call' && <Button kind="primary" disabled={!body.trim() && outcome === 'Connected'} onClick={() => { logActivity({ kind: 'call', subject: `Call: ${outcome.toLowerCase()}`, body, minutes, direction: 'out', ...links }); tick('log'); reset(); }}>Log call</Button>}
            {tab === 'call' && deal && <Button kind="ai" icon="spark" busy={busy} disabled={!body.trim()} onClick={fileIt}>{ai === 'on' ? 'Let AI file it' : 'File it for me'}</Button>}
            {tab === 'email' && <Button kind="primary" icon="send" disabled={!body.trim() || !subject.trim()} onClick={() => { logActivity({ kind: 'email', subject, body: `${body}\n\n(Written in the demo: in the live CRM this goes from your mailbox. Nothing was sent.)`, direction: 'out', ...links, contact: to || links.contact }, undefined, 'Logged in the demo: nothing was sent'); reset(); }}>Send (demo)</Button>}
            {tab === 'email' && <Button kind="ai" icon="spark" busy={busy} onClick={draft}>{deal ? 'Draft a follow-up' : 'Draft for me'}</Button>}
            {tab === 'task' && <Button kind="primary" disabled={!subject.trim()} onClick={() => { createTask({ title: subject, due, ...links }); reset(); }}>Add task</Button>}
            {tab === 'meeting' && <Button kind="primary" disabled={!subject.trim()} onClick={() => { createMeeting({ title: subject, start: `${due}T${time}`, minutes, kind: mkind, where, owner: snap.config.me, ...links }); if (body.trim()) logActivity({ kind: 'note', subject: `Agenda: ${subject}`, body, ...links, at: nowStamp() }, undefined, false); reset(); }}>Book meeting</Button>}
            {tab === 'email' && <span className="faint small">Nothing leaves the demo.</span>}
          </div>
        </div>
      )}
    </div>
  );
}

