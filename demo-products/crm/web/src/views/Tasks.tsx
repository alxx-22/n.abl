// Tasks, grouped by when they are due, with a call queue that works through
// today's calls one at a time: the person, the deal, the last touch, then
// log the call and move on.

import { useMemo, useState } from 'react';
import { AGENT_NAMES, contactName } from '../../../src/shared/agents.ts';
import { lastTouch } from '../../../src/shared/insights.ts';
import { dealStage } from '../../../src/shared/objects.ts';
import { addDays, day } from '../../../src/shared/random.ts';
import type { Task } from '../../../src/shared/types.ts';
import { createTask, logActivity, toggleTask, updateTask } from '../actions.ts';
import { dayLabel, money, plural, relDay, when } from '../format.ts';
import { contactOptions, hrefOf } from '../records.ts';
import { setQuery, useRoute } from '../router.ts';
import { byId, member, store, useSnap, type Snapshot } from '../store.ts';
import { Avatar, Badge, Button, Card, Empty, Field, Icon, Modal, PageHead, Segmented, Tabs } from '../ui/kit.tsx';

const KIND_ICON: Record<Task['kind'], string> = { todo: 'tasks', call: 'phone', email: 'mail', linkedin: 'link' };
const KIND_LABEL: Record<Task['kind'], string> = { todo: 'To-do', call: 'Call', email: 'Email', linkedin: 'LinkedIn' };
const PRIORITY_TONE = { low: 'plain', medium: 'line', high: 'warn' } as const;

function bucket(t: Task, today: string): string {
  if (t.done) return 'Done';
  if (t.due < today) return 'Overdue';
  if (t.due === today) return 'Today';
  if (t.due === day(addDays(today, 1))) return 'Tomorrow';
  if (t.due <= day(addDays(today, 7))) return 'Next 7 days';
  return 'Later';
}
const ORDER = ['Overdue', 'Today', 'Tomorrow', 'Next 7 days', 'Later', 'Done'];

export function Tasks() {
  const snap = useSnap();
  const route = useRoute();
  const [tab, setTab] = useState<'due' | 'upcoming' | 'done' | 'all'>('due');
  const [who, setWho] = useState<string>(snap.config.me);
  const [kind, setKind] = useState<'all' | Task['kind']>('all');
  const [agentOnly, setAgentOnly] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [queue, setQueue] = useState<Task[] | null>(null);
  const creating = route.query.get('new') === '1';

  const list = useMemo(() => snap.data.tasks
    .filter((t) => who === 'all' || t.owner === who)
    .filter((t) => kind === 'all' || t.kind === kind)
    .filter((t) => !agentOnly || t.by_agent)
    .filter((t) => tab === 'all' || (tab === 'done' ? t.done : !t.done && (tab === 'due' ? t.due <= snap.today : t.due > snap.today)))
    .sort((a, b) => (a.done === b.done ? (tab === 'done' ? b.due.localeCompare(a.due) : a.due.localeCompare(b.due)) : a.done ? 1 : -1)), [snap.version, who, kind, agentOnly, tab]);
  const groups = ORDER.map((g) => ({ g, rows: list.filter((t) => bucket(t, snap.today) === g) })).filter((x) => x.rows.length);
  const mineDue = snap.data.tasks.filter((t) => !t.done && t.owner === snap.config.me && t.due <= snap.today);
  const calls = mineDue.filter((t) => t.kind === 'call');
  const selected = list.filter((t) => sel.has(t.id));
  const flip = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const bulk = (patch: Partial<Task>, toast: string) => { store().batch(() => { for (const t of selected) store().stage('tasks', { ...t, ...patch }); }, toast); setSel(new Set()); };

  return (
    <div className="page-inner">
      <PageHead title="Tasks" lede={`${plural(mineDue.length, 'task')} due for you today or overdue${calls.length ? `, ${plural(calls.length, 'call')} among them` : ''}. Agents add tasks here too, marked with who suggested them.`} actions={
        <>
          {calls.length > 0 && <Button icon="phone" onClick={() => setQueue(calls)}>Start call queue ({calls.length})</Button>}
          {mineDue.length > 0 && <Button icon="play" onClick={() => setQueue(mineDue)}>Work through today</Button>}
          <Button kind="primary" icon="plus" onClick={() => setQuery({ new: '1' })}>New task</Button>
        </>
      } />
      <div className="toolbar">
        <Tabs value={tab} onChange={(t) => { setTab(t); setSel(new Set()); }} tabs={[{ id: 'due', label: 'Due', count: snap.data.tasks.filter((t) => !t.done && t.due <= snap.today && (who === 'all' || t.owner === who)).length }, { id: 'upcoming', label: 'Upcoming' }, { id: 'done', label: 'Done' }, { id: 'all', label: 'All' }]} />
        <span className="spacer" />
        <select className="select input-sm" style={{ width: 170 }} value={who} onChange={(e) => setWho(e.target.value)} aria-label="Whose tasks">
          <option value="all">Everyone</option>
          {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.id === snap.config.me ? `${m.name} (me)` : m.name}</option>)}
        </select>
        <Segmented label="Kind" value={kind} onChange={setKind} options={[{ id: 'all', label: 'All' }, ...(['call', 'email', 'todo', 'linkedin'] as const).map((k) => ({ id: k, label: KIND_LABEL[k], icon: KIND_ICON[k] }))]} />
        <button className={`chip${agentOnly ? ' on' : ''}`} onClick={() => setAgentOnly(!agentOnly)}><Icon name="spark" size={12} />From agents</button>
      </div>
      {selected.length > 0 && (
        <div className="bulkbar mt-12">
          <b className="small">{selected.length} selected</b>
          <Button small icon="check" onClick={() => bulk({ done: true }, `${plural(selected.length, 'task')} done`)}>Complete</Button>
          <Button small icon="calendar" onClick={() => bulk({ due: day(addDays(snap.today, 1)) }, 'Moved to tomorrow')}>Tomorrow</Button>
          <Button small onClick={() => bulk({ due: day(addDays(snap.today, 7)) }, 'Moved to next week')}>Next week</Button>
          <select className="select input-sm" style={{ width: 160 }} value="" onChange={(e) => e.target.value && bulk({ owner: e.target.value }, `Given to ${member(snap, e.target.value)?.name}`)} aria-label="Assign to">
            <option value="">Assign to…</option>
            {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <span className="spacer" />
          <Button small kind="ghost" onClick={() => setSel(new Set())}>Clear</Button>
        </div>
      )}
      <Card className="mt-16">
        {groups.map(({ g, rows }) => (
          <div key={g} style={{ marginBottom: 14 }}>
            <div className="row" style={{ padding: '4px 4px 6px', borderBottom: '1px solid var(--line)' }}>
              <b className="small" style={{ color: g === 'Overdue' ? 'var(--danger)' : undefined }}>{g}</b><span className="xsmall faint">{rows.length}</span>
            </div>
            {rows.slice(0, 80).map((t) => <TaskRow key={t.id} t={t} snap={snap} selected={sel.has(t.id)} onSelect={() => flip(t.id)} />)}
          </div>
        ))}
        {!groups.length && <Empty icon="tasks" title={tab === 'due' ? 'All clear' : 'No tasks here'}>{tab === 'due' ? 'Nothing due. The agents add tasks when deals need a nudge.' : 'Try another tab or filter.'}</Empty>}
      </Card>
      {creating && <NewTask onClose={() => setQuery({ new: null, deal: null, contact: null })} deal={route.query.get('deal')} contact={route.query.get('contact')} />}
      {queue && <Queue tasks={queue} onClose={() => setQueue(null)} />}
    </div>
  );
}

function related(snap: Snapshot, t: Task): { href: string; label: string } | null {
  const deal = byId(snap.data.deals, t.deal);
  if (deal) return { href: hrefOf('deals', deal.id), label: deal.name };
  const c = byId(snap.data.contacts, t.contact);
  if (c) return { href: hrefOf('contacts', c.id), label: contactName(c) };
  const k = byId(snap.data.tickets, t.ticket);
  if (k) return { href: hrefOf('tickets', k.id), label: `#${k.number} ${k.subject}` };
  const co = byId(snap.data.companies, t.company);
  if (co) return { href: hrefOf('companies', co.id), label: co.name };
  return null;
}

function TaskRow({ t, snap, selected, onSelect }: { t: Task; snap: Snapshot; selected: boolean; onSelect: () => void }) {
  const [dating, setDating] = useState(false);
  const rel = related(snap, t);
  const owner = member(snap, t.owner);
  const late = !t.done && t.due < snap.today;
  return (
    <div className="list-item" style={{ gap: 10 }}>
      <input type="checkbox" className="cbox" checked={selected} onChange={onSelect} aria-label="Select" />
      <button className="tick-btn" onClick={() => toggleTask(t.id)} title={t.done ? 'Reopen' : 'Mark done'} style={{ width: 22, height: 22, borderRadius: '50%', border: `1.5px solid ${t.done ? 'transparent' : 'var(--line-strong)'}`, background: t.done ? 'var(--status-good)' : 'transparent', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer', flex: 'none' }}>{t.done && <Icon name="check" size={13} />}</button>
      <Icon name={KIND_ICON[t.kind]} size={15} />
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="small strong ellipsis" style={{ display: 'block', textDecoration: t.done ? 'line-through' : undefined, color: t.done ? 'var(--ink-3)' : undefined }}>{t.title}</span>
        <span className="xsmall faint row" style={{ gap: 6 }}>
          {rel && <a href={rel.href} className="ellipsis">{rel.label}</a>}
          {t.by_agent && <span className="row" style={{ gap: 3 }}><Icon name="spark" size={10} />{AGENT_NAMES[t.by_agent] ?? t.by_agent}</span>}
        </span>
      </span>
      {t.priority === 'high' && <Badge tone={PRIORITY_TONE.high}>High</Badge>}
      {dating ? (
        <input className="input input-sm" type="date" autoFocus defaultValue={t.due} style={{ width: 150 }} onBlur={(e) => { setDating(false); if (e.target.value && e.target.value !== t.due) updateTask(t.id, { due: e.target.value }); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setDating(false); }} aria-label="Due date" />
      ) : (
        <button className="btn btn-ghost btn-sm" style={{ color: late ? 'var(--danger)' : undefined, minWidth: 96 }} onClick={() => setDating(true)} title="Change the due date">{relDay(t.due, snap.today)}</button>
      )}
      {owner && <Avatar name={owner.name} colour={owner.colour} size={24} />}
    </div>
  );
}

function NewTask({ onClose, deal: dealId, contact: contactId }: { onClose: () => void; deal: string | null; contact: string | null }) {
  const snap = useSnap();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<Task['kind']>('todo');
  const [due, setDue] = useState(day(addDays(snap.today, 1)));
  const [priority, setPriority] = useState<Task['priority']>('medium');
  const [owner, setOwner] = useState(snap.config.me);
  const [deal, setDeal] = useState(dealId ?? '');
  const [contact, setContact] = useState(contactId ?? byId(snap.data.deals, dealId)?.contact ?? '');
  const save = () => {
    const d = byId(snap.data.deals, deal);
    createTask({ title: title.trim(), kind, due, priority, owner, deal: deal || null, contact: contact || null, company: d?.company ?? byId(snap.data.contacts, contact)?.company ?? null });
    onClose();
  };
  return (
    <Modal title="New task" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon="plus" disabled={!title.trim()} onClick={save}>Add task</Button></>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label="What needs doing"><input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && title.trim() && save()} placeholder="Call to confirm the start date" /></Field>
        <Segmented label="Kind" value={kind} onChange={setKind} options={(['todo', 'call', 'email', 'linkedin'] as const).map((k) => ({ id: k, label: KIND_LABEL[k], icon: KIND_ICON[k] }))} />
        <div className="grid g-3" style={{ gap: 10 }}>
          <Field label="Due">
            <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="Priority"><select className="select" value={priority} onChange={(e) => setPriority(e.target.value as Task['priority'])}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></Field>
          <Field label="Owner"><select className="select" value={owner} onChange={(e) => setOwner(e.target.value)}>{snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        </div>
        <div className="row wrap" style={{ gap: 6 }}>
          {[['Today', 0], ['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7]].map(([l, n]) => <button key={l} type="button" className={`chip${due === day(addDays(snap.today, Number(n))) ? ' on' : ''}`} onClick={() => setDue(day(addDays(snap.today, Number(n))))}>{l}</button>)}
        </div>
        <div className="grid g-2" style={{ gap: 10 }}>
          <Field label={snap.config.terms.deal}>
            <select className="select" value={deal} onChange={(e) => { setDeal(e.target.value); const d = byId(snap.data.deals, e.target.value); if (d) setContact(d.contact); }}>
              <option value="">None</option>
              {snap.data.deals.slice(0, 300).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label={snap.config.terms.contact}>
            <select className="select" value={contact} onChange={(e) => setContact(e.target.value)}>
              <option value="">None</option>
              {contactOptions(snap, byId(snap.data.deals, deal)?.company).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}

/** One task at a time, with what you need to hand. */
function Queue({ tasks, onClose }: { tasks: Task[]; onClose: () => void }) {
  const snap = useSnap();
  const [i, setI] = useState(0);
  const [notes, setNotes] = useState('');
  const [done, setDone] = useState(0);
  const t = tasks[i];
  if (!t) {
    return (
      <Modal title="Queue finished" onClose={onClose} footer={<Button kind="primary" onClick={onClose}>Close</Button>}>
        <Empty icon="trophy" title={`${plural(done, 'task')} done`}>{tasks.length - done > 0 ? `${plural(tasks.length - done, 'task')} skipped; they stay on your list.` : 'Your list for today is clear.'}</Empty>
      </Modal>
    );
  }
  const contact = byId(snap.data.contacts, t.contact ?? byId(snap.data.deals, t.deal)?.contact);
  const deal = byId(snap.data.deals, t.deal);
  const company = byId(snap.data.companies, t.company ?? contact?.company ?? deal?.company);
  const touch = deal ? lastTouch(store().ctx(), 'deal', deal.id) : contact ? lastTouch(store().ctx(), 'contact', contact.id) : null;
  const last = snap.data.activities.filter((a) => (deal && a.deal === deal.id) || (contact && a.contact === contact.id)).sort((a, b) => b.at.localeCompare(a.at))[0];
  const next = () => { setNotes(''); setI(i + 1); };
  const finish = () => {
    store().batch(() => {
      if (notes.trim()) logActivity({ kind: t.kind === 'email' ? 'email' : t.kind === 'call' ? 'call' : 'note', subject: t.title, body: notes.trim(), deal: t.deal, contact: contact?.id ?? null, company: company?.id ?? null, direction: 'out' }, snap.config.me, false);
      toggleTask(t.id);
    });
    setDone(done + 1);
    next();
  };
  return (
    <Modal wide title={<span className="row" style={{ gap: 8 }}><Icon name={KIND_ICON[t.kind]} size={16} />{t.title}</span>} onClose={onClose} footer={
      <div className="row" style={{ width: '100%' }}>
        <span className="small faint">{i + 1} of {tasks.length}</span>
        <span className="spacer" />
        <Button kind="ghost" onClick={next}>Skip</Button>
        <Button kind="primary" icon="check" onClick={finish}>{notes.trim() ? 'Log and next' : 'Done, next'}</Button>
      </div>
    }>
      <div className="grid g-2" style={{ gap: 16 }}>
        <div className="col" style={{ gap: 10 }}>
          {contact ? (
            <div className="row" style={{ gap: 12 }}>
              <Avatar name={contactName(contact)} size={44} />
              <div className="grow">
                <a href={hrefOf('contacts', contact.id)} onClick={onClose}><b>{contactName(contact)}</b></a>
                <div className="small muted">{contact.title}{company ? ` · ${company.name}` : ''}</div>
              </div>
            </div>
          ) : company ? <b>{company.name}</b> : <span className="faint small">Not linked to anyone</span>}
          {contact?.phone && <a className="btn" href={`tel:${contact.phone.replace(/\s/g, '')}`}><Icon name="phone" size={15} />{contact.phone}</a>}
          {contact?.email && <div className="small"><Icon name="mail" size={13} /> {contact.email}</div>}
          {deal && (
            <div className="inset" style={{ padding: 12, borderRadius: 12 }}>
              <a href={hrefOf('deals', deal.id)} onClick={onClose}><b className="small">{deal.name}</b></a>
              <div className="xsmall muted mt-4">{dealStage(snap.config, deal)?.label} · {money(deal.value)} · closes {dayLabel(deal.close, snap.today)}</div>
              {deal.next_step && <div className="xsmall mt-4">Next step: {deal.next_step}</div>}
            </div>
          )}
          {last && <div className="small"><span className="faint">Last touch {touch ? when(touch, snap.today) : ''}:</span> {last.subject}</div>}
          {t.notes && <p className="small muted">{t.notes}</p>}
        </div>
        <Field label={t.kind === 'call' ? 'How did the call go?' : 'Notes'} hint="Optional. Saved to the timeline when you move on.">
          <textarea className="textarea" rows={8} autoFocus value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t.kind === 'call' ? 'Spoke to them about…' : ''} />
        </Field>
      </div>
    </Modal>
  );
}
