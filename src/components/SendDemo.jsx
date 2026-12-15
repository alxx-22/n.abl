import { useCallback, useEffect, useState } from 'react'
import { teamClient, friendlyError } from '../lib/supabase.js'
import { Field, EdgeCard } from './ui/index.jsx'

/* ============================================================
   SEND DEMO — a lead's private demo, from the Demo tab.

   The demos (the CRM and the AI receptionist) run on the demo server at
   nabl.agency/demo. The demo-keys edge function asks it for a code; this
   panel shows the code once, records the email, opens the draft in the
   sender's own mail app and moves the lead to Demo Sent. After that it shows
   when they opened the demo and what they did with it.

   Order matters, as on the Outreach tab: the function asks the send gate
   before a code exists, then the email is recorded (marketing_sends, whose
   insert runs the gate again with the monthly ceiling) before the draft
   opens. If the record is refused, the code is cancelled at once, so a code
   never goes out without a record of it.

   Nothing here sends. The draft opens in the mail app and a person sends it.
   ============================================================ */

const PRODUCTS = {
  crm: { label: 'The CRM', list: ['crm'] },
  reception: { label: 'The AI receptionist', list: ['reception'] },
  both: { label: 'Both', list: ['crm', 'reception'] },
}
const NAMES = { crm: 'the CRM', reception: 'the AI receptionist' }
const DEMO_STAGE = 'Demo Sent'

/* The CRM records every email as carrying an opt-out route
   (marketing_sends.opt_out_included), so the demo email says it plainly. */
const OPT_OUT = 'If you would rather not hear from us again, reply and say so, and we will not contact you again.'

const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '')
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const productsText = (list) => list.map((p) => NAMES[p] || p).join(' and ')

/* What they did, in a line per demo. Counts only: the demo server never
   sends their data or their team's names here. */
function didWhat(summary) {
  if (!summary) return []
  const lines = []
  const crm = summary.crm
  if (crm) {
    lines.push(crm.set_up
      ? `CRM built for ${crm.business || 'their business'}${crm.niche ? ` (${crm.niche.replace(/-/g, ' ')})` : ''}, ${plural(crm.changes, 'change')} made`
      : crm.changes ? `CRM opened, ${plural(crm.changes, 'change')} made, set-up not finished` : 'CRM not set up yet')
  }
  const rec = summary.reception
  if (rec && rec.workspaces) lines.push(`Receptionist: ${plural(rec.workspaces, 'business', 'businesses')} built${rec.started ? `, ${rec.started} started` : ''}`)
  if (summary.people > 1) lines.push(`${summary.people} people used it`)
  return lines
}

export default function SendDemo({ lead, stages, withActivity, onSave, onRecordSend }) {
  const firstContact = (lead.contacts || []).find((c) => c.email) || {}
  const [demo, setDemo] = useState(null)
  const [checking, setChecking] = useState(true)
  const [warning, setWarning] = useState('')
  const [refusal, setRefusal] = useState('')
  const [busy, setBusy] = useState(false)
  const [issued, setIssued] = useState(null)
  const [copied, setCopied] = useState('')
  const [replacing, setReplacing] = useState(false)
  const [form, setForm] = useState({
    product: 'crm',
    name: firstContact.name || '',
    email: firstContact.email || '',
    website: lead.website || '',
    days: '14',
  })

  /* The function's own sentence when it refuses, which says what to do. */
  const call = useCallback(async (action, extra = {}) => {
    const { data, error } = await teamClient().functions.invoke('demo-keys', {
      body: { action, lead_id: lead.dbId, ...extra },
    })
    if (!error) return { ok: true, data }
    let message = ''
    try { message = (await error.context?.json?.())?.error || '' } catch { /* not JSON */ }
    /* Supabase's own 404, with no sentence of ours, means the function was
       never deployed: retrying will not help, so say what will. */
    if (!message && error.context?.status === 404) {
      message = 'Sending demos is not switched on yet: the demo-keys function is not deployed.'
    }
    if (!message) {
      message = /fetch|relay|send a request/i.test(String(error.message))
        ? 'The demo function is not reachable. It may not be deployed yet.'
        : friendlyError(error, 'That did not work. Try again in a minute.')
    }
    return { ok: false, message }
  }, [lead.dbId])

  const check = useCallback(async () => {
    if (!lead.dbId) { setChecking(false); return }
    setChecking(true)
    const out = await call('status')
    setChecking(false)
    if (!out.ok) { setWarning(out.message); return }
    setDemo(out.data.demo)
    setWarning(out.data.warning || '')
  }, [call, lead.dbId])

  useEffect(() => { check() }, [check])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const list = PRODUCTS[form.product].list
  const showForm = !demo || !demo.live || replacing

  async function send() {
    setRefusal(''); setIssued(null)
    if (!lead.dbId) { setRefusal('Save the lead to the server first.'); return }
    if (!form.name.trim() || !form.email.trim()) { setRefusal('Give the name and email address of the person the demo is for.'); return }
    setBusy(true)
    const out = await call('issue', {
      products: list, person_name: form.name.trim(), email: form.email.trim(),
      website: list.includes('crm') ? form.website.trim() : undefined,
      days: Number(form.days), replace: Boolean(demo?.live),
    })
    if (!out.ok) { setBusy(false); setRefusal(out.message); return }
    const r = out.data
    const subject = r.email.subject
    const body = `${r.email.body}\n\n${OPT_OUT}`

    /* Recorded before the draft opens, never after. If the gate or the
       ceiling refuses now, the code is cancelled so it cannot go out. */
    const recorded = await onRecordSend({ lead, channel: 'email', recipient: form.email.trim(), subject })
    if (!recorded.ok) {
      const undo = await call('revoke')
      setBusy(false)
      if (undo.ok) setDemo(undo.data.demo)
      setRefusal(`${recorded.message} ${undo.ok ? 'The code was cancelled, so nothing went out.' : 'Cancel the code below before anything else.'}`)
      return
    }

    // Forward only: a lead already at a meeting or a proposal stays there.
    const at = stages.indexOf(lead.status)
    const moves = at >= 0 && at < stages.indexOf(DEMO_STAGE)
    const next = withActivity({ ...lead, status: moves ? DEMO_STAGE : lead.status }, 'Demo sent',
      `Demo of ${productsText(r.demo.products)} sent to ${form.email.trim()}, code ${r.demo.prefix}…, works until ${day(r.demo.expires_at)}`)
    onSave(next, { ...(moves ? { pipelineFrom: lead.status } : {}), okMsg: 'Code issued and the email recorded' })

    setBusy(false)
    setDemo(r.demo)
    setReplacing(false)
    setIssued({ ...r, to: form.email.trim(), subject, body })
    openMail(form.email.trim(), subject, body)
  }

  function openMail(to, subject, body) {
    window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }

  async function copy(what, text) {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 1600) } catch { /* blocked */ }
  }

  async function act(action, extra, log) {
    setBusy(true); setRefusal('')
    const out = await call(action, extra)
    setBusy(false)
    if (!out.ok) { setRefusal(out.message); return }
    setDemo(out.data.demo)
    onSave(withActivity(lead, log.type, log.text(out.data.demo)), { okMsg: log.ok })
  }

  const extend = () => act('extend', { days: 7 }, {
    type: 'Demo extended', ok: 'Demo extended by a week',
    text: (d) => `Demo code ${d.prefix}… now works until ${day(d.expires_at)}`,
  })
  const cancel = () => {
    if (!window.confirm(`Cancel code ${demo.prefix}…? Their demo stops working straight away.`)) return
    act('revoke', {}, {
      type: 'Demo cancelled', ok: 'Demo code cancelled',
      text: (d) => `Demo code ${d.prefix}… cancelled`,
    })
  }

  const done = didWhat(demo?.summary)
  const state = !demo ? '' : demo.revoked ? 'Cancelled' : demo.live ? `Works until ${day(demo.expires_at)}` : `Ended on ${day(demo.expires_at)}`

  return (
    <div className="crm-outreach">
      <div>
        {checking && !demo && <p className="muted">Checking for a demo…</p>}
        {issued && (
          <div className="crm-findings crm-demo__issued">
            <h4 className="crm-findings__h">The code, shown once</h4>
            <p>It is in the email draft too. If your mail app did not open, copy it from here.</p>
            <div className="crm-demo__rows">
              <div><code>{issued.key}</code> <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy('code', issued.key)}>{copied === 'code' ? 'Copied' : 'Copy code'}</button></div>
              {Object.entries(issued.links || {}).map(([p, link]) => (
                <div key={p}><span className="crm-demo__link">{link}</span> <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(p, link)}>{copied === p ? 'Copied' : `Copy ${p === 'crm' ? 'CRM' : 'receptionist'} link`}</button></div>
              ))}
            </div>
            <div className="card-actions">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => openMail(issued.to, issued.subject, issued.body)}>Open the email again</button>
            </div>
            {issued.building && <p className="muted">The demo server is reading their website now, so the CRM is built around it before they open it.</p>}
          </div>
        )}


        {demo && (
          <>
            <h3 className="crm-demo__state">{state}</h3>
            <dl className="crm-kv">
              <div><dt>Demo</dt><dd>{productsText(demo.products).replace(/^the/, 'The')}</dd></div>
              <div><dt>Code</dt><dd>{demo.prefix}… <span className="muted">(only they have the rest)</span></dd></div>
              <div><dt>Sent</dt><dd>{when(demo.sent_at) || 'Not recorded'}</dd></div>
              <div><dt>First opened</dt><dd>{demo.first_opened_at ? when(demo.first_opened_at) : 'Not yet'}</dd></div>
              <div><dt>Last used</dt><dd>{demo.last_used_at ? when(demo.last_used_at) : 'Not yet'}</dd></div>
              <div><dt>What they did</dt><dd>{done.length ? done.join('. ') : 'Nothing yet'}</dd></div>
            </dl>
            <div className="card-actions">
              <button type="button" className="btn btn--ghost btn--sm" onClick={check} disabled={checking || busy}>
                {checking ? 'Checking…' : 'Check again'}
              </button>
              {demo.live && (
                <>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={extend} disabled={busy}>Give them another week</button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={cancel} disabled={busy}>Cancel the code</button>
                  {!replacing && (
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setReplacing(true)} disabled={busy}>Send a new code</button>
                  )}
                </>
              )}
            </div>
          </>
        )}
        {warning && <p className="crm-warn" role="status">{warning}</p>}

        {showForm && !checking && (
          <div className="crm-demo__form">
            {replacing && <p className="crm-warn" role="status">A new code stops {demo.prefix}… working. Whatever they set up with it stays on the demo server until it is cleared.</p>}
            <Field label="Demo" htmlFor={`demo-product-${lead.id}`}>
              <select id={`demo-product-${lead.id}`} className="input" value={form.product} onChange={set('product')}>
                {Object.entries(PRODUCTS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
              </select>
            </Field>
            <Field label="For" htmlFor={`demo-name-${lead.id}`}>
              <input id={`demo-name-${lead.id}`} className="input" value={form.name} onChange={set('name')} autoComplete="off" />
            </Field>
            <Field label="Their email" htmlFor={`demo-email-${lead.id}`}>
              <input id={`demo-email-${lead.id}`} className="input" type="email" value={form.email} onChange={set('email')} autoComplete="off" />
            </Field>
            {list.includes('crm') && (
              <Field label="Build the CRM from" htmlFor={`demo-site-${lead.id}`} help="Their website. The demo reads it for their name, colours, logo, what they sell and their policies.">
                <input id={`demo-site-${lead.id}`} className="input" value={form.website} onChange={set('website')} inputMode="url" spellCheck={false} />
              </Field>
            )}
            <Field label="The code works for" htmlFor={`demo-days-${lead.id}`}>
              <select id={`demo-days-${lead.id}`} className="input" value={form.days} onChange={set('days')}>
                <option value="7">A week</option>
                <option value="14">Two weeks</option>
                <option value="30">A month</option>
              </select>
            </Field>
            <div className="card-actions">
              <button type="button" className="btn btn--accent btn--sm" onClick={send} disabled={busy}>
                {busy ? 'Issuing…' : replacing ? 'Send the new code' : 'Issue the code and open the email'}
              </button>
              {replacing && <button type="button" className="btn btn--ghost btn--sm" onClick={() => setReplacing(false)} disabled={busy}>Keep the old code</button>}
            </div>
          </div>
        )}
        {refusal && <p className="crm-warn" role="status">{refusal}</p>}
      </div>

      <EdgeCard className="card-pad" lift={false} spotlight={false}>
        <span className="eyebrow">How it works</span>
        <p className="muted" style={{ fontSize: 'var(--t-sm)' }}>
          The code opens their own private demo at nabl.agency/demo, and anyone
          on their team can use the same code. The email is recorded first, so
          the send gate and the monthly ceiling apply: if either refuses, the
          code is cancelled and nothing opens. Nothing is sent from here; the
          draft opens in your mail app for you to send. The lead moves to
          Demo Sent unless it is already further on.
        </p>
      </EdgeCard>
    </div>
  )
}
