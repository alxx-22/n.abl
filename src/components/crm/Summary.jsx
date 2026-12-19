import { useCallback, useEffect, useState } from 'react'
import { Arrow } from '../ui/index.jsx'
import {
  SECRET, summaryStatus, resetSummaryStatus, summariseLead, summarisePipeline,
  recalled, staleFor, writtenAt, isToday,
} from '../../lib/crmSummary.js'

/* ============================================================
   SUMMARIES — a short read of a lead, and a brief on the pipeline.

   Written by a model through supabase/functions/crm-summarise, only when
   somebody presses the button, and kept on this device after that. A
   summary is a reading of the record, never a change to it: nothing is
   sent, moved or edited because of one.

   Until a key is in the CRM_AI_API_KEY secret the cards say so, and how
   to switch them on. Everything else in the CRM works the same.

   Ice is the brand's colour for work a model did (brand-guidelines 3.6),
   so the cards carry an ice mark and nothing else.
   ============================================================ */

export function useSummaryStatus() {
  const [status, setStatus] = useState({ state: 'loading' })
  useEffect(() => {
    let alive = true
    summaryStatus().then((s) => { if (alive) setStatus(s) })
    return () => { alive = false }
  }, [])
  const retry = useCallback(() => {
    resetSummaryStatus()
    setStatus({ state: 'loading' })
    summaryStatus().then(setStatus)
  }, [])
  return [status, retry]
}

/** How to switch summaries on, for whichever way they are off. */
function SwitchOn({ status, onRetry }) {
  if (status.state === 'loading') return <p className="crm-sum__quiet">Checking whether summaries are on.</p>
  if (status.state === 'error') {
    return (
      <div className="crm-sum__off">
        <p>{status.message}</p>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>Try again</button>
      </div>
    )
  }
  return (
    <div className="crm-sum__off">
      <p>
        {status.state === 'undeployed'
          ? 'Summaries are not switched on yet: the summary function has not been deployed.'
          : status.reason || `Summaries are off until a key is added to the ${SECRET} secret.`}
      </p>
      <p className="crm-sum__how">
        To switch them on, add an API key from Google or Anthropic to the <code>{SECRET}</code> secret
        (Supabase: Edge Functions, then Secrets). Use a key made for this alone, with a spending cap.
      </p>
    </div>
  )
}

const Byline = ({ data, extra }) => (
  <p className="crm-sum__by">
    Written {writtenAt(data.generated_at)} by <span className="crm-sum__model">{data.model}</span>
    {extra ? ` · ${extra}` : ''}
  </p>
)

/* ---------------- one lead ---------------- */

export function LeadSummary({ lead }) {
  const [status, retry] = useSummaryStatus()
  const key = lead.dbId ? `lead:${lead.dbId}` : null
  const [data, setData] = useState(() => (key ? recalled(key) : null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { setData(key ? recalled(key) : null); setError('') }, [key])

  const run = async () => {
    if (!lead.dbId) { setError('Save the lead to the server first.'); return }
    setBusy(true)
    setError('')
    const r = await summariseLead(lead.dbId)
    setBusy(false)
    if (r.ok) setData(r.data)
    else if (r.off || r.undeployed) retry()
    else setError(r.message)
  }

  const on = status.state === 'on'
  const stale = data && staleFor(data, lead)

  return (
    <section className="crm-card crm-sum" aria-label="Summary">
      <header className="crm-card__head">
        <h2 className="crm-card__title"><span className="crm-sum__mark" aria-hidden="true" />Summary</h2>
        {on && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={run} disabled={busy}>
            {busy ? 'Reading…' : data ? 'Refresh' : 'Summarise'}
          </button>
        )}
      </header>

      {!on && !data && <SwitchOn status={status} onRetry={retry} />}

      {on && !data && !busy && !error && (
        <p className="crm-sum__quiet">
          A short read of this lead: where it stands, the next step, and what to watch. Written when you ask.
        </p>
      )}
      {busy && !data && <p className="crm-sum__quiet" role="status">Reading the record.</p>}
      {error && <p className="crm-warn crm-warn--error crm-sum__err" role="alert">{error}</p>}

      {data && (
        <div className={`crm-sum__body ${busy ? 'is-busy' : ''}`} aria-live="polite">
          <p className="crm-sum__text">{data.summary}</p>
          {data.highlights?.length > 0 && (
            <ul className="crm-sum__list">{data.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
          )}
          {data.next_step && (
            <p className="crm-sum__next"><span>Next step</span>{data.next_step}</p>
          )}
          {data.watch?.length > 0 && (
            <div className="crm-sum__watch">
              <span>Watch</span>
              <ul>{data.watch.map((w) => <li key={w}>{w}</li>)}</ul>
            </div>
          )}
          <Byline data={data} />
          {stale && (
            <p className="crm-sum__stale">
              The record has changed since this was written.
              {on && <button type="button" className="crm-linkbtn" onClick={run} disabled={busy}>Refresh it</button>}
            </p>
          )}
          {!on && <SwitchOn status={status} onRetry={retry} />}
        </div>
      )}
      <p className="crm-sum__fine">Sent to the model: this record, with email addresses and phone numbers masked.</p>
    </section>
  )
}

/* ---------------- the pipeline ---------------- */

export function PipelineBrief({ leads, onOpenLead }) {
  const [status, retry] = useSummaryStatus()
  const [data, setData] = useState(() => recalled('pipeline'))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async () => {
    setBusy(true)
    setError('')
    const r = await summarisePipeline()
    setBusy(false)
    if (r.ok) setData(r.data)
    else if (r.off || r.undeployed) retry()
    else setError(r.message)
  }

  const on = status.state === 'on'
  const fresh = data && isToday(data.generated_at)
  /* A brief names leads by their id on the server; a lead added on this
     device has another id here until it is saved. */
  const find = (id) => leads.find((l) => l.dbId === id || l.id === id)

  return (
    <section className="crm-card crm-sum crm-brief" aria-label="Today's brief">
      <header className="crm-card__head">
        <h2 className="crm-card__title"><span className="crm-sum__mark" aria-hidden="true" />Today&rsquo;s brief</h2>
        {on && (
          <button type="button" className={`btn btn--sm ${fresh ? 'btn--ghost' : 'btn--accent'}`} onClick={run} disabled={busy}>
            {busy ? 'Reading…' : fresh ? 'Refresh' : 'Write today\u2019s brief'}
          </button>
        )}
      </header>

      {!on && !data && <SwitchOn status={status} onRetry={retry} />}
      {on && !data && !busy && !error && (
        <p className="crm-sum__quiet">
          The whole pipeline read in one go: what changed, and up to five leads worth your time today.
        </p>
      )}
      {busy && !data && <p className="crm-sum__quiet" role="status">Reading the pipeline.</p>}
      {error && <p className="crm-warn crm-warn--error crm-sum__err" role="alert">{error}</p>}

      {data && (
        <div className={`crm-sum__body ${busy ? 'is-busy' : ''}`} aria-live="polite">
          {data.empty ? <p className="crm-sum__quiet">The pipeline is empty, so there is nothing to brief.</p> : (
            <>
              <p className="crm-sum__text">{data.headline}</p>
              {data.focus?.length > 0 && (
                <ol className="crm-brief__focus">
                  {data.focus.map((f) => {
                    const lead = find(f.lead_id)
                    return (
                      <li key={f.lead_id}>
                        <button type="button" className="crm-brief__lead" disabled={!lead} onClick={() => lead && onOpenLead(lead.id)}>
                          <span className="crm-brief__name">{lead?.company || f.company || 'A lead no longer here'}</span>
                          <span className="crm-brief__why">{f.why}</span>
                          {lead && <span className="crm-brief__go" aria-hidden="true"><Arrow size={14} /></span>}
                        </button>
                      </li>
                    )
                  })}
                </ol>
              )}
              {data.watch?.length > 0 && (
                <div className="crm-sum__watch">
                  <span>Watch</span>
                  <ul>{data.watch.map((w) => <li key={w}>{w}</li>)}</ul>
                </div>
              )}
              <Byline data={data} extra={`${data.basis?.leads ?? leads.length} leads read`} />
              {!fresh && on && <p className="crm-sum__stale">This brief is from an earlier day.</p>}
            </>
          )}
          {!on && <SwitchOn status={status} onRetry={retry} />}
        </div>
      )}
    </section>
  )
}
