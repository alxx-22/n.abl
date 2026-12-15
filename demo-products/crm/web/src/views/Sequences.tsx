// Sequences: a run of emails, calls and LinkedIn steps that each enrolled
// person works through until they reply or book. The AI writes the steps in
// the business's voice. In the live CRM the emails go from the rep's own
// mailbox; in the demo nothing is sent.

import { useState } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import type { Enrollment, SeqStep, Sequence } from '../../../src/shared/types.ts';
import { enrol, setEnrollment } from '../actions.ts';
import { aiInstead, sequenceSteps, useAi } from '../ai.ts';
import { dayLabel, pct, plural, when } from '../format.ts';
import { hrefOf } from '../records.ts';
import { go, useRoute } from '../router.ts';
import { byId, member, newId, store, useSnap, type Snapshot } from '../store.ts';
import { Badge, Button, Card, Confirm, Empty, Field, Icon, Menu, Modal, PageHead, Stat, Tabs, Toggle } from '../ui/kit.tsx';

const STEP_ICON: Record<SeqStep['kind'], string> = { email: 'mail', call: 'phone', linkedin: 'link', task: 'tasks' };
const STEP_LABEL: Record<SeqStep['kind'], string> = { email: 'Email', call: 'Call', linkedin: 'LinkedIn', task: 'Task' };
const STATUS_TONE: Record<Enrollment['status'], 'plain' | 'ok' | 'info' | 'warn' | 'danger' | 'accent' | 'line'> = { active: 'info', paused: 'warn', replied: 'ok', booked: 'accent', finished: 'line', unenrolled: 'plain', bounced: 'danger' };

function stats(snap: Snapshot, seq: Sequence) {
  const list = snap.data.enrollments.filter((e) => e.sequence === seq.id);
  const reached = list.filter((e) => e.step > 0);
  const replied = list.filter((e) => e.status === 'replied' || e.status === 'booked');
  return {
    list,
    active: list.filter((e) => e.status === 'active').length,
    openRate: reached.length ? (reached.filter((e) => e.opened > 0).length / reached.length) * 100 : 0,
    replyRate: reached.length ? (replied.length / reached.length) * 100 : 0,
    booked: list.filter((e) => e.status === 'booked').length,
  };
}

export function Sequences() {
  const snap = useSnap();
  const route = useRoute();
  const [creating, setCreating] = useState(false);
  const seq = route.id ? byId(snap.data.sequences, route.id) : undefined;
  if (seq) return <SequencePage key={seq.id} seq={seq} />;
  return (
    <div className="page-inner">
      <PageHead title="Sequences" lede="Automated follow-up: emails, calls and LinkedIn steps that stop as soon as someone replies or books. In the demo nothing is sent." actions={<Button kind="primary" icon="plus" onClick={() => setCreating(true)}>New sequence</Button>} />
      <div className="grid g-2">
        {snap.data.sequences.map((q) => {
          const s = stats(snap, q);
          return (
            <section key={q.id} className="card col click" style={{ gap: 12, cursor: 'pointer' }} onClick={() => go(`sequences/${q.id}`)}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 6 }}><b>{q.name}</b>{q.ai && <Badge tone="accent">AI</Badge>}</div>
                  <p className="small muted mt-4">{q.goal}</p>
                </div>
                <span onClick={(e) => e.stopPropagation()}><Toggle on={q.on} label={`${q.name} on`} onChange={(on) => store().put('sequences', { ...q, on }, on ? 'Sequence on' : 'Sequence paused')} /></span>
              </div>
              <div className="row" style={{ gap: 4 }}>
                {q.steps.map((st) => <span key={st.id} title={`${STEP_LABEL[st.kind]}: ${st.subject}`} className="row" style={{ gap: 4, padding: '3px 7px', borderRadius: 8, background: 'var(--hover)', fontSize: 11 }}><Icon name={STEP_ICON[st.kind]} size={11} />{st.wait ? `+${st.wait}d` : 'Day 1'}</span>)}
              </div>
              <div className="grid g-4" style={{ gap: 8 }}>
                <Mini label="In it now" value={s.active} />
                <Mini label="Opened" value={pct(s.openRate)} />
                <Mini label="Replied" value={pct(s.replyRate)} />
                <Mini label="Booked" value={s.booked} />
              </div>
            </section>
          );
        })}
      </div>
      {!snap.data.sequences.length && <Card><Empty icon="sequences" title="No sequences yet" action={<Button kind="primary" icon="plus" onClick={() => setCreating(true)}>New sequence</Button>} /></Card>}
      {creating && <NewSequence onClose={() => setCreating(false)} />}
    </div>
  );
}

const Mini = ({ label, value }: { label: string; value: string | number }) => <div><div className="xsmall faint">{label}</div><b className="num">{value}</b></div>;

function NewSequence({ onClose }: { onClose: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('Book a first call');
  const [audience, setAudience] = useState(snap.ws.profile.audience ?? '');
  const [busy, setBusy] = useState(false);
  const make = async () => {
    setBusy(true);
    const r = await sequenceSteps(goal, audience);
    setBusy(false);
    const q: Sequence = { id: newId('s'), name: name.trim() || goal, goal, owner: snap.config.me, steps: r.steps, on: false, created: snap.today, ai: r.by === 'ai' };
    store().put('sequences', q, r.by === 'ai' ? 'Sequence written by the AI. It starts paused' : 'Sequence drafted from the template. It starts paused');
    onClose();
    go(`sequences/${q.id}`);
  };
  return (
    <Modal title="New sequence" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="ai" icon="spark" busy={busy} onClick={make}>{ai === 'on' ? 'Write the steps' : 'Draft the steps'}</Button></>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label="Name"><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Webinar follow-up" /></Field>
        <Field label="Goal"><input className="input" value={goal} onChange={(e) => setGoal(e.target.value)} /></Field>
        <Field label="Who it is for" hint="From your website, where it said."><input className="input" value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Operations leads at UK firms of 20 to 200 people" /></Field>
        <p className="small muted">{ai === 'on' ? 'The AI writes four or five steps in your voice, from what your website says you sell.' : `A five-step template to edit. ${aiInstead('writes it in your voice')}`}</p>
      </div>
    </Modal>
  );
}

function SequencePage({ seq }: { seq: Sequence }) {
  const snap = useSnap();
  const ai = useAi();
  const [tab, setTab] = useState<'steps' | 'people'>('steps');
  const [steps, setSteps] = useState<SeqStep[]>(seq.steps);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const s = stats(snap, seq);
  const dirty = JSON.stringify(steps) !== JSON.stringify(seq.steps);
  const setStep = (id: string, patch: Partial<SeqStep>) => setSteps((all) => all.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const rewrite = async () => {
    setBusy(true);
    const r = await sequenceSteps(seq.goal, snap.ws.profile.audience ?? '');
    setBusy(false);
    setSteps(r.steps);
    store().toast(r.by === 'ai' ? 'Rewritten by the AI: check it, then save' : 'Template steps: edit, then save', false);
  };
  let dayAt = 1;
  const enrolled = new Set(s.list.filter((e) => e.status === 'active').map((e) => e.contact));
  const candidates = snap.data.contacts.filter((c) => !enrolled.has(c.id) && c.lifecycle !== 'customer').slice(0, 60);
  return (
    <div className="page-inner">
      <div className="row wrap" style={{ gap: 10, marginBottom: 16 }}>
        <Button kind="ghost" icon="left" onClick={() => go('sequences')}>Sequences</Button>
        <h1 className="grow" style={{ fontSize: 22 }}>{seq.name}</h1>
        <Toggle on={seq.on} label={seq.on ? 'On' : 'Paused'} onChange={(on) => store().put('sequences', { ...seq, on }, on ? 'Sequence on' : 'Sequence paused')} />
        <Menu align="right" width={300} trigger={(o) => <Button icon="users" onClick={o}>Enrol people</Button>} items={[
          ...snap.data.lists.filter((l) => l.object === 'contacts').map((l) => ({ label: `List: ${l.name}`, icon: 'lists', onClick: () => go(`lists?open=${l.id}`) })),
          { kind: 'sep' as const, label: '' },
          ...candidates.slice(0, 12).map((c) => ({ label: contactName(c), hint: c.title, onClick: () => enrol([c.id], seq.id) })),
        ]} />
        <Button kind="ghost" icon="trash" onClick={() => setConfirm(true)} title="Delete" />
      </div>
      <div className="grid g-4">
        <Card><Stat label="In it now" value={s.active} icon="users" hint={`${s.list.length} enrolled in all`} /></Card>
        <Card><Stat label="Open rate" value={pct(s.openRate)} icon="eye" /></Card>
        <Card><Stat label="Reply rate" value={pct(s.replyRate)} icon="chat" hint="Replied or booked" /></Card>
        <Card><Stat label="Meetings booked" value={s.booked} icon="calendar" /></Card>
      </div>
      <div className="toolbar mt-16">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'steps', label: 'Steps', count: steps.length }, { id: 'people', label: 'People', count: s.list.length }]} />
        <span className="spacer" />
        {tab === 'steps' && <>
          <Button kind="ai" icon="wand" busy={busy} onClick={rewrite}>{ai === 'on' ? 'Rewrite with AI' : 'Start from the template'}</Button>
          <Button kind="primary" icon="check" disabled={!dirty} onClick={() => store().put('sequences', { ...seq, steps }, 'Sequence saved')}>Save</Button>
        </>}
      </div>
      {tab === 'steps' ? (
        <Card className="mt-12">
          <p className="small muted" style={{ marginBottom: 12 }}>{'{first}'} becomes each person’s first name. Emails marked automatic go on their own in the live CRM; calls and LinkedIn steps become tasks for the owner.</p>
          {steps.map((st, i) => {
            dayAt += i === 0 ? 0 : st.wait;
            const isOpen = open === st.id;
            return (
              <div key={st.id} className="tl-item" style={{ paddingBottom: 14 }}>
                <span className="tl-icon"><Icon name={STEP_ICON[st.kind]} size={14} /></span>
                <div className="tl-body">
                  <div className="row" style={{ cursor: 'pointer' }} onClick={() => setOpen(isOpen ? null : st.id)}>
                    <span className="xsmall faint" style={{ width: 52 }}>Day {dayAt}</span>
                    <b className="small grow ellipsis">{STEP_LABEL[st.kind]}: {st.subject || 'Untitled'}</b>
                    {st.kind === 'email' && <Badge tone={st.auto ? 'accent' : 'line'}>{st.auto ? 'Automatic' : 'Manual'}</Badge>}
                    <Icon name={isOpen ? 'up' : 'down'} size={13} />
                  </div>
                  {isOpen ? (
                    <div className="col mt-8" style={{ gap: 8 }}>
                      <div className="row" style={{ gap: 8 }}>
                        <select className="select input-sm" style={{ width: 130 }} value={st.kind} onChange={(e) => setStep(st.id, { kind: e.target.value as SeqStep['kind'], auto: e.target.value === 'email' && st.auto })} aria-label="Kind">{(Object.keys(STEP_LABEL) as SeqStep['kind'][]).map((k) => <option key={k} value={k}>{STEP_LABEL[k]}</option>)}</select>
                        {i > 0 && <label className="row small" style={{ gap: 6 }}>Wait<input className="input input-sm num" type="number" min={0} max={30} style={{ width: 64 }} value={st.wait} onChange={(e) => setStep(st.id, { wait: Math.max(0, Number(e.target.value)) })} />days</label>}
                        {st.kind === 'email' && <label className="row small" style={{ gap: 6 }}><input type="checkbox" className="cbox" checked={st.auto} onChange={(e) => setStep(st.id, { auto: e.target.checked })} />Send automatically</label>}
                        <span className="spacer" />
                        <Button small kind="ghost" icon="up" disabled={i === 0} onClick={() => setSteps((all) => { const n = [...all]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })} title="Earlier" />
                        <Button small kind="ghost" icon="trash" onClick={() => setSteps((all) => all.filter((x) => x.id !== st.id))} title="Remove" />
                      </div>
                      <input className="input" value={st.subject} onChange={(e) => setStep(st.id, { subject: e.target.value })} placeholder={st.kind === 'email' ? 'Subject' : 'What to do'} aria-label="Subject" />
                      <textarea className="textarea" rows={Math.min(10, st.body.split('\n').length + 1)} value={st.body} onChange={(e) => setStep(st.id, { body: e.target.value })} aria-label="Body" />
                    </div>
                  ) : <p className="xsmall faint mt-4 ellipsis">{st.body.split('\n').filter(Boolean)[1] ?? st.body.split('\n')[0]}</p>}
                </div>
              </div>
            );
          })}
          <Menu trigger={(o) => <Button small icon="plus" onClick={o}>Add a step</Button>} items={(Object.keys(STEP_LABEL) as SeqStep['kind'][]).map((k) => ({ label: STEP_LABEL[k], icon: STEP_ICON[k], onClick: () => { const id = newId('q'); setSteps((all) => [...all, { id, kind: k, wait: 3, subject: '', body: '', auto: k === 'email' }]); setOpen(id); } }))} />
        </Card>
      ) : (
        <Card flush className="mt-12">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Person</th><th>Step</th><th>Status</th><th className="right">Opens</th><th className="right">Clicks</th><th>Started</th><th>Updated</th><th /></tr></thead>
              <tbody>
                {[...s.list].sort((a, b) => b.updated.localeCompare(a.updated)).map((e) => {
                  const c = byId(snap.data.contacts, e.contact);
                  return (
                    <tr key={e.id}>
                      <td className="primary-cell">{c ? <a href={hrefOf('contacts', c.id)}>{contactName(c)}</a> : 'Removed'}<span className="sub">{c?.title}</span></td>
                      <td>{Math.min(e.step + (e.status === 'active' ? 1 : 0), seq.steps.length)} of {seq.steps.length}</td>
                      <td><Badge tone={STATUS_TONE[e.status]}>{e.status}</Badge></td>
                      <td className="right num">{e.opened}</td>
                      <td className="right num">{e.clicked}</td>
                      <td>{dayLabel(e.started, snap.today)}</td>
                      <td>{when(e.updated, snap.today)}</td>
                      <td className="right">
                        {e.status === 'active' && <Button small kind="ghost" onClick={() => setEnrollment(e.id, 'paused')}>Pause</Button>}
                        {e.status === 'paused' && <Button small kind="ghost" onClick={() => setEnrollment(e.id, 'active')}>Resume</Button>}
                        {(e.status === 'active' || e.status === 'paused') && <Button small kind="ghost" onClick={() => setEnrollment(e.id, 'unenrolled')}>Remove</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!s.list.length && <Empty icon="users" title="No one enrolled yet">Enrol people from here, from a list, or from a contact’s record. Workflows can enrol people too.</Empty>}
          </div>
        </Card>
      )}
      <p className="xsmall faint mt-12">Owner: {member(snap, seq.owner)?.name ?? '—'} · made {dayLabel(seq.created, snap.today)} · {plural(seq.steps.length, 'step')}</p>
      {confirm && <Confirm title={`Delete “${seq.name}”?`} danger confirm="Delete" onClose={() => setConfirm(false)} onConfirm={() => { store().remove('sequences', seq.id, 'Sequence deleted'); go('sequences'); }}>People in it stop where they are. Undo brings it back.</Confirm>}
    </div>
  );
}
