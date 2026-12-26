import { useCallback, useEffect, useMemo, useState } from 'react'
import { ConfirmModal, Field } from '../ui/index.jsx'
import { RecordBar, SplitView, usePickScroll } from '../ui/Workspace.jsx'
import { TIERS } from '../sections/Pricing.jsx'
import { PARTS, PRESETS, loadCalls, newCall, newCustom, onCallsChanged, presetFor, removeCall, saveCall, worthOf } from '../../lib/salesCalls.js'
import { money } from '../../lib/roi.js'
import { GROUPS, SERVICES } from './services.js'
import '../../styles/calls.css'

/* ============================================================
   SALES CALLS — getting a call ready, in the CRM.

   Pick who it is for, tick the services they asked about (or a preset),
   add anything that is not on the list, and open the deck and the
   calculator in their own tabs. Everything saves as it is typed and the
   open deck follows along.

   Its own file, with one line in pages/Crm.jsx: the CRM is being redesigned
   on another branch, and this has to move across without a fight.
   ============================================================ */
const STEPS = [['listen', 'Listen'], ['map', 'Map'], ['build', 'Build'], ['launch', 'Launch'], ['improve', 'Run and improve']]
const lines = (v) => v.split('\n')
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const open = (kind, id) => `/crm/${kind}/${id}`

/** A new call for a lead: their name, their contact, and a likely set of services. */
function forLead(lead) {
  const preset = presetFor(lead.industry)
  return newCall({
    leadId: lead.id, company: lead.company || '', contact: firstName(lead),
    services: PRESETS.find((p) => p.id === preset).services,
  })
}
/* "Public contact route" and the like are not somebody's name */
const firstName = (lead) => {
  const name = String(lead.contacts?.[0]?.name || '').trim()
  return /^public\b|@/i.test(name) ? '' : name.split(/\s+/)[0]
}

export default function CallsView({ leads = [], leadId = '', onLeadUsed }) {
  const [calls, setCalls] = useState(loadCalls)
  const [selected, setSelected] = useState(null)
  const [gone, setGone] = useState(null)
  const [kept, setKept] = useState(true)
  const nav = usePickScroll(setSelected)

  useEffect(() => onCallsChanged(() => setCalls(loadCalls())), [])

  const put = useCallback((call) => {
    setKept(saveCall(call))
    setCalls((all) => (all.some((c) => c.id === call.id) ? all.map((c) => (c.id === call.id ? call : c)) : [call, ...all]))
  }, [])
  const start = useCallback((call) => { put(call); nav.pick(call.id) }, [put, nav.pick])

  /* Sent here from a lead: open its call if it has one, or start it. */
  useEffect(() => {
    if (!leadId) return
    const lead = leads.find((l) => l.id === leadId)
    if (!lead) return
    const had = loadCalls().find((c) => c.leadId === leadId)
    if (had) setSelected(had.id); else start(forLead(lead))
    onLeadUsed?.()
  }, [leadId, leads, start, onLeadUsed])

  const call = calls.find((c) => c.id === selected) || calls[0] || null
  return (
    <section className="ws-page cl" aria-label="Sales calls">
      <SplitView
        innerRef={nav.ref}
        picked={Boolean(selected && call?.id === selected)}
        label="Prepared calls"
        list={(
          <>
            <button type="button" className="btn btn--accent btn--sm cl-new" onClick={() => start(newCall())}>+ New call</button>
            {calls.length === 0 && <p className="cl-none">Nothing prepared yet. Start one here, or from a lead with <b>Prepare a call</b>.</p>}
            <ul className="cl-list">
              {calls.map((c) => (
                <li key={c.id}>
                  <button type="button" className={call?.id === c.id ? 'is-on' : ''} aria-pressed={call?.id === c.id} onClick={() => nav.pick(c.id)}>
                    <b>{c.company || 'No name yet'}</b><span>{c.services.length} service{c.services.length === 1 ? '' : 's'} · {day(c.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="cl-where">Kept in this browser only, so prepare a call on the computer you’ll share from.</p>
          </>
        )}
        detail={call
          ? <Prepare key={call.id} call={call} leads={leads} onChange={put} onBack={nav.back} onRemove={() => setGone(call)} kept={kept} />
          : <div className="cl-empty"><h2>A deck and a calculator for each call</h2><p>Pick the services they asked about, add your own, and share your screen.</p></div>}
      />
      <ConfirmModal
        open={Boolean(gone)} title="Delete this call?" body={`The deck and the figures for ${gone?.company || 'this call'} go with it.`}
        onCancel={() => setGone(null)}
        onConfirm={() => { removeCall(gone.id); setCalls((all) => all.filter((c) => c.id !== gone.id)); setSelected(null); setGone(null) }}
      />
    </section>
  )
}

function Prepare({ call, leads, onChange, onBack, onRemove, kept }) {
  const set = (patch) => onChange({ ...call, ...patch })
  const worth = useMemo(() => worthOf(call), [call])
  const named = (id) => SERVICES.find((s) => s.id === id)?.title || call.custom.find((c) => c.id === id)?.title || 'Untitled'
  const toggle = (id) => set({ services: call.services.includes(id) ? call.services.filter((x) => x !== id) : [...call.services, id] })
  const move = (i, by) => {
    const next = [...call.services]; const [x] = next.splice(i, 1); next.splice(i + by, 0, x); set({ services: next })
  }
  const custom = (id, patch) => set({ custom: call.custom.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
  const pickLead = (id) => {
    const lead = leads.find((l) => l.id === id)
    if (!lead) return set({ leadId: '' })
    set({ leadId: id, company: lead.company || call.company, contact: firstName(lead) || call.contact })
  }
  const same = (p) => p.services.length === call.services.length && p.services.every((s) => call.services.includes(s))

  return (
    <>
      <RecordBar
        title={call.company || 'New call'} backLabel="All calls" onBack={onBack}
        sub={kept ? 'Saves as you type' : <span className="cl-warn" role="alert">This browser isn’t keeping changes. Private window, or full storage?</span>}
        actions={(
          <span className="cl-open">
            <a className="btn btn--ghost btn--sm" href={open('calculator', call.id)} target="_blank" rel="noreferrer">Calculator</a>
            <a className="btn btn--accent btn--sm" href={open('deck', call.id)} target="_blank" rel="noreferrer">Open the deck</a>
          </span>
        )}
      />
      <div className="cl-form">
        <fieldset>
          <legend>Who it’s for</legend>
          <div className="cl-cols">
            {leads.length > 0 && (
              <Field label="From your leads" htmlFor="cl-lead">
                <select id="cl-lead" className="input" value={call.leadId} onChange={(e) => pickLead(e.target.value)}>
                  <option value="">Not a lead</option>
                  {leads.map((l) => <option key={l.id} value={l.id}>{l.company}</option>)}
                </select>
              </Field>
            )}
            <Field label="Company" htmlFor="cl-co"><input id="cl-co" className="input" value={call.company} onChange={(e) => set({ company: e.target.value })} /></Field>
            <Field label="First name" htmlFor="cl-who"><input id="cl-who" className="input" value={call.contact} onChange={(e) => set({ contact: e.target.value })} /></Field>
          </div>
        </fieldset>

        <fieldset>
          <legend>What to show them</legend>
          <div className="cl-presets" role="group" aria-label="Start from a set">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className={same(p) ? 'is-on' : ''} aria-pressed={same(p)}
                onClick={() => set({ services: [...p.services, ...call.services.filter((s) => call.custom.some((c) => c.id === s))] })}>{p.label}</button>
            ))}
          </div>
          {GROUPS.map((g) => (
            <div key={g.id} className="cl-group">
              <h4>{g.label}</h4>
              <div className="cl-picks">
                {g.items.map((s) => (
                  <label key={s.id} className={call.services.includes(s.id) ? 'is-on' : ''}>
                    <input type="checkbox" checked={call.services.includes(s.id)} onChange={() => toggle(s.id)} />
                    <span><b>{s.title}</b>{s.body}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}

          <div className="cl-group">
            <h4>Something else</h4>
            {call.custom.map((c) => (
              <div key={c.id} className="cl-custom">
                <div className="cl-cols">
                  <Field label="What it’s called" htmlFor={`${c.id}-t`}><input id={`${c.id}-t`} className="input" value={c.title} placeholder="Tender writer" onChange={(e) => custom(c.id, { title: e.target.value })} /></Field>
                  <Field label="What it does, in a line" htmlFor={`${c.id}-b`}><input id={`${c.id}-b`} className="input" value={c.body} placeholder="Drafts each tender from your past wins." onChange={(e) => custom(c.id, { body: e.target.value })} /></Field>
                </div>
                <Field label="The detail, one point a line" htmlFor={`${c.id}-p`}><textarea id={`${c.id}-p`} className="input" rows={3} value={c.points.join('\n')} onChange={(e) => custom(c.id, { points: lines(e.target.value) })} /></Field>
                <button type="button" className="cl-link" onClick={() => set({ custom: call.custom.filter((x) => x.id !== c.id), services: call.services.filter((x) => x !== c.id) })}>Remove</button>
              </div>
            ))}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => { const c = newCustom(); set({ custom: [...call.custom, c], services: [...call.services, c.id] }) }}>+ Add your own</button>
          </div>

          {call.services.length > 1 && (
            <div className="cl-group">
              <h4>The order they appear</h4>
              <ol className="cl-order">
                {call.services.map((id, i) => (
                  <li key={id}><span>{named(id)}</span>
                    <button type="button" disabled={i === 0} aria-label={`Move ${named(id)} up`} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" disabled={i === call.services.length - 1} aria-label={`Move ${named(id)} down`} onClick={() => move(i, 1)}>↓</button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend>What they told you</legend>
          <Field label="In their words, one point a line" htmlFor="cl-heard"><textarea id="cl-heard" className="input" rows={4} value={call.heard.join('\n')} placeholder={'Quotes go out two days late\nNobody knows which leads were called back'} onChange={(e) => set({ heard: lines(e.target.value) })} /></Field>
          <Field label="What good looks like" htmlFor="cl-goal"><input id="cl-goal" className="input" value={call.goal} placeholder="Every enquiry answered the same day" onChange={(e) => set({ goal: e.target.value })} /></Field>
        </fieldset>

        <fieldset>
          <legend>Onboarding</legend>
          <p className="cl-note">Add a time to a step only if you’re happy to be held to it. Empty ones show no date.</p>
          <div className="cl-cols cl-cols--5">
            {STEPS.map(([id, l]) => <Field key={id} label={l} htmlFor={`cl-t-${id}`}><input id={`cl-t-${id}`} className="input" value={call.timing[id] || ''} placeholder="Week 1" onChange={(e) => set({ timing: { ...call.timing, [id]: e.target.value } })} /></Field>)}
          </div>
          <Field label="What we need from them, one a line" htmlFor="cl-needs"><textarea id="cl-needs" className="input" rows={4} value={call.needs.join('\n')} onChange={(e) => set({ needs: lines(e.target.value) })} /></Field>
        </fieldset>

        <fieldset>
          <legend>Figures and price</legend>
          <p className="cl-note">
            {call.roi.example ? 'The calculator has example figures in it, so the deck leaves this part out.' : worth ? <>The calculator says <b>{money(worth.worth.all)}</b> a year. The deck shows it.</> : 'Nothing in the calculator yet, so the deck leaves this part out.'}
          </p>
          <div className="cl-cols">
            <Field label="To build, once" htmlFor="cl-build"><input id="cl-build" className="input" inputMode="decimal" value={call.roi.cost.build} placeholder="£" onChange={(e) => set({ roi: { ...call.roi, cost: { ...call.roi.cost, build: e.target.value } } })} /></Field>
            <Field label="A month" htmlFor="cl-month"><input id="cl-month" className="input" inputMode="decimal" value={call.roi.cost.monthly} placeholder="£" onChange={(e) => set({ roi: { ...call.roi, cost: { ...call.roi.cost, monthly: e.target.value } } })} /></Field>
            <Field label="Plan to suggest" htmlFor="cl-tier">
              <select id="cl-tier" className="input" value={call.tier} onChange={(e) => set({ tier: e.target.value })}>
                <option value="">None</option>{TIERS.map((t) => <option key={t.name}>{t.name}</option>)}
              </select>
            </Field>
          </div>
          <label className="cl-check"><input type="checkbox" checked={call.showPrice} onChange={(e) => set({ showPrice: e.target.checked })} />Show the price in the deck</label>
        </fieldset>

        <fieldset>
          <legend>The rest of the deck</legend>
          <div className="cl-parts">
            {PARTS.map((p) => (
              <label key={p.id} className="cl-check"><input type="checkbox" checked={call.parts[p.id]} onChange={(e) => set({ parts: { ...call.parts, [p.id]: e.target.checked } })} /><span>{p.label}{p.help && <small>{p.help}</small>}</span></label>
            ))}
          </div>
          <Field label="What happens next, one step a line" htmlFor="cl-next"><textarea id="cl-next" className="input" rows={3} value={call.next.join('\n')} onChange={(e) => set({ next: lines(e.target.value) })} /></Field>
        </fieldset>

        <div className="cl-foot">
          <button type="button" className="cl-link" onClick={() => onChange(newCall({ ...call, id: newCall().id, company: `${call.company} copy`.trim(), leadId: '', createdAt: new Date().toISOString() }))}>Duplicate</button>
          <button type="button" className="cl-link cl-link--bad" onClick={onRemove}>Delete</button>
        </div>
      </div>
    </>
  )
}
