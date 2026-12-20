import { useCallback, useEffect, useState } from 'react'
import { teamClient, friendlyError } from '../../lib/supabase.js'
import {
  linkedinProfile, profileUrl, peopleSearchUrl, connectionNote, linkedinMessage, NOTE_LIMIT,
} from '../../lib/linkedin.js'

/* ============================================================
   LINKEDIN — one person's profile, and whether they may be messaged there.

   A LinkedIn message counts as electronic mail (PECR regulation 22, as the
   ICO reads it), and a person's LinkedIn account is their own, not their
   employer's. So unlike email to a company, a sales message on LinkedIn
   needs that person's OK first, whatever the business is. This records the
   OK (when, and how they gave it, under the signed-in person's name), and
   only then drafts.

   It never sends and never reads LinkedIn. "Record, copy and open" writes a
   marketing_sends row first: the insert is the gate, and a refused message
   copies nothing and opens nothing. The person then pastes it into LinkedIn
   and sends it themselves.
   ============================================================ */

const today = () => new Date().toISOString().slice(0, 10)
/* Today means now, and an earlier day means noon on it. Noon on today would
   be in the future every morning, and the database refuses a consent dated
   in the future. */
const atDay = (on) => (on === today() ? new Date() : new Date(`${on}T12:00:00`)).toISOString()
const day = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

/* What the database says before the LinkedIn migration is applied: the
   channel lists refuse 'linkedin'. Said plainly, because "that send was
   refused" would send someone looking for a problem with the lead. */
const OFF = 'LinkedIn is not switched on in the database yet: its migration (202612201000_linkedin_channel) has not been applied.'
const notSwitchedOn = (text) => /_channel_check/i.test(String(text || ''))

export default function LinkedInLine({ lead, onRecordSend, onLogged }) {
  const named = (lead.contacts || []).filter((c) => String(c.name || '').trim())
  const [who, setWho] = useState(named[0]?.name || '')
  const [address, setAddress] = useState('')
  const profile = linkedinProfile(address)
  const [sender, setSender] = useState('')
  const [consent, setConsent] = useState(undefined)   // undefined: not looked up yet; null: none recorded
  const [stop, setStop] = useState(null)
  const [form, setForm] = useState({ how: '', on: today() })
  const [kind, setKind] = useState('note')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState('')
  const [said, setSaid] = useState('')
  const [sent, setSent] = useState(false)

  /* The sign-off uses the signed-in person's name when their account has
     one; otherwise the drafts sign as n.abl. */
  useEffect(() => {
    let alive = true
    teamClient().auth.getSession().then(({ data }) => {
      const m = data?.session?.user?.user_metadata || {}
      if (alive) setSender(String(m.display_name || m.full_name || m.name || '').trim())
    }).catch(() => {})
    return () => { alive = false }
  }, [])

  const load = useCallback(async () => {
    setSent(false)
    if (!profile) { setConsent(undefined); setStop(null); return }
    const sb = teamClient()
    const [c, s] = await Promise.all([
      sb.from('marketing_consent').select('given_at, evidence')
        .eq('channel', 'linkedin').eq('identifier', profile)
        .order('given_at', { ascending: false }).limit(1),
      sb.from('marketing_suppression').select('suppressed_at, reason')
        .eq('channel', 'linkedin').eq('identifier', profile)
        .order('suppressed_at', { ascending: false }).limit(1),
    ])
    if (c.error || s.error) { setSaid(friendlyError(c.error || s.error, 'Could not read what this person has agreed to.')); return }
    setConsent(c.data?.[0] || null)
    setStop(s.data?.[0] || null)
  }, [profile])

  useEffect(() => { load() }, [load])

  /* A stop after the OK ends it; a new OK after a stop starts it again. The
     gate weighs the same two dates, so this only decides what to show. */
  const live = Boolean(consent) && (!stop || new Date(consent.given_at) > new Date(stop.suppressed_at))
  const closed = lead.optOut || (stop && !live)

  const draft = useCallback((k) => {
    const args = { contactName: who, company: lead.company, sender, context: lead.signals || lead.notes }
    return k === 'note' ? connectionNote(args) : linkedinMessage(args)
  }, [who, lead.company, lead.signals, lead.notes, sender])

  useEffect(() => { if (live) setText(draft(kind)) }, [live, kind, draft])

  async function recordOk(e) {
    e.preventDefault()
    setBusy('Recording their OK'); setSaid('')
    const { error } = await teamClient().from('marketing_consent').insert({
      channel: 'linkedin',
      identifier: profile,
      given_at: atDay(form.on),
      evidence: form.how.trim(),
    })
    setBusy('')
    if (error) {
      const m = error.message || ''
      setSaid(notSwitchedOn(m) ? OFF
        : /not a LinkedIn profile|in a few words|dated in the future|under the name/i.test(m) ? m
          : friendlyError(error, 'Their OK was not recorded.'))
      return
    }
    setForm({ how: '', on: today() })
    setSaid('Recorded under your name.')
    load()
  }

  async function recordAndOpen() {
    const what = kind === 'note' ? 'connection note' : 'message'
    setBusy(`Recording the ${what}`); setSaid('')
    const result = await onRecordSend({ lead, channel: 'linkedin', recipient: profile, subject: `LinkedIn ${what}` })
    setBusy('')
    if (!result.ok) { setSaid(notSwitchedOn(result.message) ? OFF : result.message); return }
    let copied = false
    try { await navigator.clipboard.writeText(text); copied = true } catch { /* no clipboard: the text is on screen to copy */ }
    window.open(profileUrl(profile), '_blank', 'noopener,noreferrer')
    setSent(true)
    onLogged?.(what, profile)
    setSaid(copied
      ? 'Recorded and copied. Paste it into LinkedIn and send it yourself.'
      : 'Recorded. Copy the text above, paste it into LinkedIn and send it yourself.')
  }

  async function theyStopped() {
    if (!window.confirm('Record that they asked not to be contacted? This is permanent: nothing will be sent to this business again on any channel.')) return
    setBusy('Recording the objection'); setSaid('')
    const { error } = await teamClient().rpc('apply_opt_out', {
      p_lead_id: lead.dbId, p_channel: 'linkedin', p_identifier: profile, p_reason: 'reply_asking_to_stop',
      p_evidence: `Asked on LinkedIn, ${day(new Date())}`,
    })
    setBusy('')
    if (error) { setSaid(notSwitchedOn(error.message) ? OFF : friendlyError(error, 'The objection was not recorded — try again.')); return }
    setSaid('Recorded. They will not be contacted again, on any channel.')
    load()
  }

  const over = kind === 'note' && text.length > NOTE_LIMIT.free
  const state = !profile
    ? (address.trim() ? 'That is not a profile address' : 'No profile yet')
    : consent === undefined ? 'Looking up what they have agreed to'
      : closed ? 'Asked not to be contacted'
        : live ? `Said yes on ${day(consent.given_at)}`
          : 'No OK recorded: do not message them yet'

  return (
    <section className={`crm-linkedin ${live && !closed ? 'is-clear' : ''} ${closed ? 'is-blocked' : ''}`} aria-labelledby={`li-${lead.id}`}>
      <h3 id={`li-${lead.id}`} className="crm-linkedin__h">LinkedIn</h3>
      <p className="crm-linkedin__why">
        A LinkedIn message counts as electronic mail, and a person&rsquo;s LinkedIn is their own, not their
        employer&rsquo;s. So a sales message there needs their OK first, even at a company. You send it yourself:
        the CRM drafts it and records it, and never reads or posts to LinkedIn.
      </p>

      <div className="crm-linkedin__find">
        <label><span>Who</span>
          {named.length > 0 ? (
            <select className="input" value={who} onChange={(e) => setWho(e.target.value)}>
              {named.map((c) => <option key={c.name} value={c.name}>{c.name}{c.role ? ` · ${c.role}` : ''}</option>)}
            </select>
          ) : (
            <input className="input" type="text" value={who} placeholder="Their name" onChange={(e) => setWho(e.target.value)} />
          )}
        </label>
        <a className="btn btn--ghost btn--sm" href={peopleSearchUrl(who, lead.company)} target="_blank" rel="noopener noreferrer">
          Find them on LinkedIn
        </a>
        <label className="crm-linkedin__wide"><span>Their profile address</span>
          <input className="input" type="url" inputMode="url" value={address} spellCheck={false}
            placeholder="linkedin.com/in/…, copied from their profile"
            onChange={(e) => setAddress(e.target.value)} />
        </label>
      </div>

      <p className="crm-linkedin__state">
        <strong>{state}</strong>
        {profile && <span> · {profile}</span>}
        {live && !closed && consent.evidence && <span> · &ldquo;{consent.evidence}&rdquo;</span>}
      </p>

      {profile && consent === null && !closed && (
        <form className="crm-linkedin__form" onSubmit={recordOk}>
          <label className="crm-linkedin__wide"><span>How did they say yes?</span>
            <input className="input" type="text" value={form.how} maxLength={500}
              placeholder="e.g. Asked me to send details here after our call"
              onChange={(e) => setForm({ ...form, how: e.target.value })} />
          </label>
          <label><span>When</span>
            <input className="input" type="date" value={form.on} max={today()} onChange={(e) => setForm({ ...form, on: e.target.value })} />
          </label>
          <button type="submit" className="btn btn--sm" disabled={Boolean(busy) || form.how.trim().length < 8}>
            Record their OK under my name
          </button>
        </form>
      )}

      {live && !closed && (
        <>
          <div className="crm-linkedin__kinds" role="group" aria-label="What to send">
            <button type="button" className="ol-chip" aria-pressed={kind === 'note'} onClick={() => setKind('note')}>Connection note</button>
            <button type="button" className="ol-chip" aria-pressed={kind === 'message'} onClick={() => setKind('message')}>Message</button>
          </div>
          <label className="crm-linkedin__draft"><span className="sr-only">{kind === 'note' ? 'Connection note' : 'Message'}</span>
            <textarea className="input crm-draft" value={text} onChange={(e) => setText(e.target.value)}
              style={{ minHeight: kind === 'note' ? '7rem' : undefined }} />
          </label>
          {kind === 'note' && (
            <p className={`crm-linkedin__count ${over ? 'is-over' : ''}`} aria-live="polite">
              {text.length} of {NOTE_LIMIT.free} characters
              {over ? `: too long for a free account (Premium allows ${NOTE_LIMIT.premium})` : ''}
            </p>
          )}
          <div className="card-actions">
            <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy) || !text.trim() || !lead.dbId} onClick={recordAndOpen}>
              Record, copy and open LinkedIn
            </button>
            {sent && <a className="btn btn--ghost btn--sm" href={profileUrl(profile)} target="_blank" rel="noopener noreferrer">Open their profile</a>}
          </div>
        </>
      )}

      {profile && !closed && (
        <div className="card-actions">
          <button type="button" className="btn btn--ghost btn--sm danger-text" disabled={Boolean(busy) || !lead.dbId} onClick={theyStopped}>
            They asked not to be contacted
          </button>
        </div>
      )}

      {(busy || said) && <p className="crm-linkedin__said" role="status">{busy ? `${busy}…` : said}</p>}
    </section>
  )
}
