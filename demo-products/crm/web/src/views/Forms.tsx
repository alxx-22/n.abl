// Website forms: build one, see it as a visitor would, and send a test entry
// through. A submission makes a contact (and a conversation when it carries a
// message), then fires whatever workflows listen for that form.

import { useState } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import { fill as fillIn, packFor } from '../../../src/shared/content.ts';
import { presetFor } from '../../../src/shared/presets.ts';
import type { FormDef, FormField } from '../../../src/shared/types.ts';
import { simulateForm } from '../actions.ts';
import { dayLabel } from '../format.ts';
import { tick } from '../prefs.ts';
import { hrefOf } from '../records.ts';
import { go, useRoute } from '../router.ts';
import { byId, newId, store, useSnap, type Snapshot } from '../store.ts';
import { Badge, Button, Card, Confirm, Empty, Field, Icon, Menu, PageHead, Stat, Tabs, Toggle } from '../ui/kit.tsx';

const CREATES: { id: FormDef['creates']; label: string }[] = [
  { id: 'contact', label: 'A contact' },
  { id: 'conversation', label: 'Contact and inbox message' },
  { id: 'ticket', label: 'Contact and ticket' },
];

const FIELD_TYPES: { id: FormField['type']; label: string }[] = [
  { id: 'text', label: 'Short text' }, { id: 'email', label: 'Email' }, { id: 'phone', label: 'Phone' }, { id: 'textarea', label: 'Long text' }, { id: 'select', label: 'Choice' },
];

/** Fields people add most, ready to drop in. */
const COMMON: FormField[] = [
  { id: 'phone', label: 'Phone', type: 'phone', required: false },
  { id: 'company', label: 'Company', type: 'text', required: false },
  { id: 'title', label: 'Job title', type: 'text', required: false },
  { id: 'message', label: 'How can we help?', type: 'textarea', required: false },
  { id: 'size', label: 'Company size', type: 'select', required: false, options: ['1 to 10', '11 to 50', '51 to 200', '201 to 500', 'More than 500'] },
  { id: 'heard', label: 'How did you hear about us?', type: 'select', required: false, options: ['Search', 'LinkedIn', 'A colleague', 'An event', 'Other'] },
];

/** Practice people for test entries: fictional, on .example addresses. */
const TESTERS = [
  { first: 'Hannah', last: 'Wilde', company: 'Northgate Dental' },
  { first: 'Callum', last: 'Brierley', company: 'Brierley & Shaw' },
  { first: 'Aisha', last: 'Okonjo', company: 'Lowther Freight' },
  { first: 'Rhys', last: 'Pemberton', company: 'Pemberton Joinery' },
  { first: 'Mei', last: 'Lindqvist', company: 'Harbourside Clinics' },
  { first: 'Owen', last: 'Castell', company: 'Castell Architects' },
];

const submissionsOf = (snap: Snapshot, id: string) => snap.data.contacts.filter((c) => c.form === id);
/** Form conversion is small: one decimal place. */
const rate = (n: number, of: number) => `${of ? ((n / of) * 100).toFixed(1) : '0.0'}%`;

export function Forms() {
  const snap = useSnap();
  const route = useRoute();
  const forms = snap.data.forms;
  const views = forms.reduce((s, f) => s + f.views, 0);
  const subs = forms.reduce((s, f) => s + submissionsOf(snap, f.id).length, 0);
  const open = route.id ? byId(forms, route.id) : undefined;
  const make = () => {
    const f: FormDef = { id: newId('f'), name: 'New form', fields: [{ id: 'name', label: 'Your name', type: 'text', required: true }, { id: 'email', label: 'Work email', type: 'email', required: true }], creates: 'contact', views: 0, live: false, created: snap.today, campaign: null, thank_you: 'Thanks, we will be in touch soon.' };
    store().put('forms', f, 'Form created');
    go(`forms/${f.id}`);
  };
  if (open) return <FormPage key={open.id} form={open} />;
  return (
    <div className="page-inner">
      <PageHead title="Forms" lede="The forms on your website. Each entry becomes a contact, lands in the inbox when it has a message, and sets off any workflow waiting for it." actions={<Button kind="primary" icon="plus" onClick={make}>New form</Button>} />
      <div className="grid g-4">
        <Card><Stat label="Views" value={views.toLocaleString('en-GB')} icon="eye" /></Card>
        <Card><Stat label="Entries" value={subs} icon="contacts" /></Card>
        <Card><Stat label="Conversion" value={rate(subs, views)} icon="target" hint="Entries for each view" /></Card>
        <Card><Stat label="Live" value={`${forms.filter((f) => f.live).length} of ${forms.length}`} icon="globe" /></Card>
      </div>
      <div className="grid g-3 mt-16">
        {forms.map((f) => {
          const n = submissionsOf(snap, f.id).length;
          const flows = snap.data.workflows.filter((w) => w.trigger.kind === 'form_submitted' && w.trigger.key === f.id);
          return (
            <Card key={f.id} title={<a href={`#/forms/${f.id}`} style={{ color: 'inherit' }}>{f.name}</a>} sub={CREATES.find((c) => c.id === f.creates)?.label} actions={<Badge tone={f.live ? 'ok' : 'plain'} dot>{f.live ? 'Live' : 'Off'}</Badge>}>
              <div className="row" style={{ gap: 18 }}>
                <div><div className="xsmall faint">Views</div><b className="num">{f.views.toLocaleString('en-GB')}</b></div>
                <div><div className="xsmall faint">Entries</div><b className="num">{n}</b></div>
                <div><div className="xsmall faint">Conversion</div><b className="num">{rate(n, f.views)}</b></div>
              </div>
              <p className="small muted mt-12">{f.fields.length} fields · {flows.length ? `${flows.length} workflow${flows.length > 1 ? 's' : ''} listening` : 'No workflow yet'}{f.campaign ? ` · ${byId(snap.data.campaigns, f.campaign)?.name ?? ''}` : ''}</p>
              <div className="row mt-12"><Button small icon="edit" onClick={() => go(`forms/${f.id}`)}>Open</Button></div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

const editable = (x: FormDef) => JSON.stringify([x.name, x.fields, x.creates, x.campaign, x.thank_you]);

function FormPage({ form }: { form: FormDef }) {
  const snap = useSnap();
  const [tab, setTab] = useState<'build' | 'test' | 'entries'>('build');
  const [f, setF] = useState<FormDef>(form);
  const [confirm, setConfirm] = useState(false);
  // Only what the person can edit counts: a test entry bumps the stored view count,
  // and that must not make the form look unsaved.
  const dirty = editable(f) !== editable(form);
  const set = (patch: Partial<FormDef>) => setF((x) => ({ ...x, ...patch }));
  const setField = (i: number, patch: Partial<FormField>) => set({ fields: f.fields.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const move = (i: number, by: number) => {
    const list = [...f.fields];
    const [it] = list.splice(i, 1);
    list.splice(Math.max(0, Math.min(list.length, i + by)), 0, it);
    set({ fields: list });
  };
  const save = () => {
    const latest = byId(store().get().data.forms, form.id) ?? form;
    store().put('forms', { ...latest, name: f.name, fields: f.fields, creates: f.creates, campaign: f.campaign, thank_you: f.thank_you }, 'Form saved');
  };
  const entries = submissionsOf(snap, form.id).sort((a, b) => b.created.localeCompare(a.created));
  const flows = snap.data.workflows.filter((w) => w.trigger.kind === 'form_submitted' && w.trigger.key === form.id);
  const missing = ['email'].filter((id) => !f.fields.some((x) => x.type === id));
  return (
    <div className="page-inner">
      <PageHead title={f.name} lede={`${entries.length} entries from ${form.views.toLocaleString('en-GB')} views · made ${dayLabel(form.created)}`} actions={<>
        <Button kind="ghost" icon="left" onClick={() => go('forms')}>Forms</Button>
        <Toggle on={f.live} onChange={(v) => { set({ live: v }); store().put('forms', { ...form, live: v }, v ? 'Form is live' : 'Form switched off'); }} label="Live on the website" />
        <Button kind="primary" icon="check" disabled={!dirty || !f.name.trim()} onClick={save}>Save</Button>
      </>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'build', label: 'Build' }, { id: 'test', label: 'Preview and test' }, { id: 'entries', label: 'Entries', count: entries.length }]} />
      {tab === 'build' && (
        <div className="grid g-main mt-16">
          <div className="col" style={{ gap: 16 }}>
            <Card title="Fields" sub="In the order visitors see them" actions={<Menu align="right" width={240} trigger={(open) => <Button small icon="plus" onClick={open}>Add field</Button>} items={[
              ...COMMON.filter((c) => !f.fields.some((x) => x.id === c.id)).map((c) => ({ label: c.label, icon: 'plus', onClick: () => set({ fields: [...f.fields, { ...c }] }) })),
              { kind: 'sep' as const, label: '' },
              { label: 'Blank field', icon: 'edit', onClick: () => set({ fields: [...f.fields, { id: newId('q'), label: 'New question', type: 'text', required: false }] }) },
            ]} />}>
              <div className="col" style={{ gap: 8 }}>
                {f.fields.map((x, i) => (
                  <div key={x.id + i} className="inset">
                    <div className="row" style={{ gap: 8 }}>
                      <input className="input input-sm grow" value={x.label} onChange={(e) => setField(i, { label: e.target.value })} aria-label="Question" />
                      <select className="select input-sm" style={{ width: 130 }} value={x.type} onChange={(e) => setField(i, { type: e.target.value as FormField['type'], options: e.target.value === 'select' ? x.options ?? ['Option 1', 'Option 2'] : undefined })} aria-label="Answer type">
                        {FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                      </select>
                      <label className="row small nowrap" style={{ gap: 6 }}><input type="checkbox" checked={x.required} onChange={(e) => setField(i, { required: e.target.checked })} />Required</label>
                      <Button small kind="ghost" icon="up" title="Move up" disabled={i === 0} onClick={() => move(i, -1)} />
                      <Button small kind="ghost" icon="down" title="Move down" disabled={i === f.fields.length - 1} onClick={() => move(i, 1)} />
                      <Button small kind="ghost" icon="trash" title="Remove" onClick={() => set({ fields: f.fields.filter((_, j) => j !== i) })} />
                    </div>
                    {x.type === 'select' && <input className="input input-sm mt-8" value={(x.options ?? []).join(', ')} onChange={(e) => setField(i, { options: e.target.value.split(',').map((o) => o.trim()).filter(Boolean) })} aria-label="Choices, separated by commas" placeholder="Choices, separated by commas" />}
                  </div>
                ))}
                {missing.length > 0 && <p className="small" style={{ color: 'var(--warn)' }}><Icon name="alert" size={13} /> Add an email field: without one, entries cannot become contacts.</p>}
              </div>
            </Card>
          </div>
          <div className="col" style={{ gap: 16 }}>
            <Card title="Settings">
              <div className="col" style={{ gap: 12 }}>
                <Field label="Name"><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
                <Field label="Each entry makes">
                  <select className="select" value={f.creates} onChange={(e) => set({ creates: e.target.value as FormDef['creates'] })}>{CREATES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
                </Field>
                <Field label="Campaign" hint="Entries are credited to it in Campaigns.">
                  <select className="select" value={f.campaign ?? ''} onChange={(e) => set({ campaign: e.target.value || null })}><option value="">None</option>{snap.data.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                </Field>
                <Field label="Thank-you message"><textarea className="textarea" rows={3} value={f.thank_you} onChange={(e) => set({ thank_you: e.target.value })} /></Field>
              </div>
            </Card>
            <Card title="What happens next" sub="Workflows that run on each entry" actions={<Button small icon="plus" onClick={() => go(`workflows?new=1&form=${form.id}`)}>Workflow</Button>}>
              {flows.map((w) => <a key={w.id} className="list-item click" href={`#/workflows/${w.id}`} style={{ color: 'inherit' }}><Icon name="workflows" size={15} /><span className="grow ellipsis small">{w.name}</span><Badge tone={w.on ? 'ok' : 'plain'}>{w.on ? 'On' : 'Off'}</Badge></a>)}
              {!flows.length && <p className="small faint">Nothing yet. Add one to welcome people, assign an owner or create a call-back task.</p>}
            </Card>
            <div className="row"><span className="spacer" /><Button kind="danger" small icon="trash" onClick={() => setConfirm(true)}>Delete form</Button></div>
          </div>
        </div>
      )}
      {tab === 'test' && <TestForm form={f} saved={!dirty} onSave={save} />}
      {tab === 'entries' && (
        <Card flush className="mt-16">
          {entries.length ? (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Name</th><th>Email</th><th>Lifecycle</th><th>Owner</th><th>Arrived</th></tr></thead>
              <tbody>{entries.map((c) => (
                <tr key={c.id} className="click" onClick={() => go(`contacts/${c.id}`)}>
                  <td className="primary-cell">{contactName(c)}</td><td className="small">{c.email}</td><td><Badge tone="line">{snap.config.lifecycle_labels[c.lifecycle]}</Badge></td>
                  <td className="small">{snap.config.team.find((m) => m.id === c.owner)?.name ?? 'Unassigned'}</td><td className="small">{dayLabel(c.created.slice(0, 10), snap.today)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <Empty icon="forms" title="No entries yet">Send a test entry from “Preview and test” to see what one makes.</Empty>}
        </Card>
      )}
      {confirm && <Confirm title={`Delete “${form.name}”?`} danger confirm="Delete" onClose={() => setConfirm(false)} onConfirm={() => { store().remove('forms', form.id, 'Form deleted'); go('forms'); }}>Contacts it made stay. Undo brings it back.</Confirm>}
    </div>
  );
}

function TestForm({ form, saved, onSave }: { form: FormDef; saved: boolean; onSave: () => void }) {
  const snap = useSnap();
  const profile = snap.ws.profile;
  const [values, setValues] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);
  const fill = () => {
    const t = TESTERS[Math.floor(Math.random() * TESTERS.length)];
    const offer = profile.offering[0]?.name ?? 'your services';
    const domain = t.company.toLowerCase().replace(/[^a-z]+/g, '');
    // Where clients are often people (a couple, a landlord), the visitor writes from a personal address with no company.
    const personal = Boolean(presetFor(snap.config.preset, snap.config.niche).private);
    const enquiry = packFor(snap.config.preset, snap.config.niche).enquiry;
    const v: Record<string, string> = {};
    for (const x of form.fields) {
      if (x.id === 'name') v[x.id] = `${t.first} ${t.last}`;
      else if (x.id === 'first') v[x.id] = t.first;
      else if (x.id === 'last') v[x.id] = t.last;
      else if (x.type === 'email') v[x.id] = personal ? `${t.first}.${t.last}@mailbox.example`.toLowerCase() : `${t.first.toLowerCase()}@${domain}.example`;
      else if (x.type === 'phone') v[x.id] = `07700 900${String(100 + Math.floor(Math.random() * 800))}`;
      else if (x.id === 'company') v[x.id] = personal && !x.required ? '' : t.company;
      else if (x.type === 'select') v[x.id] = x.options?.[1] ?? x.options?.[0] ?? '';
      else if (x.type === 'textarea') v[x.id] = enquiry ? fillIn(enquiry, { offer: offer.toLowerCase() }) : `Hello, we are looking at ${offer.toLowerCase()} for ${t.company}. Could someone call me this week about pricing and how you would get us started?`;
      else v[x.id] = '';
    }
    setValues(v);
    setDone(null);
  };
  const ready = form.fields.every((x) => !x.required || (values[x.id] ?? '').trim()) && form.fields.some((x) => x.type === 'email');
  const send = () => {
    const email = form.fields.find((x) => x.type === 'email');
    const full = values.name ?? `${values.first ?? ''} ${values.last ?? ''}`;
    const [first = 'Test', ...rest] = full.trim().split(/\s+/);
    // The visitor's choices ("Number of guests: 21 to 50") go with their words, so whoever picks it up sees them.
    const chosen = form.fields.filter((x) => x.type === 'select' && values[x.id]).map((x) => `${x.label}${/[?:]$/.test(x.label) ? '' : ':'} ${values[x.id]}`);
    const message = [...form.fields.filter((x) => x.type === 'textarea').map((x) => values[x.id]), chosen.join('\n')].filter(Boolean).join('\n\n');
    const before = new Set(snap.data.contacts.map((c) => c.id));
    simulateForm(form.id, { first, last: rest.join(' ') || 'Visitor', email: (email && values[email.id]) || 'test@visitor.example', company: values.company, message: message || undefined });
    const made = store().get().data.contacts.find((c) => !before.has(c.id));
    setDone(made?.id ?? '');
    tick('form');
  };
  const accent = profile.theme?.accent ?? 'var(--accent)';
  const made = done ? byId(snap.data.contacts, done) : undefined;
  return (
    <div className="grid g-main mt-16">
      <div className="paper" style={{ maxWidth: 560 }}>
        <div className="row" style={{ marginBottom: 14 }}>
          {profile.logo ? <img src={profile.logo} alt="" style={{ maxHeight: 30, maxWidth: 150 }} /> : <b>{profile.name}</b>}
          <span className="spacer" /><span className="xsmall faint">{profile.site ?? 'your website'}</span>
        </div>
        <h2 style={{ fontSize: 22, margin: '0 0 6px' }}>{form.name}</h2>
        {done !== null ? (
          <div className="col" style={{ gap: 10, padding: '16px 0' }}>
            <p><Icon name="check" size={16} /> {form.thank_you}</p>
          </div>
        ) : (
          <form className="col" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (ready && saved) send(); }}>
            {form.fields.map((x) => (
              <label key={x.id} className="col" style={{ gap: 4 }}>
                <span className="small" style={{ fontWeight: 600 }}>{x.label}{x.required ? ' *' : ''}</span>
                {x.type === 'textarea' ? <textarea className="textarea" rows={3} value={values[x.id] ?? ''} onChange={(e) => setValues({ ...values, [x.id]: e.target.value })} />
                  : x.type === 'select' ? <select className="select" value={values[x.id] ?? ''} onChange={(e) => setValues({ ...values, [x.id]: e.target.value })}><option value="">Choose…</option>{x.options?.map((o) => <option key={o}>{o}</option>)}</select>
                  : <input className="input" type={x.type === 'phone' ? 'tel' : x.type} value={values[x.id] ?? ''} onChange={(e) => setValues({ ...values, [x.id]: e.target.value })} />}
              </label>
            ))}
            <button type="submit" className="btn" disabled={!ready || !saved} style={{ background: accent, color: '#fff', borderColor: 'transparent', alignSelf: 'flex-start' }}>Send</button>
          </form>
        )}
      </div>
      <div className="col" style={{ gap: 16 }}>
        <Card title="Send a test entry" icon="play">
          <p className="small muted">Fill the form with a made-up person and send it. It goes through exactly as a real visitor's would, so you can watch the workflows and agents pick it up.</p>
          {!saved && <div className="row small mt-8" style={{ gap: 6, color: 'var(--warn)' }}><Icon name="alert" size={13} /><span>Save your changes first.</span><Button small onClick={onSave}>Save</Button></div>}
          <div className="row mt-12" style={{ gap: 8 }}>
            <Button icon="wand" onClick={fill}>Fill with a test person</Button>
            {done !== null && <Button kind="ghost" icon="refresh" onClick={() => { setValues({}); setDone(null); }}>Again</Button>}
          </div>
          {done && (
            <div className="inset mt-12 small">
              <b>What it made</b>
              <ul className="why mt-8">
                <li><Icon name="contacts" size={13} /><span>{made ? <a href={hrefOf('contacts', made.id)}>{contactName(made)}</a> : 'A contact'}, added as a lead from this form</span></li>
                {form.creates === 'conversation' && form.fields.some((x) => x.type === 'textarea') && <li><Icon name="inbox" size={13} /><span><a href="#/inbox">A message in the inbox</a></span></li>}
                {form.creates === 'ticket' && <li><Icon name="tickets" size={13} /><span><a href="#/tickets">A ticket</a>, sorted by the triage agent</span></li>}
                <li><Icon name="workflows" size={13} /><span>Any workflow listening for this form has run: the bell shows what it did</span></li>
              </ul>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
