import { useEffect, useMemo, useState } from 'react'
import { Badge, Empty, Loading } from '../ui/index.jsx'
import { ago, lastTouched } from '../../lib/crmTime.js'

/* ============================================================
   LEADS — every lead in one table, the way a CRM's index page is.

   Saved views along the top (the built-in ones, and any the team saves
   from a set of filters), filters under them, then a table that sorts by
   any column. Ticking rows offers what can sensibly be done to many at
   once: give them an owner, or move them to a stage.

   Two stages are left out of the bulk move on purpose. Proposal Sent and
   Won each open their own handover (a portal account, a welcome pack),
   which is a decision about one client at a time.

   On a phone the table becomes a list of cards: the same rows, the same
   order, nothing to scroll sideways.
   ============================================================ */

const PREFS_KEY = 'nabl.crm-leads-table.v1'
const VIEWS_KEY = 'nabl.crm-saved-views.v1'
const PAGE = 50

const BUILT_IN = [
  { id: 'all', label: 'All leads', fn: () => true },
  { id: 'mine', label: 'My leads', fn: (l, me) => l.owner === me },
  { id: 'waiting', label: 'Waiting on you', fn: (l) => ['Replied', 'Follow Up Required'].includes(l.status) },
  { id: 'out', label: 'Out with n.abl', fn: (l) => ['Demo Sent', 'Meeting Scheduled', 'Proposal Sent'].includes(l.status) },
  { id: 'new', label: 'Not contacted yet', fn: (l) => ['New Lead', 'Researching', 'Ready To Contact'].includes(l.status) },
  { id: 'closed', label: 'Won and lost', fn: (l) => l.status === 'Won' || l.status === 'Lost' },
]
const NOT_IN_BULK = ['Proposal Sent', 'Won']

/** The route a lead can be reached by, best first. */
export function routeOf(lead) {
  const cs = lead.contacts || []
  if (cs.some((c) => c.email)) return 'Email'
  if (cs.some((c) => c.phone && !/^https?:|\./.test(c.phone))) return 'Phone'
  if (cs.some((c) => c.phone)) return 'Web form'
  if (lead.location) return 'Post'
  return 'None yet'
}
const ROUTE_RANK = { Email: 0, Phone: 1, 'Web form': 2, Post: 3, 'None yet': 4 }

const read = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback } catch { return fallback }
}
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* private mode */ } }

/** Put the table back on All leads, keeping its sort. Called before the
    page lands on the table with a filter of its own (a count on Home or
    Reports, a search), so the count shows every lead it counted, not just
    those in whichever saved view was open last. */
export function resetLeadsView() {
  write(PREFS_KEY, { ...read(PREFS_KEY, {}), view: 'all' })
}

const domain = (url) => String(url || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '')

export default function LeadsIndex({
  leads, rows, loading, stages, owners, me,
  search, setSearch, statusFilter, setStatusFilter, ownerFilter, setOwnerFilter, minScore, setMinScore,
  focus, clearFocus, onOpen, onBulk,
}) {
  const prefs = useMemo(() => read(PREFS_KEY, {}), [])
  const [view, setView] = useState(prefs.view || 'all')
  const [sort, setSort] = useState(prefs.sort || 'score')
  const [dir, setDir] = useState(prefs.dir || 'desc')
  const [custom, setCustom] = useState(() => read(VIEWS_KEY, []))
  const [naming, setNaming] = useState(null)
  const [picked, setPicked] = useState(() => new Set())
  const [shown, setShown] = useState(PAGE)
  const [bulkOwner, setBulkOwner] = useState('')
  const [bulkStage, setBulkStage] = useState('')

  useEffect(() => { write(PREFS_KEY, { view, sort, dir }) }, [view, sort, dir])
  useEffect(() => { write(VIEWS_KEY, custom) }, [custom])
  useEffect(() => { setShown(PAGE) }, [view, search, statusFilter, ownerFilter, minScore, focus])

  const builtIn = BUILT_IN.find((v) => v.id === view)
  const inView = useMemo(() => {
    const fn = builtIn ? builtIn.fn : () => true
    return rows.filter((l) => fn(l, me))
  }, [rows, builtIn, me])

  const sorted = useMemo(() => {
    const rank = (s) => stages.indexOf(s)
    const key = {
      company: (l) => String(l.company || '').toLowerCase(),
      status: (l) => rank(l.status),
      score: (l) => Number(l.score) || 0,
      owner: (l) => String(l.owner || '').toLowerCase(),
      route: (l) => ROUTE_RANK[routeOf(l)],
      location: (l) => String(l.location || '').toLowerCase(),
      industry: (l) => String(l.industry || '').toLowerCase(),
      touched: (l) => Date.parse(lastTouched(l)) || 0,
      created: (l) => Date.parse(l.createdAt || '') || 0,
    }[sort] || ((l) => Number(l.score) || 0)
    const out = [...inView].sort((a, b) => {
      const x = key(a), y = key(b)
      if (x < y) return dir === 'asc' ? -1 : 1
      if (x > y) return dir === 'asc' ? 1 : -1
      return String(a.company).localeCompare(String(b.company))
    })
    return out
  }, [inView, sort, dir, stages])

  /* Ticks are only for rows that are there: a filter that hides a ticked
     row also unticks it, so a bulk change never reaches what is unseen. */
  useEffect(() => {
    setPicked((was) => {
      const here = new Set(sorted.map((l) => l.id))
      const next = new Set([...was].filter((id) => here.has(id)))
      return next.size === was.size ? was : next
    })
  }, [sorted])

  const counts = useMemo(() => Object.fromEntries(BUILT_IN.map((v) => [v.id, leads.filter((l) => v.fn(l, me)).length])), [leads, me])

  const filtered = Boolean(search || statusFilter || ownerFilter || Number(minScore) > 0)
  const current = { search: search || '', stage: statusFilter || '', owner: ownerFilter || '', minScore: Number(minScore) || 0 }
  const same = (v) => v.search === current.search && v.stage === current.stage && v.owner === current.owner && v.minScore === current.minScore
  const savedMatch = custom.find(same)

  const by = (col) => {
    if (sort === col) setDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSort(col); setDir(['score', 'touched', 'created'].includes(col) ? 'desc' : 'asc') }
  }
  /* A function, not a component: a component made inside render is a new
     type every render, and the header button would lose focus on each
     sort. */
  const th = (col, label, className = '') => (
    <th scope="col" className={className} aria-sort={sort === col ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="crm-tbl__sort" onClick={() => by(col)}>
        {label}
        <svg className={`crm-tbl__dir ${sort === col ? 'is-on' : ''} ${sort === col && dir === 'asc' ? 'is-up' : ''}`}
             viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" focusable="false">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </th>
  )

  const page = sorted.slice(0, shown)
  const allPicked = page.length > 0 && page.every((l) => picked.has(l.id))
  const toggle = (id) => setPicked((was) => { const n = new Set(was); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const toggleAll = () => setPicked(allPicked ? new Set() : new Set(page.map((l) => l.id)))

  const exportCsv = () => {
    const cols = [
      ['Company', (l) => l.company], ['Website', (l) => l.website], ['Stage', (l) => l.status], ['Score', (l) => l.score],
      ['Owner', (l) => l.owner], ['Location', (l) => l.location], ['Sector', (l) => l.industry], ['Size', (l) => l.size],
      ['Business type', (l) => l.type], ['Best route', routeOf], ['Marketing', (l) => (l.optOut ? 'objected' : l.marketingStatus)],
      ['Last touched', (l) => lastTouched(l).slice(0, 10)], ['Added', (l) => String(l.createdAt || '').slice(0, 10)],
    ]
    const cell = (v) => {
      const s = String(v ?? '')
      /* A cell that starts with = + - or @ is a formula to a spreadsheet;
         a leading apostrophe keeps it text. */
      const safe = /^[=+\-@]/.test(s) ? `'${s}` : s
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
    }
    const text = [cols.map(([h]) => h).join(','), ...sorted.map((l) => cols.map(([, f]) => cell(f(l))).join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `nabl-leads-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const applyCustom = (v) => {
    setView('all')
    setSearch(v.search); setStatusFilter(v.stage); setOwnerFilter(v.owner); setMinScore(v.minScore)
    clearFocus?.()
  }

  return (
    <div className="crm-index">
      <header className="crm-head">
        <div className="crm-head__text">
          <h1 className="crm-head__title">Leads</h1>
          <p className="crm-head__sub">{sorted.length} of {leads.length} shown</p>
        </div>
        <div className="crm-head__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={exportCsv} disabled={!sorted.length}
            title="The rows shown, company fields only: no contact details leave the CRM this way">
            Export
          </button>
          {/* New lead is in the top bar, on every view, so not here as well. */}
        </div>
      </header>

      <div className="crm-tabsbar" role="toolbar" aria-label="Saved views">
        {BUILT_IN.map((v) => (
          <button key={v.id} type="button" className={`crm-savedview ${view === v.id && !savedMatch ? 'is-on' : ''}`}
            aria-pressed={view === v.id && !savedMatch} onClick={() => setView(v.id)}>
            {v.label} <span className="crm-savedview__n">{counts[v.id]}</span>
          </button>
        ))}
        {custom.map((v) => (
          <span key={v.id} className={`crm-savedview crm-savedview--mine ${savedMatch?.id === v.id ? 'is-on' : ''}`}>
            <button type="button" className="crm-savedview__go" aria-pressed={savedMatch?.id === v.id} onClick={() => applyCustom(v)}>{v.label}</button>
            <button type="button" className="crm-savedview__x" aria-label={`Delete the view ${v.label}`}
              onClick={() => setCustom((was) => was.filter((x) => x.id !== v.id))}>&times;</button>
          </span>
        ))}
      </div>

      {picked.size > 0 ? (
        <div className="crm-bulk" role="region" aria-label="Change the ticked leads">
          <span className="crm-bulk__n">{picked.size} ticked</span>
          <label className="sr-only" htmlFor="crm-bulk-owner">Give them an owner</label>
          <select id="crm-bulk-owner" className="input" value={bulkOwner} onChange={(e) => setBulkOwner(e.target.value)}>
            <option value="">Give them an owner</option>
            {owners.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <button type="button" className="btn btn--ghost btn--sm" disabled={!bulkOwner}
            onClick={() => { onBulk({ ids: [...picked], owner: bulkOwner }); setBulkOwner('') }}>Assign</button>
          <label className="sr-only" htmlFor="crm-bulk-stage">Move them to a stage</label>
          <select id="crm-bulk-stage" className="input" value={bulkStage} onChange={(e) => setBulkStage(e.target.value)}
            title="Proposal Sent and Won are set one lead at a time: each opens its own handover">
            <option value="">Move them to a stage</option>
            {stages.filter((s) => !NOT_IN_BULK.includes(s)).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" className="btn btn--ghost btn--sm" disabled={!bulkStage}
            onClick={() => { onBulk({ ids: [...picked], stage: bulkStage }); setBulkStage('') }}>Move</button>
          <button type="button" className="crm-linkbtn crm-bulk__clear" onClick={() => setPicked(new Set())}>Untick all</button>
        </div>
      ) : (
        <section className="crm-filters" aria-label="Lead filters">
          {focus && (
            <button type="button" className="crm-focus" onClick={clearFocus}>
              {focus.label} <span aria-hidden="true">&times;</span>
              <span className="sr-only"> clear this filter</span>
            </button>
          )}
          <div className="crm-filter crm-filter--grow">
            <label className="label" htmlFor="crm-find">Find</label>
            <input id="crm-find" className="input" type="search" value={search} placeholder="Company, sector, town or owner"
              onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="crm-filter">
            <label className="label" htmlFor="crm-status">Stage</label>
            <select id="crm-status" className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Any stage</option>
              {stages.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="crm-filter">
            <label className="label" htmlFor="crm-owner">Owner</label>
            <select id="crm-owner" className="input" value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)}>
              <option value="">Any owner</option>
              {owners.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div className="crm-filter crm-filter--narrow">
            <label className="label" htmlFor="crm-score">Min. score</label>
            <input id="crm-score" className="input" type="number" min="0" max="100" value={minScore}
              onChange={(e) => setMinScore(e.target.value)} />
          </div>
          {filtered && (
            <div className="crm-filters__end">
              {!savedMatch && (naming === null ? (
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setNaming('')}>Save as a view</button>
              ) : (
                <form className="crm-namer" onSubmit={(e) => {
                  e.preventDefault()
                  const label = naming.trim()
                  if (!label) return
                  setCustom((was) => [...was, { id: `v-${Date.now().toString(36)}`, label: label.slice(0, 40), ...current }])
                  setNaming(null)
                }}>
                  <label className="sr-only" htmlFor="crm-view-name">Name this view</label>
                  <input id="crm-view-name" className="input" autoFocus value={naming} maxLength={40}
                    placeholder="Name this view" onChange={(e) => setNaming(e.target.value)} />
                  <button type="submit" className="btn btn--ghost btn--sm" disabled={!naming.trim()}>Save</button>
                  <button type="button" className="crm-linkbtn" onClick={() => setNaming(null)}>Cancel</button>
                </form>
              ))}
              <button type="button" className="crm-linkbtn" onClick={() => {
                setSearch(''); setStatusFilter(''); setOwnerFilter(''); setMinScore(0)
              }}>Clear filters</button>
            </div>
          )}
        </section>
      )}

      {loading && !leads.length ? <Loading label="Loading pipeline" /> : sorted.length === 0 ? (
        <Empty>{leads.length === 0 ? 'No leads yet. Add the first with New lead.' : 'No leads match this view and these filters.'}</Empty>
      ) : (
        <div className="crm-tbl__wrap">
          <table className="crm-tbl">
            <thead>
              <tr>
                <th scope="col" className="crm-tbl__tick">
                  <input type="checkbox" checked={allPicked} onChange={toggleAll}
                    aria-label={allPicked ? 'Untick every row shown' : 'Tick every row shown'} />
                </th>
                {th('company', 'Company')}
                {th('status', 'Stage')}
                {th('score', 'Score', 'crm-tbl__num')}
                {th('owner', 'Owner', 'crm-tbl__opt')}
                {th('route', 'Best route', 'crm-tbl__opt')}
                {th('location', 'Location', 'crm-tbl__opt')}
                {th('industry', 'Sector', 'crm-tbl__wide')}
                {th('touched', 'Last touched')}
                {th('created', 'Added', 'crm-tbl__wide')}
              </tr>
            </thead>
            <tbody>
              {page.map((lead) => {
                const touched = lastTouched(lead)
                return (
                  <tr key={lead.id} className={`lead-row ${picked.has(lead.id) ? 'is-picked' : ''}`} onClick={() => onOpen(lead.id)}>
                    <td className="crm-tbl__tick" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={picked.has(lead.id)} onChange={() => toggle(lead.id)}
                        aria-label={`Tick ${lead.company}`} />
                    </td>
                    <td className="crm-tbl__company">
                      <button type="button" className="crm-tbl__open" onClick={(e) => { e.stopPropagation(); onOpen(lead.id) }}>
                        {lead.company}
                      </button>
                      {lead.website && <span className="crm-tbl__site">{domain(lead.website)}</span>}
                    </td>
                    <td className="crm-tbl__stage"><Badge status={lead.status}>{lead.status}</Badge></td>
                    <td className="crm-tbl__num" data-label="Score"><span className="crm-tbl__score">{lead.score}</span></td>
                    <td className="crm-tbl__opt" data-label="Owner">{lead.owner || 'Unassigned'}</td>
                    <td className="crm-tbl__opt" data-label="Route">{routeOf(lead)}</td>
                    <td className="crm-tbl__opt" data-label="Location">{lead.location || '\u2014'}</td>
                    <td className="crm-tbl__wide">{lead.industry || '\u2014'}</td>
                    <td className="crm-tbl__touched" title={touched ? new Date(touched).toLocaleString('en-GB') : undefined}>
                      {touched ? ago(touched) : '\u2014'}
                    </td>
                    <td className="crm-tbl__wide">{lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }) : '\u2014'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {sorted.length > shown && (
            <div className="crm-tbl__more">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShown((n) => n + PAGE)}>
                Show {Math.min(PAGE, sorted.length - shown)} more
              </button>
              <span className="dim">{shown} of {sorted.length}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
