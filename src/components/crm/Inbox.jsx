import { useCallback, useEffect, useMemo, useState } from 'react'
import { teamClient, friendlyError } from '../../lib/supabase.js'
import { Loading, Empty } from '../ui/index.jsx'
import { SplitView, RecordBar, SectionTabs, SectionPanel, usePickScroll } from '../ui/Workspace.jsx'
import { ago } from '../../lib/crmTime.js'
import {
  FILTERS, TIER_LABEL, CHANNEL_LABEL, KIND_LABEL, counts as countAll,
  suggestedMove, replyDraft, cameFrom,
} from '../../lib/inbox.js'
import '../../styles/inbox.css'

/* ============================================================
   INBOX — what came in: the site's form, mail to hello@, bookings.

   Each message arrives already sorted (supabase/functions/inbound-intake/
   qualify.mjs) into hot, warm, cold, not a lead or spam, with the reasons
   written out, so the first job of the day is "Needs you" and nothing
   else. The sorting is rules, not a model: it costs nothing per message
   and it can say exactly why.

   Nothing here sends. A reply is drafted for a person to copy into their
   own mail; a stage move is a button the person presses, saved the same
   way as a move on the board, so the pipeline log agrees.
   ============================================================ */

const COLUMNS = 'id, channel, received_at, from_name, from_email, from_phone, company, subject, body, meta, kind, tier, score, reasons, lead_id, matched_by, status, handled_at, confirmation, confirmation_note, confirmed_at'

const missingTable = (err) => err && (err.code === '42P01' || err.code === 'PGRST205' || /could not find the table|does not exist/i.test(String(err.message)))

const when = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

const CONFIRM_LINE = {
  not_needed: 'No confirmation needed for this one.',
  due: 'A confirmation is waiting to go.',
  sent: 'A confirmation email went to them',
  skipped: 'No confirmation was sent',
  failed: 'The confirmation email failed',
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}

/* What the intake can do right now, from the function's status route. */
async function intakeStatus() {
  const { data, error } = await teamClient().functions.invoke('inbound-intake/status', { body: {} })
  if (!error) return { ok: true, ...data }
  if (error.context?.status === 404) return { ok: false, why: 'The intake function is not deployed yet, so the form and hello@ are not filed here.' }
  return { ok: false, why: 'Could not ask the intake what is switched on.' }
}

/* ---------- one message ---------- */
function MessageRecord({ message: m, lead, leads, section, onSection, onBack, busy, status, act, onOpenLead, onMove }) {
  const draft = useMemo(() => replyDraft(m, { bookingUrl: status?.booking_url || '' }), [m, status?.booking_url])
  const [body, setBody] = useState(draft?.body || '')
  const [copied, setCopied] = useState('')
  const [linking, setLinking] = useState('')
  useEffect(() => { setBody(draft?.body || ''); setCopied('') }, [m.id, draft?.body])

  const move = suggestedMove(m, lead)
  const from = cameFrom(m)
  const who = m.from_name || m.from_email || 'Someone'
  const reasons = m.reasons || []
  const openLeads = leads.filter((l) => l.dbId && l.status !== 'Won' && l.status !== 'Lost')

  async function copy(what, text) {
    setCopied((await copyText(text)) ? what : 'failed')
  }

  return (
    <>
      <RecordBar
        title={who}
        sub={(
          <>
            {m.company ? `${m.company} · ` : ''}{CHANNEL_LABEL[m.channel] || m.channel} · {when(m.received_at)}{' '}
            <span className={`ol-tag ib-tag--${m.tier}`}>{TIER_LABEL[m.tier] || m.tier}{m.tier !== 'spam' ? ` · ${m.score}` : ''}</span>
          </>
        )}
        backLabel="All messages"
        onBack={onBack}
        actions={m.status === 'new' ? (
          <>
            <button type="button" className="btn btn--accent btn--sm" disabled={busy} onClick={() => act('handle', m, 'done')}>Done</button>
            <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => act('handle', m, 'ignored')}>Ignore</button>
          </>
        ) : (
          <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => act('handle', m, 'new')}>Reopen</button>
        )}
        tabs={(
          <SectionTabs
            tabs={[{ id: 'message', label: 'Message' }, { id: 'reply', label: draft ? 'Reply' : 'Reply (none)' }]}
            active={section}
            onChange={onSection}
            label="Message sections"
            idPrefix="ib"
          />
        )}
      />
      <SectionPanel idPrefix="ib" active={section}>
        {section === 'message' && (
          <div className="ib-record">
            <section className="ib-why" aria-label="Why it is sorted this way">
              <h4>{KIND_LABEL[m.kind] || m.kind}{m.status !== 'new' ? <span className="muted"> · {m.status === 'done' ? 'done' : 'ignored'} {ago(m.handled_at)}</span> : null}</h4>
              {reasons.length > 0 && (
                <ul>{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              )}
            </section>

            <section className="ib-lead" aria-label="The lead">
              {lead ? (
                <>
                  <p>
                    <b>{lead.company}</b>{' '}
                    <span className="muted">is at {lead.status}{m.matched_by === 'new_lead' ? ', made from this message' : m.matched_by === 'contact_email' ? ', matched by email address' : m.matched_by === 'lead_domain' ? ', matched by website' : ''}.</span>
                  </p>
                  <div className="ib-lead__actions">
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => onOpenLead(lead.id)}>Open the lead</button>
                    {move && (
                      <button type="button" className="btn btn--ghost btn--sm" disabled={busy} title={move.why} onClick={() => onMove(lead, move.stage)}>
                        {move.label}
                      </button>
                    )}
                  </div>
                  {move && <p className="muted ib-small">{move.why}</p>}
                </>
              ) : m.lead_id ? (
                <p className="muted">Linked to a lead that is not in this list. It may have been deleted.</p>
              ) : m.tier === 'spam' ? (
                <p className="muted">Spam is kept for 30 days in case the sorting was wrong, then deleted.</p>
              ) : (
                <>
                  <p className="muted">Not linked to a lead.</p>
                  <div className="ib-lead__actions">
                    <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => act('make', m)}>Make it a lead</button>
                    <label className="ib-link">
                      <span className="sr-only">Link to an existing lead</span>
                      <select className="input" value={linking} onChange={(e) => setLinking(e.target.value)} disabled={busy || !openLeads.length}>
                        <option value="">{openLeads.length ? 'Or link to a lead…' : 'No open leads to link to'}</option>
                        {openLeads.map((l) => <option key={l.id} value={l.dbId}>{l.company}</option>)}
                      </select>
                    </label>
                    {linking && (
                      <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => { act('link', m, linking); setLinking('') }}>Link</button>
                    )}
                  </div>
                </>
              )}
            </section>

            <section className="ib-message" aria-label="The message">
              {m.subject && <h4>{m.subject}</h4>}
              <dl className="crm-kv ib-from">
                <div><dt>From</dt><dd>{m.from_name ? `${m.from_name} ` : ''}{m.from_email ? <span className="muted">&lt;{m.from_email}&gt;</span> : null}</dd></div>
                {m.from_phone && <div><dt>Phone</dt><dd>{m.from_phone}</dd></div>}
                {m.meta?.business_type && <div><dt>Business</dt><dd>{m.meta.business_type}</dd></div>}
                {m.meta?.start && <div><dt>Call</dt><dd>{when(m.meta.start)}{m.meta.where ? ` · ${m.meta.where}` : ''}</dd></div>}
                {(from || m.meta?.page) && <div><dt>Came from</dt><dd>{from || 'No campaign tag'}{m.meta?.page ? <span className="muted"> · {m.meta.page}</span> : null}</dd></div>}
              </dl>
              <div className="ib-body">{m.body || <span className="muted">No text.</span>}</div>
            </section>

            {m.channel === 'form' && (
              <p className={`ib-small ib-confirm ib-confirm--${m.confirmation}`}>
                {CONFIRM_LINE[m.confirmation] || m.confirmation}
                {m.confirmation === 'sent' && m.confirmed_at ? ` ${ago(m.confirmed_at)}.` : m.confirmation_note ? `: ${m.confirmation_note}` : '.'}
              </p>
            )}
          </div>
        )}

        {section === 'reply' && (
          draft ? (
            <div className="ib-reply">
              <p className="muted ib-small">
                A starting point, to change and send from your own mail. Nothing is sent from here.
                {status?.booking_url ? '' : ' Set BOOKING_URL on the intake to put your booking link in it.'}
              </p>
              <div className="field">
                <span className="label">Subject</span>
                <span className="ib-subject">{draft.subject}</span>
              </div>
              <div className="field">
                <label className="label" htmlFor={`ib-draft-${m.id}`}>Reply to {m.from_email || who}</label>
                <textarea id={`ib-draft-${m.id}`} className="input crm-draft ib-draft" rows={12} value={body} onChange={(e) => setBody(e.target.value)} />
              </div>
              <div className="ib-lead__actions">
                <button type="button" className="btn btn--accent btn--sm" onClick={() => copy('reply', body)}>Copy the reply</button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy('subject', draft.subject)}>Copy the subject</button>
                {m.from_email && <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy('address', m.from_email)}>Copy their address</button>}
              </div>
              {copied && <p className="ib-small" role="status">{copied === 'failed' ? 'This browser would not copy. Select the text and copy it by hand.' : `Copied the ${copied}.`}</p>}
            </div>
          ) : (
            <Empty>No reply is the right reply to {m.tier === 'spam' ? 'spam' : (KIND_LABEL[m.kind] || 'this').toLowerCase()}.</Empty>
          )
        )}
      </SectionPanel>
    </>
  )
}

/* ---------- the inbox ---------- */
export default function Inbox({ leads, onOpenLead, onMove, onLeadsChanged, onCounts }) {
  const [messages, setMessages] = useState(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState(null)
  const [filter, setFilter] = useState('needs')
  const [selected, setSelected] = useState(null)
  const [section, setSection] = useState('message')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  const nav = usePickScroll(setSelected)

  const load = useCallback(async () => {
    const { data, error: err } = await teamClient()
      .from('inbound_message').select(COLUMNS).order('received_at', { ascending: false }).limit(300)
    if (err) {
      setError(missingTable(err) ? 'NOT_SET_UP' : friendlyError(err, 'Could not read the inbox.'))
      setMessages((was) => was ?? [])
      return
    }
    setError('')
    setMessages(data || [])
  }, [])

  useEffect(() => { load(); intakeStatus().then(setStatus) }, [load])

  useEffect(() => {
    if (!said) return undefined
    const t = setTimeout(() => setSaid(''), 6000)
    return () => clearTimeout(t)
  }, [said])

  const list = messages || []
  const n = useMemo(() => countAll(list), [list])
  useEffect(() => { if (messages) onCounts?.(n.needs) }, [messages, n.needs, onCounts])

  /* Open on "Needs you" when there is something in it, else on everything new. */
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (settled || !messages) return
    if (!n.needs) setFilter(n.new ? 'new' : 'all')
    setSettled(true)
  }, [messages, n, settled])

  const test = (FILTERS.find((f) => f.id === filter) || FILTERS[0]).test
  const shown = list.filter(test)
  const message = list.find((m) => m.id === selected) || null
  const leadOf = (m) => (m?.lead_id ? leads.find((l) => l.dbId === m.lead_id) || null : null)

  const week = Date.now() - 7 * 86_400_000
  const thisWeek = list.filter((m) => Date.parse(m.received_at) > week && m.tier !== 'spam')
  const tiles = [
    ['need you', n.needs],
    ['in this week', thisWeek.length],
    ['hot this week', thisWeek.filter((m) => m.tier === 'hot').length],
    ['confirmed this week', thisWeek.filter((m) => m.confirmation === 'sent').length],
  ]

  async function act(kind, m, arg) {
    setBusy(true)
    const sb = teamClient()
    try {
      if (kind === 'handle') {
        const { error: err } = await sb.rpc('inbound_handle', { p_id: m.id, p_status: arg })
        if (err) throw err
        setSaid(arg === 'new' ? 'Back in the inbox.' : arg === 'done' ? 'Marked done.' : 'Ignored.')
      } else if (kind === 'make') {
        const { data: leadId, error: err } = await sb.rpc('inbound_make_lead', { p_id: m.id })
        if (err) throw err
        setSaid(`${m.company || m.from_name || 'They'} ${m.company ? 'is' : 'are'} now a lead, at New Lead.`)
        onLeadsChanged?.(leadId)
      } else if (kind === 'link') {
        const { error: err } = await sb.rpc('inbound_link', { p_id: m.id, p_lead: arg })
        if (err) throw err
        setSaid('Linked to the lead.')
      }
      await load()
    } catch (err) {
      setSaid(friendlyError(err, 'That did not save. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  if (messages === null) return <Loading label="Loading the inbox" />
  if (error === 'NOT_SET_UP') {
    return (
      <Empty>
        The inbox is not switched on yet: its database migration (inbound_intake) has not been applied to this project.
        Until it is, form entries still reach hello@ by email as they always have.
      </Empty>
    )
  }

  const off = []
  if (status && !status.ok) off.push(status.why)
  if (status?.ok && !status.email) off.push('Mail to hello@ is not connected yet (INTAKE_SECRET).')
  if (status?.ok && !status.booking) off.push('Bookings are not connected yet (BOOKING_SECRET).')
  if (status?.ok && !status.confirmations?.on) off.push(`Confirmation emails are off. ${status.confirmations?.reason || 'They are not set up yet.'}`)

  return (
    <section className="ol ib ws-page" aria-label="Inbox">
      <div className="ol-counts">
        {tiles.map(([label, v]) => (
          <div className="ol-count" key={label}><b>{v}</b><span>{label}</span></div>
        ))}
        <div className={`ol-count ol-count--state ${status?.ok && !off.length ? 'is-on' : ''}`}>
          <b>{status === null ? 'Checking' : status.ok ? (off.length ? 'Partly on' : 'All on') : 'Off'}</b>
          <span>form, hello@ and bookings</span>
        </div>
      </div>

      {off.length > 0 && (
        <details className="ib-off">
          <summary>What is not switched on yet ({off.length})</summary>
          <ul>{off.map((o) => <li key={o}>{o}</li>)}</ul>
          <p className="muted ib-small">The steps are in business/20-inbound/README.md.</p>
        </details>
      )}

      <div className="ol-filters" role="group" aria-label="Filter messages">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className={`crm-view ${filter === f.id ? 'crm-view--on' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}<span className="crm-view__count">{n[f.id]}</span>
          </button>
        ))}
      </div>

      {said && <p className="dm-said ib-said" role="status">{said}</p>}
      {error && <p className="crm-warn crm-warn--error" role="status">{error}</p>}

      <SplitView
        picked={Boolean(message)}
        innerRef={nav.ref}
        label="Messages"
        list={(
          <div className="ol-list">
            {shown.length === 0 && (
              <Empty>{filter === 'needs' ? 'Nothing needs you. Every hot and warm message has been dealt with.' : 'Nothing here.'}</Empty>
            )}
            {shown.map((m) => (
              <button key={m.id} type="button" className={`crm-leadbtn ${selected === m.id ? 'crm-leadbtn--active' : ''} ${m.status !== 'new' ? 'ib-row--handled' : ''}`}
                aria-current={selected === m.id ? 'true' : undefined}
                onClick={() => { nav.pick(m.id); setSection('message') }}>
                <span className="ol-list__name">{m.from_name || m.from_email || 'Someone'}{m.company ? `, ${m.company}` : ''}</span>
                <span className="ib-line">{m.subject || String(m.body || '').slice(0, 90)}</span>
                <span className="ol-list__meta">
                  {CHANNEL_LABEL[m.channel] || m.channel} · {KIND_LABEL[m.kind] || m.kind} · {ago(m.received_at)}
                  {m.status !== 'new' ? ` · ${m.status === 'done' ? 'done' : 'ignored'}` : ''}
                </span>
                <span className={`ol-tag ib-tag--${m.tier}`}>{TIER_LABEL[m.tier] || m.tier}</span>
              </button>
            ))}
          </div>
        )}
        detail={message ? (
          <MessageRecord
            key={message.id}
            message={message}
            lead={leadOf(message)}
            leads={leads}
            section={section}
            onSection={setSection}
            onBack={nav.back}
            busy={busy}
            status={status}
            act={act}
            onOpenLead={onOpenLead}
            onMove={(lead, stage) => { onMove(lead, stage); setSaid(`Moved ${lead.company} to ${stage}.`) }}
          />
        ) : (
          <div className="crm-hint ws-hint">
            <p>
              Pick a message to see why it was sorted where it was, the lead it belongs to, and a reply to start from.
              Hot and warm messages land in Needs you; spam is kept out of the way for 30 days in case the sorting got one wrong.
            </p>
          </div>
        )}
      />
    </section>
  )
}
