// Workflows: when something happens, do these steps. Built visually (a
// trigger, then steps, with if/then branches), or drafted from a sentence by
// the AI. Each can be tried on a real record first; new ones start switched
// off. Emails a workflow writes wait in Approvals like any agent's.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { allProps, OBJECT_LABELS, optionsOf, stagesOf } from '../../../src/shared/objects.ts';
import type { ObjectType, Trigger, WfStep, Workflow } from '../../../src/shared/types.ts';
import { blankWorkflow, describeStep, describeTrigger, dueFor, fillFor, isTimed, recordOf, resolve, STEP_LABELS, TRIGGER_LABELS } from '../../../src/shared/workflows.ts';
import { runSteps, runTimed } from '../actions.ts';
import { useAi, workflowFromWords } from '../ai.ts';
import { plural, when } from '../format.ts';
import { tick } from '../prefs.ts';
import { hrefOf, listOf, titleOf } from '../records.ts';
import { go, setQuery, useRoute } from '../router.ts';
import { byId, newId, store, useSnap, type Snapshot } from '../store.ts';
import { Badge, Button, Card, Confirm, Empty, Field, Icon, Menu, PageHead, Toggle } from '../ui/kit.tsx';

const STEP_ICON: Record<WfStep['kind'], string> = { create_task: 'tasks', set_property: 'edit', assign: 'users', notify: 'bell', enrol: 'sequences', draft_email: 'mail', create_ticket: 'tickets', create_deal: 'deals', wait: 'wait', branch: 'branch' };
const TRIGGER_ICON: Record<Trigger['kind'], string> = { created: 'plus', stage_is: 'stage', property_is: 'edit', no_activity: 'clock', form_submitted: 'forms', score_above: 'target', renewal_within: 'refresh' };
const TRIGGERS_FOR: Record<ObjectType, Trigger['kind'][]> = {
  contacts: ['created', 'property_is', 'form_submitted', 'score_above', 'no_activity'],
  companies: ['created', 'property_is', 'renewal_within'],
  deals: ['created', 'stage_is', 'property_is', 'no_activity'],
  tickets: ['created', 'property_is'],
};
const OBJECTS: ObjectType[] = ['contacts', 'companies', 'deals', 'tickets'];

function templates(snap: Snapshot): { name: string; blurb: string; make: () => Workflow }[] {
  const base = (object: ObjectType, name: string, description: string, trigger: Trigger, steps: Omit<WfStep, 'id'>[]): Workflow => ({ ...blankWorkflow(newId('w'), object, snap.today), name, description, trigger, steps: steps.map((s) => ({ ...s, id: newId('s') })) });
  const main = snap.config.pipelines[0];
  const won = main.stages.find((s) => s.kind === 'won');
  const renewal = snap.config.pipelines.find((p) => p.kind === 'renewal');
  const serviceLead = snap.config.team.find((m) => m.team === 'Service') ?? snap.config.team[0];
  const out = [
    { name: 'Welcome website leads', blurb: 'A form is filled in: give it an owner, set a call and start the nurture sequence.', make: () => base('contacts', 'Welcome website leads', 'Every enquiry gets an owner and a call the same day.', { kind: 'form_submitted', key: snap.data.forms[0]?.id }, [{ kind: 'assign', target: 'round_robin' }, { kind: 'create_task', text: 'Call {name} about their enquiry', days: 0 }, ...(snap.data.sequences[0] ? [{ kind: 'enrol' as const, target: snap.data.sequences[0].id }] : [])]) },
    { name: 'Chase quiet deals', blurb: 'Nothing logged for 14 days: draft a fresh follow-up and set a call.', make: () => base('deals', 'Chase quiet deals', 'No deal goes cold without a nudge.', { kind: 'no_activity', value: 14 }, [{ kind: 'draft_email', text: 'A fresh idea for {company}' }, { kind: 'create_task', text: 'Call {company} if no reply', days: 3 }]) },
    { name: 'Hot lead alert', blurb: 'A lead scores over 70: mark it sales-ready, assign it and call today.', make: () => base('contacts', 'Hot lead alert', 'Sales hears about hot leads straight away.', { kind: 'score_above', value: 70 }, [{ kind: 'set_property', prop: 'lifecycle', value: 'sql' }, { kind: 'assign', target: 'round_robin' }, { kind: 'create_task', text: 'Call {name} today', days: 0 }]) },
    { name: 'Escalate urgent tickets', blurb: 'A ticket is marked urgent: route it to the service lead and tell them.', make: () => base('tickets', 'Escalate urgent tickets', 'Urgent tickets reach someone senior at once.', { kind: 'property_is', key: 'priority', value: 'urgent' }, [{ kind: 'assign', target: serviceLead.id }, { kind: 'notify', text: 'Urgent: {name}' }]) },
  ];
  if (won) out.splice(2, 0, { name: 'Hand over won deals', blurb: 'A deal is won: open onboarding, book the kick-off and tell the team.', make: () => base('deals', 'Hand over won deals', 'Every win gets a clean start.', { kind: 'stage_is', key: won.id, pipeline: main.id }, [{ kind: 'notify', text: 'Won: {name} ({value})' }, { kind: 'create_ticket', text: 'Onboarding: {company}' }, { kind: 'create_task', text: 'Book the kick-off with {company}', days: 1 }]) });
  if (renewal) out.push({ name: 'Renewals 90 days out', blurb: 'A renewal is 90 days away: open the renewal deal and plan the call.', make: () => base('companies', 'Renewals 90 days out', 'No renewal sneaks up on anyone.', { kind: 'renewal_within', value: 90 }, [{ kind: 'create_deal', text: '{company} renewal', target: renewal.id }, { kind: 'create_task', text: 'Plan the renewal call with {company}', days: 3 }]) });
  return out;
}

export function Workflows() {
  const snap = useSnap();
  const route = useRoute();
  const ai = useAi();
  const [draft, setDraft] = useState<Workflow | null>(null);
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const [by, setBy] = useState<'ai' | 'rules' | null>(null);
  const ctx = store().ctx();
  const saved = route.id ? byId(snap.data.workflows, route.id) : undefined;
  const asked = route.query.get('new') === '1';
  // ?form=<id>: a workflow for that form's submissions, started from the Forms page.
  const formId = route.query.get('form');
  useEffect(() => {
    if (!asked) return;
    const w = blankWorkflow(newId('w'), formId ? 'contacts' : 'deals', snap.today);
    const form = formId ? byId(snap.data.forms, formId) : undefined;
    if (form) Object.assign(w, { name: `After “${form.name}”`, trigger: { kind: 'form_submitted', key: form.id }, steps: [{ id: newId('s'), kind: 'create_task', text: 'Call {name} back', days: 0 }] });
    setDraft(w);
    setQuery({ new: null, form: null });
  }, [asked]);
  if (saved) return <Builder key={saved.id} initial={saved} />;
  if (draft) return <Builder key={draft.id} initial={draft} fresh by={by} onCancel={() => { setDraft(null); setBy(null); }} />;

  const draftFrom = async (text = words) => {
    if (!text.trim()) return;
    setBusy(true);
    const r = await workflowFromWords(text);
    setBusy(false);
    setBy(r.by);
    setDraft(r.workflow);
  };

  return (
    <div className="page-inner">
      <PageHead title="Workflows" lede="When something happens, do these steps: assign owners, set tasks, update properties, open tickets or deals, enrol people in sequences. New workflows start off until you switch them on." actions={<Button kind="primary" icon="plus" onClick={() => setDraft(blankWorkflow(newId('w'), 'deals', snap.today))}>New workflow</Button>} />
      <div className="ai-card">
        <div className="row" style={{ marginBottom: 10 }}><span className="ai-mark"><Icon name="wand" size={13} />Describe what should happen</span><span className="xsmall faint">{ai === 'on' ? 'The AI designs it; you check it before it runs' : 'Drafted by pattern in this view; you check it before it runs'}</span></div>
        <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void draftFrom(); }}>
          <input className="input grow" value={words} onChange={(e) => setWords(e.target.value)} placeholder="When a deal has gone quiet for 10 days, draft a follow-up and remind the owner to call" aria-label="Describe the workflow" />
          <Button kind="ai" icon="spark" type="submit" busy={busy} disabled={!words.trim()}>Draft it</Button>
        </form>
      </div>
      <Card flush className="mt-16">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Workflow</th><th>When</th><th className="right">Steps</th><th className="right">Runs</th><th>Last run</th><th>On</th></tr></thead>
            <tbody>
              {snap.data.workflows.map((w) => (
                <tr key={w.id} className="click" onClick={() => go(`workflows/${w.id}`)}>
                  <td className="primary-cell">{w.name}{w.ai && <> <Badge tone="accent">AI</Badge></>}<span className="sub ellipsis">{w.description}</span></td>
                  <td className="small" style={{ maxWidth: 300 }}>{describeTrigger(w, ctx)}</td>
                  <td className="right num">{w.steps.length}</td>
                  <td className="right num">{w.runs}</td>
                  <td>{w.last_run ? when(w.last_run, snap.today) : <span className="faint">Never</span>}</td>
                  <td onClick={(e) => e.stopPropagation()}><Toggle on={w.on} label={`${w.name} on`} onChange={(on) => { store().put('workflows', { ...w, on }, on ? `${w.name} is on` : `${w.name} is off`); if (on) tick('workflow'); }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!snap.data.workflows.length && <Empty icon="workflows" title="No workflows yet">Start from a template below, or describe one above.</Empty>}
        </div>
      </Card>
      <h3 className="mt-24" style={{ fontSize: 15 }}>Start from a template</h3>
      <div className="pick mt-12">
        {templates(snap).map((t) => (
          <button key={t.name} className="pick-item" onClick={() => { setBy(null); setDraft(t.make()); }}>
            <b>{t.name}</b><span>{t.blurb}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── The builder ─────────────────────────────────────────────────────────

function Builder({ initial, fresh, by, onCancel }: { initial: Workflow; fresh?: boolean; by?: 'ai' | 'rules' | null; onCancel?: () => void }) {
  const snap = useSnap();
  const [w, setW] = useState<Workflow>(() => structuredClone(initial));
  const [confirm, setConfirm] = useState(false);
  const live = byId(snap.data.workflows, w.id);
  const dirty = fresh || JSON.stringify({ ...live, runs: 0, last_run: null }) !== JSON.stringify({ ...w, runs: 0, last_run: null, on: live?.on ?? w.on });
  const set = (patch: Partial<Workflow>) => setW((x) => ({ ...x, ...patch }));
  const save = (on = live?.on ?? w.on) => {
    const next = { ...w, on, runs: live?.runs ?? w.runs, last_run: live?.last_run ?? w.last_run };
    store().put('workflows', next, fresh ? (on ? 'Workflow saved and switched on' : 'Workflow saved, switched off') : 'Workflow saved');
    if (on) tick('workflow');
    setW(next);
    if (fresh) go(`workflows/${next.id}`);
  };
  const history = snap.data.logs.filter((l) => l.actor === `workflow:${w.id}`).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);

  return (
    <div className="page-inner">
      <div className="row wrap" style={{ gap: 10, marginBottom: 16 }}>
        <Button kind="ghost" icon="left" onClick={() => (fresh ? onCancel?.() : go('workflows'))}>Workflows</Button>
        <input className="input grow" style={{ fontSize: 18, fontWeight: 650, minWidth: 240 }} value={w.name} onChange={(e) => set({ name: e.target.value })} aria-label="Workflow name" />
        {!fresh && <Toggle on={live?.on ?? false} label="On" onChange={(on) => { if (dirty) save(on); else { store().put('workflows', { ...live!, on }, on ? 'Switched on' : 'Switched off'); if (on) tick('workflow'); } }} />}
        {!fresh && <Button kind="ghost" icon="trash" onClick={() => setConfirm(true)} title="Delete" />}
        {fresh ? (
          <>
            <Button onClick={() => save(false)} disabled={!w.steps.length}>Save, off</Button>
            <Button kind="primary" icon="play" onClick={() => save(true)} disabled={!w.steps.length}>Save and switch on</Button>
          </>
        ) : <Button kind="primary" icon="check" disabled={!dirty} onClick={() => save()}>Save</Button>}
      </div>
      {by && <p className="small" style={{ marginBottom: 12 }}><Badge tone="accent">{by === 'ai' ? 'Designed by the AI' : 'Drafted by pattern'}</Badge> Check each step: nothing runs until you save it and switch it on.</p>}
      <div className="grid g-main" style={{ alignItems: 'start' }}>
        <Card>
          <div className="row" style={{ gap: 10, marginBottom: 8 }}>
            <span className="small muted">Runs on</span>
            <select className="select input-sm" style={{ width: 170 }} value={w.object} disabled={!fresh && w.steps.length > 0} onChange={(e) => { const object = e.target.value as ObjectType; set({ object, trigger: { kind: 'created' }, steps: [] }); }} aria-label="Object">
              {OBJECTS.map((o) => <option key={o} value={o}>{OBJECT_LABELS(snap.config)[o].many}</option>)}
            </select>
            <input className="input input-sm grow" value={w.description} onChange={(e) => set({ description: e.target.value })} placeholder="What it is for (optional)" aria-label="Description" />
          </div>
          <div className="flow">
            <TriggerNode w={w} onChange={(trigger) => set({ trigger })} />
            <Steps steps={w.steps} object={w.object} onChange={(steps) => set({ steps })} />
            <div className="flow-link" style={{ height: 14 }} />
            <span className="xsmall faint">End</span>
          </div>
        </Card>
        <div className="col" style={{ gap: 'var(--gap)' }}>
          <TestPanel w={w} saved={!fresh && !dirty} />
          <Card title="Recent runs" icon="activity">
            {history.map((l) => (
              <div key={l.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                <span className="grow small" style={{ minWidth: 0 }}>{l.object && l.object !== 'conversations' && l.record ? <a href={hrefOf(l.object, l.record)}>{l.detail}</a> : l.detail}</span>
                <span className="xsmall faint" style={{ whiteSpace: 'nowrap' }}>{when(l.at, snap.today)}</span>
              </div>
            ))}
            {!history.length && <p className="small faint">{fresh ? 'Save it to start a history.' : 'Not run yet.'}</p>}
            {!fresh && <p className="xsmall faint mt-8">{plural(live?.runs ?? 0, 'run')} in all.</p>}
          </Card>
        </div>
      </div>
      {confirm && <Confirm title={`Delete “${w.name}”?`} danger confirm="Delete" onClose={() => setConfirm(false)} onConfirm={() => { store().remove('workflows', w.id, 'Workflow deleted'); go('workflows'); }}>What it already did stays. Undo brings it back.</Confirm>}
    </div>
  );
}

function TriggerNode({ w, onChange }: { w: Workflow; onChange: (t: Trigger) => void }) {
  const snap = useSnap();
  const [open, setOpen] = useState(false);
  const ctx = store().ctx();
  const t = w.trigger;
  const props = allProps(w.object, snap.config).filter((p) => ['select', 'owner', 'checkbox', 'text'].includes(p.type) && !p.readonly);
  const def = props.find((p) => p.id === t.key);
  const opts = def ? optionsOf(w.object, def, snap.config, { sectors: [...new Set(snap.data.companies.map((c) => c.sector))] }) : [];
  return (
    <div className="flow-node trigger" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
      <div className="row" style={{ gap: 12, cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        <span className="ico"><Icon name={TRIGGER_ICON[t.kind]} size={16} /></span>
        <span className="grow" style={{ minWidth: 0 }}><span className="kind">When</span><span className="small strong" style={{ display: 'block' }}>{describeTrigger(w, ctx)}</span></span>
        <Icon name={open ? 'up' : 'down'} size={14} />
      </div>
      {open && (
        <div className="col mt-12" style={{ gap: 10 }}>
          <select className="select input-sm" value={t.kind} onChange={(e) => onChange(defaultTrigger(e.target.value as Trigger['kind'], snap))} aria-label="Trigger">
            {TRIGGERS_FOR[w.object].map((k) => <option key={k} value={k}>{TRIGGER_LABELS[k]}</option>)}
          </select>
          {t.kind === 'stage_is' && (
            <div className="row" style={{ gap: 6 }}>
              <select className="select input-sm" value={t.pipeline ?? snap.config.pipelines[0].id} onChange={(e) => onChange({ ...t, pipeline: e.target.value, key: stagesOf(snap.config, e.target.value)[0]?.id })} aria-label="Pipeline">{snap.config.pipelines.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
              <select className="select input-sm" value={String(t.key ?? '')} onChange={(e) => onChange({ ...t, key: e.target.value })} aria-label="Stage">{stagesOf(snap.config, t.pipeline).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
            </div>
          )}
          {t.kind === 'property_is' && (
            <div className="row" style={{ gap: 6 }}>
              <select className="select input-sm" value={String(t.key ?? '')} onChange={(e) => onChange({ ...t, key: e.target.value, value: '' })} aria-label="Property"><option value="">Property…</option>{props.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
              {opts.length ? <select className="select input-sm" value={String(t.value ?? '')} onChange={(e) => onChange({ ...t, value: e.target.value })} aria-label="Value"><option value="">Value…</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select> : <input className="input input-sm" value={String(t.value ?? '')} onChange={(e) => onChange({ ...t, value: e.target.value })} placeholder="Value" aria-label="Value" />}
            </div>
          )}
          {t.kind === 'form_submitted' && <select className="select input-sm" value={String(t.key ?? '')} onChange={(e) => onChange({ ...t, key: e.target.value })} aria-label="Form">{snap.data.forms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>}
          {(t.kind === 'no_activity' || t.kind === 'renewal_within' || t.kind === 'score_above') && (
            <label className="row small" style={{ gap: 6 }}>{t.kind === 'score_above' ? 'Score over' : t.kind === 'renewal_within' ? 'Renewal within' : 'Quiet for'}<input className="input input-sm num" type="number" min={1} style={{ width: 80 }} value={Number(t.value ?? 0)} onChange={(e) => onChange({ ...t, value: Math.max(1, Number(e.target.value)) })} />{t.kind !== 'score_above' && 'days'}</label>
          )}
          {isTimed(t) && <p className="xsmall faint">Checked every day in the live CRM. Here, use “Run for everything due” to see it work.</p>}
        </div>
      )}
    </div>
  );
}

function defaultTrigger(kind: Trigger['kind'], snap: Snapshot): Trigger {
  switch (kind) {
    case 'stage_is': return { kind, pipeline: snap.config.pipelines[0].id, key: snap.config.pipelines[0].stages.find((s) => s.kind === 'won')?.id };
    case 'form_submitted': return { kind, key: snap.data.forms[0]?.id };
    case 'no_activity': return { kind, value: 14 };
    case 'renewal_within': return { kind, value: 90 };
    case 'score_above': return { kind, value: 70 };
    case 'property_is': return { kind, key: '', value: '' };
    default: return { kind };
  }
}

function blankStep(kind: WfStep['kind'], snap: Snapshot): WfStep {
  const id = newId('s');
  switch (kind) {
    case 'create_task': return { id, kind, text: 'Follow up with {name}', days: 1 };
    case 'set_property': return { id, kind, prop: '', value: '' };
    case 'assign': return { id, kind, target: 'round_robin' };
    case 'notify': return { id, kind, text: 'Heads up: {name}' };
    case 'enrol': return { id, kind, target: snap.data.sequences[0]?.id ?? '' };
    case 'draft_email': return { id, kind, text: 'Following up' };
    case 'create_ticket': return { id, kind, text: 'Onboarding: {company}' };
    case 'create_deal': return { id, kind, text: '{company}: next step', target: snap.config.pipelines[0].id };
    case 'wait': return { id, kind, days: 2 };
    case 'branch': return { id, kind, prop: '', value: '', yes: [], no: [] };
  }
}

function AddStep({ onAdd, label }: { onAdd: (s: WfStep) => void; label?: string }) {
  const snap = useSnap();
  return (
    <Menu width={250} trigger={(open) => <button className="flow-add" onClick={open} title={label ?? 'Add a step'} aria-label={label ?? 'Add a step'}><Icon name="plus" size={13} /></button>} items={(Object.keys(STEP_LABELS) as WfStep['kind'][]).map((k) => ({ label: STEP_LABELS[k], icon: STEP_ICON[k], onClick: () => onAdd(blankStep(k, snap)) }))} />
  );
}

function Steps({ steps, object, onChange }: { steps: WfStep[]; object: ObjectType; onChange: (s: WfStep[]) => void }) {
  const insert = (i: number, s: WfStep) => onChange([...steps.slice(0, i), s, ...steps.slice(i)]);
  return (
    <>
      <div className="flow-link" />
      <AddStep onAdd={(s) => insert(0, s)} />
      {steps.map((s, i) => (
        <StepBlock key={s.id} step={s} object={object} first={i === 0} last={i === steps.length - 1}
          onChange={(x) => onChange(steps.map((y) => (y.id === s.id ? x : y)))}
          onRemove={() => onChange(steps.filter((y) => y.id !== s.id))}
          onMove={(d) => { const j = i + d; if (j < 0 || j >= steps.length) return; const next = [...steps]; [next[i], next[j]] = [next[j], next[i]]; onChange(next); }}
          after={<><div className="flow-link" /><AddStep onAdd={(x) => insert(i + 1, x)} /></>}
        />
      ))}
    </>
  );
}

function StepBlock({ step, object, first, last, onChange, onRemove, onMove, after }: { step: WfStep; object: ObjectType; first: boolean; last: boolean; onChange: (s: WfStep) => void; onRemove: () => void; onMove: (d: number) => void; after: ReactNode }) {
  const snap = useSnap();
  const [open, setOpen] = useState(!step.text && step.kind !== 'wait' && step.kind !== 'assign' && step.kind !== 'enrol');
  const ctx = store().ctx();
  const set = (patch: Partial<WfStep>) => onChange({ ...step, ...patch });
  const props = allProps(object, snap.config).filter((p) => !p.readonly && p.type !== 'multi' && p.type !== 'textarea');
  const def = props.find((p) => p.id === step.prop);
  const opts = def && (def.type === 'select' || def.type === 'owner' || def.type === 'checkbox') ? (def.type === 'checkbox' ? [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] : optionsOf(object, def, snap.config, { sectors: [...new Set(snap.data.companies.map((c) => c.sector))] })) : [];
  const valueInput = (
    opts.length
      ? <select className="select input-sm" value={String(step.value ?? '')} onChange={(e) => set({ value: e.target.value })} aria-label="Value"><option value="">Value…</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      : <input className="input input-sm" value={String(step.value ?? '')} onChange={(e) => set({ value: def && ['number', 'currency', 'percent'].includes(def.type) ? Number(e.target.value) : e.target.value })} placeholder="Value" aria-label="Value" />
  );
  return (
    <>
      <div className="flow-link" />
      <div className="flow-node" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div className="row" style={{ gap: 12 }}>
          <span className="ico"><Icon name={STEP_ICON[step.kind]} size={16} /></span>
          <span className="grow" style={{ minWidth: 0, cursor: 'pointer' }} onClick={() => setOpen(!open)}><span className="kind">{STEP_LABELS[step.kind]}</span><span className="small" style={{ display: 'block' }}>{describeStep(step, object, ctx)}</span></span>
          <Menu align="right" trigger={(o) => <Button small kind="ghost" icon="more" onClick={o} title="Step options" />} items={[
            { label: open ? 'Close' : 'Edit', icon: 'edit', onClick: () => setOpen(!open) },
            { label: 'Move up', icon: 'up', disabled: first, onClick: () => onMove(-1) },
            { label: 'Move down', icon: 'down', disabled: last, onClick: () => onMove(1) },
            { kind: 'sep', label: '' },
            { label: 'Remove', icon: 'trash', danger: true, onClick: onRemove },
          ]} />
        </div>
        {open && (
          <div className="col mt-12" style={{ gap: 8 }}>
            {['create_task', 'notify', 'draft_email', 'create_ticket', 'create_deal'].includes(step.kind) && (
              <Field label={step.kind === 'draft_email' ? 'Subject' : step.kind === 'notify' ? 'Message' : 'Title'} hint="{name}, {company}, {value} and {owner} fill in from the record.">
                <input className="input input-sm" value={step.text ?? ''} onChange={(e) => set({ text: e.target.value })} />
              </Field>
            )}
            {step.kind === 'create_task' && <label className="row small" style={{ gap: 6 }}>Due in<input className="input input-sm num" type="number" min={0} style={{ width: 70 }} value={step.days ?? 0} onChange={(e) => set({ days: Math.max(0, Number(e.target.value)) })} />days</label>}
            {step.kind === 'wait' && <label className="row small" style={{ gap: 6 }}>Wait<input className="input input-sm num" type="number" min={1} style={{ width: 70 }} value={step.days ?? 1} onChange={(e) => set({ days: Math.max(1, Number(e.target.value)) })} />days, then carry on</label>}
            {step.kind === 'assign' && (
              <select className="select input-sm" value={step.target ?? 'round_robin'} onChange={(e) => set({ target: e.target.value })} aria-label="Assign to">
                <option value="round_robin">The sales team, in turn</option>
                {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.role})</option>)}
              </select>
            )}
            {step.kind === 'enrol' && (
              <select className="select input-sm" value={step.target ?? ''} onChange={(e) => set({ target: e.target.value })} aria-label="Sequence">
                <option value="">Choose a sequence…</option>
                {snap.data.sequences.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
              </select>
            )}
            {step.kind === 'create_deal' && <select className="select input-sm" value={step.target ?? ''} onChange={(e) => set({ target: e.target.value })} aria-label="Pipeline">{snap.config.pipelines.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>}
            {(step.kind === 'set_property' || step.kind === 'branch') && (
              <div className="row" style={{ gap: 6 }}>
                <span className="small faint">{step.kind === 'branch' ? 'If' : 'Set'}</span>
                <select className="select input-sm" value={step.prop ?? ''} onChange={(e) => set({ prop: e.target.value, value: '' })} aria-label="Property"><option value="">Property…</option>{props.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
                <span className="small faint">{step.kind === 'branch' ? 'is' : 'to'}</span>
                {valueInput}
              </div>
            )}
            {step.kind === 'draft_email' && <p className="xsmall faint">The draft waits in Approvals: workflows never send email on their own.</p>}
          </div>
        )}
      </div>
      {step.kind === 'branch' && (
        <>
          <div className="flow-link" />
          <div className="flow-branch">
            <div><span className="branch-label">Yes</span><Steps steps={step.yes ?? []} object={object} onChange={(yes) => set({ yes })} /></div>
            <div><span className="branch-label">No</span><Steps steps={step.no ?? []} object={object} onChange={(no) => set({ no })} /></div>
          </div>
        </>
      )}
      {after}
    </>
  );
}

function TestPanel({ w, saved }: { w: Workflow; saved: boolean }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const records = useMemo(() => listOf(snap, w.object).slice(0, 300), [snap.version, w.object]);
  const due = useMemo(() => (isTimed(w.trigger) ? dueFor(w, ctx) : []), [snap.version, w.trigger, w.object]);
  const [pick, setPick] = useState('');
  const rec = pick ? recordOf(w.object, pick, ctx) : undefined;
  const preview = rec ? resolve(w.steps, w.object, rec, ctx) : [];
  const [ran, setRan] = useState<string[] | null>(null);
  return (
    <Card title="Try it" icon="play">
      {isTimed(w.trigger) && (
        <div className="col" style={{ gap: 8, marginBottom: 14 }}>
          <span className="small">{plural(due.length, OBJECT_LABELS(snap.config)[w.object].one.toLowerCase(), OBJECT_LABELS(snap.config)[w.object].many.toLowerCase())} would run today.</span>
          <Button small kind="primary" icon="play" disabled={!saved || !due.length} onClick={() => runTimed(w)} title={saved ? undefined : 'Save first'}>Run for everything due ({Math.min(25, due.length)})</Button>
        </div>
      )}
      <Field label={`Pick ${OBJECT_LABELS(snap.config)[w.object].one.toLowerCase()} to see what would happen`}>
        <select className="select" value={pick} onChange={(e) => { setPick(e.target.value); setRan(null); }}>
          <option value="">Choose…</option>
          {records.map((r) => <option key={r.id} value={r.id}>{titleOf(w.object, r)}</option>)}
        </select>
      </Field>
      {rec && (
        <div className="col mt-12" style={{ gap: 6 }}>
          {preview.map((s) => <div key={s.id} className="row small" style={{ gap: 8, alignItems: 'flex-start' }}><Icon name={STEP_ICON[s.kind]} size={14} /><span>{describeStep({ ...s, text: s.text ? fillFor(s.text, w.object, rec, ctx) : s.text }, w.object, ctx)}</span></div>)}
          {!preview.length && <p className="small faint">No steps would run for this one.</p>}
          <Button small kind="primary" icon="play" className="mt-8" disabled={!saved || !preview.length} title={saved ? 'Makes the changes for real (undo works)' : 'Save first'} onClick={() => setRan(runSteps(w, w.object, rec.id))}>Run on {titleOf(w.object, rec)}</Button>
          {ran && <p className="xsmall faint">Done: {ran.join('; ') || 'nothing to do'}. Undo with ⌘Z.</p>}
        </div>
      )}
    </Card>
  );
}
