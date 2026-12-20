/* Outreach and engagement, for Reports: what went out, who answered, what
   came in and what the posts brought, over a window of days, with the same
   span before it to compare against.

   Every figure counts rows that exist: the send log (marketing_sends), the
   stage history (sales_pipeline_events), the suppression list, the inbox
   (inbound_message) and, once the content tables are switched on, the
   posts, their numbers and the clicks on their links. Nothing is estimated
   and nothing new is tracked. There is no open tracking, so there is no
   open rate: an "open" from a pixel is mostly mail clients fetching images,
   and putting one in our emails would be tracking we do not do.

   Pure functions, so check-engagement.mjs can test them without a page. */

import { engagement } from '../../supabase/functions/content-engine/experiments.mjs'

export const WINDOWS = [7, 30, 90]

/* A reply rate over a handful of leads is noise, and a percentage invites a
   decision it cannot support (the same rule as the funnel on this page).
   Below this many leads the figure is given as "4 of 11". */
export const RATE_FROM = 30

const DAY = 86_400_000
const ms = (iso) => {
  const t = Date.parse(iso || '')
  return Number.isFinite(t) ? t : NaN
}
const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)

/** The window [start, now] and the span of the same length before it. */
export function windowOf(days, now = Date.now()) {
  const start = now - days * DAY
  return { days, now, start, before: start - days * DAY }
}

const inside = (w) => (t) => t >= w.start && t <= w.now
const earlier = (w) => (t) => t >= w.before && t < w.start

/* A person answering, as the inbox files it. An out-of-office, a bounce or
   an unsubscribe is not a reply (an unsubscribe is counted as a stop). */
export const ANSWERS = new Set(['reply', 'enquiry', 'booking', 'booking_change'])

/* New business. A reply is outreach answered and is counted there. */
export const ENQUIRY_KINDS = new Set(['enquiry', 'booking'])
const REAL_TIERS = new Set(['hot', 'warm', 'cold'])
export const isEnquiry = (m) => ENQUIRY_KINDS.has(m.kind) && REAL_TIERS.has(m.tier)

/* Why a lead stopped being contactable, as a person would put it. TPS and
   CTPS screening, and rows added by hand, are not anyone answering. */
export const STOP_REASONS = {
  opt_out_link: 'asked',
  reply_asking_to_stop: 'asked',
  phone_request: 'asked',
  do_not_contact_request: 'asked',
  hard_bounce: 'bounced',
  complaint: 'complained',
}

export const SEND_CHANNELS = ['email', 'phone', 'post', 'form', 'linkedin']

/* Our own tracked links tag the visit utm_medium=social with the piece's
   code as the campaign (content_go). Someone else's tagged link is not one
   of our posts, so the code has to look like ours too. */
export const fromPost = (m) => m?.meta?.utm?.utm_medium === 'social' && /^c\d{3,}$/i.test(m?.meta?.utm?.utm_campaign || '')

const leadIds = (rows) => [...new Set(rows.map((r) => r.lead_id).filter(Boolean))]

/**
 * Sends, replies, meetings and stops.
 * inbound may be null (the inbox is not switched on): replies are then
 * counted from moves to Replied alone, and the result says so.
 */
export function outreach({ sends = [], inbound = null, events = [], suppression = [] } = {}, w) {
  const now = inside(w)
  const before = earlier(w)

  const sent = sends.filter((s) => now(ms(s.sent_at)))
  const sentBefore = sends.filter((s) => before(ms(s.sent_at)))
  const byChannel = Object.fromEntries(SEND_CHANNELS.map((c) => [c, sent.filter((s) => s.channel === c).length]))

  /* Replies are counted from each lead's first message in the window, so a
     lead who wrote back before we wrote to them is not a reply to us. */
  const first = new Map()
  const firstBy = new Map() // the channel of that first message: which way worked
  for (const s of sent) {
    if (!s.lead_id) continue
    const t = ms(s.sent_at)
    if (!first.has(s.lead_id) || t < first.get(s.lead_id)) {
      first.set(s.lead_id, t)
      firstBy.set(s.lead_id, s.channel)
    }
  }
  const replied = new Set()
  for (const m of inbound || []) {
    if (!m.lead_id || !ANSWERS.has(m.kind) || !first.has(m.lead_id)) continue
    const t = ms(m.received_at)
    if (t >= first.get(m.lead_id) && t <= w.now) replied.add(m.lead_id)
  }
  // A move to Replied, or straight to a meeting, is a reply someone dealt with by hand.
  for (const e of events) {
    if (!first.has(e.lead_id) || !['Replied', 'Meeting Scheduled'].includes(e.to_status)) continue
    const t = ms(e.created_at)
    if (t >= first.get(e.lead_id) && t <= w.now) replied.add(e.lead_id)
  }

  /* Meetings: a move to Meeting Scheduled, or a booking through the
     booking page. Counted per lead, so a booking and the move it led to
     are one meeting; a booking with no lead yet still counts. */
  const meetingsIn = (when) => {
    const keys = new Set()
    for (const e of events) if (e.to_status === 'Meeting Scheduled' && e.lead_id && when(ms(e.created_at))) keys.add(e.lead_id)
    for (const m of inbound || []) if (m.kind === 'booking' && when(ms(m.received_at))) keys.add(m.lead_id || `booking:${m.id}`)
    return keys
  }
  const meetings = meetingsIn(now)

  const stopped = { asked: 0, bounced: 0, complained: 0 }
  const stoppedLeads = new Set()
  let stoppedBefore = 0
  for (const r of suppression) {
    const why = STOP_REASONS[r.reason]
    if (!why) continue
    const t = ms(r.suppressed_at)
    if (now(t)) {
      stopped[why] += 1
      if (r.source_lead_id) stoppedLeads.add(r.source_lead_id)
    } else if (before(t)) stoppedBefore += 1
  }

  /* By the channel of the first message: of the leads first written to by
     email, how many answered, and the same for a call, a letter, a form or
     a LinkedIn message. */
  const ways = Object.fromEntries(SEND_CHANNELS.map((c) => [c, { leads: 0, replied: 0, ids: [] }]))
  for (const [lead, channel] of firstBy) {
    if (!ways[channel]) continue
    ways[channel].leads += 1
    ways[channel].ids.push(lead)
    if (replied.has(lead)) ways[channel].replied += 1
  }

  return {
    sent: { n: sent.length, before: sentBefore.length, leads: [...first.keys()], byChannel, ways },
    replied: {
      n: replied.size,
      of: first.size,
      rate: first.size >= RATE_FROM ? Math.round((replied.size / first.size) * 100) : null,
      leads: [...replied],
      fromInbox: inbound !== null,
    },
    meetings: { n: meetings.size, before: meetingsIn(before).size, leads: [...meetings].filter((k) => !String(k).startsWith('booking:')) },
    stopped: { ...stopped, n: stopped.asked + stopped.bounced + stopped.complained, before: stoppedBefore, leads: [...stoppedLeads] },
  }
}

/** What came in: enquiries by tier and by route, and what the sorting set aside. */
export function enquiries(inbound = [], w) {
  const now = inside(w)
  const rows = inbound.filter((m) => now(ms(m.received_at)))
  const real = rows.filter(isEnquiry)
  const tiers = { hot: 0, warm: 0, cold: 0 }
  for (const m of real) tiers[m.tier] += 1
  const byChannel = {}
  for (const m of real) byChannel[m.channel] = (byChannel[m.channel] || 0) + 1
  const posted = real.filter(fromPost)
  const platforms = {}
  for (const m of posted) {
    const p = m.meta.utm.utm_source || 'unknown'
    platforms[p] = (platforms[p] || 0) + 1
  }
  const setAside = rows.filter((m) => m.tier === 'not_a_lead' || m.tier === 'spam')
  return {
    n: real.length,
    before: inbound.filter((m) => isEnquiry(m) && earlier(w)(ms(m.received_at))).length,
    tiers,
    byChannel,
    waiting: real.filter((m) => m.status === 'new').length,
    fromPosts: { n: posted.length, platforms },
    setAside: { n: setAside.length, spam: setAside.filter((m) => m.tier === 'spam').length },
    leads: leadIds(real),
  }
}

/**
 * What the posts did: how many went out, the people who clicked through
 * (link checkers left out), the reactions on them, the best of them, and
 * how far the visitors they brought got: enquiry, then meeting.
 */
export function posts({ items = [], posts: rows = [], numbers = [], links = [], clicks = [], inbound = [], events = [] } = {}, w) {
  const now = inside(w)
  const before = earlier(w)
  const out = rows.filter((p) => p.status === 'published' && now(ms(p.published_at)))

  const people = clicks.filter((c) => !c.bot)
  const peopleNow = people.filter((c) => now(ms(c.at)))
  const bySlug = {}
  for (const c of peopleNow) bySlug[c.slug] = (bySlug[c.slug] || 0) + 1

  /* The newest numbers of each post that went out in the window, added up.
     A post with no numbers yet adds nothing rather than a guess. */
  const latest = Object.fromEntries(numbers.map((m) => [m.post_id, m]))
  const totals = { impressions: 0, reactions: 0, comments: 0, shares: 0, saves: 0 }
  let counted = 0
  for (const p of out) {
    const m = latest[p.id]
    if (!m) continue
    counted += 1
    for (const k of Object.keys(totals)) totals[k] += num(m[k])
  }

  /* The best post by the same weighting as the Tests page, with the clicks
     on our own link standing for the platform's own click count. */
  const title = Object.fromEntries(items.map((i) => [i.id, i]))
  const slugOf = Object.fromEntries(links.map((l) => [`${l.item_id}|${l.platform}`, l.slug]))
  const scored = out
    .map((p) => {
      const slug = p.link_slug || slugOf[`${p.item_id}|${p.platform}`]
      const clicked = slug ? bySlug[slug] || 0 : 0
      return { post: p, clicked, score: engagement({ ...(latest[p.id] || {}), clicks: clicked }) }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
  const top = scored[0]
  const best = top ? {
    title: title[top.post.item_id]?.title || 'A post',
    code: title[top.post.item_id]?.code || null,
    platform: top.post.platform,
    reactions: num(latest[top.post.id]?.reactions),
    comments: num(latest[top.post.id]?.comments),
    clicked: top.clicked,
  } : null

  /* How far the visitors got. Enquiries are the ones the form tagged with
     a post's link; a meeting is one of those leads moving to Meeting
     Scheduled after their enquiry. */
  const asked = (inbound || []).filter((m) => isEnquiry(m) && fromPost(m) && now(ms(m.received_at)))
  const askedAt = new Map()
  for (const m of asked) {
    if (!m.lead_id) continue
    const t = ms(m.received_at)
    if (!askedAt.has(m.lead_id) || t < askedAt.get(m.lead_id)) askedAt.set(m.lead_id, t)
  }
  const met = new Set(events
    .filter((e) => e.to_status === 'Meeting Scheduled' && askedAt.has(e.lead_id) && ms(e.created_at) >= askedAt.get(e.lead_id))
    .map((e) => e.lead_id))

  return {
    out: { n: out.length, before: rows.filter((p) => p.status === 'published' && before(ms(p.published_at))).length },
    clicks: { n: peopleNow.length, before: people.filter((c) => before(ms(c.at))).length, checkers: clicks.filter((c) => c.bot && now(ms(c.at))).length },
    totals,
    counted,
    best,
    path: { posts: out.length, clicks: peopleNow.length, enquiries: asked.length, meetings: met.size },
    leads: [...askedAt.keys()],
  }
}

/** "4 more than the 30 days before", or nothing when both are nought. */
export function versus(n, before, days) {
  if (!n && !before) return ''
  if (n === before) return `the same as the ${days} days before`
  const d = Math.abs(n - before)
  return `${d} ${n > before ? 'more' : 'fewer'} than the ${days} days before`
}

/** A reply figure as words: a rate once there are enough leads, else "4 of 11". */
export function replyFigure(r) {
  if (!r.of) return { big: '0', note: 'nobody was sent anything' }
  if (r.rate !== null) return { big: `${r.rate}%`, note: `${r.n} of the ${r.of} leads written to` }
  return { big: String(r.n), note: `of the ${r.of} lead${r.of === 1 ? '' : 's'} written to` }
}
