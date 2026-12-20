import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { teamClient, friendlyError } from '../lib/supabase.js'
import { Loading, Empty, Arrow } from './ui/index.jsx'
import { SplitView, RecordBar, SectionTabs, SectionPanel, Sheet, usePickScroll } from './ui/Workspace.jsx'
/* The engine's own rules and words, so this view cannot disagree with what
   the agents and the database do. */
import { STATE_LABEL, LANES, FORMATS, OBJECTIVES } from '../../supabase/functions/content-engine/lifecycle.mjs'
import { PLATFORMS, NETWORK_IDS, charCount, spokenSeconds } from '../../supabase/functions/content-engine/platforms.mjs'
import { METHOD_BY_ID } from '../../supabase/functions/content-engine/methods.mjs'
import { pillarGaps } from '../../supabase/functions/content-engine/orchestrator.mjs'
import { STYLES, STYLE_BY_ID } from '../../supabase/functions/content-engine/styles.mjs'
import { PROVIDERS, providerFor } from '../../supabase/functions/content-connect/oauth.mjs'
import Tests from './content/Tests.jsx'
import Posting from './content/Posting.jsx'
import Accounts from './content/Accounts.jsx'
import '../styles/content.css'

/* ============================================================
   CONTENT

   The content engine's desk (business/19-content/README.md). An idea comes
   from a person or from the strategy agent; a person picks which to
   develop; the agents research, brief, draft, adapt and check it; a person
   approves it, schedules it and records where it went out.

   It reads the content_ tables directly (the team reads them all; anyone
   signed out reads nothing) and writes through:
     - the content_ functions, which hold the lifecycle and the approval
       gate in the database, so nothing here can skip them;
     - plain inserts and updates where a person owns the row (a new idea, a
       brand fact, a setting), which row security and triggers check;
     - the content-engine function: run now, suggest ideas, plan the test,
       model status.
   NOTHING HERE POSTS. A piece goes out from the engine's scheduled run,
   and only once a person has approved and scheduled it; a platform with
   no connected account is the person's to post, from the Posting tab.
   ============================================================ */

/* Two brands (business/19-content/README.md, "Two brands"): n.abl's own
   accounts, faceless and speaking as "we", and Alex's, with Alex on camera
   speaking as "I". Each has its own pieces, pillars, brand memory and
   accounts; Alex's memory builds on n.abl's. The address says which one is
   showing (&brand=alex), so a Connect comes back to the same one. */
const DEFAULT_BRAND = 'nabl'
const BRAND_SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/
const VOICE = {
  faceless: 'Posts as “we”. Nobody on camera: screen recordings, graphics, text on screen and voiceover.',
  face: 'Posts as “I”. Alex on camera: talking to camera, real photos and slideshows.',
}

/* What a sign-in sent back in the address, said in the CRM's own words.
   content-connect sends only a code and the platform (handler.mjs,
   CONNECT_ERRORS): anyone can send a link to nabl.agency/crm with words of
   their own in it, so nothing in the address is ever repeated. Why a
   sign-in failed is kept on the account and shown there (Accounts.jsx). */
const ON_ACCOUNT = 'The reason is shown on the account below.'
const CONNECT_SAYS = {
  not_ours: () => 'That sign-in did not come from this CRM. Press Connect again.',
  expired: () => 'That sign-in had expired or was already used. Press Connect again.',
  cancelled: (name) => `${name} was not connected: the sign-in was cancelled.`,
  refused: (name) => `${name} was not connected. ${ON_ACCOUNT}`,
  no_code: (name) => `${name} sent no code back. Press Connect again.`,
  failed: (name) => `${name} was not connected. ${ON_ACCOUNT}`,
  broken: () => 'Something went wrong while connecting. Try again.',
}
export function connectSaid(params) {
  const connected = params.get('connected')
  if (connected && PLATFORMS[connected] && providerFor(connected)) {
    return `${PLATFORMS[connected].label} is connected. Its token is kept in the vault and is not shown again.`
  }
  const code = params.get('connect_error')
  const platform = params.get('connect_platform')
  const name = (platform && PLATFORMS[platform] && PROVIDERS[providerFor(platform)]?.name) || 'The network'
  return Object.prototype.hasOwnProperty.call(CONNECT_SAYS, code ?? '') ? CONNECT_SAYS[code](name) : 'The sign-in did not finish. Press Connect to try again.'
}

const PAGES = [
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'ideas', label: 'New ideas' },
  { id: 'tests', label: 'Tests', needs: 'distribution' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'accounts', label: 'Accounts', needs: 'distribution' },
  { id: 'brand', label: 'Brand memory' },
  { id: 'usage', label: 'Models and cost' },
]
const WORKING = ['research', 'brief', 'draft', 'generation', 'quality_check']
const FILTERS = [
  ...LANES.map((l) => ({ id: l.id, label: l.label, states: l.states })),
  { id: 'closed', label: 'Rejected and archived', states: ['rejected', 'archived'] },
  { id: 'all', label: 'All', states: null },
]
const ITEM_COLUMNS = 'id, brand_id, code, title, angle, audience, pillar_id, format, platforms, objective, state, origin, why, failure, failed_step, auto_revisions, suggested_for, scheduled_for, published_url, published_at, created_at, state_changed_at'
/* Posting and the test of styles came with a later migration: until it is
   applied the view works as it did, without them. */
const DIST_COLUMNS = `${ITEM_COLUMNS}, style, posts_made_at`
const missingColumn = (err) => err && (err.code === '42703' || /column .* does not exist|could not find the .* column/i.test(String(err.message)))
const FORMAT_LABEL = { post: 'Post', script: 'Video script', carousel: 'Carousel', thread: 'Thread', article: 'Article' }
const AGENT_LABEL = {
  'agent:research': 'the researcher', 'agent:brief': 'the strategist', 'agent:draft': 'the writer', 'agent:adapt': 'the writer',
  'agent:revise': 'the writer, revising', 'agent:check': 'the checks', 'agent:critique': 'the editor', person: 'a person',
}
const SEVERITY = { block: 'Must fix', warn: 'Worth a look', note: 'Note' }
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const FACT_KINDS = ['positioning', 'service', 'not_offered', 'audience', 'problem', 'tone', 'rule', 'example', 'claim', 'objection', 'term_use', 'term_avoid', 'cta', 'visual', 'campaign']
const KIND_LABEL = {
  positioning: 'Positioning', service: 'Services', not_offered: 'Not offered', audience: 'Audiences', problem: 'Problems', tone: 'Tone of voice',
  rule: 'Rules', example: 'Worked examples', claim: 'Approved claims', objection: 'Objections', term_use: 'Words to use', term_avoid: 'Words to avoid',
  cta: 'Calls to action', visual: 'Visual identity', campaign: 'Campaigns',
}

const platformName = (p, format) => (p === 'master'
  ? (format === 'script' ? 'Script' : format === 'carousel' ? 'Slides' : 'Master draft')
  : PLATFORMS[p]?.label ?? p)
const dateShort = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '')
const dateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
/* A day as the person sees it: local, so a piece scheduled for 00:30 in
   summer is not filed under the day before. */
const localDay = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const money = (n) => `$${Number(n || 0).toFixed(Number(n || 0) < 1 ? 4 : 2)}`
const num = (n) => Number(n || 0).toLocaleString('en-GB')
const shipped = (item) => (v) => v.platform !== 'master' || ['script', 'carousel'].includes(item.format)

/* The database's own refusals are sentences written for a person ("Pick a
   time in the future."), so they are shown as they are; anything technical
   gets the fallback. */
function sentence(err, fallback) {
  const msg = String(err?.message ?? '')
  const ours = ['23514', '42501', 'P0002', '02000'].includes(err?.code) && !/violates|relation|column|function|syntax|permission denied/i.test(msg)
  if (ours && msg) return msg
  if (/content_claim_has_evidence/.test(msg)) return 'A claim needs its evidence and the words that say whose result it is.'
  if (/content_brand_fact_brand_id_key_key/.test(msg)) return 'There is already a fact with that key.'
  if (/permission denied/i.test(msg)) return 'That is not something this view can change.'
  return friendlyError(err, fallback)
}

async function engine(action, body = {}) {
  const { data, error } = await teamClient().functions.invoke('content-engine', { body: { action, ...body } })
  if (!error) return { ok: true, data }
  let message = ''
  try { message = (await error.context?.json?.())?.error || '' } catch { /* not JSON */ }
  /* Supabase's own 404 means the function was never deployed: say so, as
     retrying will not help. */
  if (!message && error.context?.status === 404) message = 'The content engine is not deployed yet, so no agent will pick this up until it is.'
  if (!message) {
    message = /fetch|relay|send a request/i.test(String(error.message))
      ? 'The content engine is not reachable. It may not be deployed yet.'
      : friendlyError(error, 'The content engine did not answer. Try again in a minute.')
  }
  return { ok: false, message }
}

const missingTables = (err) => err && (err.code === '42P01' || err.code === 'PGRST205' || /could not find the table|does not exist/i.test(String(err.message)))

/* ---------- one version, for one platform ---------- */
function VersionCard({ v, item, canEdit, busy, onEdit }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(v.text)
  const [copied, setCopied] = useState(false)
  useEffect(() => { setText(v.text); setEditing(false) }, [v.id, v.text])
  const spec = PLATFORMS[v.platform]
  const issues = Array.isArray(v.issues) ? v.issues : []
  const s = v.structure || {}
  const scores = v.review?.scores
  const n = charCount(v.text)
  const secs = item.format === 'script' && (v.platform === 'master' || spec?.needs_video) ? spokenSeconds(v.text) : null
  const tags = (v.hashtags || []).filter((t) => !v.text.includes(t))
  const copy = async () => {
    try {
      await navigator.clipboard.writeText([v.text, tags.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ')].filter(Boolean).join('\n\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch { /* the browser refused: the text is on screen to select */ }
  }

  return (
    <article className={`ct-version ${issues.some((i) => i.severity === 'block') ? 'ct-version--blocked' : ''}`} aria-label={platformName(v.platform, item.format)}>
      <header className="ct-version__head">
        <b>{platformName(v.platform, item.format)}</b>
        <span>
          {v.author === 'person' ? 'edited by a person' : `by ${AGENT_LABEL[v.author] || v.author}`}
          {' · '}
          {v.checked_at ? (issues.some((i) => i.severity === 'block') ? 'checked: must be fixed' : 'checked') : 'not checked yet'}
          {spec && ` · ${num(n)} / ${num(spec.max)} characters`}
          {secs != null && ` · about ${secs} s spoken`}
        </span>
        <div className="ct-version__tools">
          <button type="button" className="btn btn--ghost btn--sm" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
          {canEdit && !editing && <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(true)}>Edit</button>}
        </div>
      </header>

      {issues.length > 0 && (
        <ul className="ct-issues">
          {issues.map((i, k) => (
            <li key={`${i.code}-${k}`} className={`ct-issue ct-issue--${i.severity}`}>
              <span>{SEVERITY[i.severity] || i.severity}</span> {i.message}
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <div className="ct-edit">
          <label className="ct-field">
            <span>Your version. It is checked again before it can be approved.</span>
            <textarea className="input ct-textarea" rows={Math.min(18, Math.max(6, text.split('\n').length + 2))} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="ct-row">
            <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy) || !text.trim() || text === v.text}
              onClick={async () => { if (await onEdit(v, text)) setEditing(false) }}>
              Save and check
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setText(v.text); setEditing(false) }}>Cancel</button>
            {spec && <span className="ct-dim">{num(charCount(text))} / {num(spec.max)}</span>}
          </div>
        </div>
      ) : (
        <>
          {v.title && <p className="ct-version__title">{v.title}</p>}
          {Array.isArray(s.sections) && s.sections.length > 0 ? (
            <ol className="ct-sections">
              {s.sections.map((p, k) => (
                <li key={k}>
                  <b>{p.part}{p.seconds ? ` · ${p.seconds} s` : ''}</b>
                  <p>{p.say}</p>
                  {p.on_screen && <p className="ct-dim">On screen: {p.on_screen}</p>}
                  {p.b_roll && <p className="ct-dim">Cut to: {p.b_roll}</p>}
                </li>
              ))}
            </ol>
          ) : Array.isArray(s.slides) && s.slides.length > 0 ? (
            <ol className="ct-slides">
              {s.slides.map((sl, k) => (
                <li key={k}><span>{k + 1}</span><b>{sl.heading}</b>{sl.body && <p>{sl.body}</p>}</li>
              ))}
            </ol>
          ) : null}
          <div className="ct-text">{v.text}</div>
          {tags.length > 0 && <p className="ct-tags">{tags.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ')}</p>}
          {v.first_comment && <p className="ct-dim">First comment: {v.first_comment}</p>}
          {s.notes && <p className="ct-dim">Notes for you: {s.notes}</p>}
        </>
      )}

      {scores && (
        <div className="ct-review">
          <span className="ct-dim">The editor&rsquo;s scores</span>
          <div className="ct-scores">
            {Object.entries(scores).map(([k, n2]) => <span key={k}><b>{n2}</b>/5 {k}</span>)}
          </div>
          {(v.review.must_fix || []).length > 0 && <ul className="ct-list">{v.review.must_fix.map((m, k) => <li key={k}>{m}</li>)}</ul>}
          {(v.review.suggestions || []).length > 0 && <p className="ct-dim">Could also: {v.review.suggestions.join(' · ')}</p>}
        </div>
      )}
    </article>
  )
}

/* ---------- one piece, in sections ---------- */
function ItemRecord({ item, detail, pillar, queued, section, onSection, onBack, busy, onAct, onEdit, distribution, tick, run }) {
  const [ask, setAsk] = useState('')
  const [askOpen, setAskOpen] = useState(false)
  const [when, setWhen] = useState('')
  const [url, setUrl] = useState('')
  const full = detail?.item || item
  const versions = detail?.versions || []
  const current = versions.filter((v) => v.is_current).sort((a, b) => (a.platform === 'master' ? -1 : b.platform === 'master' ? 1 : a.platform.localeCompare(b.platform)))
  const out = current.filter(shipped(item))
  const unchecked = out.filter((v) => !v.checked_at)
  const blocked = out.filter((v) => (v.issues || []).some((i) => i.severity === 'block'))
  const gate = !out.length ? 'There is nothing to approve yet.'
    : unchecked.length ? 'A version is still being checked.'
    : blocked.length ? `${blocked.map((v) => platformName(v.platform, item.format)).join(', ')} must be fixed first: edit it, or ask for changes.` : ''
  const b = full.brief || {}
  const r = full.research || {}
  const canEdit = ['awaiting_approval', 'approved', 'scheduled'].includes(item.state)
  const postingFailed = item.state === 'failed' && item.failed_step === 'scheduled'
  const posting = distribution && (['approved', 'scheduled', 'published', 'analytics'].includes(item.state) || postingFailed)
  const tabs = [
    { id: 'versions', label: 'Versions', count: current.length || null },
    ...(posting ? [{ id: 'posting', label: 'Posting', count: item.platforms.length }] : []),
    { id: 'brief', label: 'Brief' },
    { id: 'research', label: 'Research', count: (detail?.sources || []).length || null },
    { id: 'history', label: 'History' },
  ]

  const actions = (
    <>
      {item.state === 'idea' && <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy)} onClick={() => onAct('develop', item)}>Develop</button>}
      {item.state === 'awaiting_approval' && (
        <>
          <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy) || Boolean(gate)} title={gate || undefined} onClick={() => onAct('approve', item)}>Approve</button>
          <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => setAskOpen((o) => !o)} aria-expanded={askOpen}>Ask for changes</button>
        </>
      )}
      {['idea', 'awaiting_approval'].includes(item.state) && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onAct('reject', item)}>Reject</button>}
      {WORKING.includes(item.state) && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onAct('run', item)}>Run now</button>}
      {item.state === 'failed' && <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy)} onClick={() => onAct('retry', item)}>Try again</button>}
      {item.state === 'scheduled' && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onAct('unschedule', item)}>Unschedule</button>}
      {['rejected', 'archived'].includes(item.state) && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onAct('restore', item)}>Bring back as an idea</button>}
      {!['archived', 'published', 'analytics'].includes(item.state) && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onAct('archive', item)}>Archive</button>}
    </>
  )

  return (
    <>
      <RecordBar
        title={item.title}
        sub={<>{item.code} · {FORMAT_LABEL[item.format]} · {item.platforms.map((p) => PLATFORMS[p]?.label ?? p).join(', ')}
          {pillar ? ` · ${pillar.name}` : ''}{item.style ? ` · ${STYLE_BY_ID[item.style]?.label ?? item.style}` : ''} · <span className={`ol-tag ct-tag--${item.state}`}>{STATE_LABEL[item.state]}</span>
          {queued && <span className="ct-working" aria-label="an agent is working on it"> working</span>}</>}
        backLabel="All pieces"
        onBack={onBack}
        actions={actions}
        tabs={<SectionTabs tabs={tabs} active={section} onChange={onSection} label="Piece sections" idPrefix="ct" />}
      />

      {askOpen && item.state === 'awaiting_approval' && (
        <div className="ct-ask">
          <label className="ct-field">
            <span>What should change? The writer revises every version with your note, then the checks run again.</span>
            <textarea className="input" rows={3} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Open on the Friday afternoon, not the statistic." />
          </label>
          <div className="ct-row">
            <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy) || ask.trim().length < 3}
              onClick={async () => { if (await onAct('changes', item, { note: ask.trim() })) { setAsk(''); setAskOpen(false) } }}>Send to the writer</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAskOpen(false)}>Cancel</button>
          </div>
        </div>
      )}

      <SectionPanel idPrefix="ct" active={section}>
        {section === 'versions' && (
          <div className="ct-stack">
            {item.state === 'failed' && (postingFailed
              ? <p className="lg-note lg-note--caution">None of its posts got out: {item.failure || 'no reason was given'}. &ldquo;Try again&rdquo; puts it back on the schedule and sends them again; each platform&rsquo;s reason is under Posting.</p>
              : <p className="lg-note lg-note--caution">Stopped at {STATE_LABEL[item.failed_step] || item.failed_step || 'a step'}: {item.failure || 'no reason was given'}. &ldquo;Try again&rdquo; starts that step again.</p>
            )}
            {item.state === 'idea' && (
              <div className="ct-stack">
                {item.angle && <p className="ct-lede">{item.angle}</p>}
                {item.why && <p className="ct-dim">Why the strategist suggested it: {item.why}</p>}
                {(full.hook_options || []).length > 0 && <div><span className="ct-dim">Possible openings</span><ul className="ct-list">{full.hook_options.map((h, k) => <li key={k}>{h}</li>)}</ul></div>}
                <p className="crm-hint ws-hint">Nothing is made until someone presses Develop. The researcher then reads any sources given, the strategist writes a brief, the writer drafts each platform&rsquo;s version and the checks read every word before it comes back to you.</p>
              </div>
            )}
            {WORKING.includes(item.state) && !current.length && (
              <p className="crm-hint ws-hint">{STATE_LABEL[item.state]}. {queued ? 'The next step is queued: it runs within five minutes, or press Run now.' : ''}</p>
            )}
            {item.state === 'awaiting_approval' && gate && <p className="lg-note lg-note--caution">{gate}</p>}
            {item.state === 'approved' && (
              <div className="ct-ready">
                <p className="crm-hint ws-hint">{distribution
                  ? 'Approved. Schedule it: at that time each platform with a connected account posts by itself, and the others wait for you under Posting.'
                  : 'Approved. Publishing from here comes later: for now, post the approved version yourself and record the link, or schedule it as a reminder.'}</p>
                <div className="ct-row">
                  <label className="ct-field ct-field--inline"><span>Schedule for</span>
                    <input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
                  <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || !when} onClick={() => onAct('schedule', item, { at: new Date(when).toISOString() })}>Schedule</button>
                </div>
              </div>
            )}
            {!distribution && ['approved', 'scheduled'].includes(item.state) && (
              <div className="ct-row">
                <label className="ct-field ct-field--inline ct-grow"><span>Published at</span>
                  <input className="input" type="url" inputMode="url" placeholder="https://www.linkedin.com/feed/update/…" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
                <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || !/^https:\/\/\S{3,}$/.test(url)} onClick={() => onAct('published', item, { url })}>Record as published</button>
              </div>
            )}
            {item.state === 'scheduled' && <p className="ct-dim">Scheduled for {dateTime(item.scheduled_for)}.{distribution ? ' Where each platform stands is under Posting.' : ''}</p>}
            {item.published_url && <p className="ct-dim">Published {dateShort(item.published_at)}: <a className="crm-link" href={item.published_url} target="_blank" rel="noreferrer noopener">{item.published_url}</a></p>}
            {current.map((v) => <VersionCard key={v.id} v={v} item={item} canEdit={canEdit && shipped(item)(v)} busy={busy} onEdit={onEdit} />)}
          </div>
        )}

        {section === 'posting' && posting && <Posting item={item} versions={current} tick={tick} busy={busy} run={run} />}

        {section === 'brief' && (!full.brief ? <Empty>The strategist has not written the brief yet.</Empty> : (
          <dl className="crm-kv ct-kv">
            <div><dt>Key message</dt><dd>{b.key_message}</dd></div>
            <div><dt>Audience</dt><dd>{b.audience}</dd></div>
            <div><dt>Their problem</dt><dd>{b.problem}</dd></div>
            {b.why_care && <div><dt>Why they would care</dt><dd>{b.why_care}</dd></div>}
            {b.value && <div><dt>What they get</dt><dd>{b.value}</dd></div>}
            <div><dt>Method</dt><dd>{METHOD_BY_ID[b.methodology?.id]?.name || b.methodology?.id}{b.methodology?.why ? <><br /><span className="ct-dim">{b.methodology.why}</span></> : null}</dd></div>
            <div><dt>Hook</dt><dd>{b.hook}{b.hook_type ? <span className="ct-dim"> ({String(b.hook_type).replace(/_/g, ' ')})</span> : null}</dd></div>
            {(b.outline || []).length > 0 && <div><dt>Outline</dt><dd><ol className="ct-list">{b.outline.map((o, k) => <li key={k}>{o}</li>)}</ol></dd></div>}
            {(b.credibility || []).length > 0 && <div><dt>What it rests on</dt><dd><ul className="ct-list">{b.credibility.map((o, k) => <li key={k}>{o}</li>)}</ul></dd></div>}
            {(b.objections || []).length > 0 && <div><dt>Objections</dt><dd><ul className="ct-list">{b.objections.map((o, k) => <li key={k}>{o}</li>)}</ul></dd></div>}
            <div><dt>Think, feel, do</dt><dd>{[b.think, b.feel, b.do].filter(Boolean).join(' · ') || '—'}</dd></div>
            <div><dt>Call to action</dt><dd>{b.cta?.type === 'none' || !b.cta?.text ? 'None: it ends on the point' : `${b.cta.text} (${b.cta.type})`}</dd></div>
            <div><dt>Visual concept</dt><dd>{b.visual ? <>{String(b.visual.type || '').replace(/_/g, ' ')}: {b.visual.description}{b.visual.on_image_text ? <><br /><span className="ct-dim">On the image: {b.visual.on_image_text}</span></> : null}</> : '—'}</dd></div>
            {b.seconds && <div><dt>Length</dt><dd>about {b.seconds} seconds</dd></div>}
            {b.success && <div><dt>It worked if</dt><dd>{b.success}</dd></div>}
            {full.objective && <div><dt>Objective</dt><dd>{full.objective}</dd></div>}
          </dl>
        ))}

        {section === 'research' && (
          <div className="ct-stack">
            {!full.research ? <Empty>The researcher has not reported yet.</Empty> : (
              <>
                {r.summary && <p className="ct-lede">{r.summary}</p>}
                {(r.facts || []).length > 0 && (
                  <ul className="ct-facts">
                    {r.facts.map((f, k) => (
                      <li key={k} className={`ct-fact ct-fact--${f.kind}`}>
                        <span className="ct-dim">{f.kind === 'fact' ? (f.verified ? 'Verified in source ' + f.source : 'Unverified') : f.kind}</span>
                        <p>{f.statement}</p>
                        {f.quote && f.verified && <blockquote>&ldquo;{f.quote}&rdquo;</blockquote>}
                        {f.note && <p className="ct-dim">{f.note}</p>}
                      </li>
                    ))}
                  </ul>
                )}
                {(r.risks || []).length > 0 && <div><span className="ct-dim">Risks the researcher raised</span><ul className="ct-list">{r.risks.map((x, k) => <li key={k}>{x}</li>)}</ul></div>}
                {(r.questions || []).length > 0 && <div><span className="ct-dim">Questions for you</span><ul className="ct-list">{r.questions.map((x, k) => <li key={k}>{x}</li>)}</ul></div>}
              </>
            )}
            {(detail?.sources || []).length > 0 && (
              <div className="ct-sources">
                <span className="ct-dim">Sources</span>
                {detail.sources.map((s) => (
                  <div key={s.id} className="ct-source">
                    <a className="crm-link" href={s.url} target="_blank" rel="noreferrer noopener">{s.title || s.url}</a>
                    <span className="ct-dim">{s.publisher}{s.error ? ` · could not be read: ${s.error}` : ''}</span>
                    {s.excerpt && <blockquote>{s.excerpt}</blockquote>}
                  </div>
                ))}
              </div>
            )}
            <p className="ct-dim">Only words found exactly in a source can carry a figure into the piece. Anything else the researcher knows is background, and the checks refuse a number from it.</p>
          </div>
        )}

        {section === 'history' && (
          <div className="ct-stack">
            {(detail?.approvals || []).length > 0 && (
              <div>
                <span className="ct-dim">Decisions</span>
                <ul className="ct-log">
                  {detail.approvals.map((a) => <li key={a.id}><b>{a.decision.replace('_', ' ')}</b> {dateTime(a.decided_at)}{a.note ? `: ${a.note}` : ''}</li>)}
                </ul>
              </div>
            )}
            <div>
              <span className="ct-dim">Every move</span>
              <ul className="ct-log">
                {(detail?.audit || []).map((a) => (
                  <li key={a.id}>{dateTime(a.at)} · {a.from_state ? <>{STATE_LABEL[a.from_state] || a.from_state} <Arrow size={12} /> {STATE_LABEL[a.to_state] || a.to_state}</> : a.action}
                    <span className="ct-dim"> · {a.actor.startsWith('person:') ? 'a person' : AGENT_LABEL[a.actor] || a.actor}{a.detail ? ` · ${a.detail}` : ''}</span></li>
                ))}
              </ul>
            </div>
            {(detail?.runs || []).length > 0 && (
              <div className="ol-models">
                <span className="ct-dim">Model calls</span>
                <table>
                  <thead><tr><th>agent</th><th>model</th><th>outcome</th><th>tokens</th><th>list cost</th></tr></thead>
                  <tbody>
                    {detail.runs.map((x) => (
                      <tr key={x.id}><td>{x.agent}</td><td>{x.model}</td><td>{x.outcome}{x.error ? ` (${x.error})` : ''}</td><td>{num(x.tokens_in + x.tokens_out)}</td><td>{money(x.list_cost_usd)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </SectionPanel>
    </>
  )
}

/* ---------- the forms for new ideas ---------- */
const blankIdea = (platforms) => ({ title: '', angle: '', audience: '', format: 'post', style: '', platforms: platforms.slice(0, 1), pillar_id: '', objective: '', urls: ['', '', ''], notes: '', develop: true })

function NewIdeas({ data, busy, onSuggest, onAdd }) {
  const allowed = useMemo(() => {
    // Our own site is never picked: an article always goes up on it, and nothing else does.
    const p = Array.isArray(data.settings.platforms) ? data.settings.platforms.filter((x) => NETWORK_IDS.includes(x)) : []
    return p.length ? p : ['linkedin']
  }, [data.settings.platforms])
  const [idea, setIdea] = useState(() => blankIdea(allowed))
  const [ask, setAsk] = useState({ count: 5, pillar: '', seed: '' })
  const gaps = useMemo(() => pillarGaps(data.pillars, data.items.map((i) => ({ ...i, pillar_code: data.pillars.find((p) => p.id === i.pillar_id)?.code })), Date.now()), [data])
  const urls = idea.urls.map((u) => u.trim()).filter(Boolean)
  const badUrl = urls.find((u) => !/^https?:\/\/\S{3,}$/.test(u))
  const set = (k) => (e) => setIdea((d) => ({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  return (
    <div className="ct-ideas">
      <section className="ol-panel" aria-label="Ask the strategist">
        <div className="ol-panel__head"><h3>Ask the strategist</h3><span className="ol-reach">ideas for the pillars furthest behind</span></div>
        <ul className="ct-balance" aria-label="Each pillar's share of the last 30 days, against its target">
          {gaps.map((g) => (
            <li key={g.code} className="ct-balance__row">
              <span>{g.name}</span>
              <span className="ct-bar" aria-hidden="true">
                <i style={{ width: `${Math.min(100, Math.round(g.actual * 100))}%` }} /><em style={{ left: `${Math.round(g.target * 100)}%` }} />
              </span>
              <span className="ct-dim">{Math.round(g.actual * 100)}% of a {Math.round(g.target * 100)}% target</span>
            </li>
          ))}
        </ul>
        <div className="lg-form ct-form">
          <div className="ct-grid3">
            <label><span>How many</span>
              <select className="input" value={ask.count} onChange={(e) => setAsk((a) => ({ ...a, count: Number(e.target.value) }))}>{[3, 5, 8].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
            <label><span>For</span>
              <select className="input" value={ask.pillar} onChange={(e) => setAsk((a) => ({ ...a, pillar: e.target.value }))}>
                <option value="">the pillars furthest behind</option>
                {data.pillars.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
              </select></label>
            <label><span>Around (optional)</span>
              <input className="input" value={ask.seed} maxLength={300} onChange={(e) => setAsk((a) => ({ ...a, seed: e.target.value }))} placeholder="a question a client asked this week" /></label>
          </div>
          <div className="ct-row"><button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy)} onClick={() => onSuggest(ask)}>Suggest ideas</button>
            <span className="ct-dim">Ideas arrive in the Ideas lane. Nothing is made until you pick one.</span></div>
        </div>
      </section>

      <section className="ol-panel" aria-label="Your own idea">
        <div className="ol-panel__head"><h3>Your own idea</h3><span className="ol-reach">a topic, and anything the researcher should read</span></div>
        <form className="lg-form ct-form" onSubmit={async (e) => { e.preventDefault(); if (await onAdd(idea)) setIdea(blankIdea(allowed)) }}>
          <label><span>Topic or working title</span><input className="input" required minLength={3} maxLength={200} value={idea.title} onChange={set('title')} placeholder="Why follow-ups slip on a Friday" /></label>
          <label><span>Angle (optional)</span><textarea className="input" rows={2} maxLength={1000} value={idea.angle} onChange={set('angle')} placeholder="The follow-up is lost between the call and the CRM, not in the sales person's head." /></label>
          <div className="ct-grid3">
            <label><span>Format</span><select className="input" value={idea.format}
              onChange={(e) => { const format = e.target.value; setIdea((d) => ({ ...d, format, style: d.style && !STYLE_BY_ID[d.style]?.formats.includes(format) ? '' : d.style })) }}>
              {FORMATS.map((f) => <option key={f} value={f}>{FORMAT_LABEL[f]}</option>)}</select></label>
            <label><span>Pillar</span><select className="input" value={idea.pillar_id} onChange={set('pillar_id')}><option value="">let the strategist decide</option>{data.pillars.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label><span>Objective</span><select className="input" value={idea.objective} onChange={set('objective')}><option value="">from the pillar</option>{OBJECTIVES.map((o) => <option key={o} value={o}>{o}</option>)}</select></label>
          </div>
          {data.distribution && (
            <label><span>Style (optional; a styled piece counts in the test)</span>
              <select className="input" value={idea.style} onChange={set('style')}>
                <option value="">no particular style</option>
                {STYLES.filter((st) => st.formats.includes(idea.format)).map((st) => <option key={st.id} value={st.id}>{st.label}: {st.summary}</option>)}
              </select></label>
          )}
          <fieldset className="lg-picks ct-picks">
            <legend>{idea.format === 'article' ? 'Teasers, each with a link to the article' : 'Platforms'}</legend>
            {idea.format === 'article' && <p className="ct-dim ct-picks__note">The whole article goes up on nabl.agency/insights, with the latest three on the home page. A teaser on each network you pick links to it.</p>}
            {allowed.map((p) => (
              <label key={p}><input type="checkbox" checked={idea.platforms.includes(p)}
                onChange={(e) => setIdea((d) => ({ ...d, platforms: e.target.checked ? [...d.platforms, p] : d.platforms.filter((x) => x !== p) }))} /><span>{PLATFORMS[p].label}</span></label>
            ))}
          </fieldset>
          <label><span>Who it is for (optional)</span><input className="input" maxLength={500} value={idea.audience} onChange={set('audience')} placeholder="Sales leads at B2B start-ups with five to twenty sellers" /></label>
          <fieldset className="ct-urls">
            <legend>Sources the researcher should read (optional, up to three web pages)</legend>
            {idea.urls.map((u, k) => (
              <input key={k} className="input" type="url" inputMode="url" value={u} placeholder="https://"
                onChange={(e) => setIdea((d) => ({ ...d, urls: d.urls.map((x, j) => (j === k ? e.target.value : x)) }))} aria-label={`Source ${k + 1}`} />
            ))}
          </fieldset>
          <label><span>Your notes (context for the agents, never a source for figures)</span><textarea className="input" rows={3} maxLength={4000} value={idea.notes} onChange={set('notes')} /></label>
          <label className="ct-check"><input type="checkbox" checked={idea.develop} onChange={set('develop')} /><span>Develop it straight away</span></label>
          {badUrl && <p className="lg-note lg-note--caution">&ldquo;{badUrl}&rdquo; is not a web address.</p>}
          <div className="ct-row"><button type="submit" className="btn btn--accent btn--sm" disabled={Boolean(busy) || idea.title.trim().length < 3 || (!idea.platforms.length && idea.format !== 'article') || Boolean(badUrl)}>Add the idea</button></div>
        </form>
      </section>
    </div>
  )
}

/* ---------- the calendar ---------- */
function Calendar({ data, onPick }) {
  const cadence = new Set((data.settings.cadence?.days || [2, 3, 4]).map(Number))
  const now = new Date()
  const monday = now.getDate() - ((now.getDay() + 6) % 7)
  const days = Array.from({ length: 28 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), monday + i))
  const today = localDay(now)
  const on = (d) => {
    const key = localDay(d)
    return data.items.filter((i) => !['rejected', 'archived'].includes(i.state) && (
      (i.state === 'scheduled' && i.scheduled_for && localDay(i.scheduled_for) === key)
      || (['published', 'analytics'].includes(i.state) && i.published_at && localDay(i.published_at) === key)
      || (!['scheduled', 'published', 'analytics'].includes(i.state) && i.suggested_for === key)))
  }
  return (
    <section className="ct-cal" aria-label="Four weeks of content">
      <p className="crm-hint ws-hint">Suggested days come from the strategist and follow your publishing days ({[...cadence].sort().map((d) => DAY_NAMES[d - 1]).join(', ')}). Scheduled and published pieces sit on their own day.</p>
      <div className="ct-cal__grid">
        {DAY_NAMES.map((d) => <div key={d} className="ct-cal__dow" aria-hidden="true">{d}</div>)}
        {days.map((d) => {
          const list = on(d)
          const wd = ((d.getDay() + 6) % 7) + 1
          const key = localDay(d)
          return (
            <div key={key} className={`ct-cal__day ${cadence.has(wd) ? 'is-cadence' : ''} ${key === today ? 'is-today' : ''} ${key < today ? 'is-past' : ''}`}>
              <span className="ct-cal__date">{d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              {list.map((i) => (
                <button key={i.id} type="button" className={`ct-cal__item ct-tag--${i.state}`} onClick={() => onPick(i)}>
                  <b>{i.title}</b><span>{STATE_LABEL[i.state]}{i.state === 'scheduled' ? ` · ${new Date(i.scheduled_for).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/* ---------- brand memory ---------- */
const blankFact = { id: null, key: '', kind: 'tone', title: '', body: '', tags: '', evidence: '', attribution: '', status: 'approved' }
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40)

function BrandMemory({ data, busy, onSaveFact, onSavePillar }) {
  const [facts, setFacts] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [form, setForm] = useState(null)
  const brandId = data.brand.id
  const read = useCallback(async () => {
    const { data: rows, error: err } = await teamClient().from('content_brand_fact').select('id, key, kind, title, body, tags, evidence, attribution, source, status, seeded, edited_at').eq('brand_id', brandId).order('key')
    if (err) setError(sentence(err, 'Could not read the brand memory.'))
    else setFacts(rows || [])
  }, [brandId])
  useEffect(() => { read() }, [read])
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return (facts || []).filter((f) => (!kind || f.kind === kind)
      && words.every((w) => `${f.title} ${f.body} ${(f.tags || []).join(' ')} ${f.key}`.toLowerCase().includes(w)))
  }, [facts, q, kind])
  const byKind = useMemo(() => FACT_KINDS.map((k) => [k, shown.filter((f) => f.kind === k)]).filter(([, l]) => l.length), [shown])
  const shareSum = data.pillars.reduce((n, p) => n + (p.active ? Number(p.target_share) : 0), 0)
  const needsEvidence = form && ['claim', 'example'].includes(form.kind)

  if (error) return <Empty>{error}</Empty>
  if (!facts) return <Loading label="Reading the brand memory" />

  return (
    <div className="ct-brand">
      <section className="ol-panel" aria-label="Content pillars">
        <div className="ol-panel__head"><h3>Pillars</h3><span className="ol-reach">target shares add up to {Math.round(shareSum * 100)}%{Math.abs(shareSum - 1) > 0.001 ? ' — they should add up to 100%' : ''}</span></div>
        <div className="ct-pillars">
          {data.pillars.map((p) => (
            <div key={p.id} className="ct-pillar">
              <b>{p.code} · {p.name}</b>
              <p className="ct-dim">{p.purpose}</p>
              <label className="ct-field ct-field--inline"><span>Target</span>
                <input className="input ct-share" type="number" min={0} max={100} step={5} defaultValue={Math.round(Number(p.target_share) * 100)}
                  onBlur={(e) => { const v = Math.max(0, Math.min(100, Number(e.target.value))) / 100; if (v !== Number(p.target_share)) onSavePillar(p, { target_share: v }) }} />%</label>
            </div>
          ))}
        </div>
      </section>

      {data.brand.profile?.inherits && (
        <p className="lg-note">{data.brand.name}&rsquo;s memory builds on {data.brands.find((b) => b.slug === data.brand.profile.inherits)?.name ?? data.brand.profile.inherits}&rsquo;s: its services, approved claims, rules and words to avoid apply here too; its look does not. A fact here with the same key replaces the one it builds on.</p>
      )}

      <div className="ct-row ct-brand__tools">
        <input className="input ct-grow" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the brand memory" aria-label="Search the brand memory" />
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind of fact">
          <option value="">Every kind</option>
          {FACT_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </select>
        <button type="button" className="btn btn--accent btn--sm" onClick={() => setForm({ ...blankFact })}>Add a fact</button>
      </div>
      <p className="ct-dim">The agents are given only the facts their task needs. The checks enforce the approved claims, the words to avoid and what is not offered, on every word they write.</p>

      {byKind.map(([k, list]) => (
        <section key={k} className="ct-kind" aria-label={KIND_LABEL[k]}>
          <h4>{KIND_LABEL[k]} <span className="ct-dim">{list.length}</span></h4>
          {list.map((f) => (
            <div key={f.id} className={`ct-factcard ${f.status !== 'approved' ? 'is-off' : ''}`}>
              <div className="ct-factcard__head">
                <b>{f.title}</b>
                <span className="ct-dim">{f.key}{f.status !== 'approved' ? ` · ${f.status}` : ''}{f.edited_at ? ' · edited' : ''}</span>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setForm({ ...f, tags: (f.tags || []).join(', '), attribution: (f.attribution || []).join(', '), evidence: f.evidence || '' })}>Edit</button>
              </div>
              <p className="ct-factcard__body">{f.body}</p>
              {f.evidence && <p className="ct-dim">Evidence: {f.evidence}{(f.attribution || []).length ? ` · must say: ${f.attribution.join(' or ')}` : ''}</p>}
              {(f.tags || []).length > 0 && <p className="ct-tags">{f.tags.join(' · ')}</p>}
            </div>
          ))}
        </section>
      ))}
      {!byKind.length && <Empty>Nothing in the brand memory matches.</Empty>}

      <Sheet open={Boolean(form)} title={form?.id ? 'Edit a fact' : 'Add a fact'} onClose={() => setForm(null)}>
        {form && (
          <form className="lg-form ct-form" onSubmit={async (e) => {
            e.preventDefault()
            const row = {
              kind: form.kind, title: form.title.trim(), body: form.body.trim(),
              tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
              evidence: form.evidence.trim() || null,
              attribution: form.attribution.split(',').map((t) => t.trim()).filter(Boolean),
              status: form.status,
            }
            if (!form.id) row.key = form.key.trim() || `${form.kind}.${slug(form.title)}`
            if (await onSaveFact(form.id, row)) { setForm(null); read() }
          }}>
            {!form.id && <label><span>Kind</span><select className="input" value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}>{FACT_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></label>}
            <label><span>Title</span><input className="input" required maxLength={200} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></label>
            <label><span>What the agents should know</span><textarea className="input" required rows={5} maxLength={4000} value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} /></label>
            <label><span>{form.kind === 'term_avoid' ? 'block or warn, then the words, separated by commas' : 'Tags, separated by commas'}</span><input className="input" value={form.tags} onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} /></label>
            {needsEvidence && (
              <>
                <label><span>Evidence: where this comes from, so anyone can check it</span><input className="input" required value={form.evidence} onChange={(e) => setForm((f) => ({ ...f, evidence: e.target.value }))} /></label>
                <label><span>Words that must appear with it (whose result it is), separated by commas</span><input className="input" required value={form.attribution} onChange={(e) => setForm((f) => ({ ...f, attribution: e.target.value }))} /></label>
              </>
            )}
            <label><span>Status</span><select className="input" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
              <option value="approved">In use</option><option value="draft">Draft: not given to the agents</option><option value="retired">Retired</option></select></label>
            <div className="ct-row"><button type="submit" className="btn btn--accent btn--sm" disabled={Boolean(busy)}>Save</button></div>
          </form>
        )}
      </Sheet>
    </div>
  )
}

/* ---------- models, allowances and cost ---------- */
function Usage({ data, busy, onSaveSetting }) {
  const [status, setStatus] = useState(null)
  const [usage, setUsage] = useState(null)
  const [runs, setRuns] = useState(null)
  useEffect(() => {
    let alive = true
    ;(async () => {
      const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)
      const [u, r, s] = await Promise.all([
        teamClient().from('content_model_usage').select('*').gte('usage_day', since),
        teamClient().from('content_agent_run').select('id, item_id, agent, provider, model, outcome, error, tokens_in, tokens_out, cost_usd, list_cost_usd, latency_ms, created_at').order('created_at', { ascending: false }).limit(40),
        engine('status'),
      ])
      if (!alive) return
      setUsage(u.data || [])
      setRuns(r.data || [])
      setStatus(s)
    })()
    return () => { alive = false }
  }, [])
  const totals = useMemo(() => {
    const m = new Map()
    for (const row of usage || []) {
      const k = `${row.provider} · ${row.model}`
      const t = m.get(k) || { calls: 0, tokens: 0, list: 0, billed: 0 }
      t.calls += row.used; t.tokens += Number(row.tokens_in) + Number(row.tokens_out); t.list += Number(row.list_cost_usd); t.billed += Number(row.cost_usd)
      m.set(k, t)
    }
    return [...m.entries()]
  }, [usage])
  const s = data.settings
  const codeOf = useMemo(() => Object.fromEntries(data.items.map((i) => [i.id, i.code])), [data.items])

  return (
    <div className="ct-usage">
      <section className="ol-panel ol-models" aria-label="Model chains">
        <div className="ol-panel__head"><h3>Model chains</h3><span className="ol-reach">tried in order; a model with no key or no allowance left is skipped</span></div>
        {!status ? <Loading label="Asking the engine" /> : !status.ok ? <p className="lg-note lg-note--caution">{status.message}</p> : (
          <table>
            <thead><tr><th>job</th><th>model</th><th>key</th><th>today</th></tr></thead>
            <tbody>
              {status.data.models.map((m) => (
                <tr key={`${m.role}-${m.provider}-${m.model}-${m.key_secret}`} className={m.active ? '' : 'is-off'}>
                  <td>{m.role}</td>
                  <td>{m.model} <span className="ct-dim">({m.provider}{m.billed ? ', paid' : ', free tier'})</span></td>
                  <td>{m.key_set ? 'set' : m.key_note || 'not set'}</td>
                  <td>{!m.active ? 'off' : m.budget?.resting_until ? `resting until ${dateTime(m.budget.resting_until)}` : m.budget?.left > 0 ? `${num(m.budget.left)} calls left` : m.budget?.reason || 'none left'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="ct-dim">Gemini&rsquo;s free allowance is shared with outreach, and a share of each day is kept for it. The agents are only ever given the brand memory, the drafts and the sources you choose, never lead or client data.</p>
      </section>

      <section className="ol-panel ol-models" aria-label="The last 30 days">
        <div className="ol-panel__head"><h3>The last 30 days</h3><span className="ol-reach">list cost is what the calls would cost at paid prices</span></div>
        {!usage ? <Loading label="Reading usage" /> : !totals.length ? <p className="ct-dim">No model calls yet.</p> : (
          <table>
            <thead><tr><th>model</th><th>calls</th><th>tokens</th><th>list cost</th><th>billed</th></tr></thead>
            <tbody>{totals.map(([k, t]) => <tr key={k}><td>{k}</td><td>{num(t.calls)}</td><td>{num(t.tokens)}</td><td>{money(t.list)}</td><td>{money(t.billed)}</td></tr>)}</tbody>
          </table>
        )}
        {runs && runs.length > 0 && (
          <>
            <span className="ct-dim">Latest calls</span>
            <table>
              <thead><tr><th>when</th><th>piece</th><th>agent</th><th>model</th><th>outcome</th><th>seconds</th></tr></thead>
              <tbody>{runs.map((x) => <tr key={x.id}><td>{dateTime(x.created_at)}</td><td>{codeOf[x.item_id] || '—'}</td><td>{x.agent}</td><td>{x.model}</td><td>{x.outcome}{x.error ? ` (${x.error})` : ''}</td><td>{(x.latency_ms / 1000).toFixed(1)}</td></tr>)}</tbody>
            </table>
          </>
        )}
      </section>

      <section className="ol-panel" aria-label="Settings">
        <div className="ol-panel__head"><h3>Settings</h3></div>
        <div className="lg-form ct-form">
          <div className="ct-grid3">
            <label><span>Share of Gemini&rsquo;s day kept for outreach</span>
              <select className="input" value={String(s.outreach_reserve ?? 0.4)} disabled={Boolean(busy)} onChange={(e) => onSaveSetting('outreach_reserve', Number(e.target.value))}>
                {[0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8].map((v) => <option key={v} value={String(v)}>{Math.round(v * 100)}%</option>)}
              </select></label>
            <label><span>Monthly cap for paid models (US$)</span>
              <input className="input" type="number" min={0} max={500} step={1} defaultValue={Number(s.paid_monthly_cap_usd ?? 0)} disabled={Boolean(busy)}
                onBlur={(e) => { const v = Math.max(0, Math.min(500, Number(e.target.value) || 0)); if (v !== Number(s.paid_monthly_cap_usd ?? 0)) onSaveSetting('paid_monthly_cap_usd', v) }} /></label>
            <label><span>Steps per scheduled run</span>
              <select className="input" value={String(s.tick_limit ?? 2)} disabled={Boolean(busy)} onChange={(e) => onSaveSetting('tick_limit', Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((v) => <option key={v} value={String(v)}>{v}</option>)}
              </select></label>
          </div>
          <fieldset className="lg-picks ct-picks">
            <legend>Publishing days</legend>
            {DAY_NAMES.map((d, k) => {
              const days = (s.cadence?.days || [2, 3, 4]).map(Number)
              return <label key={d}><input type="checkbox" disabled={Boolean(busy)} checked={days.includes(k + 1)}
                onChange={(e) => onSaveSetting('cadence', { ...(s.cadence || {}), days: e.target.checked ? [...days, k + 1].sort() : days.filter((x) => x !== k + 1) })} /><span>{d}</span></label>
            })}
          </fieldset>
          <fieldset className="lg-picks ct-picks">
            <legend>Platforms ideas are planned for</legend>
            {NETWORK_IDS.map((p) => {
              const list = Array.isArray(s.platforms) ? s.platforms : []
              return <label key={p}><input type="checkbox" disabled={Boolean(busy)} checked={list.includes(p)}
                onChange={(e) => onSaveSetting('platforms', e.target.checked ? [...list, p] : list.filter((x) => x !== p))} /><span>{PLATFORMS[p].label}</span></label>
            })}
          </fieldset>
          <p className="ct-dim">An article also goes up on nabl.agency/insights by itself, with no account to connect; these are where its teasers go.</p>
          <p className="ct-dim">Paid models stay off while the cap is $0. A key is set as a function secret, never here; a model is added as a row in content_model.</p>
        </div>
      </section>
    </div>
  )
}

/* ============================================================ */
export default function ContentView() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('brand')
  const brandSlug = asked && BRAND_SLUG.test(asked) ? asked : DEFAULT_BRAND
  const [page, setPage] = useState('pipeline')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [said, setSaid] = useState('')
  const [filter, setFilter] = useState('review')
  const [selected, setSelected] = useState(null)
  const [section, setSection] = useState('versions')
  const [detail, setDetail] = useState(null)
  const [tick, setTick] = useState(0)
  const nav = usePickScroll(setSelected)

  const load = useCallback(async () => {
    const sb = teamClient()
    try {
      const brands = await sb.from('content_brand').select('id, slug, name, profile').order('slug')
      if (brands.error) throw brands.error
      // n.abl first, then the others by name.
      const list = [...(brands.data || [])].sort((a, b) => Number(b.slug === DEFAULT_BRAND) - Number(a.slug === DEFAULT_BRAND) || a.name.localeCompare(b.name))
      // A brand asked for that is not loaded yet shows n.abl's.
      const brand = list.find((b) => b.slug === brandSlug) ?? list.find((b) => b.slug === DEFAULT_BRAND) ?? null
      if (!brand) { setData({ brand: null, brands: [] }); setError(''); return }
      const itemsWith = (cols) => sb.from('content_item').select(cols).eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(300)
      let [pillars, items, tasks, settings] = await Promise.all([
        sb.from('content_pillar').select('id, code, name, purpose, topics, target_share, active').eq('brand_id', brand.id).order('code'),
        itemsWith(DIST_COLUMNS),
        sb.from('content_task').select('id, item_id, kind, status, attempts, run_after, error').in('status', ['queued', 'running']),
        sb.from('content_setting').select('key, value'),
      ])
      const distribution = !missingColumn(items.error)
      if (!distribution) items = await itemsWith(ITEM_COLUMNS)
      const failed = [pillars, items, tasks, settings].find((r) => r.error)
      if (failed) throw failed.error
      // Only this brand's pieces are on the page, so only their steps count.
      const mine = new Set((items.data || []).map((i) => i.id))
      setData({
        brand, brands: list, pillars: pillars.data || [], items: items.data || [], tasks: (tasks.data || []).filter((t) => mine.has(t.item_id)),
        settings: Object.fromEntries((settings.data || []).map((r) => [r.key, r.value])),
        distribution,
      })
      setError('')
      setTick((t) => t + 1)
    } catch (err) {
      setError(missingTables(err) ? 'NOT_SET_UP' : sentence(err, 'Could not read the content engine.'))
    } finally {
      setLoading(false)
    }
  }, [brandSlug])
  useEffect(() => { load() }, [load])

  /* Back from a network's sign-in: the Accounts page, saying how it went
     in the CRM's own words (connectSaid). The address is cleaned so a
     reload does not say it again. */
  useEffect(() => {
    if (!params.has('connected') && !params.has('connect_error')) return
    setPage('accounts')
    setSaid(connectSaid(params))
    setParams((was) => {
      const next = new URLSearchParams(was)
      for (const k of ['connected', 'connect_error', 'connect_platform']) next.delete(k)
      return next
    }, { replace: true })
  }, [params, setParams])

  const setBrand = useCallback((slug) => {
    setSelected(null)
    setFilter('review')
    setSaid('')
    setParams((was) => {
      const next = new URLSearchParams(was)
      if (slug === DEFAULT_BRAND) next.delete('brand')
      else next.set('brand', slug)
      return next
    }, { replace: true })
  }, [setParams])

  /* The record's own rows, read again whenever the list is. */
  useEffect(() => {
    if (!selected) { setDetail(null); return undefined }
    let alive = true
    const sb = teamClient()
    Promise.all([
      sb.from('content_item').select('*').eq('id', selected).maybeSingle(),
      sb.from('content_version').select('*').eq('item_id', selected).order('created_at', { ascending: false }),
      sb.from('content_source').select('*').eq('item_id', selected),
      sb.from('content_approval').select('*').eq('item_id', selected).order('decided_at', { ascending: false }),
      sb.from('content_audit').select('*').eq('item_id', selected).order('at', { ascending: false }).limit(60),
      sb.from('content_agent_run').select('id, agent, provider, model, outcome, error, tokens_in, tokens_out, cost_usd, list_cost_usd, latency_ms, created_at').eq('item_id', selected).order('created_at', { ascending: false }).limit(60),
    ]).then(([item, versions, sources, approvals, audit, runs]) => {
      if (!alive) return
      setDetail({ id: selected, item: item.data, versions: versions.data || [], sources: sources.data || [], approvals: approvals.data || [], audit: audit.data || [], runs: runs.data || [] })
    })
    return () => { alive = false }
  }, [selected, tick])

  const items = useMemo(() => data?.items || [], [data])
  const busyItems = useMemo(() => new Set((data?.tasks || []).map((t) => t.item_id)), [data])
  /* Follow the engine while something is being made: the list and the open
     record refresh every eight seconds, and stop when nothing is moving. */
  const moving = items.some((i) => WORKING.includes(i.state)) || busyItems.size > 0
  useEffect(() => {
    if (!moving) return undefined
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 8000)
    return () => clearInterval(t)
  }, [moving, load])

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, f.states ? items.filter((i) => f.states.includes(i.state)).length : items.length])), [items])
  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter)
    return f?.states ? items.filter((i) => f.states.includes(i.state)) : items
  }, [items, filter])
  const item = useMemo(() => items.find((i) => i.id === selected) || null, [items, selected])
  const pillarOf = useMemo(() => Object.fromEntries((data?.pillars || []).map((p) => [p.id, p])), [data])

  const run = useCallback(async (label, fn, done) => {
    setBusy(label)
    setSaid('')
    try {
      const r = await fn()
      if (r?.error) throw r.error
      setSaid(typeof done === 'function' ? done(r?.data) : done)
      await load()
      return true
    } catch (err) {
      setSaid(sentence(err, 'That did not go through.'))
      return false
    } finally {
      setBusy('')
    }
  }, [load])

  const kick = useCallback(async (id, done) => {
    const r = await engine('run', { item_id: id })
    setSaid(r.ok ? done : `${done.split('.')[0]}. ${r.message}`)
  }, [])

  const onAct = useCallback(async (what, it, extra = {}) => {
    const sb = teamClient()
    switch (what) {
      case 'develop':
        if (await run('Developing', () => sb.rpc('content_develop', { p_item: it.id }), 'Queued')) {
          await kick(it.id, 'Developing. The researcher has started, and this page follows along.')
          return true
        }
        return false
      case 'run': await kick(it.id, 'Working on it. This page follows along.'); return true
      case 'approve': return run('Approving', () => sb.rpc('content_approve', { p_item: it.id }), data?.distribution
        ? `${it.title} is approved. Schedule it to post, or post it yourself from Posting.`
        : `${it.title} is approved. Post it yourself and record the link, or schedule it.`)
      case 'changes': {
        const done = await run('Sending', () => sb.rpc('content_request_changes', { p_item: it.id, p_note: extra.note }), 'Sent to the writer')
        if (done) await kick(it.id, 'Sent to the writer. The revised versions are checked again before they come back.')
        return done
      }
      case 'reject': return run('Rejecting', () => sb.rpc('content_reject', { p_item: it.id }), `${it.title} is rejected. It no longer counts towards its pillar.`)
      case 'retry': {
        if (it.failed_step === 'scheduled') {
          return run('Trying again', () => sb.rpc('content_retry', { p_item: it.id }), 'Back on the schedule: its posts go again on the next run, within five minutes.')
        }
        const done = await run('Trying again', () => sb.rpc('content_retry', { p_item: it.id }), 'Queued again')
        if (done) await kick(it.id, 'Trying again from the step that stopped.')
        return done
      }
      case 'schedule': return run('Scheduling', () => sb.rpc('content_schedule', { p_item: it.id, p_at: extra.at }), data?.distribution
        ? `Scheduled for ${dateTime(extra.at)}. Connected platforms post by themselves then; the others wait for you under Posting.`
        : `Scheduled for ${dateTime(extra.at)}. Nothing posts automatically yet: this is your reminder.`)
      case 'unschedule': return run('Unscheduling', () => sb.rpc('content_unschedule', { p_item: it.id }), 'Taken off the schedule. It is still approved.')
      case 'published': return run('Recording', () => sb.rpc('content_mark_published', { p_item: it.id, p_url: extra.url }), 'Recorded as published.')
      case 'archive': return run('Archiving', () => sb.rpc('content_archive', { p_item: it.id }), `${it.title} is archived.`)
      case 'restore': return run('Restoring', () => sb.rpc('content_restore', { p_item: it.id }), `${it.title} is an idea again.`)
      default: return false
    }
  }, [run, kick, data])

  const onEdit = useCallback(async (v, text) => {
    const done = await run('Saving', () => teamClient().rpc('content_edit_version', { p_version: v.id, p_text: text }), 'Saved')
    if (done) await kick(v.item_id, 'Saved. Your version is being checked; it comes back to you as you wrote it.')
    return done
  }, [run, kick])

  const onSuggest = useCallback(async (ask) => {
    setBusy('Asking the strategist')
    setSaid('')
    const r = await engine('ideas', { brand: data?.brand?.slug, count: ask.count, pillar: ask.pillar || undefined, seed: ask.seed || undefined })
    setBusy('')
    if (!r.ok) { setSaid(r.message); return }
    setSaid(`${r.data.created.length} new idea${r.data.created.length === 1 ? '' : 's'} in the Ideas lane${r.data.dropped ? ` (${r.data.dropped} too close to recent pieces were dropped)` : ''}.`)
    setFilter('ideas')
    setPage('pipeline')
    await load()
  }, [load, data])

  const onAdd = useCallback(async (idea) => {
    const sb = teamClient()
    let created = null
    const ok = await run('Adding', () => sb.from('content_item').insert({
      brand_id: data.brand.id, title: idea.title.trim(), angle: idea.angle.trim() || null, audience: idea.audience.trim() || null,
      format: idea.format, platforms: idea.platforms, pillar_id: idea.pillar_id || null, objective: idea.objective || null,
      source_urls: idea.urls.map((u) => u.trim()).filter(Boolean), notes: idea.notes.trim() || null,
      ...(data.distribution && idea.style ? { style: idea.style } : {}),
    }).select('id, title').single().then((r) => { created = r.data; return r }), 'Added to the Ideas lane')
    if (ok && created && idea.develop) await onAct('develop', created)
    if (ok && created) { setPage('pipeline'); setFilter(idea.develop ? 'working' : 'ideas'); nav.pick(created.id) }
    return ok
  }, [run, data, onAct, nav])

  const onSaveFact = useCallback(async (id, row) => {
    const sb = teamClient()
    return run('Saving', () => (id ? sb.from('content_brand_fact').update(row).eq('id', id) : sb.from('content_brand_fact').insert({ ...row, brand_id: data.brand.id })), 'Saved to the brand memory')
  }, [run, data])
  const onSavePillar = useCallback((p, patch) => run('Saving', () => teamClient().from('content_pillar').update(patch).eq('id', p.id), `${p.name} saved`), [run])
  const onSaveSetting = useCallback((key, value) => run('Saving', () => teamClient().from('content_setting').update({ value }).eq('key', key), 'Saved'), [run])

  const onPlan = useCallback(async (count) => {
    setBusy('Planning the next pieces')
    setSaid('')
    const r = await engine('plan_tests', { brand: data?.brand?.slug, count })
    setBusy('')
    if (!r.ok) { setSaid(r.message); return }
    const n = r.data?.created?.length ?? 0
    setSaid(n
      ? `${n} idea${n === 1 ? '' : 's'} for the test in the Ideas lane${r.data.dropped ? ` (${r.data.dropped} too close to recent pieces were dropped)` : ''}. Nothing is made until you pick one.`
      : 'Nothing was added: the strategist\'s ideas were too close to recent pieces, or every style in the test has its posts. Try again, or change the test\'s settings.')
    await load()
  }, [load, data])
  const onToggleStyle = useCallback((id, active) => run('Saving', () => teamClient().from('content_style').update({ active }).eq('id', id),
    active ? `${STYLE_BY_ID[id]?.label ?? id} is back in the test.` : `${STYLE_BY_ID[id]?.label ?? id} is out of the test: the planner leaves it alone.`), [run])
  const onSaveNumbers = useCallback((post, numbers) => run('Saving', () => teamClient().rpc('content_record_metrics', { p_post: post.id, p_numbers: numbers }), 'Numbers saved.'), [run])
  const onPickPosted = useCallback((it) => { setPage('pipeline'); setFilter('all'); nav.pick(it.id); setSection('posting') }, [nav])

  if (loading) return <Loading label="Reading the content engine" />
  if (error === 'NOT_SET_UP') {
    return <Empty>The content engine is not switched on yet: its database migrations have not been applied to this project.</Empty>
  }
  if (error) return <Empty>{error === 'SESSION_EXPIRED' ? 'Your session expired — sign in again from the team space.' : error}</Empty>
  if (!data.brand) return <Empty>The brand memory has not been loaded yet (the content_brand migration).</Empty>

  return (
    <section className={`ol ct ws-page ${page === 'pipeline' ? '' : 'ct-long'}`} aria-label="Content">
      <div className="ct-brands" role="group" aria-label="Whose content">
        {data.brands.map((b) => (
          <button key={b.id} type="button" className={`ct-brandbtn ${b.id === data.brand.id ? 'ct-brandbtn--on' : ''}`} aria-pressed={b.id === data.brand.id} onClick={() => setBrand(b.slug)}>
            <b>{b.name}</b>
            <span>{b.profile?.camera === 'face' ? 'on camera' : b.profile?.camera === 'faceless' ? 'faceless' : 'brand'}</span>
          </button>
        ))}
        {VOICE[data.brand.profile?.camera] && <p className="ct-dim ct-brands__voice">{VOICE[data.brand.profile.camera]}</p>}
        {brandSlug !== data.brand.slug && <p className="lg-note lg-note--caution">That brand&rsquo;s memory has not been loaded yet (its content_brand migration): showing {data.brand.name}&rsquo;s.</p>}
      </div>
      <div className="ol-counts">
        {[['waiting for you', counts.review], ['being made', counts.working], ['ideas', counts.ideas], ['approved', counts.ready], ['published', counts.out]].map(([label, n]) => (
          <div className="ol-count" key={label}><b>{num(n)}</b><span>{label}</span></div>
        ))}
        <div className={`ol-count ol-count--state ${moving ? 'is-on' : ''}`}>
          <b>{moving ? 'Working' : 'Idle'}</b>
          <span>{moving ? 'the agents are on it' : 'nothing is being made'}</span>
        </div>
      </div>

      <nav className="ol-filters ct-pages" role="tablist" aria-label="Content sections">
        {PAGES.filter((p) => !p.needs || data[p.needs]).map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={page === p.id} className={`crm-view ${page === p.id ? 'crm-view--on' : ''}`} onClick={() => setPage(p.id)}>{p.label}</button>
        ))}
      </nav>

      {(busy || said) && <p className="ct-said" role="status">{busy ? `${busy}…` : said}</p>}

      {page === 'pipeline' && (
        <>
          <div className="ol-filters" role="group" aria-label="Filter by stage">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className={`crm-view ${filter === f.id ? 'crm-view--on' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}<span className="crm-view__count">{counts[f.id]}</span>
              </button>
            ))}
          </div>
          <SplitView
            picked={Boolean(item)}
            innerRef={nav.ref}
            label="Pieces"
            list={(
              <div className="ol-list">
                {shown.length === 0 && <Empty>{filter === 'review' ? 'Nothing is waiting for you.' : 'Nothing at this stage.'}</Empty>}
                {shown.map((i) => (
                  <button key={i.id} type="button" className={`crm-leadbtn ${selected === i.id ? 'crm-leadbtn--active' : ''}`} aria-current={selected === i.id ? 'true' : undefined}
                    onClick={() => { nav.pick(i.id); setSection('versions') }}>
                    <span className="ol-list__name">{i.title}</span>
                    <span className="ol-list__meta">
                      {i.code} · {FORMAT_LABEL[i.format]} · {i.platforms.length === 1 ? PLATFORMS[i.platforms[0]]?.label : `${i.platforms.length} platforms`}
                      {pillarOf[i.pillar_id] ? ` · ${pillarOf[i.pillar_id].code}` : ''}
                      {i.style ? ` · ${STYLE_BY_ID[i.style]?.label ?? i.style}` : ''}
                      {i.origin === 'agent' ? ' · suggested' : ''}
                      {i.suggested_for && !['published', 'analytics', 'scheduled'].includes(i.state) ? ` · for ${dateShort(i.suggested_for)}` : ''}
                      {i.state === 'scheduled' ? ` · ${dateTime(i.scheduled_for)}` : ''}
                    </span>
                    <span className={`ol-tag ct-tag--${i.state}`}>{STATE_LABEL[i.state]}{busyItems.has(i.id) ? ' · working' : ''}</span>
                  </button>
                ))}
              </div>
            )}
            detail={item ? (
              <ItemRecord
                item={item}
                detail={detail?.id === item.id ? detail : null}
                pillar={pillarOf[item.pillar_id]}
                queued={busyItems.has(item.id)}
                section={section}
                onSection={setSection}
                onBack={nav.back}
                busy={busy}
                onAct={onAct}
                onEdit={onEdit}
                distribution={data.distribution}
                tick={tick}
                run={run}
              />
            ) : (
              <div className="crm-hint ws-hint">
                <p>Pick a piece to read its versions, the brief behind them, what the researcher found and every step it took. Everything waiting for you has been through the automatic checks, and anything they refused is marked. Approving is always your decision.</p>
              </div>
            )}
          />
        </>
      )}

      {page === 'ideas' && <NewIdeas data={data} busy={busy} onSuggest={onSuggest} onAdd={onAdd} />}
      {page === 'tests' && data.distribution && (
        <Tests data={data} busy={busy} tick={tick} onPlan={onPlan} onSaveSetting={onSaveSetting} onToggleStyle={onToggleStyle} onSaveNumbers={onSaveNumbers} onPick={onPickPosted} />
      )}
      {page === 'accounts' && data.distribution && <Accounts data={data} tick={tick} busy={busy} run={run} onSaid={setSaid} />}
      {page === 'calendar' && <Calendar data={data} onPick={(i) => { setPage('pipeline'); setFilter('all'); nav.pick(i.id) }} />}
      {page === 'brand' && <BrandMemory data={data} busy={busy} onSaveFact={onSaveFact} onSavePillar={onSavePillar} />}
      {page === 'usage' && <Usage data={data} busy={busy} onSaveSetting={onSaveSetting} />}
    </section>
  )
}
