// The record drawer (a deal, a contact or a company, everything about it in
// one place) and the forms that make new records. The deal drawer is where
// the AI works hardest: it logs calls from rough notes, summarises the deal
// and drafts the next email, which waits in Approvals.

import { useEffect, useState } from 'react';
import { contactName, contactScore, dealHealth, isOpen, stageOf } from '../../../src/shared/agents.ts';
import { lineValue, QTY_LABEL, UNIT_LABEL } from '../../../src/shared/presets.ts';
import { addDays, day } from '../../../src/shared/random.ts';
import type { Activity, CustomField, Deal, LineItem } from '../../../src/shared/types.ts';
import { Card, useUi } from '../App.tsx';
import { aiDraft, applyPlan, planFromNotes, planWithoutAi, summariseDeal, templateDraft, useAi, type NotesPlan } from '../ai.ts';
import { approve, createCompany, createContact, createDeal, createTask, dismiss, logActivity, moveDeal, propose, toggleTask, updateDeal } from '../actions.ts';
import { aiErrorText } from '../platform.ts';
import { byId, personName, store, useSnap } from '../store.ts';
import { ACTIVITY_ICON, Avatar, Badge, Button, Drawer, Empty, Field, Health, Icon, Modal, money, SourceChip, when } from '../ui.tsx';

type RecordRef = { kind: 'deal' | 'contact' | 'company'; id: string };

export function RecordPanel({ record, onClose }: { record: RecordRef | null; onClose: () => void }) {
  const snap = useSnap();
  if (!record) return null;
  const exists = record.kind === 'deal' ? byId(snap.data.deals, record.id) : record.kind === 'contact' ? byId(snap.data.contacts, record.id) : byId(snap.data.companies, record.id);
  if (!exists) return null;
  const title = record.kind === 'deal' ? byId(snap.data.companies, (exists as Deal).company)?.name ?? (exists as Deal).name
    : record.kind === 'contact' ? contactName(exists as never) : (exists as { name: string }).name;
  return (
    <Drawer open onClose={onClose} title={title} wide={record.kind === 'deal'}>
      {record.kind === 'deal' && <DealPanel key={record.id} id={record.id} />}
      {record.kind === 'contact' && <ContactPanel key={record.id} id={record.id} />}
      {record.kind === 'company' && <CompanyPanel key={record.id} id={record.id} />}
    </Drawer>
  );
}

// ── A deal ────────────────────────────────────────────────────────────────

function DealPanel({ id }: { id: string }) {
  const snap = useSnap();
  const ui = useUi();
  const ai = useAi();
  const deal = byId(snap.data.deals, id)!;
  const ctx = store().ctx();
  const company = byId(snap.data.companies, deal.company);
  const contact = byId(snap.data.contacts, deal.contact);
  const stage = stageOf(snap.config, deal.stage);
  const h = dealHealth(deal, ctx);
  const [summary, setSummary] = useState<{ busy: boolean; text: string; error: string }>({ busy: false, text: '', error: '' });
  const [drafting, setDrafting] = useState('');
  const [logging, setLogging] = useState(false);
  const pending = snap.approvals.filter((a) => a.status === 'pending' && a.deal === id);
  const tasks = snap.data.tasks.filter((t) => t.deal === id).sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
  const acts = snap.data.activities.filter((a) => a.deal === id).slice().reverse();

  const summarise = async () => {
    setSummary({ busy: true, text: '', error: '' });
    try {
      setSummary({ busy: false, text: await summariseDeal(deal), error: '' });
    } catch (e) {
      setSummary({ busy: false, text: '', error: aiErrorText(e) });
    }
  };

  const draft = async () => {
    setDrafting('Writing…');
    const to = contact?.email ?? '';
    try {
      const d = ai === 'on' ? await aiDraft(deal) : templateDraft(deal, acts.length);
      propose({ agent: 'copilot', kind: 'send_email', deal: deal.id, contact: deal.contact || null, title: `Email ${contact ? contactName(contact) : company?.name}`, why: ai === 'on' ? 'Drafted by the AI from this deal\'s history' : 'Drafted from a template (AI off here)', payload: { to, subject: d.subject, body: d.body }, ai: ai === 'on' });
      setDrafting('');
    } catch (e) {
      setDrafting(aiErrorText(e));
    }
  };

  return (
    <>
      <div className="stack">
        <div className="spread">
          <div>
            <div className="cell-main" style={{ fontSize: 18 }}>{deal.name}</div>
            <div className="small muted">{company?.sector} · {company?.town} · created {when(deal.created, snap.today).toLowerCase()} · {deal.source}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="stat-value" style={{ fontSize: 24 }}>{money(deal.value)}</div>
            {isOpen(snap.config, deal) ? <Health health={h.health} reasons={h.reasons} /> : <Badge tone={stage?.kind === 'won' ? 'ok' : 'danger'}>{stage?.label}</Badge>}
          </div>
        </div>
        <div className="row">
          <select className="input" style={{ width: 'auto' }} value={deal.stage} onChange={(e) => moveDeal(deal.id, e.target.value)} aria-label="Stage">
            {snap.config.stages.map((s) => <option key={s.id} value={s.id}>{s.label}{s.kind === 'open' ? ` (${s.probability}%)` : ''}</option>)}
          </select>
          <Button icon="phone" onClick={() => setLogging((x) => !x)}>Log a call</Button>
          <Button icon="mail" onClick={draft} disabled={drafting === 'Writing…'}>{drafting === 'Writing…' ? 'Writing…' : 'Draft follow-up'}</Button>
          {ai === 'on' && <Button icon="spark" kind="ghost" onClick={summarise} disabled={summary.busy}>{summary.busy ? 'Reading…' : 'Summarise'}</Button>}
          <Button icon="spark" kind="ghost" onClick={() => ui.openCopilot(`Look at the ${company?.name} ${snap.config.terms.deal.toLowerCase()} (id ${deal.id}). What should I do next to move it on?`)}>Ask</Button>
        </div>
        {drafting && drafting !== 'Writing…' && <div className="small" style={{ color: 'var(--danger)' }}>{drafting}</div>}
        {h.reasons.length > 0 && isOpen(snap.config, deal) && (
          <div className="small"><b>Why {h.health === 'risk' ? 'at risk' : 'to watch'}:</b> {h.reasons.join('; ')}.</div>
        )}
        {(summary.text || summary.error) && (
          <div className="ai-box">
            <div className="ai-label"><Icon name="spark" size={13} /> AI summary</div>
            {summary.text || <span style={{ color: 'var(--danger)' }}>{summary.error}</span>}
          </div>
        )}
      </div>

      {logging && <LogCall deal={deal} onDone={() => setLogging(false)} />}

      {pending.length > 0 && (
        <Card title={`Waiting for approval (${pending.length})`} action={<Button small kind="ghost" onClick={() => ui.go('approvals')}>Open Approvals</Button>}>
          <div className="list">
            {pending.map((a) => (
              <div className="list-item" key={a.id}>
                <span className="feed-icon agent"><Icon name={a.kind === 'send_email' ? 'mail' : 'agent'} size={16} /></span>
                <div className="grow">
                  <div>{a.title}</div>
                  <div className="small muted">{a.why}</div>
                  {a.kind === 'send_email' && <div className="mail small" style={{ marginTop: 6 }}><div className="mail-head">{String(a.payload.subject)}</div>{String(a.payload.body)}</div>}
                </div>
                <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                  <Button small kind="primary" onClick={() => approve(a)}>Approve</Button>
                  <Button small kind="ghost" onClick={() => dismiss(a)}>Dismiss</Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card title="Details">
        <div className="grid-2">
          <Field label={snap.config.terms.value}><NumberInput value={deal.value} onSave={(v) => updateDeal(deal.id, { value: v })} /></Field>
          <Field label="Close date"><input type="date" value={deal.close} onChange={(e) => e.target.value && updateDeal(deal.id, { close: e.target.value })} /></Field>
          <Field label="Next step"><TextInput value={deal.next_step} placeholder="What happens next" onSave={(v) => updateDeal(deal.id, { next_step: v })} /></Field>
          <Field label="Next step date"><input type="date" value={deal.next_date ?? ''} onChange={(e) => updateDeal(deal.id, { next_date: e.target.value || null })} /></Field>
          <Field label="Owner">
            <select value={deal.owner} onChange={(e) => updateDeal(deal.id, { owner: e.target.value })}>
              {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Source">
            <select value={deal.source} onChange={(e) => updateDeal(deal.id, { source: e.target.value })}>
              {[...new Set([...snap.config.sources, deal.source])].map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          {stage?.kind === 'lost' && (
            <Field label="Lost because">
              <select value={deal.lost_reason ?? ''} onChange={(e) => updateDeal(deal.id, { lost_reason: e.target.value })}>
                {[...new Set([...snap.config.lost_reasons, deal.lost_reason ?? ''])].filter(Boolean).map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
          )}
          <CustomFields fields={snap.config.fields.filter((f) => f.on === 'deal')} values={deal.custom} onSave={(custom) => updateDeal(deal.id, { custom })} />
        </div>
      </Card>

      <LineItems deal={deal} />

      <Card title={snap.config.terms.contact}>
        {contact ? (
          <div className="list-item" style={{ borderBottom: 0, padding: 0 }}>
            <Avatar name={contactName(contact)} />
            <div className="grow">
              <button type="button" className="linkish cell-main" onClick={() => ui.openRecord('contact', contact.id)}>{contactName(contact)}</button>
              <div className="small muted">{contact.title} · {contact.email} · {contact.phone}</div>
            </div>
            {company && <Button small kind="ghost" onClick={() => ui.openRecord('company', company.id)}>{snap.config.terms.company}</Button>}
          </div>
        ) : <Empty>No {snap.config.terms.contact.toLowerCase()} on this {snap.config.terms.deal.toLowerCase()}.</Empty>}
      </Card>

      <Card title="Tasks">
        <TaskList tasks={tasks} />
        <AddTask deal={deal.id} />
      </Card>

      <Card title="Activity">
        <Timeline acts={acts} />
      </Card>
    </>
  );
}

/** Rough notes in; the logging agent's plan out, for the rep to tick through. */
function LogCall({ deal, onDone }: { deal: Deal; onDone: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const [kind, setKind] = useState<'call' | 'meeting' | 'note'>('call');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState<NotesPlan | null>(null);
  const [picks, setPicks] = useState({ stage: true, step: true, tasks: [true, true, true] });

  const read = async () => {
    setBusy(true);
    setError('');
    try {
      setPlan(ai === 'on' ? await planFromNotes(deal, notes) : planWithoutAi(deal, notes));
    } catch (e) {
      setError(`${aiErrorText(e)} Here is the plan without it.`);
      setPlan(planWithoutAi(deal, notes));
    }
    setBusy(false);
  };

  const example = `Spoke to ${byId(snap.data.contacts, deal.contact)?.first ?? 'them'}. They liked the proposal but finance wants to see it split over two quarters. Decision meeting on Thursday; send revised pricing by Wednesday.`;

  return (
    <Card title={<h2><Icon name="phone" size={16} /> Log {kind === 'note' ? 'a note' : `a ${kind}`}</h2>} action={<Button small kind="ghost" icon="close" title="Close" onClick={onDone} />}>
      <div className="stack">
        <div className="seg" role="group" aria-label="Kind">
          {(['call', 'meeting', 'note'] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{k[0].toUpperCase() + k.slice(1)}</button>)}
        </div>
        {!plan ? (
          <>
            <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Type rough notes, as you would after a call" aria-label="Notes" />
            <div className="row">
              <Button kind="primary" icon={ai === 'on' ? 'spark' : 'check'} onClick={read} disabled={!notes.trim() || busy}>{busy ? 'Reading your notes…' : ai === 'on' ? 'Read my notes' : 'Next'}</Button>
              {!notes && <Button kind="ghost" small onClick={() => setNotes(example)}>Try an example</Button>}
            </div>
            <div className="small muted">{ai === 'on' ? 'The logging agent writes the summary, finds the next step and any tasks. You choose what to keep.' : 'AI is off in this view: the notes are logged as written, with a follow-up task.'}</div>
          </>
        ) : (
          <>
            {error && <div className="small" style={{ color: 'var(--warn)' }}>{error}</div>}
            <Field label="Summary"><textarea value={plan.summary} onChange={(e) => setPlan({ ...plan, summary: e.target.value })} /></Field>
            {plan.stage && <Check on={picks.stage} set={(v) => setPicks({ ...picks, stage: v })}>Move to <b>{stageOf(snap.config, plan.stage)?.label}</b></Check>}
            {plan.next_step && plan.next_step !== deal.next_step && <Check on={picks.step} set={(v) => setPicks({ ...picks, step: v })}>Next step: <b>{plan.next_step}</b>{plan.next_date ? `, ${when(plan.next_date, snap.today).toLowerCase()}` : ''}</Check>}
            {plan.tasks.map((t, i) => (
              <Check key={i} on={picks.tasks[i]} set={(v) => setPicks({ ...picks, tasks: picks.tasks.map((x, j) => (j === i ? v : x)) })}>Task: <b>{t.title}</b>, due {when(t.due, snap.today).toLowerCase()}</Check>
            ))}
            <div className="row">
              <Button kind="primary" icon="check" onClick={() => { applyPlan(deal, plan, picks, kind); onDone(); }}>Save</Button>
              <Button kind="ghost" onClick={() => setPlan(null)}>Back to notes</Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

function Check({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', fontSize: 14 }}>
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2 }} />
      <span>{children}</span>
    </label>
  );
}

function LineItems({ deal }: { deal: Deal }) {
  const snap = useSnap();
  const products = snap.config.products;
  const total = deal.items.reduce((n, i) => n + lineValue(byId(products, i.product) ?? { unit: null }, i.qty, i.price), 0);
  const save = (items: LineItem[]) => updateDeal(deal.id, { items });
  const [adding, setAdding] = useState('');
  return (
    <Card title="Products" action={total > 0 && total !== deal.value ? <Button small kind="ghost" onClick={() => updateDeal(deal.id, { value: total })}>Use {money(total)} as the value</Button> : null}>
      {deal.items.length === 0 ? <div className="small muted">No products on this {snap.config.terms.deal.toLowerCase()} yet.</div> : (
        <div className="list">
          {deal.items.map((it, i) => {
            const p = byId(products, it.product);
            return (
              <div className="list-item" key={`${it.product}${i}`} style={{ alignItems: 'center' }}>
                <div className="grow">
                  <div>{p?.name ?? 'Removed product'}</div>
                  <div className="small muted">{money(it.price)} {p?.unit ? UNIT_LABEL[p.unit] : ''} {p ? <SourceChip source={p.source} /> : null}</div>
                </div>
                <label className="small muted row" style={{ flexWrap: 'nowrap' }}>
                  <NumberInput value={it.qty} width={72} onSave={(v) => save(deal.items.map((x, j) => (j === i ? { ...x, qty: Math.max(1, v) } : x)))} />
                  {p?.unit ? QTY_LABEL[p.unit] : 'qty'}
                </label>
                <span className="num cell-main" style={{ width: 90, textAlign: 'right' }}>{money(lineValue(p ?? { unit: null }, it.qty, it.price))}</span>
                <Button small kind="ghost" icon="trash" title="Remove" onClick={() => save(deal.items.filter((_, j) => j !== i))} />
              </div>
            );
          })}
        </div>
      )}
      <div className="row" style={{ marginTop: 10 }}>
        <select className="input" style={{ width: 'auto', flex: 1 }} value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Add a product">
          <option value="">Add a product…</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}: {money(p.price)} {p.unit ? UNIT_LABEL[p.unit] : ''}</option>)}
        </select>
        <Button small disabled={!adding} onClick={() => { const p = byId(products, adding)!; save([...deal.items, { product: p.id, qty: 1, price: p.price }]); setAdding(''); }}>Add</Button>
      </div>
      {total > 0 && <div className="small muted" style={{ marginTop: 8 }}>Contract value from products: <b>{money(total)}</b>{products.some((p) => p.unit === 'user_month') ? ' (monthly prices counted over twelve months)' : ''}</div>}
    </Card>
  );
}

// ── A contact ─────────────────────────────────────────────────────────────

function ContactPanel({ id }: { id: string }) {
  const snap = useSnap();
  const ui = useUi();
  const c = byId(snap.data.contacts, id)!;
  const company = byId(snap.data.companies, c.company);
  const score = contactScore(c, store().ctx());
  const deals = snap.data.deals.filter((d) => d.contact === id);
  const acts = snap.data.activities.filter((a) => a.contact === id).slice().reverse();
  const save = (patch: Partial<typeof c>) => store().put('contacts', { ...c, ...patch }, 'Saved');
  return (
    <>
      <div className="spread">
        <div className="row">
          <Avatar name={contactName(c)} size={44} />
          <div>
            <div className="cell-main" style={{ fontSize: 18 }}>{contactName(c)}</div>
            <div className="small muted">{c.title}{company ? <> at <button type="button" className="linkish" onClick={() => ui.openRecord('company', company.id)}>{company.name}</button></> : null}</div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="stat-value" style={{ fontSize: 24 }}>{score.score}</div>
          <div className="small muted">score: fit {score.fit}, engagement {score.engagement}</div>
        </div>
      </div>
      <div className="row">
        <Button icon="phone" onClick={() => logActivity({ kind: 'call', subject: `Called ${c.first}`, body: '', contact: c.id, deal: deals.find((d) => isOpen(snap.config, d))?.id ?? null })}>Log a call</Button>
        <Button icon="spark" kind="ghost" onClick={() => ui.openCopilot(`Draft a short, useful email to ${contactName(c)} (contact id ${c.id}) based on their deals and history.`)}>Draft with the Copilot</Button>
      </div>
      <Card title="Details">
        <div className="grid-2">
          <Field label="Job title"><TextInput value={c.title} onSave={(v) => save({ title: v })} /></Field>
          <Field label="Email"><TextInput value={c.email} type="email" onSave={(v) => save({ email: v })} /></Field>
          <Field label="Phone"><TextInput value={c.phone} type="tel" onSave={(v) => save({ phone: v })} /></Field>
          <Field label="Owner">
            <select value={c.owner} onChange={(e) => save({ owner: e.target.value })}>
              {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <CustomFields fields={snap.config.fields.filter((f) => f.on === 'contact')} values={c.custom} onSave={(custom) => save({ custom })} />
        </div>
      </Card>
      <Card title={snap.config.terms.deals}>
        <DealList deals={deals} />
      </Card>
      <Card title="Activity">
        <Timeline acts={acts} />
      </Card>
    </>
  );
}

// ── A company ─────────────────────────────────────────────────────────────

function CompanyPanel({ id }: { id: string }) {
  const snap = useSnap();
  const ui = useUi();
  const c = byId(snap.data.companies, id)!;
  const contacts = snap.data.contacts.filter((x) => x.company === id);
  const deals = snap.data.deals.filter((d) => d.company === id);
  const acts = snap.data.activities.filter((a) => a.company === id).slice().reverse();
  const [newDeal, setNewDeal] = useState(false);
  const [newContact, setNewContact] = useState(false);
  const save = (patch: Partial<typeof c>) => store().put('companies', { ...c, ...patch }, 'Saved');
  const fit = snap.config.icp.sectors.includes(c.sector) && c.staff >= snap.config.icp.min_staff && c.staff <= snap.config.icp.max_staff;
  return (
    <>
      <div className="spread">
        <div>
          <div className="cell-main" style={{ fontSize: 18 }}>{c.name}</div>
          <div className="small muted">{c.domain} · {c.town || 'No town'} · {c.staff} staff</div>
        </div>
        {fit ? <Badge tone="ok">Matches your ideal customer</Badge> : <Badge>Outside your ideal customer</Badge>}
      </div>
      <Card title="Details">
        <div className="grid-2">
          <Field label="Sector"><TextInput value={c.sector} onSave={(v) => save({ sector: v })} /></Field>
          <Field label="Staff"><NumberInput value={c.staff} onSave={(v) => save({ staff: v })} /></Field>
          <Field label="Town"><TextInput value={c.town} onSave={(v) => save({ town: v })} /></Field>
          <Field label="Owner">
            <select value={c.owner} onChange={(e) => save({ owner: e.target.value })}>
              {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ marginTop: 12 }}><Field label="Notes"><TextArea value={c.notes} onSave={(v) => save({ notes: v })} /></Field></div>
      </Card>
      <Card title={snap.config.terms.contacts} action={<Button small icon="plus" onClick={() => setNewContact(true)}>Add</Button>}>
        {contacts.length === 0 ? <Empty>No {snap.config.terms.contacts.toLowerCase()} yet.</Empty> : (
          <div className="list">
            {contacts.map((p) => (
              <div className="list-item" key={p.id}>
                <Avatar name={contactName(p)} />
                <div className="grow">
                  <button type="button" className="linkish cell-main" onClick={() => ui.openRecord('contact', p.id)}>{contactName(p)}</button>
                  <div className="small muted">{p.title} · {p.email}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card title={snap.config.terms.deals} action={<Button small icon="plus" onClick={() => setNewDeal(true)}>New</Button>}>
        <DealList deals={deals} />
      </Card>
      <Card title="Activity">
        <Timeline acts={acts} />
      </Card>
      <NewDeal open={newDeal} onClose={() => setNewDeal(false)} company={c.id} />
      <NewContact open={newContact} onClose={() => setNewContact(false)} company={c.id} />
    </>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────────

function DealList({ deals }: { deals: Deal[] }) {
  const snap = useSnap();
  const ui = useUi();
  if (!deals.length) return <Empty>No {snap.config.terms.deals.toLowerCase()} yet.</Empty>;
  return (
    <div className="list">
      {deals.map((d) => {
        const s = stageOf(snap.config, d.stage);
        return (
          <div className="list-item" key={d.id} style={{ alignItems: 'center' }}>
            <div className="grow">
              <button type="button" className="linkish cell-main" onClick={() => ui.openRecord('deal', d.id)}>{d.name}</button>
              <div className="small muted">Closes {when(d.close, snap.today).toLowerCase()}</div>
            </div>
            <Badge tone={s?.kind === 'won' ? 'ok' : s?.kind === 'lost' ? 'danger' : 'accent'}>{s?.label}</Badge>
            <span className="num cell-main">{money(d.value)}</span>
          </div>
        );
      })}
    </div>
  );
}

function TaskList({ tasks }: { tasks: { id: string; title: string; due: string; done: boolean; by_agent: string | null }[] }) {
  const snap = useSnap();
  if (!tasks.length) return <div className="small muted">No tasks.</div>;
  return (
    <div className="list">
      {tasks.map((t) => (
        <label className="list-item" key={t.id} style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} style={{ width: 18, height: 18, marginTop: 2 }} />
          <div className="grow">
            <div style={t.done ? { textDecoration: 'line-through', color: 'var(--ink-3)' } : undefined}>{t.title}</div>
            <div className="small muted">{!t.done && t.due < snap.today ? <Badge tone="danger">Overdue</Badge> : when(t.due, snap.today)}{t.by_agent ? ` · set by the ${t.by_agent} agent` : ''}</div>
          </div>
        </label>
      ))}
    </div>
  );
}

function AddTask({ deal }: { deal: string }) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(() => day(addDays(new Date(), 1)));
  return (
    <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); if (title.trim()) { createTask({ title: title.trim(), due, deal }); setTitle(''); } }}>
      <input className="input" style={{ flex: 1 }} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" aria-label="New task" />
      <input className="input" style={{ width: 'auto' }} type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due" />
      <Button small type="submit" disabled={!title.trim()}>Add</Button>
    </form>
  );
}

function Timeline({ acts }: { acts: Activity[] }) {
  const snap = useSnap();
  if (!acts.length) return <Empty>Nothing logged yet.</Empty>;
  return (
    <div className="timeline">
      {acts.slice(0, 40).map((a) => (
        <div className="tl-item" key={a.id}>
          <span className={`feed-icon${a.by.startsWith('agent:') ? ' agent' : ''}`}><Icon name={ACTIVITY_ICON[a.kind]} size={15} /></span>
          <div>
            <div className="spread"><span className="cell-main" style={{ fontSize: 14 }}>{a.subject}</span><span className="small muted">{when(a.at, snap.today)}</span></div>
            <div className="small muted">{personName(snap, a.by)}{a.minutes ? ` · ${a.minutes} min` : ''}{a.direction === 'in' ? ' · received' : ''}</div>
            {a.body && <div className="tl-body">{a.body}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

function CustomFields({ fields, values, onSave }: { fields: CustomField[]; values: Record<string, string | number>; onSave: (v: Record<string, string | number>) => void }) {
  return (
    <>
      {fields.map((f) => {
        const v = values[f.id] ?? '';
        const set = (x: string | number) => onSave({ ...values, [f.id]: x });
        return (
          <Field key={f.id} label={f.label}>
            {f.type === 'select' ? (
              <select value={String(v)} onChange={(e) => set(e.target.value)}>
                <option value="">Not set</option>
                {(f.options ?? []).map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : f.type === 'number' ? <NumberInput value={Number(v) || 0} onSave={set} />
              : f.type === 'date' ? <input type="date" value={String(v)} onChange={(e) => set(e.target.value)} />
                : <TextInput value={String(v)} onSave={set} />}
          </Field>
        );
      })}
    </>
  );
}

/** Inputs that save when you leave them, so typing does not write a change per key. */
function TextInput({ value, onSave, placeholder, type = 'text' }: { value: string; onSave: (v: string) => void; placeholder?: string; type?: string }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  return <input type={type} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v.trim())} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />;
}

function TextArea({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  return <textarea value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} />;
}

function NumberInput({ value, onSave, width }: { value: number; onSave: (v: number) => void; width?: number }) {
  const [v, setV] = useState(String(value));
  useEffect(() => { setV(String(value)); }, [value]);
  const commit = () => {
    const n = Math.round(Number(v.replace(/[£,\s]/g, '')));
    if (Number.isFinite(n) && n >= 0 && n !== value) onSave(n);
    else setV(String(value));
  };
  return <input className={width ? 'input' : undefined} style={width ? { width, minHeight: 34 } : undefined} inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />;
}

// ── New records ───────────────────────────────────────────────────────────

export function NewDeal({ open, onClose, company: fixedCompany }: { open: boolean; onClose: () => void; company?: string }) {
  const snap = useSnap();
  const ui = useUi();
  const openStages = snap.config.stages.filter((s) => s.kind === 'open');
  const [company, setCompany] = useState(fixedCompany ?? '');
  const [newCompany, setNewCompany] = useState('');
  const [contact, setContact] = useState('');
  const [product, setProduct] = useState(snap.config.products[0]?.id ?? '');
  const [qty, setQty] = useState(1);
  const [value, setValue] = useState('');
  const [stage, setStage] = useState(openStages[0]?.id ?? '');
  const [close, setClose] = useState(() => day(addDays(new Date(), 30)));
  const [name, setName] = useState('');
  useEffect(() => {
    if (open) setCompany(fixedCompany ?? '');
  }, [open, fixedCompany]);

  const p = byId(snap.config.products, product);
  const suggested = p ? lineValue(p, qty, p.price) : 0;
  const contacts = snap.data.contacts.filter((c) => c.company === company);
  const companyName = company === '__new' ? newCompany.trim() : byId(snap.data.companies, company)?.name ?? '';
  const ready = Boolean(companyName) && (Number(value) > 0 || suggested > 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    store().batch(() => {
      const cId = company === '__new' ? createCompany({ name: companyName }).id : company;
      const d = createDeal({ name: name.trim() || `${companyName}: ${p?.name ?? snap.config.terms.deal}`, company: cId, contact: contact || undefined, value: Number(value) || suggested, stage, close, product: p?.id ?? null });
      if (p && qty !== 1) store().stage('deals', { ...d, items: [{ product: p.id, qty, price: p.price }] });
      setTimeout(() => ui.openRecord('deal', d.id), 0);
    }, `${snap.config.terms.deal} created`);
    onClose();
    setName('');
    setValue('');
    setNewCompany('');
    setContact('');
  };

  return (
    <Modal open={open} onClose={onClose} title={`New ${snap.config.terms.deal.toLowerCase()}`}>
      <form className="stack" onSubmit={submit}>
        {!fixedCompany && (
          <Field label={snap.config.terms.company}>
            <select value={company} onChange={(e) => { setCompany(e.target.value); setContact(''); }} required>
              <option value="">Choose…</option>
              <option value="__new">+ A new {snap.config.terms.company.toLowerCase()}</option>
              {[...snap.data.companies].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )}
        {company === '__new' && <Field label="Name"><input value={newCompany} onChange={(e) => setNewCompany(e.target.value)} placeholder="Northvale Ltd" autoFocus /></Field>}
        {contacts.length > 0 && (
          <Field label={snap.config.terms.contact}>
            <select value={contact} onChange={(e) => setContact(e.target.value)}>
              <option value="">The first one</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{contactName(c)}, {c.title}</option>)}
            </select>
          </Field>
        )}
        <div className="grid-2">
          <Field label="Product">
            <select value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="">None</option>
              {snap.config.products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          {p && <Field label={p.unit ? `How many ${QTY_LABEL[p.unit]}` : 'Quantity'}><input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} /></Field>}
        </div>
        <div className="grid-2">
          <Field label={snap.config.terms.value} hint={suggested ? `From the product: ${money(suggested)}` : undefined}><input inputMode="numeric" value={value} placeholder={suggested ? String(suggested) : '0'} onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ''))} /></Field>
          <Field label="Close date"><input type="date" value={close} onChange={(e) => setClose(e.target.value)} /></Field>
        </div>
        <div className="grid-2">
          <Field label="Stage">
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              {openStages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Name (optional)"><input value={name} onChange={(e) => setName(e.target.value)} placeholder={companyName ? `${companyName}: ${p?.name ?? ''}` : ''} /></Field>
        </div>
        <div className="row"><Button type="submit" kind="primary" disabled={!ready}>Create</Button><Button kind="ghost" onClick={onClose}>Cancel</Button></div>
      </form>
    </Modal>
  );
}

export function NewContact({ open, onClose, company: fixedCompany }: { open: boolean; onClose: () => void; company?: string }) {
  const snap = useSnap();
  const ui = useUi();
  const [f, setF] = useState({ first: '', last: '', title: '', company: fixedCompany ?? '', phone: '' });
  useEffect(() => {
    if (open) setF((x) => ({ ...x, company: fixedCompany ?? x.company }));
  }, [open, fixedCompany]);
  const ready = f.first.trim() && f.last.trim() && f.company;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    const c = createContact({ first: f.first.trim(), last: f.last.trim(), title: f.title.trim(), company: f.company, phone: f.phone.trim() });
    onClose();
    setF({ first: '', last: '', title: '', company: fixedCompany ?? '', phone: '' });
    ui.openRecord('contact', c.id);
  };
  return (
    <Modal open={open} onClose={onClose} title={`New ${snap.config.terms.contact.toLowerCase()}`}>
      <form className="stack" onSubmit={submit}>
        <div className="grid-2">
          <Field label="First name"><input value={f.first} onChange={(e) => setF({ ...f, first: e.target.value })} autoFocus /></Field>
          <Field label="Last name"><input value={f.last} onChange={(e) => setF({ ...f, last: e.target.value })} /></Field>
        </div>
        <Field label="Job title"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        {!fixedCompany && (
          <Field label={snap.config.terms.company}>
            <select value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })}>
              <option value="">Choose…</option>
              {[...snap.data.companies].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Phone" hint="The email is made from their name and the company's domain."><input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="07700 900123" /></Field>
        <div className="row"><Button type="submit" kind="primary" disabled={!ready}>Add</Button><Button kind="ghost" onClick={onClose}>Cancel</Button></div>
      </form>
    </Modal>
  );
}

export function NewCompany({ open, onClose }: { open: boolean; onClose: () => void }) {
  const snap = useSnap();
  const ui = useUi();
  const [f, setF] = useState({ name: '', sector: snap.config.icp.sectors[0] ?? '', staff: '25', town: '' });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return;
    const c = createCompany({ name: f.name.trim(), sector: f.sector.trim() || 'Other', staff: Math.max(1, Number(f.staff) || 1), town: f.town.trim() });
    store().toast(`${c.name} added`, true);
    onClose();
    setF({ ...f, name: '', town: '' });
    ui.openRecord('company', c.id);
  };
  return (
    <Modal open={open} onClose={onClose} title={`New ${snap.config.terms.company.toLowerCase()}`}>
      <form className="stack" onSubmit={submit}>
        <Field label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <div className="grid-2">
          <Field label="Sector">
            <input list="sectors" value={f.sector} onChange={(e) => setF({ ...f, sector: e.target.value })} />
            <datalist id="sectors">{[...new Set(snap.data.companies.map((c) => c.sector))].map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Staff"><input inputMode="numeric" value={f.staff} onChange={(e) => setF({ ...f, staff: e.target.value.replace(/[^\d]/g, '') })} /></Field>
        </div>
        <Field label="Town"><input value={f.town} onChange={(e) => setF({ ...f, town: e.target.value })} /></Field>
        <div className="row"><Button type="submit" kind="primary" disabled={!f.name.trim()}>Add</Button><Button kind="ghost" onClick={onClose}>Cancel</Button></div>
      </form>
    </Modal>
  );
}
