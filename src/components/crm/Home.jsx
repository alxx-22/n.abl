import { useMemo } from 'react'
import { Arrow, Empty, Loading } from '../ui/index.jsx'
import { PipelineBrief } from './Summary.jsx'
import { ago, daysSince, greeting, lastTouched } from '../../lib/crmTime.js'

/* ============================================================
   HOME — the page the portal opens on.

   It answers "what do I do now" before anything else, the way a CRM's
   home does: a handful of counts that can each be clicked through to
   the leads they counted, the queue in the order it should be worked,
   the day's brief, and what happened lately.

   Every figure is a count of records that exist. Nothing here is a
   target, a rate or a projection: a rate over a few dozen leads is
   noise, and quoting one invites a decision it cannot support.
   ============================================================ */

const OPEN = (l) => l.status !== 'Won' && l.status !== 'Lost'
const QUIET_DAYS = 30

/** The queue: ordered by what unblocks the most, not by stage order. A
    reply left sitting is worse than a lead not yet contacted. */
export function pipelineQueue(leads, now = Date.now()) {
  const at = (...stages) => leads.filter((l) => stages.includes(l.status))
  return [
    { key: 'replied', label: 'Replied, waiting on you', n: at('Replied').length, fn: (l) => l.status === 'Replied', urgent: true },
    { key: 'followup', label: 'Follow-up due', n: at('Follow Up Required').length, fn: (l) => l.status === 'Follow Up Required', urgent: true },
    { key: 'ready', label: 'Ready to contact', n: at('Ready To Contact').length, fn: (l) => l.status === 'Ready To Contact' },
    {
      key: 'drafted', label: 'Drafted, not yet approved',
      n: leads.filter((l) => l.outreachDraft && !l.outreachApproved).length,
      fn: (l) => Boolean(l.outreachDraft) && !l.outreachApproved,
    },
    {
      key: 'quiet', label: `Open, and quiet for ${QUIET_DAYS} days or more`,
      n: leads.filter((l) => OPEN(l) && daysSince(lastTouched(l), now) >= QUIET_DAYS).length,
      fn: (l) => OPEN(l) && daysSince(lastTouched(l), Date.now()) >= QUIET_DAYS,
    },
    {
      key: 'blocked', label: 'Blocked until assessed',
      n: leads.filter((l) => l.marketingStatus !== 'permitted' && !l.optOut).length,
      fn: (l) => l.marketingStatus !== 'permitted' && !l.optOut,
      note: 'Nothing can be sent to these. Compliance tab on each one.',
    },
    { key: 'proposal', label: 'Proposal out, no answer', n: at('Proposal Sent').length, fn: (l) => l.status === 'Proposal Sent' },
  ].filter((q) => q.n > 0)
}

export default function Home({ leads, loading, userName, stages, onOpenLead, onJump, onView, onCreate, inboxNeeds = 0 }) {
  const m = useMemo(() => {
    const now = Date.now()
    const count = (fn) => leads.filter(fn).length
    const tiles = [
      { key: 'open', label: 'Open leads', fn: OPEN, note: 'not won or lost' },
      { key: 'waiting', label: 'Waiting on you', fn: (l) => ['Replied', 'Follow Up Required'].includes(l.status), note: 'replied or due a follow-up', tone: 'ember' },
      { key: 'out', label: 'Out with n.abl', fn: (l) => ['Demo Sent', 'Meeting Scheduled', 'Proposal Sent'].includes(l.status), note: 'demo, meeting or proposal', tone: 'amber' },
      { key: 'won', label: 'Won', fn: (l) => l.status === 'Won', note: 'clients from the pipeline', tone: 'ice' },
    ].map((t) => ({ ...t, n: count(t.fn) }))

    const recent = leads
      .flatMap((lead) => (lead.activities || []).slice(0, 12).map((a) => ({ ...a, lead })))
      .filter((a) => Number.isFinite(Date.parse(a.at || '')))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 8)

    const funnel = stages.filter((s) => s !== 'Won' && s !== 'Lost').map((stage) => ({ stage, n: count((l) => l.status === stage) }))
    const peak = Math.max(1, ...funnel.map((f) => f.n))
    return { tiles, queue: pipelineQueue(leads, now), recent, funnel, peak, won: count((l) => l.status === 'Won'), lost: count((l) => l.status === 'Lost') }
  }, [leads, stages])

  const first = String(userName || '').split(/\s+/)[0]
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="crm-home">
      <header className="crm-head">
        <div className="crm-head__text">
          <p className="crm-head__over">{today}</p>
          <h1 className="crm-head__title">{greeting()}{first ? `, ${first}` : ''}</h1>
        </div>
        <div className="crm-head__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onView('leads')}>All leads</button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onView('board')}>Pipeline</button>
        </div>
      </header>

      {loading && !leads.length ? <Loading label="Loading pipeline" /> : !leads.length ? (
        <Empty>
          Nothing in the pipeline yet. <button type="button" className="crm-linkbtn" onClick={onCreate}>Add a lead</button>,
          or load a sourced batch: see <code>business/10-lead-sourcing</code>.
        </Empty>
      ) : (
        <>
          <ul className="crm-kpis" aria-label="The pipeline in four counts">
            {m.tiles.map((t) => (
              <li key={t.key}>
                <button type="button" className={`crm-kpi ${t.tone ? `crm-kpi--${t.tone}` : ''}`}
                  disabled={!t.n} onClick={() => onJump(t.fn, t.label)}>
                  <span className="crm-kpi__label">{t.label}</span>
                  <span className="crm-kpi__n">{t.n}</span>
                  <span className="crm-kpi__note">{t.note}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="crm-home__grid">
            <div className="crm-home__main">
              <section className="crm-card" aria-label="What needs you">
                <header className="crm-card__head"><h2 className="crm-card__title">What needs you</h2></header>
                {inboxNeeds > 0 && (
                  <ul className="crm-queue crm-queue--inbox">
                    <li>
                      <button type="button" className="crm-queue__row crm-queue__row--urgent" onClick={() => onView('inbox')}>
                        <span className="crm-queue__n">{inboxNeeds}</span>
                        <span className="crm-queue__label">
                          {inboxNeeds === 1 ? 'Message in the inbox' : 'Messages in the inbox'}
                          <em className="crm-queue__note">hot or warm, not dealt with yet</em>
                        </span>
                        <span className="crm-queue__go" aria-hidden="true"><Arrow /></span>
                      </button>
                    </li>
                  </ul>
                )}
                {m.queue.length === 0 ? (
                  inboxNeeds > 0 ? null : <p className="dim crm-hint">Nothing waiting. Everything is either sent or parked.</p>
                ) : (
                  <ul className="crm-queue">
                    {m.queue.map((q) => (
                      <li key={q.key}>
                        <button type="button" className={`crm-queue__row ${q.urgent ? 'crm-queue__row--urgent' : ''}`}
                          onClick={() => onJump(q.fn, q.label)}>
                          <span className="crm-queue__n">{q.n}</span>
                          <span className="crm-queue__label">
                            {q.label}
                            {q.note && <em className="crm-queue__note">{q.note}</em>}
                          </span>
                          <span className="crm-queue__go" aria-hidden="true"><Arrow /></span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="crm-card" aria-label="Recent activity">
                <header className="crm-card__head"><h2 className="crm-card__title">Recent activity</h2></header>
                {m.recent.length === 0 ? <p className="dim crm-hint">Nothing logged yet.</p> : (
                  <ul className="crm-feed">
                    {m.recent.map((a) => (
                      <li key={`${a.lead.id}-${a.id}`}>
                        <button type="button" className="crm-feed__row" onClick={() => onOpenLead(a.lead.id, 'activity')}>
                          <span className="crm-feed__type">{a.type}</span>
                          <span className="crm-feed__what">
                            <span className="crm-feed__lead">{a.lead.company}</span>
                            {a.text && <span className="crm-feed__text">{a.text}</span>}
                          </span>
                          <time className="crm-feed__time" dateTime={a.at}>{ago(a.at)}</time>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <div className="crm-home__side">
              <PipelineBrief leads={leads} onOpenLead={(id) => onOpenLead(id)} />

              <section className="crm-card" aria-label="Pipeline at a glance">
                <header className="crm-card__head">
                  <h2 className="crm-card__title">Pipeline at a glance</h2>
                  <button type="button" className="crm-linkbtn" onClick={() => onView('board')}>Open the board</button>
                </header>
                <ul className="crm-funnel crm-funnel--tight">
                  {m.funnel.map((f) => (
                    <li key={f.stage}>
                      <button type="button" className="crm-funnel__row" disabled={!f.n}
                        onClick={() => onJump((l) => l.status === f.stage, f.stage)}>
                        <span className="crm-funnel__stage">{f.stage}</span>
                        <span className="crm-funnel__bar" aria-hidden="true"><i style={{ width: `${Math.round((f.n / m.peak) * 100)}%` }} /></span>
                        <span className="crm-funnel__n">{f.n}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="dim crm-hint crm-home__closed">{m.won} won · {m.lost} lost</p>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
