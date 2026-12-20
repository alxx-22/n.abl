/* The outreach and engagement figures on Reports (src/lib/engagement.js).

   What has to hold: each figure counts only rows that exist and only in its
   window; a reply is someone answering after we wrote, not before, and not
   an out-of-office; a meeting is counted once however it was booked; a
   link checker is not a person; and a rate is quoted only over enough
   leads to mean something.

   Usage: node scripts/check-engagement.mjs */

import { windowOf, outreach, enquiries, posts, versus, replyFigure, fromPost, RATE_FROM } from '../src/lib/engagement.js'

let pass = 0
let fail = 0
function check(label, ok, detail = '') {
  if (ok) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`) }
}
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())

const NOW = Date.parse('2026-12-20T12:00:00Z')
const ago = (days, hours = 0) => new Date(NOW - days * 86_400_000 - hours * 3_600_000).toISOString()
const w = windowOf(30, NOW)

console.log('\nTHE WINDOW\n')
check('thirty days back, and thirty more before that', w.start === NOW - 30 * 86_400_000 && w.before === NOW - 60 * 86_400_000)

console.log('\nOUTREACH\n')
{
  const sends = [
    { lead_id: 'a', channel: 'email', sent_at: ago(10) },
    { lead_id: 'a', channel: 'email', sent_at: ago(3) }, // a follow-up: still one lead
    { lead_id: 'b', channel: 'phone', sent_at: ago(5) },
    { lead_id: 'c', channel: 'post', sent_at: ago(20) },
    { lead_id: 'd', channel: 'email', sent_at: ago(8) },
    { lead_id: null, channel: 'email', sent_at: ago(2) }, // a lead since deleted
    { lead_id: 'e', channel: 'email', sent_at: ago(40) }, // the 30 days before
    { lead_id: 'f', channel: 'email', sent_at: ago(70) }, // before both
  ]
  const inbound = [
    { id: 'm1', lead_id: 'a', kind: 'reply', received_at: ago(9) },
    { id: 'm2', lead_id: 'b', kind: 'reply', received_at: ago(6) }, // wrote before we called: not a reply to us
    { id: 'm3', lead_id: 'c', kind: 'auto_reply', received_at: ago(19) }, // out of office
    { id: 'm4', lead_id: 'd', kind: 'unsubscribe', received_at: ago(7) },
    { id: 'm5', lead_id: 'e', kind: 'reply', received_at: ago(4) }, // written to before the window
    { id: 'm6', lead_id: 'g', kind: 'booking', received_at: ago(1) },
    { id: 'm7', lead_id: null, kind: 'booking', received_at: ago(2) }, // someone new
    { id: 'm8', lead_id: 'a', kind: 'booking', received_at: ago(2) },
  ]
  const events = [
    { lead_id: 'c', to_status: 'Replied', created_at: ago(15) }, // a letter answered by phone, moved by hand
    { lead_id: 'a', to_status: 'Meeting Scheduled', created_at: ago(2) }, // the same meeting as m8
    { lead_id: 'h', to_status: 'Meeting Scheduled', created_at: ago(45) }, // the 30 days before
    { lead_id: 'd', to_status: 'Contacted', created_at: ago(8) },
  ]
  const suppression = [
    { reason: 'opt_out_link', source_lead_id: 'd', suppressed_at: ago(7) },
    { reason: 'hard_bounce', source_lead_id: 'x', suppressed_at: ago(12) },
    { reason: 'complaint', source_lead_id: null, suppressed_at: ago(1) },
    { reason: 'tps_ctps', source_lead_id: 'y', suppressed_at: ago(3) }, // screening, not an answer
    { reason: 'manual', source_lead_id: 'z', suppressed_at: ago(3) },
    { reason: 'reply_asking_to_stop', source_lead_id: 'q', suppressed_at: ago(35) },
  ]
  const o = outreach({ sends, inbound, events, suppression }, w)
  check('every message in the window is counted, follow-ups included', o.sent.n === 6, o.sent.n)
  check('and the one in the 30 days before, apart', o.sent.before === 1, o.sent.before)
  check('split by how it went', o.sent.byChannel.email === 4 && o.sent.byChannel.phone === 1 && o.sent.byChannel.post === 1, JSON.stringify(o.sent.byChannel))
  check('to four leads (a deleted lead is a message, not a lead)', same(o.sent.leads, ['a', 'b', 'c', 'd']), o.sent.leads.join())
  check('a reply after our first message counts', o.replied.leads.includes('a'))
  check('a message that came before we wrote does not', !o.replied.leads.includes('b'))
  check('a move to Replied counts, for answers that came another way', o.replied.leads.includes('c'))
  check('an out-of-office and an unsubscribe are not replies', !o.replied.leads.includes('d'))
  check('a reply to a message sent before the window is not this window\'s', !o.replied.leads.includes('e'))
  check('two of four replied', o.replied.n === 2 && o.replied.of === 4, `${o.replied.n} of ${o.replied.of}`)
  check('which way worked: by the channel of each lead\'s first message',
    o.sent.ways.email.leads === 2 && o.sent.ways.email.replied === 1 && o.sent.ways.post.replied === 1 && o.sent.ways.phone.replied === 0
      && same(o.sent.ways.email.ids, ['a', 'd']),
    JSON.stringify(o.sent.ways))
  check(`no rate over fewer than ${RATE_FROM} leads`, o.replied.rate === null)
  check('a booking and the move it led to are one meeting; someone new still counts', o.meetings.n === 3, `${o.meetings.n}: ${o.meetings.leads.join()}`)
  check('the meeting leads are the ones with a lead to open', same(o.meetings.leads, ['a', 'g']), o.meetings.leads.join())
  check('a meeting in the 30 days before is counted apart', o.meetings.before === 1, o.meetings.before)
  check('stops by reason: asked, bounced, complained', o.stopped.asked === 1 && o.stopped.bounced === 1 && o.stopped.complained === 1, JSON.stringify(o.stopped))
  check('TPS screening and rows added by hand are not someone answering', o.stopped.n === 3)
  check('the stop in the 30 days before is counted apart', o.stopped.before === 1)
  check('the stopped leads that exist can be opened', same(o.stopped.leads, ['d', 'x']))

  const noInbox = outreach({ sends, inbound: null, events, suppression }, w)
  check('without the inbox, replies come from the stage history alone (Replied, or straight to a meeting), and it says so',
    same(noInbox.replied.leads, ['a', 'c']) && noInbox.replied.fromInbox === false, noInbox.replied.leads.join())

  // Enough leads for a rate.
  const many = Array.from({ length: RATE_FROM + 10 }, (_, k) => ({ lead_id: `l${k}`, channel: 'email', sent_at: ago(10) }))
  const answered = many.slice(0, 10).map((s, k) => ({ id: `r${k}`, lead_id: s.lead_id, kind: 'reply', received_at: ago(9) }))
  const rated = outreach({ sends: many, inbound: answered, events: [], suppression: [] }, w)
  check(`a rate once there are ${RATE_FROM} leads or more`, rated.replied.rate === 25, rated.replied.rate)

  // A LinkedIn message is one more way of writing, counted like the others.
  const viaLinkedIn = outreach({
    sends: [
      { lead_id: 'k', channel: 'linkedin', sent_at: ago(6) },
      { lead_id: 'k', channel: 'email', sent_at: ago(4) }, // a later email: k was still first reached on LinkedIn
      { lead_id: 'm', channel: 'linkedin', sent_at: ago(3) },
    ],
    inbound: [{ id: 'r1', lead_id: 'k', kind: 'reply', received_at: ago(2) }],
    events: [],
    suppression: [],
  }, w)
  check('a LinkedIn message is counted on its own line', viaLinkedIn.sent.byChannel.linkedin === 2 && viaLinkedIn.sent.byChannel.email === 1,
    JSON.stringify(viaLinkedIn.sent.byChannel))
  check('a lead first reached on LinkedIn counts there, and so does its reply',
    viaLinkedIn.sent.ways.linkedin.leads === 2 && viaLinkedIn.sent.ways.linkedin.replied === 1 && viaLinkedIn.sent.ways.email.leads === 0,
    JSON.stringify(viaLinkedIn.sent.ways))
}

console.log('\nWHAT CAME IN\n')
{
  const utm = (source, campaign = 'c0042') => ({ utm: { utm_source: source, utm_medium: 'social', utm_campaign: campaign } })
  const inbound = [
    { id: 1, channel: 'form', kind: 'enquiry', tier: 'hot', status: 'new', lead_id: 'p', received_at: ago(2), meta: utm('linkedin') },
    { id: 2, channel: 'email', kind: 'enquiry', tier: 'warm', status: 'done', lead_id: null, received_at: ago(4), meta: {} },
    { id: 3, channel: 'form', kind: 'enquiry', tier: 'cold', status: 'new', lead_id: null, received_at: ago(6), meta: utm('threads', 'c0099') },
    { id: 4, channel: 'booking', kind: 'booking', tier: 'hot', status: 'done', lead_id: 'q', received_at: ago(1), meta: {} },
    { id: 5, channel: 'email', kind: 'reply', tier: 'warm', status: 'new', lead_id: 'r', received_at: ago(3), meta: {} }, // outreach answered
    { id: 6, channel: 'email', kind: 'job_seeker', tier: 'not_a_lead', status: 'new', lead_id: null, received_at: ago(3), meta: {} },
    { id: 7, channel: 'form', kind: 'spam', tier: 'spam', status: 'ignored', lead_id: null, received_at: ago(3), meta: {} },
    { id: 8, channel: 'form', kind: 'enquiry', tier: 'warm', status: 'done', lead_id: null, received_at: ago(33), meta: {} },
    // Someone else's tagged link: social, but not one of our pieces.
    { id: 9, channel: 'form', kind: 'enquiry', tier: 'warm', status: 'new', lead_id: null, received_at: ago(5), meta: { utm: { utm_source: 'facebook', utm_medium: 'social', utm_campaign: 'spring-sale' } } },
  ]
  const e = enquiries(inbound, w)
  check('enquiries and bookings are new business; a reply is not', e.n === 5, e.n)
  check('by how warm the sorting judged them', e.tiers.hot === 2 && e.tiers.warm === 2 && e.tiers.cold === 1, JSON.stringify(e.tiers))
  check('by the way they came in', e.byChannel.form === 3 && e.byChannel.email === 1 && e.byChannel.booking === 1, JSON.stringify(e.byChannel))
  check('the ones still waiting in the inbox', e.waiting === 3, e.waiting)
  check('job seekers and spam are set aside, and counted as such', e.setAside.n === 2 && e.setAside.spam === 1)
  check('from our posts only when the link was ours', e.fromPosts.n === 2 && e.fromPosts.platforms.linkedin === 1 && e.fromPosts.platforms.threads === 1, JSON.stringify(e.fromPosts))
  check('the 30 days before are counted apart', e.before === 1, e.before)
  check('a link of ours needs our medium and a piece code', fromPost({ meta: utm('x') }) && !fromPost({ meta: { utm: { utm_medium: 'email', utm_campaign: 'c0042' } } }) && !fromPost({}))
}

console.log('\nWHAT THE POSTS DID\n')
{
  const items = [{ id: 'i1', code: 'c0042', title: 'The follow-up nobody sends' }, { id: 'i2', code: 'c0043', title: 'Three signs' }]
  const rows = [
    { id: 'p1', item_id: 'i1', platform: 'linkedin', status: 'published', published_at: ago(5), link_slug: 'aaaaaaaa' },
    { id: 'p2', item_id: 'i2', platform: 'threads', status: 'published', published_at: ago(12), link_slug: 'bbbbbbbb' },
    { id: 'p3', item_id: 'i2', platform: 'x', status: 'published', published_at: ago(40), link_slug: 'cccccccc' },
    { id: 'p4', item_id: 'i2', platform: 'bluesky', status: 'failed', published_at: null, link_slug: null },
  ]
  const numbers = [
    { post_id: 'p1', impressions: 900, reactions: 20, comments: 4, shares: 1, saves: 0 },
    { post_id: 'p2', impressions: 300, reactions: 30, comments: 0, shares: 0, saves: 2 },
    { post_id: 'p3', impressions: 5000, reactions: 200, comments: 50, shares: 9, saves: 9 },
  ]
  const clicks = [
    ...Array.from({ length: 6 }, (_, k) => ({ slug: 'aaaaaaaa', at: ago(4, k), bot: false })),
    { slug: 'aaaaaaaa', at: ago(4), bot: true },
    { slug: 'bbbbbbbb', at: ago(11), bot: false },
    { slug: 'cccccccc', at: ago(39), bot: false },
  ]
  const inbound = [
    { id: 1, kind: 'enquiry', tier: 'warm', lead_id: 'L1', received_at: ago(4), meta: { utm: { utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'c0042' } } },
    { id: 2, kind: 'enquiry', tier: 'spam', lead_id: null, received_at: ago(4), meta: { utm: { utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'c0042' } } },
    { id: 3, kind: 'enquiry', tier: 'hot', lead_id: 'L2', received_at: ago(3), meta: { utm: { utm_source: 'threads', utm_medium: 'social', utm_campaign: 'c0043' } } },
  ]
  const events = [
    { lead_id: 'L1', to_status: 'Meeting Scheduled', created_at: ago(1) },
    { lead_id: 'L2', to_status: 'Meeting Scheduled', created_at: ago(20) }, // before their enquiry: another route
  ]
  const p = posts({ items, posts: rows, numbers, links: [], clicks, inbound, events }, w)
  check('the posts that went out in the window', p.out.n === 2 && p.out.before === 1, `${p.out.n}, before ${p.out.before}`)
  check('people who clicked, link checkers left out', p.clicks.n === 7 && p.clicks.checkers === 1 && p.clicks.before === 1, JSON.stringify(p.clicks))
  check('reactions and the rest, from the posts in the window only', p.totals.reactions === 50 && p.totals.comments === 4 && p.totals.saves === 2 && p.counted === 2, JSON.stringify(p.totals))
  check('the best post by the Tests page\'s weighting, our clicks included', p.best?.code === 'c0042' && p.best.clicked === 6, JSON.stringify(p.best))
  check('the path: posts, clicks, enquiries (spam left out), meetings after the enquiry', JSON.stringify(p.path) === JSON.stringify({ posts: 2, clicks: 7, enquiries: 2, meetings: 1 }), JSON.stringify(p.path))
  check('nothing out, nothing best', posts({}, w).best === null && posts({}, w).path.posts === 0)
}

console.log('\nTHE WORDS\n')
check('more than before', versus(7, 3, 30) === '4 more than the 30 days before')
check('fewer than before', versus(1, 3, 7) === '2 fewer than the 7 days before')
check('the same', versus(2, 2, 90) === 'the same as the 90 days before')
check('nothing to compare', versus(0, 0, 30) === '')
check('a reply count over few leads', replyFigure({ n: 2, of: 4, rate: null }).big === '2' && /of the 4 leads written to/.test(replyFigure({ n: 2, of: 4, rate: null }).note))
check('a rate over enough', replyFigure({ n: 10, of: 40, rate: 25 }).big === '25%')
check('nobody written to', replyFigure({ n: 0, of: 0, rate: null }).note === 'nobody was sent anything')

console.log(`\n  ${pass} passed, ${fail} failed\n`)
process.exit(fail ? 1 : 0)
