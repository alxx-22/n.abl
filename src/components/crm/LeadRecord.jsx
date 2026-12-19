import { useEffect, useRef, useState } from 'react'
import { Arrow, Badge, Field } from '../ui/index.jsx'
import { SectionTabs, SectionPanel } from '../ui/Workspace.jsx'
import { LeadSummary } from './Summary.jsx'
import { ago, lastTouched } from '../../lib/crmTime.js'
import { dateLong } from '../../lib/teamConfig.js'

/* ============================================================
   A LEAD'S RECORD — the three columns a CRM record has.

   Left, what the lead is: its details, its owner and its stage, which
   are edited where they are read. Middle, what is being done: the
   sections (activity, outreach, the demo, compliance), one at a time
   under tabs that stay in reach. Right, what to know before doing it:
   the summary, who can be reached, and whether they may be.

   Across the top, the stage path: every stage in order, the current one
   lit. Picking another asks before it moves, because every move is a
   pipeline event and two of them open a handover.

   Below 1280px the right column drops under the left; below 900px it is
   one column, details first and folded.
   ============================================================ */

const MARKETING = {
  permitted: { label: 'May be contacted', tone: 'ok' },
  do_not_contact: { label: 'Not to be contacted yet', tone: 'wait', note: 'Its lawful basis or source has not been settled.' },
  paused: { label: 'Contact paused', tone: 'wait' },
  opted_out: { label: 'Objected: never contact again', tone: 'stop' },
}
const BASIS = {
  unassessed: 'not assessed',
  not_personal_data: 'no personal data held',
  legitimate_interests: 'legitimate interests',
  consent: 'consent',
  contract: 'contract',
}

/* ---------------- the stage path ---------------- */

function StagePath({ lead, stages, onMove }) {
  const [pick, setPick] = useState(null)
  const stepsRef = useRef(null)
  useEffect(() => { setPick(null) }, [lead.status])
  /* Where the path is wider than the screen it slides, and the stage the
     lead is at is slid into the middle: only the path moves, not the page. */
  useEffect(() => {
    const ol = stepsRef.current
    const at = ol?.querySelector('[aria-current="step"]')
    if (ol && at && ol.scrollWidth > ol.clientWidth) {
      ol.scrollLeft = Math.max(0, at.offsetLeft - (ol.clientWidth - at.offsetWidth) / 2)
    }
  }, [lead.status])
  const open = stages.filter((s) => s !== 'Lost')
  const at = open.indexOf(lead.status)
  const lost = lead.status === 'Lost'

  return (
    <div className="crm-path">
      <ol className="crm-path__steps" aria-label="Stage" ref={stepsRef}>
        {open.map((s, i) => {
          const state = s === lead.status ? 'is-current' : (!lost && at >= 0 && i < at ? 'is-done' : '')
          return (
            <li key={s}>
              <button
                type="button"
                className={`crm-path__step ${state} ${pick === s ? 'is-picked' : ''}`}
                aria-current={s === lead.status ? 'step' : undefined}
                aria-pressed={pick === s}
                onClick={() => setPick(s === lead.status ? null : s)}
              >
                {s}
              </button>
            </li>
          )
        })}
      </ol>
      <button
        type="button"
        className={`crm-path__step crm-path__lost ${lost ? 'is-current' : ''} ${pick === 'Lost' ? 'is-picked' : ''}`}
        aria-current={lost ? 'step' : undefined}
        aria-pressed={pick === 'Lost'}
        onClick={() => setPick(lost ? null : 'Lost')}
      >
        Lost
      </button>
      {pick && (
        <div className="crm-path__ask" role="group" aria-label="Move this lead">
          <span>Move from <b>{lead.status}</b> to <b>{pick}</b>?</span>
          <button type="button" className="btn btn--accent btn--sm" onClick={() => { onMove(lead, pick); setPick(null) }}>
            Move to {pick}
          </button>
          <button type="button" className="crm-linkbtn" onClick={() => setPick(null)}>Cancel</button>
        </div>
      )}
    </div>
  )
}

/* ---------------- the details column ---------------- */

function About({ lead, stages, sizes, types, owners, onMove, onSave, withActivity }) {
  const [editing, setEditing] = useState(false)
  const [more, setMore] = useState(false)
  const [form, setForm] = useState(null)
  const fields = ['website', 'industry', 'location', 'size', 'type', 'owner', 'score']
  const start = () => { setForm(Object.fromEntries(fields.map((f) => [f, lead[f] ?? '']))); setEditing(true) }
  useEffect(() => { setEditing(false); setMore(false) }, [lead.id])

  const save = (e) => {
    e.preventDefault()
    const score = Math.max(1, Math.min(100, Math.round(Number(form.score) || lead.score || 50)))
    const next = { ...form, score, website: String(form.website).trim(), owner: String(form.owner).trim() || lead.owner }
    const changed = fields.filter((f) => String(next[f] ?? '') !== String(lead[f] ?? ''))
    setEditing(false)
    if (!changed.length) return
    const words = { website: 'website', industry: 'sector', location: 'location', size: 'size', type: 'business type', owner: 'owner', score: 'score' }
    onSave(withActivity({ ...lead, ...next }, 'Details updated', `Changed the ${changed.map((f) => words[f]).join(', ')}`), { okMsg: 'Details saved' })
  }
  const set = (f) => (e) => setForm((was) => ({ ...was, [f]: e.target.value }))

  const touched = lastTouched(lead)
  return (
    <section className={`crm-card crm-about ${more ? 'is-open' : ''}`} aria-label="About this lead">
      <header className="crm-card__head">
        <h2 className="crm-card__title">About</h2>
        {!editing && <button type="button" className="btn btn--ghost btn--sm" onClick={start}>Edit</button>}
      </header>

      <Field label="Stage" htmlFor={`stage-${lead.id}`} help="Changing it logs a pipeline event.">
        <select id={`stage-${lead.id}`} className="input" value={lead.status} onChange={(e) => onMove(lead, e.target.value)}>
          {stages.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </Field>

      {editing ? (
        <form className="crm-about__form" onSubmit={save}>
          <Field label="Website" htmlFor={`a-web-${lead.id}`}>
            <input id={`a-web-${lead.id}`} className="input" value={form.website} onChange={set('website')} placeholder="company.co.uk" />
          </Field>
          <Field label="Sector" htmlFor={`a-ind-${lead.id}`}>
            <input id={`a-ind-${lead.id}`} className="input" value={form.industry} onChange={set('industry')} />
          </Field>
          <Field label="Location" htmlFor={`a-loc-${lead.id}`}>
            <input id={`a-loc-${lead.id}`} className="input" value={form.location} onChange={set('location')} />
          </Field>
          <div className="crm-about__pair">
            <Field label="Size" htmlFor={`a-size-${lead.id}`}>
              <select id={`a-size-${lead.id}`} className="input" value={form.size} onChange={set('size')}>
                <option value="">Not recorded</option>
                {sizes.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Score" htmlFor={`a-score-${lead.id}`}>
              <input id={`a-score-${lead.id}`} className="input" type="number" min="1" max="100" value={form.score} onChange={set('score')} />
            </Field>
          </div>
          <Field label="Business type" htmlFor={`a-type-${lead.id}`}>
            <select id={`a-type-${lead.id}`} className="input" value={form.type} onChange={set('type')}>
              <option value="">Not recorded</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Owner" htmlFor={`a-owner-${lead.id}`}>
            <input id={`a-owner-${lead.id}`} className="input" list={`a-owners-${lead.id}`} value={form.owner} onChange={set('owner')} />
            <datalist id={`a-owners-${lead.id}`}>{owners.map((o) => <option key={o} value={o} />)}</datalist>
          </Field>
          <div className="card-actions">
            <button type="submit" className="btn btn--accent btn--sm">Save</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <dl className="crm-props">
            <div><dt>Owner</dt><dd>{lead.owner || 'Unassigned'}</dd></div>
            <div><dt>Website</dt><dd>{lead.website ? <SafeLink url={lead.website} /> : <span className="crm-props__none">Not recorded</span>}</dd></div>
            <div><dt>Sector</dt><dd>{lead.industry || <span className="crm-props__none">Not recorded</span>}</dd></div>
            <div><dt>Location</dt><dd>{lead.location || <span className="crm-props__none">Not recorded</span>}</dd></div>
            <div><dt>Size</dt><dd>{lead.size ? `${lead.size} people` : <span className="crm-props__none">Not recorded</span>}</dd></div>
            <div><dt>Business type</dt><dd>{lead.type || <span className="crm-props__none">Not recorded</span>}</dd></div>
            <div><dt>Score</dt><dd>{lead.score} <span className="crm-props__none">of 100, set by the team</span></dd></div>
            <div><dt>Added</dt><dd>{dateLong(lead.createdAt) || <span className="crm-props__none">Not saved yet</span>}</dd></div>
            <div><dt>Last touched</dt><dd>{touched ? ago(touched) : <span className="crm-props__none">Never</span>}</dd></div>
          </dl>
          <button type="button" className="crm-linkbtn crm-about__more" aria-expanded={more} onClick={() => setMore((m) => !m)}>
            {more ? 'Fewer details' : 'All details'}
          </button>
        </>
      )}
    </section>
  )
}

function SafeLink({ url }) {
  const v = String(url || '').trim()
  const href = /^https?:\/\//i.test(v) ? v : /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(v) ? `https://${v}` : ''
  if (!href) return <>{v}</>
  return <a className="crm-link" href={href} target="_blank" rel="noopener noreferrer">{v.replace(/^https?:\/\//i, '').replace(/\/$/, '')}</a>
}

/* ---------------- the right column ---------------- */

function ContactsCard({ lead, onTab }) {
  const cs = lead.contacts || []
  return (
    <section className="crm-card" aria-label="Contacts">
      <header className="crm-card__head">
        <h2 className="crm-card__title">Contacts <span className="crm-card__n">{cs.length}</span></h2>
        <button type="button" className="crm-linkbtn" onClick={() => onTab('contacts')}>{cs.length ? 'Manage' : 'Add one'}</button>
      </header>
      {cs.length === 0 ? <p className="crm-sum__quiet">No contact route yet.</p> : (
        <ul className="crm-people">
          {cs.slice(0, 4).map((c, i) => (
            <li key={`${c.name}-${i}`}>
              <span className="crm-people__name">{c.name}</span>
              <span className="crm-people__how">{[c.role, c.email || c.phone].filter(Boolean).join(' · ') || 'No route recorded'}</span>
            </li>
          ))}
          {cs.length > 4 && <li className="crm-people__more">and {cs.length - 4} more</li>}
        </ul>
      )}
    </section>
  )
}

function ConsentCard({ lead, onTab }) {
  const m = lead.optOut ? MARKETING.opted_out : (MARKETING[lead.marketingStatus] || MARKETING.do_not_contact)
  return (
    <section className={`crm-card crm-consent crm-consent--${m.tone}`} aria-label="Can we contact them">
      <header className="crm-card__head">
        <h2 className="crm-card__title">Can we contact them?</h2>
        <button type="button" className="crm-linkbtn" onClick={() => onTab('compliance')}>Compliance</button>
      </header>
      <p className="crm-consent__state"><span className="crm-consent__mark" aria-hidden="true" />{m.label}</p>
      <p className="crm-sum__quiet">
        Lawful basis: {BASIS[lead.lawfulBasis] || 'not assessed'}.{m.note ? ` ${m.note}` : ''}
      </p>
    </section>
  )
}

/* ---------------- the record ---------------- */

export default function LeadRecord({
  lead, stages, sizes, types, owners, tabs, tab, onTab, onBack, onSave, onMove, onDelete, withActivity, renderPanel,
}) {
  const go = (id, focusId) => {
    onTab(id)
    requestAnimationFrame(() => {
      document.getElementById(`crm-tab-${id}`)?.scrollIntoView?.({ block: 'nearest' })
      if (focusId) document.getElementById(focusId)?.focus()
    })
  }

  return (
    <article className="crm-rec" aria-label={lead.company}>
      <header className="crm-rec__top">
        <button type="button" className="crm-rec__back" onClick={onBack}><Arrow back size={14} /> All leads</button>
        <div className="crm-rec__titlebar">
          <div className="crm-rec__titles">
            <h1 className="crm-rec__title">{lead.company}</h1>
            <p className="crm-rec__facts">
              <Badge status={lead.status}>{lead.status}</Badge>
              {lead.industry && <span>{lead.industry}</span>}
              {lead.location && <span>{lead.location}</span>}
              {lead.size && <span>{lead.size} people</span>}
              <span className="crm-rec__score" role="img" aria-label={`Priority score ${lead.score} out of 100`}>
                <span aria-hidden="true">{lead.score}</span>
              </span>
            </p>
          </div>
          <div className="crm-rec__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => go('activity', `compose-${lead.id}`)}>Log activity</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => go('outreach')}>Draft a message</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => go('demo')}>Send a demo</button>
            <button type="button" className="btn btn--ghost btn--sm danger-text" onClick={onDelete}>Delete</button>
          </div>
        </div>
        <StagePath lead={lead} stages={stages} onMove={onMove} />
      </header>

      <div className="crm-rec__cols">
        <div className="crm-rec__left">
          <About lead={lead} stages={stages} sizes={sizes} types={types} owners={owners}
            onMove={onMove} onSave={onSave} withActivity={withActivity} />
        </div>

        <div className="crm-rec__main">
          <div className="ws-nav crm-rec__tabs">
            <SectionTabs tabs={tabs} active={tab} onChange={onTab} label="Lead sections" idPrefix="crm" />
          </div>
          <SectionPanel idPrefix="crm" active={tab}>{renderPanel(tab, go)}</SectionPanel>
        </div>

        <aside className="crm-rec__right" aria-label="What to know">
          <LeadSummary lead={lead} />
          <ContactsCard lead={lead} onTab={go} />
          <ConsentCard lead={lead} onTab={go} />
        </aside>
      </div>
    </article>
  )
}
