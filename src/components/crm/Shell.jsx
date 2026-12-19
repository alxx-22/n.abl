import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '../ui/index.jsx'
import { displayName } from '../../lib/teamConfig.js'

/* ============================================================
   THE PORTAL'S FRAME — a sidebar of everything, a bar for search,
   create and the account, and the page.

   Laid out the way HubSpot and Salesforce lay out a CRM, because that
   is what the team already knows: the objects down the left, grouped by
   what they are for; one search that finds anything from anywhere; one
   button that makes a new record.

   Below 1100px the sidebar becomes a strip of views across the top that
   slides, and the strip is what stays on screen, not the search: on a
   phone the next view is a tap away and the search is a scroll away.

   Two heights are published on the root, measured rather than guessed
   (the bars wrap, and the font loads late): --crm-ribbon-h, the bar that
   stays on screen, so a record's tabs stick directly beneath it; and
   --crm-top-h, everything above the page, so a view that fills the
   window (the split views) fills exactly what is left.
   ============================================================ */

const WIDE = '(min-width: 1100px)'

/* Stroke icons, 20px, one per view. Drawn rather than taken from a font:
   the brand's face has no pictograms. */
const ICONS = {
  home: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z',
  leads: 'M8 6.5h11M8 12h11M8 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
  contacts: 'M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c.8-3.4 3.6-5.5 7-5.5s6.2 2.1 7 5.5',
  board: 'M5 5h4v14H5zM10 5h4v9h-4zM15 5h4v6h-4z',
  insights: 'M5 19V10M10 19V5M15 19v-6M20 19H4',
  argument: 'M5 6.5h14v9H10l-4 3v-3H5z',
  leadgen: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-4-4M11 8v6M8 11h6',
  content: 'M5 19l3.5-1 9.5-9.5-2.5-2.5L6 15.5zM14 7.5l2.5 2.5',
  demos: 'M5 5.5h14v10H5zM9 19.5h6M12 15.5v4M10.5 8.5v4l3.5-2z',
  clients: 'M4.5 8.5h15v10h-15zM9 8.5V6.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4.5 13h15',
}
export function ViewIcon({ id }) {
  const d = ICONS[id]
  if (!d) return null
  return (
    <svg className="crm-nav__icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
         strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  )
}

/** Publishes the sticky bar's height, and the height of all that is above the page. */
function useStickyHeight(sideRef, barRef) {
  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia ? window.matchMedia(WIDE) : null
    const set = () => {
      const side = sideRef.current, bar = barRef.current
      if (!side || !bar) return
      const h = (el) => Math.round(el.getBoundingClientRect().height)
      const wide = Boolean(mq?.matches)
      root.style.setProperty('--crm-ribbon-h', `${wide ? h(bar) : h(side)}px`)
      root.style.setProperty('--crm-top-h', `${wide ? h(bar) : h(side) + h(bar)}px`)
    }
    set()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(set) : null
    if (ro) {
      if (sideRef.current) ro.observe(sideRef.current)
      if (barRef.current) ro.observe(barRef.current)
    }
    mq?.addEventListener?.('change', set)
    return () => {
      ro?.disconnect()
      mq?.removeEventListener?.('change', set)
      root.style.removeProperty('--crm-ribbon-h')
      root.style.removeProperty('--crm-top-h')
    }
  }, [sideRef, barRef])
}

export function CrmShell({ views, view, onView, counts = {}, user, onSignOut, onCreate, search, children }) {
  const sideRef = useRef(null)
  const barRef = useRef(null)
  const navRef = useRef(null)
  useStickyHeight(sideRef, barRef)

  /* On the narrow strip, the view showing is slid into sight. */
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [view])

  const groups = useMemo(() => {
    const out = []
    for (const v of views) {
      const last = out[out.length - 1]
      if (!last || last.group !== (v.group || '')) out.push({ group: v.group || '', items: [v] })
      else last.items.push(v)
    }
    return out
  }, [views])

  const name = displayName(user)
  const initials = String(name).split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'

  return (
    <div className="crm-frame">
      <aside className="crm-side" ref={sideRef}>
        <Link to="/" className="crm-side__brand" aria-label="n.abl home"><Logo size={20} /></Link>
        <nav className="crm-nav" aria-label="Portal" ref={navRef}>
          {groups.map((g) => (
            <div className="crm-nav__group" key={g.group || 'top'}>
              {g.group && <span className="crm-nav__label">{g.group}</span>}
              {g.items.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`crm-view crm-nav__item ${view === v.id ? 'crm-view--on' : ''}`}
                  aria-current={view === v.id ? 'page' : undefined}
                  onClick={() => onView(v.id)}
                >
                  <ViewIcon id={v.id} />
                  <span className="crm-nav__text">{v.label}</span>
                  {counts[v.id] > 0 && <span className="crm-view__count">{counts[v.id]}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="crm-main">
        <header className="crm-ribbon" ref={barRef}>
          <GlobalSearch {...search} />
          <div className="crm-ribbon__right">
            <button type="button" className="btn btn--accent btn--sm crm-create" onClick={onCreate}>
              <span aria-hidden="true">+</span><span className="crm-create__text">New lead</span>
            </button>
            <span className="crm-me" title={user?.email || undefined}>
              <span className="crm-me__badge" aria-hidden="true">{initials}</span>
              <span className="crm-me__name">{name}</span>
            </span>
            <button type="button" className="btn btn--ghost btn--sm crm-ribbon__out" onClick={onSignOut}
              title={user?.email ? `Signed in as ${user.email}` : undefined}>
              Sign out
            </button>
          </div>
        </header>
        {children}
      </div>
    </div>
  )
}

/* ---------------- one search for the whole CRM ----------------
   Finds leads by name, sector, town, website or owner, and contacts by
   name, role or address. Enter on a result opens it; Enter on the words
   alone lists every lead they match. "/" from anywhere puts the cursor
   here, as it does in most tools the team uses. */

const MAX = 8

function GlobalSearch({ leads = [], onOpenLead, onSearchAll }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const inputRef = useRef(null)
  const boxRef = useRef(null)
  const listId = useId()

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      e.preventDefault()
      inputRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const results = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (term.length < 2) return []
    const out = []
    for (const lead of leads) {
      const hay = [lead.company, lead.industry, lead.location, lead.website, lead.owner].join(' ').toLowerCase()
      if (hay.includes(term)) out.push({ kind: 'Lead', key: `l-${lead.id}`, lead, title: lead.company, sub: [lead.status, lead.location].filter(Boolean).join(' · ') })
    }
    for (const lead of leads) {
      for (const c of lead.contacts || []) {
        const hay = [c.name, c.role, c.email].join(' ').toLowerCase()
        if (hay.includes(term)) out.push({ kind: 'Contact', key: `c-${lead.id}-${c.name}-${c.email}`, lead, tab: 'contacts', title: c.name, sub: [c.role, lead.company].filter(Boolean).join(' · ') })
      }
    }
    return out.slice(0, MAX)
  }, [q, leads])

  const choose = (r) => {
    setOpen(false)
    setQ('')
    setActive(-1)
    onOpenLead?.(r.lead.id, r.tab)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(results.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(-1, i - 1)) }
    else if (e.key === 'Escape') { if (open) { setOpen(false); setActive(-1) } else setQ('') }
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (active >= 0 && results[active]) choose(results[active])
      else if (q.trim()) { setOpen(false); onSearchAll?.(q.trim()); inputRef.current?.blur() }
    }
  }

  const showing = open && q.trim().length >= 2

  return (
    <div className="crm-search" ref={boxRef}>
      <svg className="crm-search__icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
           strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
        <path d="M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-4-4" />
      </svg>
      <input
        ref={inputRef}
        className="input crm-ribbon__search"
        type="search"
        role="combobox"
        aria-label="Search the CRM"
        aria-expanded={showing}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined}
        placeholder="Search leads and contacts"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1) }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <kbd className="crm-search__key" aria-hidden="true">/</kbd>
      {showing && (
        <div className="crm-search__pop">
          <ul className="crm-search__list" role="listbox" id={listId} aria-label="Matches">
            {results.map((r, i) => (
              <li
                key={r.key}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`crm-search__opt ${i === active ? 'is-active' : ''}`}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(r)}
                onMouseEnter={() => setActive(i)}
              >
                <span className="crm-search__kind">{r.kind}</span>
                <span className="crm-search__title">{r.title}</span>
                {r.sub && <span className="crm-search__sub">{r.sub}</span>}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="crm-search__all"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => { setOpen(false); onSearchAll?.(q.trim()) }}
          >
            {results.length ? 'Every lead matching' : 'No match yet. List leads matching'} &ldquo;{q.trim()}&rdquo;
          </button>
        </div>
      )}
    </div>
  )
}
