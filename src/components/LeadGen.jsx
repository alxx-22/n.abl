import { useCallback, useEffect, useMemo, useState } from 'react'
import { teamClient, friendlyError } from '../lib/supabase.js'
import { Loading, Empty } from './ui/index.jsx'
import ArgumentTranscript from './ArgumentTranscript.jsx'
import { SplitView, RecordBar, SectionTabs, SectionPanel, Sheet, usePickScroll } from './ui/Workspace.jsx'
/* The same SIC table and checks the edge function pulls with, so what the
   form says a code covers is exactly what will be asked for. */
import { expandSic, unknownSic, describeSic, ukUnits, sicPrefixes } from '../../supabase/functions/lead-prospector/puller.mjs'
/* And the same councils, food types, kinds and places the other two
   sources are pulled with. */
import { FSA_AUTHORITIES, FSA_TYPES, OSM_KINDS, OSM_AREAS, checkSourceQuery } from '../../supabase/functions/lead-prospector/local.mjs'

/* ============================================================
   LEAD GEN

   New businesses into the list, argued for by agents rather than
   scraped. A target reads one of three sources: a Companies House search
   by town and SIC code; the Food Standards Agency's food hygiene register
   by council and kind of food business; or OpenStreetMap by kind of
   business and place. The last two find the sole traders and partnerships
   Companies House never lists, so their legal form is unknown. For each
   business, in turn:

     research    reads the register row and the business's own site
     signals     turns those facts into signals, and research reviews them
     sales       sets the signals against the service portfolio and picks
     specialists the specialist for each picked service argues the score
                 with sales until one accepts the other's exact number

   A service has a score only when both sides named the same number. No
   agreement is "disputed", and a disputed service scores nothing.

   Every table is RLS-on and closed; this reads through prospect_dashboard
   and prospect_transcript and writes through six RPCs that re-check what
   they were sent. The work itself is done by the lead-prospector edge
   function, woken every five minutes - and doing nothing until a target
   is running. NOTHING HERE SENDS ANYTHING, and a promoted lead arrives
   do_not_contact: finding a business is not permission to write to it.
   A business from the food register or the map may be a sole trader, so
   it arrives unknown and unassessed as well, and its published number is
   never shown to an agent.
   ============================================================ */

/* The services n.abl leads with (lead gen's service_focus setting). */
const FOCUS = ['ai', 'web']
/* A business's best agreed AI or web score, or null. */
const focusScore = (c) => {
  const s = (Array.isArray(c.services) ? c.services : [])
    .filter((x) => FOCUS.includes(x.service) && Number.isFinite(x.score) && x.score > 0).map((x) => x.score)
  return s.length ? Math.max(...s) : null
}

const STATUSES = [
  { id: '', label: 'All' },
  { id: 'focus', label: 'AI & web' },
  { id: 'scored', label: 'Scored' },
  { id: 'disputed', label: 'Disputed' },
  { id: 'working', label: 'Working' },
  { id: 'queued', label: 'Queued' },
  { id: 'no_fit', label: 'No fit' },
  { id: 'researching', label: 'Researching' },
  { id: 'no_site', label: 'No website' },
  { id: 'refused', label: 'Refused' },
  { id: 'failed', label: 'Failed' },
  { id: 'promoted', label: 'Promoted' },
]

const STAGE_LABEL = {
  research: 'research',
  signals: 'signals and review',
  sales: 'sales picking services',
  specialists: 'sales and specialists agreeing a score',
  lookup: 'the research loop, looking for their website',
  done: 'done',
}

const num = (n) => (n == null ? '—' : Number(n).toLocaleString('en-GB'))
const nice = (s) => String(s || '').replace(/_/g, ' ')
const list = (s) => String(s || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean)
const when = (t) => (t ? new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—')

/* Why companies were turned away at the pull, from the last tick's detail. */
const pullWhy = (run) => {
  const p = ((Array.isArray(run?.detail) ? run.detail : []).find((d) => d && d.pull) || {}).pull
  const why = p && p.refused_why ? Object.entries(p.refused_why) : []
  return why.length ? why.map(([k, n]) => `${n} ${k}`).join('; ') : ''
}

/* Where a target looks. */
const SOURCES = [
  { id: 'companies_house', label: 'Companies House', lead: 'Limited companies and LLPs on the register, by SIC code: across the whole UK, or in the towns you name.' },
  { id: 'fsa', label: 'Food hygiene register', lead: 'Cafés, takeaways, pubs and caterers the councils inspect — sole traders and partnerships included. Food Standards Agency data, Open Government Licence.' },
  { id: 'osm', label: 'OpenStreetMap', lead: 'Salons, garages, gyms and other high-street businesses people have mapped — sole traders included. © OpenStreetMap contributors, ODbL.' },
]
const SOURCE_SHORT = { fsa: 'food register', osm: 'OpenStreetMap' }

const blankDraft = (t) => {
  const q = (t && t.source_query) || {}
  return {
    id: t ? t.id : null,
    name: t ? t.name : '',
    source: (t && t.source) || 'companies_house',
    towns: t && (!t.source || t.source === 'companies_house') ? (t.towns || []).join(', ') : '',
    sic: t ? (t.sic_codes || []).join(', ') : '',
    exclude: t ? (t.exclude_sic || []).join(', ') : '',
    from: (t && t.incorporated_from) || '',
    to: (t && t.incorporated_to) || '',
    authorities: Array.isArray(q.authorities) ? q.authorities.map(Number) : [],
    types: Array.isArray(q.business_types) ? q.business_types.map(Number) : [],
    kinds: Array.isArray(q.kinds) ? q.kinds : [],
    areas: Array.isArray(q.areas) ? q.areas : [],
  }
}

/* What a draft asks the source it reads for. */
const sourceQuery = (d) => (d.source === 'fsa'
  ? { authorities: d.authorities, business_types: d.types }
  : d.source === 'osm' ? { kinds: d.kinds, areas: d.areas } : null)

/* The same tests prospect_save_target makes, so a bad draft says so
   before the round trip. The database stays the authority. */
function problemWith(d) {
  if (!d.name.trim()) return 'Give the target a name'
  if (d.source !== 'companies_house') {
    const c = checkSourceQuery(d.source, sourceQuery(d))
    return c.ok ? '' : c.why[0].toUpperCase() + c.why.slice(1)
  }
  const towns = list(d.towns)
  if (towns.some((t) => /[0-9]/.test(t))) return 'A town, not a postcode'
  if (list(d.sic).some((s) => !/^[0-9]{2,5}$/.test(s))) return 'SIC codes are two to five digits'
  if (!towns.length && !list(d.sic).length) return 'Add SIC codes to search the whole UK, or name towns'
  const unknown = unknownSic(list(d.sic))
  if (unknown.length) return `SIC 2007 has no ${unknown.join(', ')}`
  if (list(d.exclude).some((s) => !/^[0-9]{2,5}$/.test(s))) return 'SIC codes to leave out are two to five digits'
  if (d.from && d.to && d.from > d.to) return 'Incorporated from is after incorporated to'
  return ''
}

/* What the SIC box will actually ask Companies House for, in words. */
function SicCovers({ value }) {
  const codes = list(value)
  if (!codes.length) return <span className="lg-covers">Any industry — the register search is then by town alone.</span>
  if (unknownSic(codes).length) return null
  const all = expandSic(codes)
  const shown = all.slice(0, 6).map((c) => describeSic(c))
  return (
    <span className="lg-covers">
      Covers {all.length} code{all.length === 1 ? '' : 's'}: {shown.join('; ')}{all.length > shown.length ? `; and ${all.length - shown.length} more` : ''}
    </span>
  )
}

/* How many searches a UK-wide target makes: one per SIC code per month
   of incorporation (puller.mjs ukUnits, the order the pull reads them). */
function UkCovers({ draft }) {
  if (list(draft.towns).length) return null
  const codes = list(draft.sic)
  if (!codes.length || unknownSic(codes).length) return null
  const units = ukUnits(codes, { from: draft.from || null, to: draft.to || null })
  if (!units.length) return null
  const n = new Set(units.map((u) => u.split(':')[0])).size
  const months = units.length / n
  const years = Math.round(months / 12)
  return (
    <span className="lg-covers">
      UK-wide: {n} code{n === 1 ? '' : 's'} × {months} months
      {years > 1 ? ` (about ${years} years)` : ''} = {num(units.length)} searches, newest month first.
    </span>
  )
}

/* A set of boxes to tick, for the food register and the map. */
function Picks({ legend, options, value, onChange }) {
  const on = new Set(value)
  return (
    <fieldset className="lg-picks">
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.id}>
          <input type="checkbox" checked={on.has(o.id)}
            onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((v) => v !== o.id))} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  )
}

const FSA_COUNCILS = FSA_AUTHORITIES.map((a) => ({ id: a.id, label: `${a.name} (${a.town})` }))
const FSA_KINDS = FSA_TYPES.map((t) => ({ id: t.id, label: t.label }))
const MAP_KINDS = Object.entries(OSM_KINDS).map(([id, k]) => ({ id, label: k.label }))
const MAP_AREAS = Object.keys(OSM_AREAS).map((id) => ({ id, label: id }))

/* Where a business from the food register or the map is listed, as a
   link a person can check. */
function listingLink(c) {
  const d = c.source_detail || {}
  if (c.source === 'fsa' && d.id) return { href: `https://ratings.food.gov.uk/business/${encodeURIComponent(d.id)}`, label: 'Food hygiene rating' }
  const m = c.source === 'osm' && /^osm:(node|way|relation)\/(\d+)$/.exec(c.source_ref || '')
  if (m) return { href: `https://www.openstreetmap.org/${m[1]}/${m[2]}`, label: 'OpenStreetMap' }
  return null
}

/* The guessed domains worth a person's look: they exist, and either
   turned our reader away or were live but never named the business -
   which is also what a site with its name only in an image looks like. */
const likelySites = (outcome) => [...String(outcome || '').matchAll(
  /([a-z0-9-]+(?:\.[a-z0-9-]+)+): (exists but turned us away|does not mention them|unreachable \((?:40[13]|timeout)\))/g,
)].map((m) => ({ host: m[1], why: m[2] }))

/* A person who knows the business's site gives it; the agents then read
   it. The check that it is a web address is the database's. */
function WebsiteForm({ cand, busy, onSetWebsite, lead }) {
  const [url, setUrl] = useState('')
  return (
    <form
      className="lg-site"
      onSubmit={(e) => { e.preventDefault(); if (url.trim()) onSetWebsite(cand, url.trim()) }}
    >
      <label>
        <span>{lead}</span>
        <input className="input" type="url" inputMode="url" placeholder="example.co.uk" value={url}
          onChange={(e) => setUrl(e.target.value)} />
      </label>
      <button type="submit" className="btn btn--sm" disabled={Boolean(busy) || !url.trim()}>Read this site</button>
    </form>
  )
}

/* The argument, word for word, fetched when its section is opened. */
function Transcript({ id }) {
  const [moves, setMoves] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    let alive = true
    teamClient().rpc('prospect_transcript', { p_id: id })
      .then(({ data, error }) => {
        if (!alive) return
        if (error) throw error
        setMoves(Array.isArray(data) ? data : [])
      })
      .catch((e) => { if (alive) setErr(friendlyError(e, 'Could not read the argument.')) })
    return () => { alive = false }
  }, [id])

  if (err) return <p className="crm-warn">{err}</p>
  if (!moves) return <Loading label="Reading the argument" />
  return <ArgumentTranscript moves={moves} empty="Nobody has said anything about this business yet." />
}

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'fit', label: 'Service fit' },
  { id: 'outreach', label: 'Outreach' },
  { id: 'argument', label: 'Argument log' },
]

function Services({ rows, labels }) {
  if (!Array.isArray(rows) || rows.length === 0) return null
  return (
    <div className="lg-services">
      <u>Services, and whether sales and the specialist agreed</u>
      {rows.map((s) => (
        <div className={`lg-service lg-service--${s.status}`} key={s.service}>
          <div className="lg-service__head">
            <b>{labels[s.service] || nice(s.service)}</b>
            <span>
              {s.status === 'agreed'
                ? <>agreed at <strong>{num(s.score)}</strong></>
                : <>disputed · sales {num(s.sales_last)}, specialist {num(s.specialist_last)} · no score</>}
              {' '}· {num(s.turns)} turns
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

/* One business, in sections, with the three decisions a person makes
   about it kept in the bar so they are reachable from every section. */
function CandidateRecord({ cand, labels, section, onSection, onBack, busy, onPromote, onDismiss, onRetry, onSetWebsite }) {
  const [fixSite, setFixSite] = useState(false)
  const cautions = Array.isArray(cand.cautions) ? cand.cautions : []
  const services = Array.isArray(cand.services) ? cand.services : []
  const asks = services.filter((s) => s.confirm_question || s.walk_away_if)
  const listed = Boolean(cand.source) && cand.source !== 'companies_house'
  const link = listed ? listingLink(cand) : null
  const tabs = SECTIONS.map((t) => ({
    ...t,
    count: t.id === 'argument' ? cand.moves : t.id === 'fit' ? services.length : null,
  }))

  const actions = (
    <>
      {['scored', 'disputed', 'no_fit'].includes(cand.status) && (
        <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy)} onClick={() => onPromote(cand)}>
          Promote
        </button>
      )}
      {cand.status !== 'promoted' && (
        <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onDismiss(cand)}>
          Dismiss
        </button>
      )}
      {['failed', 'no_fit', 'disputed', 'scored', 'refused', 'no_site'].includes(cand.status) && (
        <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onRetry(cand)}>
          Argue again
        </button>
      )}
    </>
  )

  return (
    <>
      <RecordBar
        title={cand.company}
        sub={<>{cand.town || 'location unknown'}{cand.score != null ? ` · ${cand.score}` : ''}
          {' '}· <span className={`ol-tag lg-tag--${cand.status}`}>{nice(cand.status)}</span></>}
        backLabel="All businesses"
        onBack={onBack}
        actions={actions}
        tabs={<SectionTabs tabs={tabs} active={section} onChange={onSection} label="Business sections" idPrefix="lg" />}
      />
      <SectionPanel idPrefix="lg" active={section}>
        {section === 'overview' && (
          <>
            <p className="ol-detail__sub">
              {cand.activity || 'activity unknown'}
              {cand.number && (
                <> · <a className="crm-link" target="_blank" rel="noreferrer noopener"
                  href={`https://find-and-update.company-information.service.gov.uk/company/${encodeURIComponent(cand.number)}`}>
                  Companies House {cand.number}</a></>
              )}
              {listed && link && (
                <> · <a className="crm-link" target="_blank" rel="noreferrer noopener" href={link.href}>{link.label}</a></>
              )}
            </p>
            <dl className="crm-kv">
              <div><dt>Score</dt><dd>{cand.score != null ? num(cand.score) : (cand.status === 'disputed' ? 'none — disputed' : '—')}</dd></div>
              <div><dt>Status</dt><dd>{nice(cand.status)}{cand.status === 'working' || cand.status === 'queued' ? ` · ${STAGE_LABEL[cand.stage] || cand.stage}` : ''}</dd></div>
              {listed ? (
                <>
                  <div><dt>Found on</dt><dd>{cand.source === 'osm' ? 'OpenStreetMap — © OpenStreetMap contributors' : 'the Food Standards Agency\u2019s food hygiene register'}</dd></div>
                  <div><dt>Legal form</dt><dd>unknown — not on Companies House, so possibly a sole trader or partnership</dd></div>
                </>
              ) : (
                <div><dt>Incorporated</dt><dd>{cand.incorporated_on || '—'}{cand.company_type ? ` · ${nice(cand.company_type)}` : ''}</dd></div>
              )}
              <div>
                <dt>Website</dt>
                <dd>
                  {cand.website
                    ? <><a className="crm-link" href={cand.website} target="_blank" rel="noreferrer noopener">{cand.website.replace(/^https?:\/\//, '')}</a>
                      {Array.isArray(cand.website_confirmed_by) && cand.website_confirmed_by.length > 0 && ` · confirmed by ${cand.website_confirmed_by.join(' + ')}`}</>
                    : nice(cand.website_outcome) || '—'}
                </dd>
              </div>
              <div>
                <dt>Phone number</dt>
                <dd>
                  {cand.has_phone
                    ? `on record, from ${cand.phone_source || 'its listing'} — never shown to the agents, and not to be called until screened against the TPS and CTPS`
                    : 'none found yet'}
                </dd>
              </div>
            </dl>
            {cand.note && <p className={`lg-note lg-note--${cand.status}`}>{cand.note}</p>}
            {cautions.length > 0 && (
              <p className="lg-note lg-note--caution">
                <em>The register flags:</em> {cautions.join('; ')}. No service could score above the caution ceiling.
              </p>
            )}
            {cand.status === 'researching' && (
              <p className="lg-note">
                No website found by guessing, so it is with the research loop: {listed ? 'its listing, ' : 'the register\u2019s history, sister companies, '}and
                the Internet Archive for sites that turn automated readers away. It runs on its
                own key, GEMINI_RESEARCH_API_KEY, and waits here until that is set.
                {cand.lookup_attempts > 0 && ` Tried ${cand.lookup_attempts} time${cand.lookup_attempts === 1 ? '' : 's'} so far.`}
              </p>
            )}
            {(cand.status === 'no_site' || cand.status === 'researching') && likelySites(cand.website_outcome).length > 0 && (
              <div className="lg-likely">
                <u>Might be theirs — look, and if it is, one tap sends it to the agents</u>
                {likelySites(cand.website_outcome).map((l) => (
                  <div className="lg-likely__row" key={l.host}>
                    <a className="crm-link" href={`https://${l.host}`} target="_blank" rel="noreferrer noopener">{l.host}</a>
                    <span>{l.why}</span>
                    <button type="button" className="btn btn--sm" disabled={Boolean(busy)} onClick={() => onSetWebsite(cand, l.host)}>
                      It&rsquo;s theirs
                    </button>
                  </div>
                ))}
              </div>
            )}
            {(cand.status === 'no_site' || cand.status === 'researching') && (
              <WebsiteForm cand={cand} busy={busy} onSetWebsite={onSetWebsite}
                lead="Know their website? Give it and the agents will read it" />
            )}
            {!['no_site', 'researching', 'promoted', 'refused'].includes(cand.status) && (
              fixSite
                ? <WebsiteForm cand={cand} busy={busy} onSetWebsite={onSetWebsite} lead="The right website — the argument starts again from it" />
                : <button type="button" className="lg-textbtn" onClick={() => setFixSite(true)}>Wrong website, or none found? Give the right one</button>
            )}
            {cand.error && (
              <p className="crm-warn">
                {cand.status === 'failed' ? `Failed after ${cand.attempts} attempts. ` : ''}{cand.error}
              </p>
            )}
          </>
        )}

        {section === 'fit' && (services.length
          ? <Services rows={services} labels={labels} />
          : <p className="at-empty">{cand.status === 'queued' || cand.status === 'working'
            ? `Not there yet — ${STAGE_LABEL[cand.stage] || cand.stage}.`
            : 'Sales found no service to put to a specialist.'}</p>)}

        {section === 'outreach' && (
          <>
            {cand.status === 'promoted'
              ? <p className="ol-summary">In Leads, marked do not contact. Writing to them is a decision made there, by a person.</p>
              : <p className="ol-summary">Not a lead yet. Promoting it adds it to Leads marked do not contact — finding a business is not permission to write to it.</p>}
            {listed && (
              <p className="lg-note">
                Its legal form is unknown, so it arrives in Leads as a possible sole trader: no marketing email
                without their consent, and no sales call until its number has been screened against the
                Telephone Preference Service.
              </p>
            )}
            {asks.length === 0 && <p className="at-empty">No call questions yet — they come from the specialists.</p>}
            {asks.length > 0 && (
              <div className="lg-services">
                <u>Before anyone writes: what to ask, and when to walk away</u>
                {asks.map((s) => (
                  <div className={`lg-service lg-service--${s.status}`} key={s.service}>
                    <div className="lg-service__head"><b>{labels[s.service] || nice(s.service)}</b></div>
                    {s.confirm_question && <p><em>the question that settles it:</em> {s.confirm_question}</p>}
                    {s.walk_away_if && <p><em>walk away if:</em> {s.walk_away_if}</p>}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'argument' && <Transcript key={cand.id} id={cand.id} />}
      </SectionPanel>
    </>
  )
}

export default function LeadGen() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState(null)
  const [runOpen, setRunOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [said, setSaid] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState(null)
  const [section, setSection] = useState('overview')
  const nav = usePickScroll(setSelected)
  const closeRun = useCallback(() => setRunOpen(false), [])

  const load = useCallback(async () => {
    try {
      const { data: doc, error: err } = await teamClient().rpc('prospect_dashboard')
      if (err) throw err
      setData(doc || {})
      setError('')
    } catch (err) {
      setError(friendlyError(err, 'Could not read lead gen.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const targets = useMemo(() => (data && Array.isArray(data.targets) ? data.targets : []), [data])
  const candidates = useMemo(() => (data && Array.isArray(data.candidates) ? data.candidates : []), [data])
  const live = useMemo(() => targets.find((t) => t.running) || null, [targets])
  const labels = useMemo(() => Object.fromEntries(
    ((data && data.services) || []).map((s) => [s.key, s.label]),
  ), [data])

  useEffect(() => {
    if (!data || draft) return
    setDraft(blankDraft(live || targets[0] || null))
  }, [data, draft, live, targets])

  const shown = useMemo(() => {
    if (statusFilter === 'focus') {
      return candidates.filter((c) => focusScore(c) !== null).sort((a, b) => focusScore(b) - focusScore(a))
    }
    return statusFilter ? candidates.filter((c) => c.status === statusFilter) : candidates
  }, [candidates, statusFilter])
  const focusCount = useMemo(() => candidates.filter((c) => focusScore(c) !== null).length, [candidates])
  const cand = useMemo(() => candidates.find((c) => c.id === selected) || null, [candidates, selected])

  /* Every write is an RPC; this reports what the database answered. */
  const call = useCallback(async (label, fn, whenDone, keepDraft = true) => {
    setBusy(label)
    setSaid('')
    try {
      const { data: r, error: err } = await fn()
      if (err) throw err
      setSaid(whenDone(r))
      if (!keepDraft) setDraft(null)
      await load()
    } catch (err) {
      setSaid(friendlyError(err, 'That did not go through.'))
    } finally {
      setBusy('')
    }
  }, [load])

  const problem = draft ? problemWith(draft) : ''
  const running = Boolean(live && draft && live.id === draft.id)

  const ch = draft ? draft.source === 'companies_house' : true
  const save = () => call('Saving', () => teamClient().rpc('prospect_save_target', {
    p_id: draft.id,
    p_name: draft.name.trim(),
    p_towns: ch ? list(draft.towns) : [],
    p_sic_codes: ch ? list(draft.sic) : [],
    p_exclude_sic: ch ? sicPrefixes(list(draft.exclude)) : [],
    p_incorporated_from: (ch && draft.from) || null,
    p_incorporated_to: (ch && draft.to) || null,
    p_source: draft.source,
    p_source_query: sourceQuery(draft),
  }), (id) => {
    setDraft((d) => ({ ...d, id: id || d.id }))
    return running ? 'Saved — the next tick uses it' : 'Saved — press Run to start it'
  })

  const start = () => call('Starting', () => teamClient().rpc('prospect_start', { p_id: draft.id }),
    () => 'Running — the first tick is within five minutes')
  const stop = () => call('Stopping', () => teamClient().rpc('prospect_stop', {}), () => 'Stopped')

  const promote = (c) => call('Promoting', () => teamClient().rpc('prospect_promote', { p_id: c.id }),
    () => `${c.company} is in Leads, marked do not contact`)
  const dismiss = (c) => call('Dismissing', () => teamClient().rpc('prospect_dismiss', { p_id: c.id }),
    () => `${c.company} dismissed`)
  const retry = (c) => call('Queuing', () => teamClient().rpc('prospect_retry', { p_id: c.id }),
    () => `${c.company} goes back to research; its old argument is gone`)
  const setWebsite = (c, url) => call('Saving the site', () => teamClient().rpc('prospect_set_website', { p_id: c.id, p_url: url }),
    () => `${c.company} goes back to research with that site; the next tick reads it`)

  if (loading) return <Loading label="Reading lead gen" />
  if (error) {
    return (
      <Empty>
        {error === 'SESSION_EXPIRED' ? 'Your session expired — sign in again from the team space.' : error}
      </Empty>
    )
  }

  const counts = (data && data.counts) || {}
  const lastRun = data && data.last_run
  const lastLookup = data && data.last_lookup
  const models = (data && Array.isArray(data.models)) ? data.models : []
  const chains = (data && data.chains) || {}

  return (
    <section className="ol lg ws-page" aria-label="Lead generation">
      <div className="ol-counts">
        {[
          ['queued', counts.queued], ['working', counts.working], ['scored', counts.scored],
          ['disputed', counts.disputed], ['researching', counts.researching], ['promoted', counts.promoted],
        ].map(([label, n]) => (
          <div className="ol-count" key={label}><b>{num(n || 0)}</b><span>{label}</span></div>
        ))}
        <div className={`ol-count ol-count--state ${live ? 'is-on' : ''}`}>
          <b>{live ? 'Running' : 'Stopped'}</b>
          <span>{live ? live.name : 'nothing runs until you press Run'}</span>
        </div>
        <button
          type="button"
          className="btn btn--ghost btn--sm ol-counts__btn"
          aria-haspopup="dialog"
          onClick={() => setRunOpen(true)}
        >
          Run settings
        </button>
      </div>

      {(lastRun && lastRun.error) || said ? (
        <p className={`lg-lastrun ${lastRun && lastRun.error && !said ? 'is-bad' : ''}`} role="status">
          {said || <><em>last tick went wrong:</em> {lastRun.error}</>}
        </p>
      ) : null}

      <Sheet open={runOpen && Boolean(draft)} title="Who to look for" onClose={closeRun}>
        {draft && (
          <>
            {targets.length > 1 && (
              <select
                className="input lg-pick"
                aria-label="Saved targets"
                value={draft.id || ''}
                onChange={(e) => setDraft(blankDraft(targets.find((t) => t.id === e.target.value) || null))}
              >
                <option value="">New target</option>
                {targets.map((t) => <option key={t.id} value={t.id}>{t.name}{t.running ? ' (running)' : ''}</option>)}
              </select>
            )}
            {draft.id && (targets.find((t) => t.id === draft.id) || {}).note && (
              <p className="lg-covers">{targets.find((t) => t.id === draft.id).note}</p>
            )}

            <div className="lg-sources" role="group" aria-label="Where to look">
              {SOURCES.map((src) => (
                <button key={src.id} type="button"
                  className={`crm-view ${draft.source === src.id ? 'crm-view--on' : ''}`}
                  aria-pressed={draft.source === src.id}
                  onClick={() => setDraft({ ...draft, source: src.id })}>
                  {src.label}
                </button>
              ))}
            </div>
            <p className="lg-covers">{(SOURCES.find((x) => x.id === draft.source) || SOURCES[0]).lead}</p>

            <div className="lg-form">
              <label>
                <span>Name</span>
                <input className="input" type="text" value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </label>
              {draft.source === 'fsa' && (
                <>
                  <Picks legend="Councils" options={FSA_COUNCILS} value={draft.authorities}
                    onChange={(v) => setDraft({ ...draft, authorities: v })} />
                  <Picks legend="Kinds of food business" options={FSA_KINDS} value={draft.types}
                    onChange={(v) => setDraft({ ...draft, types: v })} />
                </>
              )}
              {draft.source === 'osm' && (
                <>
                  <Picks legend="Kinds of business" options={MAP_KINDS} value={draft.kinds}
                    onChange={(v) => setDraft({ ...draft, kinds: v })} />
                  <Picks legend="Places" options={MAP_AREAS} value={draft.areas}
                    onChange={(v) => setDraft({ ...draft, areas: v })} />
                </>
              )}
              {ch && (<>
              <label>
                <span>Towns or cities, comma separated — optional</span>
                <input className="input" type="text" value={draft.towns} placeholder="Leave empty for the whole UK"
                  onChange={(e) => setDraft({ ...draft, towns: e.target.value })} />
                {!list(draft.towns).length && (
                  <span className="lg-covers">Leave empty to search the whole UK, one SIC code and month of incorporation at a time.</span>
                )}
              </label>
              <label>
                <span>SIC codes or prefixes, comma separated — blank for any</span>
                <input className="input" type="text" inputMode="numeric" value={draft.sic} placeholder="432, 43991"
                  onChange={(e) => setDraft({ ...draft, sic: e.target.value })} />
                <SicCovers value={draft.sic} />
                <UkCovers draft={draft} />
              </label>
              <label>
                <span>Leave out SIC codes, comma separated — optional</span>
                <input className="input" type="text" inputMode="numeric" value={draft.exclude} placeholder="62011, 63120"
                  onChange={(e) => setDraft({ ...draft, exclude: e.target.value })} />
                <span className="lg-covers">A company with any of these codes, or codes starting with them, is never pulled.</span>
              </label>
              <div className="lg-form__dates">
                <label>
                  <span>Incorporated from</span>
                  <input className="input" type="date" value={draft.from}
                    onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
                </label>
                <label>
                  <span>to</span>
                  <input className="input" type="date" value={draft.to}
                    onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
                </label>
              </div>
              </>)}
            </div>

            <div className="ol-actions ws-sheet__actions">
              <button type="button" className="btn btn--sm" disabled={Boolean(busy) || Boolean(problem)} onClick={save}>
                Save target
              </button>
              {running ? (
                <button type="button" className="btn btn--sm ol-stop" disabled={Boolean(busy)} onClick={stop}>Stop</button>
              ) : (
                <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy) || !draft.id} onClick={start}>
                  Run
                </button>
              )}
              <span className="ol-said" role="status">
                {busy ? `${busy}…` : (said || problem || (!draft.id ? 'Save the target before starting it' : ''))}
              </span>
            </div>

            {lastRun && (
              <p className={`lg-lastrun ${lastRun.error ? 'is-bad' : ''}`}>
                Last tick {when(lastRun.finished_at || lastRun.started_at)} · pulled {num(lastRun.pulled)} ·{' '}
                {num(lastRun.stages)} stages · {num(lastRun.finished)} finished
                {lastRun.error && <><br /><em>went wrong:</em> {lastRun.error}</>}
                {pullWhy(lastRun) && <><br /><em>refused at the register:</em> {pullWhy(lastRun)}</>}
              </p>
            )}

            {(counts.researching > 0 || lastLookup) && (
              <p className={`lg-lastrun ${lastLookup && lastLookup.error ? 'is-bad' : ''}`}>
                Research loop: {num(counts.researching || 0)} waiting
                {lastLookup
                  ? <> · last worked {when(lastLookup.finished_at || lastLookup.started_at)}, {num(lastLookup.finished)} finished</>
                  : <> · it starts once GEMINI_RESEARCH_API_KEY is set in Supabase → Edge Functions → Secrets</>}
              </p>
            )}

            {(models.length > 0 || Object.keys(chains).length > 0) && (
              <div className="ol-models">
                <u>Discovery and research projects — today, Pacific. Their own keys, never the writer&rsquo;s.</u>
                {Object.keys(chains).length > 0 && (
                  <dl className="lg-chains">
                    {Object.entries(chains).map(([role, chain]) => (
                      <div key={role}><dt>{nice(role.replace(/^prospect_/, ''))}</dt><dd>{(chain || []).join(' → ')}</dd></div>
                    ))}
                  </dl>
                )}
                {models.length > 0 && (
                  <table>
                    <thead><tr><th>model</th><th>calls</th><th>ceiling</th></tr></thead>
                    <tbody>
                      {models.map((m) => (
                        <tr key={`${m.project}-${m.model}`}>
                          <td>{m.project === 'research' ? `${m.model} (research)` : m.model}</td>
                          <td>{num(m.used)}</td>
                          <td>{m.exhausted ? (m.observed_rpd == null ? 'yes' : num(m.observed_rpd)) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </>
        )}
      </Sheet>

      <div className="ol-filters" role="group" aria-label="Filter by status">
        {STATUSES.map((st) => (
          <button
            key={st.id || 'all'}
            type="button"
            className={`crm-view ${statusFilter === st.id ? 'crm-view--on' : ''}`}
            aria-pressed={statusFilter === st.id}
            onClick={() => setStatusFilter(st.id)}
          >
            {st.label}
            <span className="crm-view__count">
              {st.id === 'focus' ? focusCount : st.id ? (counts[st.id] || 0) : candidates.length}
            </span>
          </button>
        ))}
      </div>

      <SplitView
        picked={Boolean(cand)}
        innerRef={nav.ref}
        label="Businesses"
        list={(
          <div className="ol-list">
            {shown.length === 0 && <Empty>Nothing in this state.</Empty>}
            {shown.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`crm-leadbtn ${selected === c.id ? 'crm-leadbtn--active' : ''}`}
                aria-current={selected === c.id ? 'true' : undefined}
                onClick={() => nav.pick(c.id)}
              >
                <span className="ol-list__name">{c.company}</span>
                <span className="ol-list__meta">
                  {c.town || '—'} · {c.activity || 'activity unknown'}{c.score != null ? ` · ${c.score}` : ''}
                  {SOURCE_SHORT[c.source] ? ` · ${SOURCE_SHORT[c.source]}` : ''}
                </span>
                <span className={`ol-tag lg-tag--${c.status}`}>{nice(c.status)}</span>
              </button>
            ))}
          </div>
        )}
        detail={cand ? (
          <CandidateRecord
            cand={cand}
            labels={labels}
            section={section}
            onSection={setSection}
            onBack={nav.back}
            busy={busy}
            onPromote={promote}
            onDismiss={dismiss}
            onRetry={retry}
            onSetWebsite={setWebsite}
          />
        ) : (
          <div className="crm-hint ws-hint">
            <p>
              Pick a business to see what the agents found, which services sales picked, whether
              each specialist agreed a score, and every word they said to each other — each a tab away.
            </p>
          </div>
        )}
      />
    </section>
  )
}
