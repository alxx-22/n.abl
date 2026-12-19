#!/usr/bin/env node
/* ============================================================
   crm-summarise — checks of the summary function: whose key it is, what
   is sent to a model (never an address or a number), what comes back,
   and the whole request against a fake auth server, database and model.
   Nothing here calls a real model or touches the live project.

   Usage: node scripts/check-crm-summarise.mjs
   ============================================================ */

import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const S = (f) => import(join(ROOT, 'supabase/functions/crm-summarise', f))
const {
  SECRET, DEFAULT_MODEL, detectProvider, settings, scrub, clip, ago,
  leadBrief, pipelineBrief, validateLead, validatePipeline,
} = await S('summarise.mjs')
const { handle, resetLimits, overLimit } = await S('handler.mjs')

let pass = 0, fail = 0
const ok = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`) }
}
const section = (s) => console.log(`\n${s}`)

/* Shaped like real keys, but made up, and put together from parts so a
   secret scanner reading this file does not take a line for a leaked key. */
const fake = (...parts) => parts.join('')
const GEMINI_KEY = fake('AI', 'za', 'SyD-made-up-key-for-tests-0123456789')
const ANTHROPIC_KEY = fake('sk-', 'ant-', 'api03-made-up-key-for-tests-0123456789')
const OPENAI_KEY = fake('sk-', 'proj-', 'made-up-key-for-tests-0123456789')

/* ---------- whose key ---------- */
section('Whose key it is')
ok('a Google key is Gemini', detectProvider(GEMINI_KEY) === 'gemini')
ok('an Anthropic key is Anthropic', detectProvider(ANTHROPIC_KEY) === 'anthropic')
ok('an OpenAI project key is OpenAI', detectProvider(OPENAI_KEY) === 'openai')
ok('CRM_AI_PROVIDER overrides the shape', detectProvider(GEMINI_KEY, 'Anthropic') === 'anthropic')
ok('an unknown CRM_AI_PROVIDER is refused', detectProvider(GEMINI_KEY, 'grok') === null)
ok('an unrecognised key is nobody\'s', detectProvider('gsk_made-up-key-for-tests-0123456789') === null)

section('Switched on or off')
{
  const off = (env) => settings(env)
  ok('no secret: off, naming the secret', !off({}).on && off({}).reason.includes(SECRET))
  for (const p of ['PASTE_YOUR_KEY_HERE', 'replace-me-with-the-real-key', 'your-api-key-goes-here', '<the key>', 'xxxxxxxxxxxxxxxxxxxxxxxx', 'placeholder-until-alex-adds-one', 'TODO add the key here please']) {
    ok(`placeholder "${p}" is off`, !off({ [SECRET]: p }).on && /placeholder/.test(off({ [SECRET]: p }).reason))
  }
  ok('a short value is off', !off({ [SECRET]: 'AIza123' }).on)
  ok('a key with a space in it is off', !off({ [SECRET]: `${GEMINI_KEY} x` }).on)
  ok('surrounding whitespace is forgiven', off({ [SECRET]: `  ${GEMINI_KEY}\n` }).on)
  const unknown = off({ [SECRET]: 'gsk_made-up-key-for-tests-0123456789' })
  ok('an unrecognised key is off and says how to fix it', !unknown.on && /CRM_AI_PROVIDER/.test(unknown.reason))
  ok('a bad CRM_AI_PROVIDER is off', !off({ [SECRET]: GEMINI_KEY, CRM_AI_PROVIDER: 'grok' }).on)
  ok('a bad CRM_AI_MODEL is off', !off({ [SECRET]: GEMINI_KEY, CRM_AI_MODEL: 'flash; rm -rf' }).on)
  const g = off({ [SECRET]: GEMINI_KEY })
  ok('a Google key is on with the default Gemini model', g.on && g.provider === 'gemini' && g.model === DEFAULT_MODEL.gemini)
  const a = off({ [SECRET]: ANTHROPIC_KEY, CRM_AI_MODEL: 'claude-haiku-5-5' })
  ok('CRM_AI_MODEL chooses the model', a.on && a.provider === 'anthropic' && a.model === 'claude-haiku-5-5')
  ok('the off answer never holds the key', !JSON.stringify(off({ [SECRET]: 'gsk_made-up-key-for-tests-0123456789' })).includes('gsk_'))
}

/* ---------- what is sent ---------- */
section('Masking')
ok('an email address is masked', scrub('write to jo.bloggs@example.co.uk today') === 'write to [email] today')
ok('a UK mobile is masked', scrub('ring 07700 900123 after 2') === 'ring [phone] after 2')
ok('an international number is masked', scrub('or +44 (0)116 496 0123') === 'or [phone]')
ok('a date is left alone', scrub('met on 2026-12-19') === 'met on 2026-12-19')
ok('a size band is left alone', scrub('11-50 staff') === '11-50 staff')
ok('money is left alone', scrub('quoted £12,000 for 0.5 days') === 'quoted £12,000 for 0.5 days')
ok('clip folds lines and adds an ellipsis', clip('a\n\nb  c'.repeat(20), 10).length <= 10 && clip('a\n\nb  c'.repeat(20), 10).endsWith('…') && clip('a\nb', 10) === 'a b')

section('A lead as the model sees it')
const NOW = Date.parse('2026-12-19T09:00:00Z')
const LEAD_ID = '11111111-2222-4333-8444-555555555555'
const lead = {
  id: LEAD_ID, company: 'Harbour & Vale Joinery', website: 'https://harbourvale.example', industry: 'Construction',
  location: 'Leicester', estimated_size: '11-50', business_type: 'Limited company', status: 'Follow Up Required',
  lead_score: 72, owner_name: 'Alex', marketing_status: 'permitted', lawful_basis: 'legitimate_interests', opt_out: false,
  signals: 'Hiring an office manager; quotes still done in Excel.',
  notes: 'Spoke to the director, mobile 07700 900456, email dir@harbourvale.example. Wants a call in January.',
  created_at: '2026-11-02T10:00:00Z', updated_at: '2026-12-12T15:00:00Z', last_activity_at: '2026-12-12T15:00:00Z',
}
const contacts = [
  { role: 'Director', email: 'dir@harbourvale.example', phone: '07700 900456', contact_form_url: null },
  { role: 'Office', email: null, phone: null, contact_form_url: 'https://harbourvale.example/contact' },
]
const activities = [
  { activity_type: 'Note', description: 'Asked for pricing on a quoting tool', created_at: '2026-12-12T15:00:00Z' },
  { activity_type: 'Email', description: 'Sent the intro letter', created_at: '2026-12-01T09:00:00Z' },
]
const draft = { subject: 'Quotes without the spreadsheet', body: 'Hello, ...', approved_at: null, created_at: '2026-12-11T10:00:00Z' }
const moves = [{ from_status: 'Contacted', to_status: 'Follow Up Required', created_at: '2026-12-12T15:00:00Z' }]
const sends = [{ channel: 'letter', outcome: 'delivered', sent_at: '2026-12-01T09:00:00Z', approved_at: '2026-12-01T08:00:00Z' }]
{
  const brief = leadBrief({ lead, contacts, activities, draft, moves, sends }, NOW)
  ok('names the company, stage and score', /Harbour & Vale Joinery/.test(brief) && /Stage: Follow Up Required/.test(brief) && /72 out of 100/.test(brief))
  ok('no contact address is sent', !brief.includes('dir@harbourvale.example'))
  ok('no phone number is sent', !brief.includes('07700') && !brief.includes('900456'))
  ok('notes keep their meaning, masked', brief.includes('mobile [phone], email [email]'))
  ok('routes are listed by kind only', /- Director: email, phone/.test(brief) && /- Office: web form/.test(brief))
  ok('says the draft is not approved', /not approved yet/.test(brief))
  ok('gives the stage history', /2026-12-12: Contacted to Follow Up Required/.test(brief))
  ok('says how long since it was touched', /last touched 6 days ago/.test(brief))
  ok('marketing is spelled out', /Marketing: may be contacted; lawful basis legitimate interests/.test(brief))
  const objected = leadBrief({ lead: { ...lead, opt_out: true } }, NOW)
  ok('an objection is unmissable', /OBJECTED: never contact again/.test(objected))
  ok('a lead with nothing else still reads', /Contact routes \(0\):\n- none recorded/.test(objected) && /Activity, newest first \(0\):\n- none/.test(objected))
  ok('ago() reads in days, weeks and months', ago('2026-12-18T09:00:00Z', NOW) === 'yesterday' && ago('2026-11-19T09:00:00Z', NOW) === '4 weeks ago' && ago('2026-06-19T09:00:00Z', NOW) === '6 months ago' && ago(null, NOW) === 'unknown')
}

section('The pipeline as the model sees it')
const pipeLeads = [
  { id: 'a', company: 'Alder Bakery', status: 'New Lead', lead_score: 90, owner_name: 'Alex', location: 'Derby', marketing_status: 'permitted', updated_at: '2026-12-18T09:00:00Z' },
  { id: 'b', company: 'Birch Dental', status: 'Replied', lead_score: 40, owner_name: '', location: 'Leicester', marketing_status: 'permitted', updated_at: '2026-12-17T09:00:00Z' },
  { id: 'c', company: 'Cedar Lettings', status: 'Replied', lead_score: 80, owner_name: 'Alex', location: '', marketing_status: 'do_not_contact', updated_at: '2026-12-10T09:00:00Z' },
  { id: 'd', company: 'Damson Events', status: 'Lost', lead_score: 99, owner_name: 'Alex', location: 'Nottingham', marketing_status: 'opted_out', opt_out: true, updated_at: '2026-10-01T09:00:00Z' },
]
{
  const routes = new Map([['b', { email: true }], ['c', { form: true }]])
  const { text, refs } = pipelineBrief({ leads: pipeLeads, activities: [{ lead_id: 'b', activity_type: 'Reply', description: 'Yes, call me on 0116 496 0999', created_at: '2026-12-17T09:00:00Z' }], routes }, NOW)
  ok('a reply waiting comes first, higher score first', refs.get('L1') === 'c' && refs.get('L2') === 'b' && refs.get('L3') === 'a' && refs.get('L4') === 'd')
  ok('counts every stage', /Replied 2, New Lead 1, Lost 1/.test(text))
  ok('gives each lead its route without the address', /L2 \| Birch Dental \| Replied \| 40 \| unassigned \| 2 days ago \| email \| permitted/.test(text))
  ok('a post-only lead says so', /L3 \| Alder Bakery .* \| post only \| permitted/.test(text))
  ok('an objection reads as objected', /L4 \| Damson Events .* \| objected/.test(text))
  ok('activity names the lead and masks a number', /Birch Dental · Reply: Yes, call me on \[phone\]/.test(text))
  const capped = pipelineBrief({ leads: pipeLeads }, NOW, 2)
  ok('a long pipeline lists the most pressing', capped.refs.size === 2 && /\(The 2 most pressing are listed\.\)/.test(capped.text))
}

/* ---------- what comes back ---------- */
section('Answers')
{
  ok('a lead answer needs a summary', !validateLead({ highlights: ['x'] }).ok)
  const v = validateLead({ summary: '  A joinery firm.  ', highlights: ['a', '', 7, 'b', 'c', 'd', 'e'], next_step: 'Call in January', watch: 'not a list' })
  ok('a lead answer is tidied', v.ok && v.value.summary === 'A joinery firm.' && v.value.highlights.join() === 'a,b,c,d' && v.value.watch.length === 0)
  ok('long text is clipped', validateLead({ summary: 'x'.repeat(5000) }).value.summary.length === 900)
  const refs = new Map([['L1', 'c'], ['L2', 'b'], ['L3', 'a']])
  const p = validatePipeline({ headline: 'Two replies wait.', focus: [{ ref: 'L9', why: 'made up' }, { ref: 'l2', why: 'replied' }, { ref: 'L2', why: 'again' }, { ref: 'L1', why: '' }, { ref: 'L3', why: 'hot' }], watch: ['quiet'] }, refs)
  ok('refs it was never given are dropped', p.ok && !p.value.focus.some((f) => f.why === 'made up'))
  ok('each lead appears once, lower case allowed', p.value.focus.map((f) => f.lead_id).join() === 'b,a')
  ok('a pipeline answer needs a headline', !validatePipeline({ focus: [] }, refs).ok)
  const many = validatePipeline({ headline: 'h', focus: Array.from({ length: 9 }, (_, i) => ({ ref: `L${i + 1}`, why: 'w' })) }, new Map(Array.from({ length: 9 }, (_, i) => [`L${i + 1}`, `id${i}`])))
  ok('at most five leads in focus', many.value.focus.length === 5)
}

/* ---------- the whole request ---------- */
const URL_ = 'https://project.example.supabase.co'
const ANON = 'anon-key-for-tests'
const TOKEN = 'Bearer session-token-for-tests'
const TEAM_USER = { id: 'u-team', email: 'team@example.com', app_metadata: { team: true } }

/** A fake world: the auth server, the database and the model, each
    answering from what the test puts in. Every request is kept. */
function world({ user = TEAM_USER, leads = [lead], model } = {}) {
  const calls = []
  const reply = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  const fetch = async (url, init = {}) => {
    const u = String(url)
    const headers = Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v]))
    const body = init.body ? JSON.parse(init.body) : null
    calls.push({ url: u, headers, body })
    if (u === `${URL_}/auth/v1/user`) return user ? reply(200, user) : reply(401, { msg: 'bad jwt' })
    if (u.startsWith(`${URL_}/rest/v1/`)) {
      const table = u.slice(`${URL_}/rest/v1/`.length).split('?')[0]
      const q = decodeURIComponent(u.split('?')[1] || '')
      if (table === 'sales_leads') return reply(200, q.includes('id=eq.') ? leads.filter((l) => q.includes(`id=eq.${l.id}`)) : leads)
      if (table === 'sales_contacts') return reply(200, contacts.map((c) => ({ ...c, lead_id: LEAD_ID })))
      if (table === 'sales_activities') return reply(200, activities.map((a) => ({ ...a, lead_id: LEAD_ID })))
      if (table === 'sales_email_drafts') return reply(200, [draft])
      if (table === 'sales_pipeline_events') return reply(200, moves)
      if (table === 'marketing_sends') return reply(200, sends)
      return reply(404, { message: 'no such table' })
    }
    if (!model) throw new Error(`unexpected request to ${u}`)
    return model(u, headers, body)
  }
  return { fetch, calls, modelCalls: () => calls.filter((c) => !c.url.startsWith(URL_)) }
}
const post = (body, { auth = TOKEN, origin = 'https://nabl.agency', method = 'POST' } = {}) => new Request('https://fn.example/crm-summarise', {
  method,
  headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}), ...(origin ? { origin } : {}) },
  body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
})
const env = (extra = {}) => ({ SUPABASE_URL: URL_, SUPABASE_ANON_KEY: ANON, ...extra })
const run = async (body, { w = world(), e = env(), opts } = {}) => {
  const res = await handle(post(body, opts), e, { fetch: w.fetch, now: () => NOW })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch { /* empty body */ }
  return { res, status: res.status, json, text, w }
}

const LEAD_ANSWER = { summary: 'A Leicester joinery firm that asked for quote pricing.', highlights: ['Quotes in Excel'], next_step: 'Call the director in January.', watch: ['Draft not approved'] }
const geminiSays = (json, extra = {}) => () => new Response(JSON.stringify({
  candidates: [{ content: { parts: [{ text: typeof json === 'string' ? json : JSON.stringify(json) }] }, finishReason: 'STOP', ...extra }],
  usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 120 },
}), { status: 200 })

section('Who may call')
resetLimits()
{
  const pre = await handle(new Request('https://fn.example/crm-summarise', { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' } }), env(), { fetch: world().fetch })
  ok('a preflight is answered for a known origin', pre.status === 204 && pre.headers.get('access-control-allow-origin') === 'http://localhost:5173')
  const other = await run({ action: 'status' }, { opts: { origin: 'https://evil.example' } })
  ok('an unknown origin is not echoed', other.res.headers.get('access-control-allow-origin') === 'https://nabl.agency')
  ok('GET is refused', (await run(null, { opts: { method: 'GET' } })).status === 405)
  ok('no session: 401', (await run({ action: 'status' }, { opts: { auth: null } })).status === 401)
  ok('a session the auth server refuses: 401', (await run({ action: 'status' }, { w: world({ user: null }) })).status === 401)
  const outsider = await run({ action: 'lead', lead_id: LEAD_ID }, { w: world({ user: { id: 'u-x', app_metadata: {} } }), e: env({ [SECRET]: GEMINI_KEY }) })
  ok('signed in but not on the team: 403, and no record read', outsider.status === 403 && !outsider.w.calls.some((c) => c.url.includes('/rest/v1/')))
  const asked = await run({ action: 'status' })
  ok('the auth server is asked with the caller\'s session', asked.w.calls[0].url === `${URL_}/auth/v1/user` && asked.w.calls[0].headers.authorization === TOKEN && asked.w.calls[0].headers.apikey === ANON)
  ok('bad JSON: 400', (await run('{nope')).status === 400)
  ok('an unknown action: 400', (await run({ action: 'delete' })).status === 400)
}

section('Status')
{
  const off = await run({ action: 'status' })
  ok('off without a key, saying which secret', off.status === 200 && off.json.on === false && off.json.reason.includes(SECRET))
  const on = await run({ action: 'status' }, { e: env({ [SECRET]: GEMINI_KEY }) })
  ok('on with a key, naming the model', on.json.on === true && on.json.provider === 'gemini' && on.json.model === DEFAULT_MODEL.gemini)
  ok('the key is never in the answer', !on.text.includes(GEMINI_KEY) && !on.text.includes('AIza'))
  ok('status calls no model', on.w.modelCalls().length === 0)
}

section('One lead')
{
  ok('no lead id: 400', (await run({ action: 'lead' }, { e: env({ [SECRET]: GEMINI_KEY }) })).status === 400)
  ok('a made-up id: 400', (await run({ action: 'lead', lead_id: 'L1; drop table' }, { e: env({ [SECRET]: GEMINI_KEY }) })).status === 400)
  const off = await run({ action: 'lead', lead_id: LEAD_ID })
  ok('off: 503 saying how to switch on, and nothing read', off.status === 503 && off.json.off === true && off.json.error.includes(SECRET) && !off.w.calls.some((c) => c.url.includes('/rest/v1/')))
  const missing = await run({ action: 'lead', lead_id: '99999999-2222-4333-8444-555555555555' }, { e: env({ [SECRET]: GEMINI_KEY }), w: world({ model: geminiSays(LEAD_ANSWER) }) })
  ok('a lead it cannot see: 404, and no model asked', missing.status === 404 && missing.w.modelCalls().length === 0)

  const g = await run({ action: 'lead', lead_id: LEAD_ID }, { e: env({ [SECRET]: GEMINI_KEY }), w: world({ model: geminiSays(LEAD_ANSWER) }) })
  ok('Gemini: a summary comes back', g.status === 200 && g.json.summary === LEAD_ANSWER.summary && g.json.next_step === LEAD_ANSWER.next_step, g.text)
  ok('it says which model and when', g.json.provider === 'gemini' && g.json.model === DEFAULT_MODEL.gemini && g.json.generated_at === new Date(NOW).toISOString())
  ok('it says what it was based on', g.json.scope === 'lead' && g.json.lead_id === LEAD_ID && g.json.basis.updated_at === lead.updated_at && g.json.basis.activities === 2 && g.json.basis.contacts === 2)
  const call = g.w.modelCalls()[0]
  ok('Gemini is sent the key in its header, not the address', call.headers['x-goog-api-key'] === GEMINI_KEY && !call.url.includes(GEMINI_KEY) && call.url.includes(`models/${DEFAULT_MODEL.gemini}:generateContent`))
  const prompt = JSON.stringify(call.body)
  ok('the prompt holds the record but no address or number', prompt.includes('Harbour & Vale Joinery') && !prompt.includes('dir@harbourvale.example') && !prompt.includes('900456'))
  ok('the records are read with the caller\'s session', g.w.calls.filter((c) => c.url.includes('/rest/v1/')).every((c) => c.headers.authorization === TOKEN))
  ok('the key is never in the answer', !g.text.includes(GEMINI_KEY))

  const anthropic = (u, h, body) => new Response(JSON.stringify({
    content: [{ type: 'tool_use', name: 'answer', input: LEAD_ANSWER }], stop_reason: 'tool_use', usage: { input_tokens: 800, output_tokens: 100 },
  }), { status: 200 })
  const a = await run({ action: 'lead', lead_id: LEAD_ID }, { e: env({ [SECRET]: ANTHROPIC_KEY }), w: world({ model: anthropic }) })
  const ac = a.w.modelCalls()[0]
  ok('Anthropic: a summary comes back', a.status === 200 && a.json.summary === LEAD_ANSWER.summary && a.json.provider === 'anthropic', a.text)
  ok('Anthropic is asked for the answer as a tool call', ac.url.endsWith('/v1/messages') && ac.headers['x-api-key'] === ANTHROPIC_KEY && ac.body.tool_choice?.name === 'answer' && ac.body.model === DEFAULT_MODEL.anthropic)

  const openai = () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(LEAD_ANSWER) }, finish_reason: 'stop' }], usage: { prompt_tokens: 800, completion_tokens: 100 } }), { status: 200 })
  const o = await run({ action: 'lead', lead_id: LEAD_ID }, { e: env({ [SECRET]: OPENAI_KEY }), w: world({ model: openai }) })
  const oc = o.w.modelCalls()[0]
  ok('OpenAI: a summary comes back', o.status === 200 && o.json.summary === LEAD_ANSWER.summary && o.json.provider === 'openai', o.text)
  ok('OpenAI is sent no temperature, and a schema', oc.headers.authorization === `Bearer ${OPENAI_KEY}` && !('temperature' in oc.body) && oc.body.response_format?.type === 'json_schema')

  const failing = async (model, e = env({ [SECRET]: GEMINI_KEY })) => run({ action: 'lead', lead_id: LEAD_ID }, { e, w: world({ model }) })
  const refused = await failing(() => new Response(JSON.stringify({ error: { message: `API key not valid: ${GEMINI_KEY}` } }), { status: 400 }))
  ok('a refused key says so, without echoing it', refused.status === 502 && refused.json.error.includes(SECRET) && !refused.text.includes(GEMINI_KEY))
  const r401 = await failing(() => new Response('{}', { status: 401 }), env({ [SECRET]: OPENAI_KEY }))
  ok('a 401 from the model is a refused key', r401.status === 502 && r401.json.error.includes('refused'))
  const r404 = await failing(() => new Response('{}', { status: 404 }))
  ok('a model the key cannot use says to set CRM_AI_MODEL', r404.status === 502 && r404.json.error.includes('CRM_AI_MODEL'))
  const busy = await failing(() => new Response('{}', { status: 429 }))
  ok('a busy model: 503', busy.status === 503)
  const slow = await failing(() => { const e = new Error('timed out'); e.name = 'TimeoutError'; throw e })
  ok('no answer in time: 504', slow.status === 504 && /in time/.test(slow.json.error))
  const junk = await failing(geminiSays('Here is your summary: it is good'))
  ok('an answer that is not JSON: 502', junk.status === 502 && /could not be read/.test(junk.json.error))
  const cut = await failing(geminiSays('{"summary": "A joinery', { finishReason: 'MAX_TOKENS' }))
  ok('an answer cut short says so', cut.status === 502 && /cut short/.test(cut.json.error))
  const declined = await failing(geminiSays('', { finishReason: 'SAFETY' }))
  ok('a declined answer: 422', declined.status === 422)
  const empty = await failing(geminiSays({ summary: '', highlights: [] }))
  ok('an answer with no summary: 502', empty.status === 502)
  const fenced = await failing(geminiSays('```json\n' + JSON.stringify(LEAD_ANSWER) + '\n```'))
  ok('an answer in a code fence is still read', fenced.status === 200 && fenced.json.summary === LEAD_ANSWER.summary)
}

section('The pipeline')
{
  const leads = pipeLeads.map((l) => ({ ...l, id: l.id.repeat(8) + '-2222-4333-8444-555555555555' }))
  // The brief orders c, b, a, d: L1 is Cedar Lettings, L2 Birch Dental.
  const answer = { headline: 'Two replies are waiting.', focus: [{ ref: 'L2', why: 'Replied two days ago.' }, { ref: 'L7', why: 'Made up.' }, { ref: 'L1', why: 'Replied, but may not be contacted yet.' }], watch: ['One lead has no route.'] }
  const p = await run({ action: 'pipeline' }, { e: env({ [SECRET]: GEMINI_KEY }), w: world({ leads, model: geminiSays(answer) }) })
  ok('a brief comes back', p.status === 200 && p.json.scope === 'pipeline' && p.json.headline === answer.headline, p.text)
  ok('focus points at real leads, by id and name', p.json.focus.length === 2 && p.json.focus[0].lead_id === leads[1].id && p.json.focus[0].company === 'Birch Dental' && p.json.focus[1].company === 'Cedar Lettings')
  ok('it says what it was based on', p.json.basis.leads === 4 && p.json.basis.activities === 2)
  const prompt = JSON.stringify(p.w.modelCalls()[0].body)
  ok('the brief sends no address or number', !prompt.includes('dir@harbourvale.example') && !prompt.includes('900456'))
  ok('the brief reads only the last fortnight of activity', p.w.calls.some((c) => c.url.includes('sales_activities') && decodeURIComponent(c.url).includes('created_at=gte.2026-12-05')))
  const none = await run({ action: 'pipeline' }, { e: env({ [SECRET]: GEMINI_KEY }), w: world({ leads: [], model: geminiSays(answer) }) })
  ok('an empty pipeline asks no model', none.status === 200 && none.json.empty === true && none.w.modelCalls().length === 0)
}

section('A brake on loops')
{
  resetLimits()
  let blocked = 0
  for (let i = 0; i < 45; i++) if (overLimit('u-loop', NOW + i)) blocked++
  ok('forty in ten minutes, then refused', blocked === 5)
  ok('another person is not held back', !overLimit('u-other', NOW))
  ok('ten minutes later it is free again', !overLimit('u-loop', NOW + 10 * 60_000 + 50))
  resetLimits()
  for (let i = 0; i < 40; i++) overLimit(TEAM_USER.id, NOW)
  const held = await run({ action: 'lead', lead_id: LEAD_ID }, { e: env({ [SECRET]: GEMINI_KEY }), w: world({ model: geminiSays(LEAD_ANSWER) }) })
  ok('the forty-first summary is refused before any model is asked', held.status === 429 && held.w.modelCalls().length === 0)
  const stillStatus = await run({ action: 'status' }, { e: env({ [SECRET]: GEMINI_KEY }) })
  ok('status is never held back', stillStatus.status === 200)
  resetLimits()
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
