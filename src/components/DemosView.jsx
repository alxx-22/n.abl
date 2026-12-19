import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loading, Empty, Field, EdgeCard } from './ui/index.jsx'
import { SplitView, RecordBar, SectionTabs, SectionPanel, usePickScroll } from './ui/Workspace.jsx'
import { demoAdmin, demoHealth, inviteDraft, wholeLink, openBoard } from '../lib/demoApi.js'
import '../styles/demos.css'

/* ============================================================
   DEMOS

   The demo server's team side, inside the portal: every code out with a
   prospect, a new code, our own demo businesses, and a new one read from a
   website. It used to be a console on the demo server's own address behind
   a password of its own. Now the demo server checks the session you signed
   in here with (lib/demoApi.js), so there is one login for everything.

   A code for a lead in the pipeline goes out from that lead's Demo tab: it
   records the email through the send gate and moves the lead on. This is
   for everything else: a shared code for an event or a post, a demo for
   someone not in the pipeline, and seeing every code in one place.

   Nothing here sends an email. A code's email opens as a draft in your own
   mail app, for a person to check and send.
   ============================================================ */

const PAGES = [
  { id: 'codes', label: 'Codes' },
  { id: 'send', label: 'Send a code' },
  { id: 'ours', label: 'Our businesses' },
  { id: 'site', label: 'From a website' },
]
const FILTERS = [
  { id: 'live', label: 'Working' },
  { id: 'ended', label: 'Ended' },
  { id: 'all', label: 'All' },
]
const PRODUCT = { crm: 'CRM', reception: 'Receptionist' }
const PRODUCT_LONG = {
  crm: ['AI CRM', 'a CRM in their brand, with their products and prices, filled with practice data their team can work in together.'],
  reception: ['AI receptionist', 'they build a receptionist for their business and ring it.'],
}
const KIND_LONG = {
  private: ['Private', 'for one prospect. Their demo stays until they reset it or start a different one.'],
  shared: ['Shared', 'one link for many people (an event, a post). Each person gets their own demo, deleted with everything in it an hour after they press Start.'],
}
const TYPE = {
  restaurant: 'Restaurant', cafe: 'Café and takeaway', takeaway: 'Takeaway', pub: 'Pub', hotel: 'Hotel and spa',
  salon: 'Salon', barber: 'Barber', estate: 'Estate agent', trades: 'Trades', clinic: 'Clinic', other: 'Business',
}
const GEMINI = {
  ok: 'Gemini key accepted', checking: 'Checking the Gemini key', missing: 'No Gemini key',
  rejected: 'Gemini refused the key', unreachable: 'Gemini not reachable',
}
/* What a prospect did, as a sentence. The demo server records counts and
   kinds, never what they typed. */
const DID = {
  opened: 'Opened the receptionist',
  crm_opened: 'Opened the CRM',
  workspace_created: 'Built a receptionist for a business',
  config_saved: "Changed a receptionist's settings",
  scouted: 'Had the receptionist read a website',
  started: 'Started a receptionist',
  reset: 'Reset a receptionist',
  booking: 'A booking was taken on a call',
  order: 'An order was taken on a call',
  menu_draft: 'Drafted a menu',
  faq_draft: 'Drafted common questions',
  staff_action: 'Used the staff board',
  crm_setup: 'Finished setting up the CRM',
  crm_scouted: 'The CRM read their website',
  crm_reset: 'Reset the CRM',
  crm_changes: 'Made changes in the CRM',
  crm_ai: "Used the CRM's AI",
}

const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const productsOf = (k) => (k.products?.length ? k.products : ['reception'])
const productsText = (k) => productsOf(k).map((p) => PRODUCT[p] || p).join(' + ')
const isLive = (k) => !k.revoked_at && new Date(k.expires_at).getTime() > Date.now()
const stateOf = (k) => (k.revoked_at ? 'Switched off' : isLive(k) ? `Until ${day(k.expires_at)}` : `Ended ${day(k.expires_at)}`)
const tagOf = (k) => (k.revoked_at ? 'off' : isLive(k) ? 'live' : 'ended')
const usedThisWeek = (k) => k.last_used_at && Date.now() - new Date(k.last_used_at).getTime() < 7 * 86400000

function didLine(u) {
  if (u.kind === 'call') {
    const s = Number(u.data?.seconds || 0)
    return `A call of ${s < 60 ? `${s} seconds` : plural(Math.round(s / 60), 'minute')}`
  }
  if (u.kind === 'crm_changes' && Number(u.data?.count) > 0) return `Made ${plural(Number(u.data.count), 'change')} in the CRM`
  return DID[u.kind] || u.kind.replace(/_/g, ' ')
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}

/* ---------- one code ---------- */
function CodeRecord({ code, section, onSection, onBack, busy, onExtend, onSwitchOff }) {
  const [usage, setUsage] = useState(null)
  const [failed, setFailed] = useState('')

  useEffect(() => {
    let alive = true
    setUsage(null); setFailed('')
    demoAdmin(`/keys/${code.id}/usage`)
      .then((u) => { if (alive) setUsage(u) })
      .catch((err) => { if (alive) setFailed(err.message) })
    return () => { alive = false }
  }, [code.id, code.expires_at, code.revoked_at])

  const crm = usage?.crm
  const events = usage?.usage || []
  const built = usage?.workspaces || []
  const [kindName, kindHelp] = KIND_LONG[code.kind] || KIND_LONG.private

  return (
    <>
      <RecordBar
        title={code.person_name}
        sub={<>{code.company ? `${code.company} · ` : ''}{code.key_prefix}… · {productsText(code)} <span className={`ol-tag dm-tag--${tagOf(code)}`}>{stateOf(code)}</span></>}
        backLabel="All codes"
        onBack={onBack}
        actions={!code.revoked_at && (
          <>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onExtend} disabled={busy}>+7 days</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onSwitchOff} disabled={busy}>Switch off</button>
          </>
        )}
        tabs={(
          <SectionTabs
            tabs={[{ id: 'overview', label: 'Overview' }, { id: 'activity', label: 'Activity', count: events.length }]}
            active={section}
            onChange={onSection}
            label="Code sections"
            idPrefix="dm"
          />
        )}
      />
      <SectionPanel idPrefix="dm" active={section}>
        {section === 'overview' && (
          <>
            <dl className="crm-kv">
              <div><dt>Opens</dt><dd>{productsOf(code).map((p) => PRODUCT_LONG[p]?.[0] || p).join(' and ')}</dd></div>
              <div><dt>Kind</dt><dd>{kindName}: <span className="muted">{kindHelp}</span></dd></div>
              <div><dt>Email</dt><dd>{code.email || <span className="muted">Not given</span>}</dd></div>
              <div><dt>Issued</dt><dd>{when(code.created_at)}{code.issued_by ? <span className="muted"> by {code.issued_by}</span> : null}</dd></div>
              <div><dt>Works until</dt><dd>{code.revoked_at ? `Switched off ${day(code.revoked_at)}` : day(code.expires_at)}</dd></div>
              <div><dt>Last used</dt><dd>{code.last_used_at ? when(code.last_used_at) : <span className="muted">Not yet</span>}</dd></div>
              <div><dt>People who opened it</dt><dd>{code.people || 0}</dd></div>
              <div><dt>Calls in the last day</dt><dd>{plural(Math.round((code.call_seconds_24h || 0) / 60), 'minute')}</dd></div>
              {code.crm_lead_id && <div><dt>In the pipeline</dt><dd>Sent from a lead&rsquo;s Demo tab</dd></div>}
              {code.notes && <div><dt>Note</dt><dd>{code.notes}</dd></div>}
            </dl>
            {failed && <p className="crm-warn crm-warn--error" role="status">{failed}</p>}
            {!usage && !failed && <Loading label="Asking the demo server" />}
            {usage && (
              <div className="dm-did">
                {crm && (
                  <p className="lg-note">
                    <b>CRM.</b>{' '}
                    {crm.workspaces === 0
                      ? 'Not opened yet.'
                      : crm.setup === 'done'
                        ? `Built for ${crm.name || 'their business'}${crm.niche ? ` (${crm.niche.replace(/-/g, ' ')})` : ''}.`
                        : `Opened${crm.name ? ` as ${crm.name}` : ''}, set-up not finished.`}
                    {crm.changes ? ` ${plural(crm.changes, 'change')} by ${plural(crm.people?.length || 1, 'person', 'people')}, the last on ${day(crm.last_change_at)}.` : ''}
                  </p>
                )}
                {productsOf(code).includes('reception') && (
                  <p className="lg-note">
                    <b>Receptionist.</b>{' '}
                    {built.length === 0
                      ? 'No business built yet.'
                      : `${built.map((w) => w.name).join(', ')}${built.some((w) => w.started_at) ? `, ${built.filter((w) => w.started_at).length} started` : ''}.`}
                  </p>
                )}
              </div>
            )}
          </>
        )}
        {section === 'activity' && (
          !usage ? (failed ? <p className="crm-warn crm-warn--error" role="status">{failed}</p> : <Loading label="Asking the demo server" />)
            : events.length === 0 ? <Empty>Nothing yet. Their first visit shows here.</Empty>
              : (
                <ol className="dm-events">
                  {events.map((u, i) => (
                    <li key={`${u.at}-${i}`}><time dateTime={u.at}>{when(u.at)}</time><span>{didLine(u)}</span></li>
                  ))}
                </ol>
              )
        )}
      </SectionPanel>
    </>
  )
}

/* ---------- a new code ---------- */
function SendCode({ onIssued }) {
  const blank = { kind: 'private', products: ['crm'], person_name: '', company: '', email: '', website: '', days: 14, notes: '' }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [issued, setIssued] = useState(null)
  const [copied, setCopied] = useState('')
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const toggle = (p) => setForm((f) => {
    const next = f.products.includes(p) ? f.products.filter((x) => x !== p) : ['crm', 'reception'].filter((x) => x === p || f.products.includes(x))
    return next.length ? { ...f, products: next } : f
  })
  const copy = async (what, text) => { if (await copyText(text)) { setCopied(what); setTimeout(() => setCopied(''), 1600) } }

  async function issue(e) {
    e.preventDefault()
    setError('')
    if (!form.person_name.trim()) {
      setError(form.kind === 'shared' ? 'Name the shared code: who or what it is for.' : 'Who is the code for? Give a name.')
      return
    }
    setBusy(true)
    try {
      const shared = form.kind === 'shared'
      const out = await demoAdmin('/keys', {
        method: 'POST',
        body: {
          kind: form.kind,
          products: form.products,
          person_name: form.person_name.trim(),
          company: shared ? '' : form.company.trim(),
          email: shared ? '' : form.email.trim(),
          website: form.products.includes('crm') ? form.website.trim() : '',
          days: Number(form.days),
          notes: form.notes.trim(),
        },
      })
      setIssued(out)
      setForm({ ...blank, kind: form.kind, products: form.products, days: form.kind === 'shared' ? 30 : 14 })
      onIssued()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const mail = issued ? inviteDraft(issued) : null
  const r = issued?.record
  return (
    <div className="dm-send">
      <div className="dm-send__main">
        {issued && (
          <div className="crm-findings crm-demo__issued" role="status">
            <h4 className="crm-findings__h">
              {r.kind === 'shared' ? 'Shared code' : 'Code'} for {r.person_name}{r.company ? `, ${r.company}` : ''}, until {day(r.expires_at)}
            </h4>
            <p>Copy it now: it is not shown again. Only a fingerprint of it is kept.</p>
            <div className="crm-demo__rows">
              <div><code>{issued.key}</code> <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy('code', issued.key)}>{copied === 'code' ? 'Copied' : 'Copy code'}</button></div>
              {Object.entries(issued.links || {}).map(([p, link]) => (
                <div key={p}>
                  <span className="crm-demo__link">{wholeLink(link)}</span>{' '}
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(p, wholeLink(link))}>{copied === p ? 'Copied' : `Copy ${p === 'crm' ? 'CRM' : 'receptionist'} link`}</button>
                </div>
              ))}
            </div>
            <div className="card-actions">
              <a className="btn btn--accent btn--sm" href={mail.href}>Open the email in my mail</a>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy('email', `Subject: ${mail.subject}\n\n${mail.body}`)}>{copied === 'email' ? 'Copied' : 'Copy the email'}</button>
            </div>
            <p className="muted dm-small">A draft to check and send yourself{mail.to ? `, to ${mail.to}` : ''}. Nothing is sent from here.</p>
            {issued.crm_building && <p className="muted dm-small">Reading their website now: the CRM will be in their brand by the time they open it.</p>}
          </div>
        )}

        <form className="dm-form" onSubmit={issue} noValidate>
          <fieldset className="dm-choices">
            <legend>Kind of code</legend>
            {Object.entries(KIND_LONG).map(([id, [name, help]]) => (
              <label key={id} className={`dm-choice ${form.kind === id ? 'is-on' : ''}`}>
                <input type="radio" name="dm-kind" checked={form.kind === id} onChange={() => setForm((f) => ({ ...f, kind: id, days: id === 'shared' ? 30 : 14 }))} />
                <span><b>{name}</b>: {help}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="dm-choices">
            <legend>What it opens</legend>
            {Object.entries(PRODUCT_LONG).map(([id, [name, help]]) => (
              <label key={id} className={`dm-choice ${form.products.includes(id) ? 'is-on' : ''}`}>
                <input type="checkbox" checked={form.products.includes(id)} onChange={() => toggle(id)} />
                <span><b>{name}</b>: {help}</span>
              </label>
            ))}
          </fieldset>
          <div className="dm-fields">
            <Field label={form.kind === 'shared' ? 'What it is for' : 'Their name'} htmlFor="dm-name" required>
              <input id="dm-name" className="input" value={form.person_name} onChange={set('person_name')} autoComplete="off"
                placeholder={form.kind === 'shared' ? 'Hospitality expo, March' : 'Sam Price'} />
            </Field>
            {form.kind === 'private' && (
              <>
                <Field label="Their business" htmlFor="dm-company">
                  <input id="dm-company" className="input" value={form.company} onChange={set('company')} autoComplete="off" placeholder="Sam's Kitchen" />
                </Field>
                <Field label="Their email" htmlFor="dm-email" help="Goes in the draft's To line. Leave it empty to address it yourself.">
                  <input id="dm-email" className="input" type="email" value={form.email} onChange={set('email')} autoComplete="off" />
                </Field>
              </>
            )}
            {form.products.includes('crm') && (
              <Field label="Build the CRM from" htmlFor="dm-site" help="Their website. The demo reads it for their name, colours, logo, what they sell, prices and policies.">
                <input id="dm-site" className="input" value={form.website} onChange={set('website')} inputMode="url" spellCheck={false} placeholder="example.co.uk" />
              </Field>
            )}
            <Field label="The code works for" htmlFor="dm-days">
              <select id="dm-days" className="input" value={form.days} onChange={set('days')}>
                {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
              </select>
            </Field>
            <Field label="A note for the team" htmlFor="dm-notes" help="Only the team sees it.">
              <input id="dm-notes" className="input" value={form.notes} onChange={set('notes')} autoComplete="off" />
            </Field>
          </div>
          <div className="card-actions">
            <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>{busy ? 'Issuing…' : `Issue a ${form.kind} code`}</button>
          </div>
          {error && <p className="crm-warn crm-warn--error" role="status">{error}</p>}
        </form>
      </div>

      <EdgeCard className="card-pad dm-aside" lift={false} spotlight={false}>
        <span className="eyebrow">Which page to use</span>
        <p className="muted dm-small">
          For a lead in the pipeline, send the code from the lead&rsquo;s Demo tab
          instead. That records the email through the send gate and moves the
          lead to Demo Sent. Use this page for a shared code, for an event or a
          post, or for someone who is not in the pipeline.
        </p>
        <p className="muted dm-small">
          Anyone with the code sees the same demo, so their whole team can use
          it. It is shown once; only a fingerprint of it is kept.
        </p>
      </EdgeCard>
    </div>
  )
}

/* ---------- our own demo businesses ---------- */
function OurBusinesses({ config, onSaid }) {
  const [profiles, setProfiles] = useState(null)
  const [failed, setFailed] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    setFailed('')
    try {
      const { tenants } = await demoAdmin('/tenants')
      setProfiles(await Promise.all((tenants || []).map((t) => demoAdmin(`/tenants/${encodeURIComponent(t.slug)}`).then((d) => d.profile))))
    } catch (err) {
      setFailed(err.message)
      setProfiles([])
    }
  }, [])
  useEffect(() => { load() }, [load])

  async function ring(slug) {
    try { await openBoard(slug) } catch (err) { onSaid(err.message) }
  }
  async function reset(p) {
    if (!window.confirm(`Clear ${p.name}'s diary and fill it with fresh practice bookings?`)) return
    setBusy(p.slug)
    try {
      const out = await demoAdmin(`/tenants/${encodeURIComponent(p.slug)}/reset`, { method: 'POST' })
      onSaid(`${p.name}: diary reset with ${plural(Number(out.bookings || 0), 'practice booking')}.`)
    } catch (err) {
      onSaid(err.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="dm-ours">
      <p className="muted dm-small dm-lede">
        Our own demo businesses, for showing the receptionist yourself. Press
        Start a live call and speak: it answers questions, books, and takes
        orders and pretend payments, out loud and in real time. Headphones work best.
      </p>
      {config && (
        <div className="dm-status">
          <span className={`ol-tag ${config.telephony ? 'dm-tag--live' : ''}`}>{config.telephony ? 'Phone line connected' : 'Browser calls only, no phone line'}</span>
          <span className={`ol-tag ${config.sms ? 'dm-tag--live' : ''}`}>{config.sms ? 'Texts sent' : 'Texts pretend'}</span>
          <span className="ol-tag">{config.active_calls} of {config.max_calls} lines in use</span>
          <span className={`ol-tag ${config.gemini_key === 'ok' ? 'dm-tag--live' : 'dm-tag--off'}`}>{GEMINI[config.gemini_key] || 'Gemini key unknown'}</span>
        </div>
      )}
      {failed && <p className="crm-warn crm-warn--error" role="status">{failed}</p>}
      {profiles === null ? <Loading label="Loading our businesses" /> : profiles.length === 0 && !failed ? (
        <Empty>No demo businesses yet. Make one from a website.</Empty>
      ) : (
        <div className="dm-cards">
          {profiles.map((p) => (
            <article key={p.slug} className="dm-card" style={p.brand?.accent ? { '--dm-accent': p.brand.accent } : undefined}>
              <h3>{p.name}</h3>
              {p.summary && <p>{p.summary}</p>}
              <div className="dm-card__tags">
                <span className="ol-tag">{TYPE[p.business_type] || p.business_type || 'Business'}</span>
                {p.voice && <span className="ol-tag">Voice {p.voice}</span>}
                {p.demo_pin && <span className="ol-tag">PIN {p.demo_pin}</span>}
              </div>
              <div className="card-actions">
                <button type="button" className="btn btn--accent btn--sm" onClick={() => ring(p.slug)}>Start a live call</button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => reset(p)} disabled={busy === p.slug}>{busy === p.slug ? 'Resetting…' : 'Reset the diary'}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- a new demo business from a website ---------- */
function FromWebsite({ onPublished, onSaid }) {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [notes, setNotes] = useState(null)
  const [json, setJson] = useState('')
  const [error, setError] = useState('')

  async function read(e) {
    e.preventDefault()
    if (!url.trim()) { setError('Give the website address.'); return }
    setBusy(true); setError(''); setNotes(null)
    try {
      const { profile } = await demoAdmin('/ingest', { method: 'POST', body: { url: url.trim() } })
      const { review_notes: reviewNotes = [], pages = [], ...clean } = profile || {}
      setNotes([`Read ${plural(pages.length, 'page')}.`, ...reviewNotes])
      setJson(JSON.stringify(clean, null, 2))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function publish() {
    let profile
    try { profile = JSON.parse(json) } catch { setError('The profile is not valid JSON. Check the last edit.'); return }
    if (!profile?.slug) { setError('The profile needs a slug.'); return }
    setError('')
    try {
      await openBoard(profile.slug, async () => {
        await demoAdmin(`/tenants/${encodeURIComponent(profile.slug)}`, { method: 'PUT', body: profile })
        await demoAdmin(`/tenants/${encodeURIComponent(profile.slug)}/reset`, { method: 'POST' })
      })
      onSaid(`${profile.name || profile.slug} is published, and its board is open in a new tab.`)
      onPublished()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="dm-site">
      <p className="muted dm-small dm-lede">
        Paste a prospect&rsquo;s website. The demo server reads its pages and
        drafts a receptionist from what the site says: hours, menu, services
        and common questions. Check the notes, edit anything, then publish it to
        our businesses.
      </p>
      <form className="dm-site__form" onSubmit={read} noValidate>
        <label className="sr-only" htmlFor="dm-ingest">Website address</label>
        <input id="dm-ingest" className="input" type="url" inputMode="url" spellCheck={false}
          placeholder="https://www.example-restaurant.co.uk" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>{busy ? 'Reading… (up to a minute)' : 'Read the website'}</button>
      </form>
      {error && <p className="crm-warn crm-warn--error" role="status">{error}</p>}
      {notes && (
        <>
          <ul className="dm-notes">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
          <label className="label" htmlFor="dm-profile">The profile (edit before publishing)</label>
          <textarea id="dm-profile" className="input dm-json" spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} />
          <div className="card-actions">
            <button type="button" className="btn btn--accent btn--sm" onClick={publish}>Publish and open its board</button>
          </div>
        </>
      )}
    </div>
  )
}

/* ============================================================
   The view
   ============================================================ */
export default function DemosView() {
  const [page, setPage] = useState('codes')
  const [filter, setFilter] = useState('live')
  const [keys, setKeys] = useState(null)
  const [keysError, setKeysError] = useState('')
  const [health, setHealth] = useState(null)
  const [config, setConfig] = useState(null)
  const [selected, setSelected] = useState(null)
  const [section, setSection] = useState('overview')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  const nav = usePickScroll(setSelected)

  const loadKeys = useCallback(async () => {
    try {
      const { keys: list } = await demoAdmin('/keys')
      setKeys(list || [])
      setKeysError('')
    } catch (err) {
      setKeysError(err.message)
      setKeys((k) => k ?? [])
    }
  }, [])

  useEffect(() => {
    demoHealth().then(setHealth)
    loadKeys()
    demoAdmin('/config').then(setConfig).catch(() => setConfig(null))
  }, [loadKeys])

  /* A sentence about the last thing done, which fades so the next one reads as new. */
  useEffect(() => {
    if (!said) return undefined
    const t = setTimeout(() => setSaid(''), 6000)
    return () => clearTimeout(t)
  }, [said])

  const list = keys || []
  const counts = useMemo(() => ({
    live: list.filter(isLive).length,
    ended: list.filter((k) => !isLive(k)).length,
    all: list.length,
    week: list.filter(usedThisWeek).length,
    people: list.reduce((n, k) => n + (k.people || 0), 0),
    minutes: Math.round(list.reduce((n, k) => n + (k.call_seconds_24h || 0), 0) / 60),
  }), [list])
  const shown = list.filter((k) => (filter === 'live' ? isLive(k) : filter === 'ended' ? !isLive(k) : true))
  const code = list.find((k) => k.id === selected) || null

  async function act(k, action) {
    if (action === 'revoke' && !window.confirm(`Switch off ${k.person_name}'s code? Their demos stop working at once.`)) return
    setBusy(true)
    try {
      await demoAdmin(`/keys/${k.id}/${action}`, { method: 'POST', body: action === 'extend' ? { days: 7 } : {} })
      setSaid(action === 'extend' ? `${k.person_name}'s code works for another week.` : `${k.person_name}'s code is switched off.`)
      await loadKeys()
    } catch (err) {
      setSaid(err.message)
    } finally {
      setBusy(false)
    }
  }

  const up = health?.ok
  return (
    <section className={`ol dm ws-page ${page === 'codes' ? '' : 'dm-long'}`} aria-label="Demos">
      <div className="ol-counts">
        {[['codes working', counts.live], ['used this week', counts.week], ['people opened them', counts.people], ['call minutes today', counts.minutes]].map(([label, n]) => (
          <div className="ol-count" key={label}><b>{n}</b><span>{label}</span></div>
        ))}
        <div className={`ol-count ol-count--state ${up ? 'is-on' : ''}`}>
          <b>{health === null ? 'Checking' : up ? 'Up' : 'Not answering'}</b>
          <span>{up ? `demo server, version ${health.version || 'unknown'}` : 'demo server'}</span>
        </div>
      </div>

      <nav className="ol-filters dm-pages" role="tablist" aria-label="Demo sections">
        {PAGES.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={page === p.id} className={`crm-view ${page === p.id ? 'crm-view--on' : ''}`} onClick={() => setPage(p.id)}>{p.label}</button>
        ))}
      </nav>

      {said && <p className="dm-said" role="status">{said}</p>}
      {keysError && <p className="crm-warn crm-warn--error" role="status">{keysError}</p>}

      {page === 'codes' && (
        <>
          <div className="ol-filters" role="group" aria-label="Filter codes">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className={`crm-view ${filter === f.id ? 'crm-view--on' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}<span className="crm-view__count">{counts[f.id]}</span>
              </button>
            ))}
          </div>
          {keys === null ? <Loading label="Loading codes" /> : (
            <SplitView
              picked={Boolean(code)}
              innerRef={nav.ref}
              label="Codes"
              list={(
                <div className="ol-list">
                  {shown.length === 0 && <Empty>{filter === 'live' ? 'No codes working right now.' : 'None here.'}</Empty>}
                  {shown.map((k) => (
                    <button key={k.id} type="button" className={`crm-leadbtn ${selected === k.id ? 'crm-leadbtn--active' : ''}`} aria-current={selected === k.id ? 'true' : undefined}
                      onClick={() => { nav.pick(k.id); setSection('overview') }}>
                      <span className="ol-list__name">{k.person_name}{k.company ? `, ${k.company}` : ''}</span>
                      <span className="ol-list__meta">
                        {k.key_prefix}… · {productsText(k)} · {k.kind === 'shared' ? 'shared' : 'private'}
                        {' · '}{k.last_used_at ? `used ${day(k.last_used_at)}` : 'not opened yet'}
                      </span>
                      <span className={`ol-tag dm-tag--${tagOf(k)}`}>{stateOf(k)}</span>
                    </button>
                  ))}
                </div>
              )}
              detail={code ? (
                <CodeRecord
                  key={code.id}
                  code={code}
                  section={section}
                  onSection={setSection}
                  onBack={nav.back}
                  busy={busy}
                  onExtend={() => act(code, 'extend')}
                  onSwitchOff={() => act(code, 'revoke')}
                />
              ) : (
                <div className="crm-hint ws-hint">
                  <p>Pick a code to see who it is for, what it opens, and what they have done with it. Codes sent from a lead&rsquo;s Demo tab show here too.</p>
                  <p><button type="button" className="btn btn--accent btn--sm" onClick={() => setPage('send')}>Send a code</button></p>
                </div>
              )}
            />
          )}
        </>
      )}

      {page === 'send' && <SendCode onIssued={loadKeys} />}
      {page === 'ours' && <OurBusinesses config={config} onSaid={setSaid} />}
      {page === 'site' && <FromWebsite onSaid={setSaid} onPublished={() => setPage('ours')} />}
    </section>
  )
}
