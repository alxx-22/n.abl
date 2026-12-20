import { useEffect, useMemo, useState } from 'react'
import { teamClient } from '../../lib/supabase.js'
import { Loading, Arrow } from '../ui/index.jsx'
import { WINDOWS, RATE_FROM, windowOf, outreach, enquiries, posts, versus, replyFigure } from '../../lib/engagement.js'
import { PLATFORMS } from '../../../supabase/functions/content-engine/platforms.mjs'

/* Outreach and engagement, at the top of Reports: what went out, who
   answered, what came in and what the posts brought, over the last 7, 30
   or 90 days. The arithmetic is src/lib/engagement.js; this loads the rows
   and lays the figures out, each a click through to what it counted.

   The inbox and the content tables arrive with their own migrations, and
   the live database may not have them yet. Each source loads on its own,
   so a missing one hides its own figures and says why, and the rest still
   show. */

const PAGE = 1000
const MAX_PAGES = 10
const CHUNK = 100

const missingTable = (err) => Boolean(err) && (err.code === '42P01' || err.code === 'PGRST205'
  || /could not find the table|does not exist/i.test(String(err.message || '')))

/* Every row since the start, a page at a time: PostgREST hands back at most
   1,000 rows a request, and a figure built on the first 1,000 would be
   wrong without saying so. Past ten pages the figures say they are partial. */
async function every(build) {
  const rows = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await build().range(page * PAGE, page * PAGE + PAGE - 1)
    if (error) return { rows, error, more: false }
    rows.push(...(data || []))
    if (!data || data.length < PAGE) return { rows, error: null, more: false }
  }
  return { rows, error: null, more: true }
}

/* An `in` filter over many ids, a hundred at a time, so the address stays
   short enough for every proxy on the way. */
async function byIds(ids, build) {
  const rows = []
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data, error } = await build(ids.slice(i, i + CHUNK))
    if (error) return { rows, error }
    rows.push(...(data || []))
  }
  return { rows, error: null }
}

async function load(sb, since) {
  const problems = []
  let partial = false
  const take = (r, what) => {
    if (r.more) partial = true
    if (r.error && !missingTable(r.error)) problems.push(`${what}: ${r.error.message || r.error.code}`)
    return r.error ? null : r.rows
  }

  const [sends, events, suppression, inbound] = await Promise.all([
    every(() => sb.from('marketing_sends').select('lead_id, channel, sent_at').gte('sent_at', since).order('id')),
    every(() => sb.from('sales_pipeline_events').select('lead_id, to_status, created_at')
      .in('to_status', ['Replied', 'Meeting Scheduled']).gte('created_at', since).order('id')),
    every(() => sb.from('marketing_suppression').select('reason, source_lead_id, suppressed_at').gte('suppressed_at', since).order('id')),
    every(() => sb.from('inbound_message').select('id, channel, kind, tier, status, lead_id, received_at, meta').gte('received_at', since).order('id')),
  ])

  const data = {
    sends: take(sends, 'the send log'),
    events: take(events, 'the stage history'),
    suppression: take(suppression, 'the suppression list'),
    // null, not [], when the inbox is not there: "no enquiries" and "no inbox" read differently.
    inbound: take(inbound, 'the inbox'),
    content: null,
  }

  const out = await every(() => sb.from('content_post').select('id, item_id, platform, status, published_at, link_slug').gte('published_at', since).order('id'))
  const postRows = take(out, 'the posts')
  if (postRows) {
    const itemIds = [...new Set(postRows.map((p) => p.item_id))]
    const postIds = postRows.map((p) => p.id)
    const [items, numbers, clicks] = await Promise.all([
      byIds(itemIds, (ids) => sb.from('content_item').select('id, code, title').in('id', ids)),
      byIds(postIds, (ids) => sb.from('content_post_numbers').select('post_id, impressions, reactions, comments, shares, saves').in('post_id', ids)),
      every(() => sb.from('content_link_click').select('slug, at, bot').gte('at', since).order('id')),
    ])
    data.content = {
      posts: postRows,
      items: take(items, 'the pieces') || [],
      numbers: take(numbers, 'the post numbers') || [],
      clicks: take(clicks, 'the link clicks') || [],
    }
  }
  return { data, problems, partial }
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const CHANNEL_LABEL = { email: 'Email', phone: 'Phone', post: 'Post', form: 'Their contact form', linkedin: 'LinkedIn' }
const ROUTE_LABEL = { form: 'The website form', email: 'Email to hello@', booking: 'The booking page', whatsapp: 'WhatsApp' }
const platformLabel = (id) => PLATFORMS[id]?.label || id

/* "179 reactions, 38 comments and 20 shares": what there is, leaving out
   the noughts, and reactions always, so an empty line still reads. */
function reactionWords(t) {
  const parts = [['reaction', t.reactions], ['comment', t.comments], ['share', t.shares], ['save', t.saves]]
    .filter(([what, n]) => n > 0 || what === 'reaction')
    .map(([what, n]) => plural(n, what))
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
}

export default function Engagement({ onJump, onView }) {
  const sb = useMemo(() => teamClient(), [])
  const [days, setDays] = useState(30)
  const [state, setState] = useState({ loading: true })

  useEffect(() => {
    let live = true
    const w = windowOf(days)
    setState((s) => ({ ...s, loading: true }))
    load(sb, new Date(w.before).toISOString())
      .then((r) => { if (live) setState({ loading: false, w, ...r }) })
      .catch((e) => { if (live) setState({ loading: false, w, failed: String(e?.message || e) }) })
    return () => { live = false }
  }, [sb, days])

  const fig = useMemo(() => {
    const { data, w } = state
    if (!data || !w) return null
    const o = outreach({ sends: data.sends || [], inbound: data.inbound, events: data.events || [], suppression: data.suppression || [] }, w)
    const e = data.inbound ? enquiries(data.inbound, w) : null
    const c = data.content ? posts({ ...data.content, inbound: data.inbound || [], events: data.events || [] }, w) : null
    return { o, e, c }
  }, [state])

  const jumpTo = (ids, label) => {
    const set = new Set(ids)
    onJump((l) => set.has(l.dbId), label)
  }
  const span = `the last ${days} days`

  return (
    <section className="crm-ins__block crm-ins__block--wide crm-eng" aria-label="Outreach and engagement">
      <div className="crm-eng__head">
        <h2 className="crm-ins__h">Outreach and engagement</h2>
        <div className="ol-chips crm-eng__window" role="group" aria-label="Over the last">
          {WINDOWS.map((d) => (
            <button key={d} type="button" className="ol-chip" aria-pressed={days === d} onClick={() => setDays(d)}>{d} days</button>
          ))}
        </div>
      </div>

      {state.failed ? (
        <p className="lg-note lg-note--caution" role="alert">These figures could not be loaded: {state.failed}</p>
      ) : !fig ? (
        <Loading label="Counting" />
      ) : (
        <div className={`crm-eng__body ${state.loading ? 'is-loading' : ''}`} aria-busy={state.loading || undefined}>
          <Tiles fig={fig} days={days} span={span} jumpTo={jumpTo} onView={onView} />

          <div className="crm-eng__grid">
            <Ways o={fig.o} span={span} jumpTo={jumpTo} />
            <CameIn e={fig.e} onView={onView} />
            <Posted c={fig.c} days={days} onView={onView} jumpTo={jumpTo} />
          </div>

          <p className="dim crm-hint">
            A reply is a message from the lead filed as a reply, enquiry or booking, or a move to Replied, after the first
            message to them in these days. Out-of-office answers, bounces and unsubscribes are not replies. A reply rate is
            given once {RATE_FROM} leads have been written to. Opens are not counted: we do not track them.
            {!fig.o.replied.fromInbox && ' The inbox is not switched on, so replies come from moves to Replied alone.'}
          </p>
          {state.partial && <p className="lg-note lg-note--caution">Over 10,000 rows in one source: these figures count the first 10,000.</p>}
          {state.problems?.length > 0 && (
            <p className="lg-note lg-note--caution" role="alert">Some figures are missing: {state.problems.join('; ')}.</p>
          )}
        </div>
      )}
    </section>
  )
}

function Tiles({ fig, days, span, jumpTo, onView }) {
  const { o, e } = fig
  const reply = replyFigure(o.replied)
  const ways = Object.entries(o.sent.byChannel).filter(([, n]) => n).map(([c, n]) => `${n} ${c === 'form' ? 'by form' : c === 'post' ? 'by post' : c === 'linkedin' ? 'on LinkedIn' : `by ${c}`}`)
  const tiles = [
    {
      key: 'sent', label: 'Messages sent', n: o.sent.n,
      // Sends to leads since deleted still count as sends; they just have no lead to name.
      note: !o.sent.n ? 'nothing sent'
        : o.sent.leads.length ? `to ${plural(o.sent.leads.length, 'lead')}: ${ways.join(', ')}` : ways.join(', '),
      vs: versus(o.sent.n, o.sent.before, days),
      go: o.sent.leads.length && (() => jumpTo(o.sent.leads, `Written to in ${span}`)),
    },
    {
      key: 'replied', label: 'Replied', n: reply.big, note: reply.note, tone: 'ember',
      go: o.replied.n && (() => jumpTo(o.replied.leads, `Replied in ${span}`)),
    },
    {
      key: 'meetings', label: 'Meetings booked', n: o.meetings.n, tone: 'amber',
      note: !o.meetings.n ? 'none booked'
        : o.meetings.leads.length === o.meetings.n ? `with ${plural(o.meetings.n, 'lead')}`
          : `${o.meetings.leads.length} with a lead, ${o.meetings.n - o.meetings.leads.length} from someone new`,
      vs: versus(o.meetings.n, o.meetings.before, days),
      go: o.meetings.leads.length && (() => jumpTo(o.meetings.leads, `Booked a meeting in ${span}`)),
    },
    e ? {
      key: 'enquiries', label: 'Enquiries', n: e.n, tone: e.waiting ? 'ember' : undefined,
      note: e.n ? `${e.tiers.hot} hot, ${e.tiers.warm} warm, ${e.tiers.cold} cold${e.waiting ? `; ${e.waiting} waiting` : ''}` : 'none came in',
      vs: versus(e.n, e.before, days),
      go: e.n && (() => onView('inbox')),
    } : {
      key: 'enquiries', label: 'Enquiries', n: 'Off', note: 'the inbox is not switched on yet',
    },
    {
      key: 'stopped', label: 'Asked to stop', n: o.stopped.n,
      note: `${o.stopped.asked} asked, ${o.stopped.bounced} bounced, ${o.stopped.complained} complained`,
      vs: versus(o.stopped.n, o.stopped.before, days),
      go: o.stopped.leads.length && (() => jumpTo(o.stopped.leads, `Stopped in ${span}`)),
    },
  ]
  return (
    <ul className="crm-kpis crm-kpis--fit" aria-label={`Outreach in ${span}`}>
      {tiles.map((t) => (
        <li key={t.key}>
          <button type="button" className={`crm-kpi ${t.tone ? `crm-kpi--${t.tone}` : ''}`} disabled={!t.go} onClick={t.go || undefined}>
            <span className="crm-kpi__label">{t.label}</span>
            <span className="crm-kpi__n">{t.n}</span>
            <span className="crm-kpi__note">{t.note}</span>
            {t.vs && <span className="crm-kpi__vs">{t.vs}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

/* Which way of writing works: of the leads first written to each way, how
   many answered. Bars are the share that answered. */
function Ways({ o, span, jumpTo }) {
  const rows = Object.entries(o.sent.ways).filter(([, v]) => v.leads)
  return (
    <div className="crm-eng__part" aria-label="Which way works">
      <h3 className="crm-eng__h">Which way works</h3>
      {rows.length ? (
        <ul className="crm-reach">
          {rows.map(([channel, v]) => (
            <li key={channel}>
              <button type="button" className="crm-reach__row" onClick={() => jumpTo(v.ids, `First written to by ${channel} in ${span}`)}>
                <span className="crm-reach__bar" aria-hidden="true"><i style={{ width: `${Math.round((v.replied / v.leads) * 100)}%` }} /></span>
                <span className="crm-reach__n">{v.replied}</span>
                <span className="crm-reach__label">{CHANNEL_LABEL[channel]}<em>{`of ${plural(v.leads, 'lead')} first written to this way`}</em></span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="dim crm-hint">Nobody was written to in {span}.</p>}
    </div>
  )
}

function CameIn({ e, onView }) {
  if (!e) {
    return (
      <div className="crm-eng__part" aria-label="Where enquiries came from">
        <h3 className="crm-eng__h">Where enquiries came from</h3>
        <p className="dim crm-hint">Enquiries are counted once the inbox is switched on (the inbound intake migration).</p>
      </div>
    )
  }
  const routes = Object.entries(e.byChannel).sort((a, b) => b[1] - a[1])
  const peak = Math.max(1, ...routes.map(([, n]) => n))
  const platforms = Object.entries(e.fromPosts.platforms).sort((a, b) => b[1] - a[1])
  return (
    <div className="crm-eng__part" aria-label="Where enquiries came from">
      <h3 className="crm-eng__h">Where enquiries came from</h3>
      {routes.length ? (
        <ul className="crm-reach">
          {routes.map(([route, n]) => (
            <li key={route}>
              <button type="button" className="crm-reach__row" onClick={() => onView('inbox')}>
                <span className="crm-reach__bar" aria-hidden="true"><i style={{ width: `${Math.round((n / peak) * 100)}%` }} /></span>
                <span className="crm-reach__n">{n}</span>
                <span className="crm-reach__label">{ROUTE_LABEL[route] || route}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="dim crm-hint">No enquiries in these days.</p>}
      <p className="crm-eng__line">
        {e.fromPosts.n
          ? <>From our posts: <b>{e.fromPosts.n}</b> ({platforms.map(([p, n]) => `${platformLabel(p)} ${n}`).join(', ')})</>
          : 'None came through a link in our posts.'}
      </p>
      {e.setAside.n > 0 && (
        <p className="crm-eng__line dim">
          {plural(e.setAside.n, 'message')} set aside by the sorting as not leads{e.setAside.spam ? `, ${e.setAside.spam} of them spam` : ''}, so nobody had to read them first.
        </p>
      )}
    </div>
  )
}

function Posted({ c, days, onView, jumpTo }) {
  if (!c) {
    return (
      <div className="crm-eng__part" aria-label="What the posts did">
        <h3 className="crm-eng__h">What the posts did</h3>
        <p className="dim crm-hint">Post figures appear once the content tables are switched on (the content migrations).</p>
      </div>
    )
  }
  const steps = [
    [c.path.posts === 1 ? 'post out' : 'posts out', c.path.posts],
    [c.path.clicks === 1 ? 'person clicked' : 'people clicked', c.path.clicks],
    [c.path.enquiries === 1 ? 'enquiry' : 'enquiries', c.path.enquiries],
    [c.path.meetings === 1 ? 'meeting' : 'meetings', c.path.meetings],
  ]
  const t = c.totals
  return (
    <div className="crm-eng__part" aria-label="What the posts did">
      <h3 className="crm-eng__h">What the posts did</h3>
      <ol className="crm-steps" aria-label="From posts to meetings">
        {steps.map(([label, n], k) => (
          <li key={label}>
            {k > 0 && <span className="crm-steps__to" aria-hidden="true"><Arrow size={13} /></span>}
            <span className="crm-steps__n">{n}</span>
            <span className="crm-steps__label">{label}</span>
          </li>
        ))}
      </ol>
      <p className="crm-eng__line">
        {c.counted
          ? `${reactionWords(t)} on the ${plural(c.counted, 'post')} with numbers so far.`
          : c.out.n ? 'No numbers recorded for these posts yet: add them on Content, Tests.' : `Nothing posted in the last ${days} days.`}
      </p>
      {c.best && (
        <p className="crm-eng__line">
          Best: <b>{c.best.title}</b> on {platformLabel(c.best.platform)}: {plural(c.best.reactions, 'reaction')}, {plural(c.best.comments, 'comment')}, {plural(c.best.clicked, 'click')} through.
        </p>
      )}
      {c.clicks.checkers > 0 && <p className="crm-eng__line dim">{plural(c.clicks.checkers, 'visit')} from link previews and checkers left out.</p>}
      <div className="crm-eng__actions">
        {c.leads.length > 0 && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => jumpTo(c.leads, 'Came through a post')}>Leads from posts</button>
        )}
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => onView('content')}>Open Content</button>
      </div>
    </div>
  )
}
