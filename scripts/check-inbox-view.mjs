/* ============================================================
   The inbox screen's judgement calls (src/lib/inbox.js), in Node:
   which filter a message falls in, which stage move is offered, and
   the reply drafts. The screen itself is covered by e2e-ui.mjs.

   Run: node scripts/check-inbox-view.mjs
   ============================================================ */

import { FILTERS, counts, suggestedMove, replyDraft, firstName, topicOf, cameFrom } from '../src/lib/inbox.js'

let pass = 0, fail = 0
const expect = (name, ok) => { if (ok) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}`) } }
const section = (t) => console.log(`\n${t}`)

const msg = (o) => ({ status: 'new', tier: 'warm', kind: 'enquiry', channel: 'form', reasons: [], meta: {}, ...o })
const inFilter = (id, m) => FILTERS.find((f) => f.id === id).test(m)

section('Filters')
expect('hot and warm new messages need a person; cold ones do not', inFilter('needs', msg({ tier: 'hot' })) && inFilter('needs', msg({ tier: 'warm' })) && !inFilter('needs', msg({ tier: 'cold' })))
expect('a message dealt with leaves Needs you and lands in Done', !inFilter('needs', msg({ status: 'done' })) && inFilter('done', msg({ status: 'done' })) && inFilter('done', msg({ status: 'ignored' })))
expect('spam is never in All new or Done, only in Spam and Everything', !inFilter('new', msg({ tier: 'spam' })) && !inFilter('done', msg({ tier: 'spam', status: 'done' })) && inFilter('spam', msg({ tier: 'spam' })) && inFilter('all', msg({ tier: 'spam' })))
const c = counts([msg({ tier: 'hot' }), msg({ tier: 'cold' }), msg({ tier: 'spam' }), msg({ tier: 'not_a_lead', kind: 'job_seeker' }), msg({ status: 'done' })])
expect('counts add up per filter', c.needs === 1 && c.new === 3 && c.cold === 1 && c.not === 1 && c.done === 1 && c.spam === 1 && c.all === 5)

section('Stage moves offered')
const lead = (status) => ({ id: 'l1', status })
expect('a booking moves a lead to Meeting Scheduled', suggestedMove(msg({ kind: 'booking', tier: 'hot' }), lead('Contacted'))?.stage === 'Meeting Scheduled')
expect('never backwards: a booking on a lead at Proposal Sent offers nothing', suggestedMove(msg({ kind: 'booking', tier: 'hot' }), lead('Proposal Sent')) === null)
expect('a warm reply to a contacted lead offers Replied', suggestedMove(msg({ kind: 'reply', tier: 'warm' }), lead('Contacted'))?.stage === 'Replied')
expect('a cold reply (a no) offers Lost, unless the lead is already won or lost', suggestedMove(msg({ kind: 'reply', tier: 'cold' }), lead('Contacted'))?.stage === 'Lost'
  && suggestedMove(msg({ kind: 'reply', tier: 'cold' }), lead('Won')) === null)
expect('a reply to a lead already at Meeting Scheduled offers nothing', suggestedMove(msg({ kind: 'reply', tier: 'hot' }), lead('Meeting Scheduled')) === null)
expect('no lead, no move', suggestedMove(msg({ kind: 'reply', tier: 'hot' }), null) === null)
expect('job seekers and pitches never move a lead', suggestedMove(msg({ kind: 'job_seeker', tier: 'not_a_lead' }), lead('New Lead')) === null
  && suggestedMove(msg({ kind: 'supplier_pitch', tier: 'not_a_lead' }), lead('New Lead')) === null)

section('Reply drafts')
const warm = replyDraft(msg({ from_name: 'Priya Shah', reasons: ['Mentions spreadsheets and reports'], subject: 'Enquiry from the site' }), { bookingUrl: 'https://cal.com/nabl/30min' })
expect('a warm enquiry gets a call offer, by first name, on their topic, with the booking link', /^Hi Priya,/.test(warm.body) && /about spreadsheets and reports/.test(warm.body) && /cal\.com\/nabl\/30min/.test(warm.body))
expect('the form\'s stock subject is replaced with a real one', warm.subject === 'Your enquiry to n.abl')
const cold = replyDraft(msg({ tier: 'cold', from_name: '' }))
expect('a cold enquiry asks a question instead of offering a call, and says Hello with no name', /^Hello,/.test(cold.body) && /what takes up the most time/.test(cold.body) && !/30-minute call/.test(cold.body))
const unlinked = replyDraft(msg({}), {}).body
expect('without a booking link it asks for times, and never invents a link', /two or three times/.test(unlinked) && !/https?:/.test(unlinked) && !/two or three times/.test(warm.body))
const no = replyDraft(msg({ kind: 'reply', tier: 'cold', subject: 'Re: Your spreadsheets', from_name: 'Sam' }))
expect('a no is thanked and promised no follow-up, keeping their subject', /I won't follow up/.test(no.body) && no.subject === 'Re: Your spreadsheets')
const booked = replyDraft(msg({ kind: 'booking', tier: 'hot', from_name: 'Jo', meta: { start: '2027-01-12T10:00:00Z' } }))
expect('a booking gets a short prep note with the day', /Thanks for booking/.test(booked.body) && /January/.test(booked.body) && /Tuesday/.test(booked.subject))
expect('spam, pitches, robots and opt-outs get no draft', ['spam', 'supplier_pitch', 'auto_reply', 'bounce', 'unsubscribe', 'form_copy'].every((k) => replyDraft(msg({ kind: k })) === null))
expect('no draft promises a response time or a price', [warm, cold, no, booked].every((d) => !/within \d|£|\bhours?\b/i.test(d.body)))

section('Small helpers')
expect('first names: real ones kept, junk refused', firstName('Jo Bloggs') === 'Jo' && firstName("O'Neill") === "O'Neill" && firstName('x_99') === '' && firstName('http://spam') === '')
expect('the topic comes from the "Mentions" reason', topicOf(msg({ reasons: ['Business address', 'Mentions Excel and reporting'] })) === 'Excel and reporting' && topicOf(msg({})) === '')
expect('campaign tags read as one short line', cameFrom(msg({ meta: { utm: { utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'c0042' } } })) === 'linkedin · social · c0042' && cameFrom(msg({})) === '')

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
