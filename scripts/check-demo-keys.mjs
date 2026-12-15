/* ============================================================
   demo-keys — sending a lead a demo code from the CRM.

   The function's logic (supabase/functions/demo-keys/demo.mjs) against
   stand-ins for the demo server, the send gate and the database. The
   things that matter: a lead the gate refuses never gets a code, only one
   code is ever out per lead, and what comes back from the demo server is
   counts, not the prospect's data or their team's names.

   Usage: node scripts/check-demo-keys.mjs
   ============================================================ */

import { runAction, demoView, summaryOf, Refusal } from '../supabase/functions/demo-keys/demo.mjs'

let fails = 0
const ok = (label, cond, detail) => {
  if (cond) console.log(`  ok    ${label}`)
  else { fails++; console.log(`  FAIL  ${label}`); if (detail !== undefined) console.log(`        ${JSON.stringify(detail)}`) }
}

const NOW = new Date('2026-12-15T12:00:00Z')
const KEY_ID = '0b9a1c3e-1111-4222-8333-444455556666'

function world({ gate = true, lead = {} } = {}) {
  const calls = []
  const row = {
    id: 'lead-1', company: 'Wayne Logistics', website: 'waynelogistics.example', status: 'Replied',
    demo_key_id: null, demo_product: null, demo_key_prefix: null, demo_sent_at: null, demo_expires_at: null,
    demo_first_opened_at: null, demo_last_used_at: null, demo_summary: null, ...lead,
  }
  const deps = {
    now: () => NOW,
    gate: async (id, email) => { calls.push(['gate', id, email]); return gate },
    save: async (id, cols) => { calls.push(['save', id, cols]); Object.assign(row, cols); return { ...row } },
    api: async (path, init = {}) => {
      calls.push(['api', init.method ?? 'GET', path, init.body])
      if (path === '/keys' && init.method === 'POST') {
        return {
          key: 'DEMO-ABCD-EFGH-JKMN', magic_link: 'https://nabl.agency/demo/crm/#key=DEMO-ABCD-EFGH-JKMN',
          links: { crm: 'https://nabl.agency/demo/crm/#key=DEMO-ABCD-EFGH-JKMN' },
          email: { subject: 'Your demo', body: 'Hello', mailto: 'mailto:x' }, crm_building: true,
          record: { id: KEY_ID, key_prefix: 'DEMO', expires_at: '2026-12-29T12:00:00.000Z' },
        }
      }
      if (path.endsWith('/summary')) {
        return {
          key: { id: KEY_ID, prefix: 'DEMO', products: ['crm'], expires_at: '2026-12-29T12:00:00.000Z', revoked_at: null, last_used_at: '2026-12-16T09:00:00.000Z' },
          activity: { first_opened_at: '2026-12-15T15:00:00.000Z', last_opened_at: '2026-12-16T08:00:00.000Z', browsers: 2, members: ['Lucius Fox', 'Jordan'], counts: { crm_opened: 5 } },
          reception: null,
          crm: { workspaces: 1, name: 'Wayne Logistics', industry: 'services', niche: 'logistics', setup: 'done', changes: 37, people: ['Lucius Fox', 'Jordan'], last_change_at: '2026-12-16T10:30:00.000Z' },
        }
      }
      if (path.endsWith('/extend')) return { ok: true, key: { expires_at: '2027-01-05T12:00:00.000Z' } }
      if (path.endsWith('/revoke')) return { ok: true }
      throw new Refusal(404, 'No such key.')
    },
  }
  return { row, deps, calls }
}

const issue = (w, body = {}) => runAction({
  action: 'issue', lead: { ...w.row }, user: { email: 'alex@nabl.agency' },
  body: { products: ['crm'], person_name: 'Lucius Fox', email: 'Lucius@WayneLogistics.example', ...body },
}, w.deps)

const refused = async (p) => { try { await p; return null } catch (e) { return e } }

console.log('\nISSUING A CODE')
{
  const w = world()
  const r = await issue(w)
  ok('the code comes back once, with the links and the email draft',
    r.key === 'DEMO-ABCD-EFGH-JKMN' && r.links.crm.includes('#key=') && r.email.subject === 'Your demo')
  const gateAt = w.calls.findIndex((c) => c[0] === 'gate')
  const issueAt = w.calls.findIndex((c) => c[0] === 'api' && c[2] === '/keys')
  ok('the send gate is asked before the code is issued', gateAt >= 0 && gateAt < issueAt, w.calls.map((c) => c[0]))
  ok('the gate is asked about the address the email goes to', w.calls[gateAt]?.[2] === 'lucius@waynelogistics.example')
  const sent = w.calls[issueAt][3]
  ok('the demo server is given the lead id, the company and the website to build from',
    sent.crm_lead_id === 'lead-1' && sent.company === 'Wayne Logistics' && sent.website === 'waynelogistics.example')
  ok('and who issued it', sent.issued_by === 'crm: alex@nabl.agency')
  ok('the lead keeps the code\'s id and prefix, never the code',
    w.row.demo_key_id === KEY_ID && w.row.demo_key_prefix === 'DEMO' && !JSON.stringify(w.row).includes('ABCD-EFGH'))
  ok('and when it was sent and when it stops working',
    w.row.demo_sent_at === NOW.toISOString() && w.row.demo_expires_at === '2026-12-29T12:00:00.000Z')
  ok('the view says it is live', r.demo.live === true && r.demo.products.join() === 'crm')
}
{
  const w = world({ gate: false })
  const e = await refused(issue(w))
  ok('a lead the gate refuses gets no code', e instanceof Refusal && e.status === 403 && !w.calls.some((c) => c[2] === '/keys'))
  ok('and the refusal says where to look', /Compliance tab/.test(e?.message ?? ''))
  ok('and nothing is written on the lead', !w.calls.some((c) => c[0] === 'save'))
}
{
  const w = world()
  ok('no demo chosen is refused', (await refused(issue(w, { products: [] })))?.status === 400)
  ok('a product that does not exist is ignored, not sent on', (await refused(issue(w, { products: ['crm-pro'] })))?.status === 400)
  ok('no name is refused', (await refused(issue(w, { person_name: ' ' })))?.status === 400)
  ok('an address that is not one is refused', (await refused(issue(w, { email: 'lucius at wayne' })))?.status === 400)
  ok('and none of those reached the demo server', !w.calls.some((c) => c[0] === 'api'))
}
{
  const w = world()
  await issue(w, { products: ['reception'] })
  const sent = w.calls.find((c) => c[2] === '/keys')[3]
  ok('a receptionist-only code does not ask the demo server to read the website', sent.website === undefined)
  await issue(w, { products: ['reception'], days: 365, replace: true })
  ok('a code lasts 30 days at most', w.calls.filter((c) => c[2] === '/keys')[1][3].days === 30)
}

console.log('\nONE CODE AT A TIME')
{
  const w = world({ lead: { demo_key_id: KEY_ID, demo_key_prefix: 'OLDC', demo_expires_at: '2026-12-20T12:00:00.000Z', demo_product: 'crm' } })
  const e = await refused(issue(w))
  ok('a lead with a live code is not sent a second one by accident', e?.status === 409 && /OLDC/.test(e.message))
  await issue(w, { replace: true })
  const revokeAt = w.calls.findIndex((c) => c[2] === `/keys/${KEY_ID}/revoke`)
  ok('sending a new one on purpose revokes the old code', revokeAt > 0)
  ok('after the new one exists, so the lead is never left with none',
    revokeAt > w.calls.findIndex((c) => c[2] === '/keys'))
  ok('and what the old code was used for is cleared', w.row.demo_summary === null && w.row.demo_first_opened_at === null)
}
{
  const w = world({ lead: { demo_key_id: KEY_ID, demo_key_prefix: 'OLDC', demo_expires_at: '2026-12-01T12:00:00.000Z', demo_product: 'crm' } })
  const r = await issue(w)
  ok('an expired code does not stand in the way of a new one', r.key === 'DEMO-ABCD-EFGH-JKMN')
  ok('and is not revoked again', !w.calls.some((c) => c[0] === 'api' && c[2].endsWith('/revoke')))
}

console.log('\nWHAT THEY DID')
{
  const w = world({ lead: { demo_key_id: KEY_ID, demo_key_prefix: 'DEMO', demo_expires_at: '2026-12-29T12:00:00.000Z', demo_product: 'crm' } })
  const r = await runAction({ action: 'status', lead: { ...w.row }, body: {} }, w.deps)
  ok('first opened comes from the demo server', r.demo.first_opened_at === '2026-12-15T15:00:00.000Z')
  ok('last used is the latest of opening, using and changing', r.demo.last_used_at === '2026-12-16T10:30:00.000Z')
  ok('the summary says what it was built for and how much they did',
    r.demo.summary.crm.business === 'Wayne Logistics' && r.demo.summary.crm.changes === 37 && r.demo.summary.crm.set_up === true)
  ok('people are counted, not named', r.demo.summary.people === 2 && r.demo.summary.crm.people === 2
    && !JSON.stringify(w.row.demo_summary).includes('Jordan') && !JSON.stringify(w.row.demo_summary).includes('Lucius'))
}
{
  const w = world({ lead: { demo_key_id: KEY_ID, demo_key_prefix: 'DEMO', demo_expires_at: '2026-12-29T12:00:00.000Z', demo_product: 'crm',
    demo_first_opened_at: '2026-12-15T15:00:00.000Z', demo_summary: { browsers: 1 } } })
  w.deps.api = async () => { throw new Refusal(502, 'The demo server is not answering. Try again in a minute.') }
  const r = await runAction({ action: 'status', lead: { ...w.row }, body: {} }, w.deps)
  ok('with the demo server down, the last report is still shown', r.demo.first_opened_at === '2026-12-15T15:00:00.000Z')
  ok('and it says the report is not fresh', /not answering/.test(r.warning ?? ''))
}
{
  const w = world()
  const r = await runAction({ action: 'status', lead: { ...w.row }, body: {} }, w.deps)
  ok('a lead with no code has no demo, and the demo server is not asked', r.demo === null && w.calls.length === 0)
}

console.log('\nEXTEND AND REVOKE')
{
  const w = world({ lead: { demo_key_id: KEY_ID, demo_key_prefix: 'DEMO', demo_expires_at: '2026-12-20T12:00:00.000Z', demo_product: 'crm' } })
  const r = await runAction({ action: 'extend', lead: { ...w.row }, body: { days: 7 } }, w.deps)
  ok('extending moves the end date to the demo server\'s', r.demo.expires_at === '2027-01-05T12:00:00.000Z')
  const v = await runAction({ action: 'revoke', lead: { ...w.row }, body: {} }, w.deps)
  ok('revoking stops it and says so', v.demo.revoked === true && v.demo.live === false && w.calls.some((c) => c[2] === `/keys/${KEY_ID}/revoke`))
  const e = await refused(runAction({ action: 'extend', lead: { ...world().row }, body: {} }, w.deps))
  ok('a lead with no code cannot be extended', e?.status === 404)
}

console.log('\nTHE VIEW')
ok('a lead with no code shows no demo', demoView({ id: 'x' }) === null)
ok('an expired code is not live', demoView({ demo_key_id: KEY_ID, demo_expires_at: '2026-12-01T00:00:00Z' }, NOW.getTime()).live === false)
ok('a summary with no CRM or receptionist report is still a summary', summaryOf({ key: {}, activity: {} }, NOW).people === 0)

console.log(fails ? `\n${fails} failed` : '\nall demo-keys checks passed')
process.exit(fails ? 1 : 0)
