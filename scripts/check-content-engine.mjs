#!/usr/bin/env node
/* ============================================================
   Content engine — behavioural checks of the pure modules, and the whole
   flow from idea to "waiting for you" against a fake database and a fake
   model. Nothing here calls a real model or touches the live project.

   Usage: node scripts/check-content-engine.mjs
   ============================================================ */

import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const E = (f) => import(join(ROOT, 'supabase/functions/content-engine', f))
const { figuresIn, claimIssues, voiceIssues, platformIssues, articleIssues, fingerprint, likeness, originalityIssues, checkVersion } = await E('checks.mjs')
const { contextFor, rulesFrom, tokens, inheritFacts, NOT_INHERITED } = await E('brand.mjs')
const { shortlist, METHODS } = await E('methods.mjs')
const { MOVES, STATES, canMove, TASK_KINDS } = await E('lifecycle.mjs')
const { callChain, parseJson, quotaScope, buildRequest, readAnswer, costOf, KEY_RULE, REFUSED_KEYS, OWN_KEY, inUse, notInUseReason } = await E('providers.mjs')
const { conform, describeShape } = await E('schema.mjs')
const { verifyResearch, ideasSchema, draftPrompt, briefPrompt, adaptPrompt, critiquePrompt, revisePrompt, styleLine, systemFor, cameraLine, formatRule, visualTypesFor, teaserPlatforms } = await E('agents.mjs')
const { STYLE_BY_ID } = await E('styles.mjs')
const { pillarGaps, suggestSlots, freshIdeas, afterCheck, afterCritique, taskApplies } = await E('orchestrator.mjs')
const { runTask, suggestIdeas, planTests, planWhereDue, deliverables } = await E('runner.mjs')
const { articleBlocks, articleWords, articleHtml, standfirstOf, strayMarkup, ARTICLE_BASE } = await E('article.mjs')
const { platformsFor, brandFits, NETWORK_IDS, PLATFORM_IDS: ALL_PLATFORMS } = await E('platforms.mjs')
const { privateHost, checkUrl, htmlToText, readPage, MAX_CHARS } = await E('page.mjs')

let pass = 0, fail = 0
const ok = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`) }
}
const section = (s) => console.log(`\n${s}`)

const memory = JSON.parse(readFileSync(join(ROOT, 'business/19-content/brand-memory.json'), 'utf8'))
const facts = memory.facts.map((f) => ({ ...f, status: 'approved' }))
const rules = rulesFrom(facts)
const codes = (issues) => issues.map((i) => `${i.severity}:${i.code}`)
const has = (issues, code, sev) => issues.some((i) => i.code === code && (!sev || i.severity === sev))

/* ---------- brand memory ---------- */
section('Brand memory')
{
  const keys = new Set()
  const dupes = facts.filter((f) => (keys.has(f.key) ? true : (keys.add(f.key), false)))
  ok('every fact has a unique key', dupes.length === 0, dupes.map((f) => f.key).join(', '))
  ok('every fact names where it came from', facts.every((f) => f.source))
  ok('every claim has evidence and an attribution', facts.filter((f) => f.kind === 'claim' || f.kind === 'example').every((f) => f.evidence && f.attribution?.length))
  ok('the pillars add up to the whole calendar', Math.abs(memory.pillars.reduce((n, p) => n + p.target_share, 0) - 1) < 1e-9)
  const ctx = contextFor(facts, 'draft', 'follow-ups that slip in a small sales team')
  ok('a draft is given every rule and every claim', facts.filter((f) => f.kind === 'rule' || f.kind === 'claim').every((f) => ctx.keys.includes(f.key)))
  ok('a draft is not given the whole memory', ctx.keys.length < facts.length, `${ctx.keys.length} of ${facts.length}`)
  const docs = contextFor(facts, 'draft', 'invoices and delivery notes filed by hand')
  ok('the service that matches the topic comes first', docs.keys.find((k) => k.startsWith('svc.')) === 'svc.document_ai', docs.keys.filter((k) => k.startsWith('svc.')).join(','))
  const tight = contextFor(facts, 'brief', 'reporting', { budgetWords: 300 })
  ok('over budget, ranked facts go before rules and claims', tight.keys.filter((k) => k.startsWith('rule.') || k.startsWith('claim.')).length === facts.filter((f) => f.kind === 'rule' || f.kind === 'claim').length && tight.words < contextFor(facts, 'brief', 'reporting').words)
  ok('what we do not do travels with what we build', ctx.keys.includes('no.custom_software'))
  ok('words are matched on their stems', tokens('Following up chasers').includes('follow'))
}

/* ---------- figures and claims ---------- */
section('Claims: a number needs an approved claim or a source')
{
  const f = figuresIn('It drove USD 11.8m, up 60%, saving 560 hours across 90 people in two years; £2,400 a year; 3x faster; 24 hours a day; 15 December 2026; 3 ways to start.')
  ok('finds money, percentages, hours, people, years and multiples', ['money:usd', 'percent', 'hours', 'people', 'years', 'money:gbp', 'multiple'].every((c) => f.some((x) => x.cls === c)), f.map((x) => x.cls).join(','))
  ok('leaves dates, "24 hours a day" and list counts alone', !f.some((x) => /15|24|3 ways/.test(x.raw) && x.cls !== 'multiple'))

  const invented = claimIssues('Our automation saves teams 12 hours a week and cuts admin by 40%.', rules)
  ok('an invented percentage is blocked', has(invented, 'unsupported_figure', 'block') && invented.some((i) => i.at === '40%'))
  ok('an invented time saving is blocked', invented.some((i) => i.at === '12 hours' && i.severity === 'block'))

  const bare = claimIssues('The agentic CRM drove $11.8m in new revenue.', rules)
  ok('an approved figure without its source is blocked', has(bare, 'claim_context', 'block'), codes(bare).join(','))
  const sourced = claimIssues('At HPE, the agentic CRM Alex built drove $11.8m in new revenue.', rules)
  ok('the same figure, said where it comes from, passes', !sourced.some((i) => i.severity === 'block'), codes(sourced).join(','))
  const wrongCurrency = claimIssues('At HPE it drove £11.8m in new revenue.', rules)
  ok('the right figure in the wrong currency is blocked', has(wrongCurrency, 'unsupported_figure', 'block'))
  const example = claimIssues('Say a task takes 12 hours a month. At £20 an hour that is £240 a month.', rules)
  ok('the worked example passes when framed as an example', !example.some((i) => i.severity === 'block'), codes(example).join(','))
  const exampleAsResult = claimIssues('We cut a task from 12 hours a month to 2 hours.', rules)
  ok('the worked example as a result is blocked', exampleAsResult.some((i) => i.severity === 'block'))
  const known = claimIssues('Book a free 30-minute call.', rules)
  ok('a figure from another approved fact needs nothing more', known.length === 0, codes(known).join(','))
  const soft = claimIssues('Read this in five minutes on Friday.', rules)
  ok('a figure that claims nothing is only a warning', soft.length === 1 && soft[0].severity === 'warn')

  const source = [{ publisher: 'ONS', title: 'Business survey', url: 'https://example.org', excerpt: '41% of firms used AI in 2026' }]
  const unnamed = claimIssues('41% of firms already use AI.', rules, source)
  ok('a sourced figure without the source named is a warning', unnamed.length === 1 && unnamed[0].code === 'source_not_named')
  const named = claimIssues('The ONS says 41% of firms already use AI.', rules, source)
  ok('naming the source clears it', named.length === 0, codes(named).join(','))

  ok('a guarantee is blocked', has(claimIssues('We guarantee results in a month.', rules), 'guarantee', 'block'))
  ok('saying there is no guarantee is not', !has(claimIssues('There is no guarantee, and we will say so.', rules), 'guarantee'))
  ok('an invented client result is blocked', has(claimIssues('One of our clients saved a fortune.', rules), 'invented_proof', 'block'))
  ok('"no case studies yet" is honest, not blocked', !has(claimIssues('n.abl has no client results, testimonials or case studies yet.', rules), 'invented_proof'))
  ok('"studies show" without a source is blocked', has(claimIssues('Studies show sales reps hate admin.', rules), 'vague_source', 'block'))
  ok('a discount is blocked', has(claimIssues('20% off this month only.', rules), 'offer', 'block'))
  ok('offering custom software is blocked', has(claimIssues('We build custom software for your team.', rules), 'not_offered', 'block'))
  ok('mentioning custom software is not', !has(claimIssues('Custom software is rarely the first answer.', rules), 'not_offered'))
  ok('saying we do not do it is not', !has(claimIssues('We do not offer custom software on its own.', rules), 'not_offered'))
}

section('Voice')
{
  const v = voiceIssues('Our AI-powered, seamless platform will leverage synergy. N.abl helps you optimize everything!! It\'s not about tools — it\'s about people.', rules)
  ok('banned terms from the brand memory block', ['ai-powered', 'seamless', 'leverage', 'synergy'].every((t) => v.some((i) => i.code === 'term' && i.severity === 'block' && i.at.toLowerCase() === t)), v.filter((i) => i.code === 'term').map((i) => i.at).join(','))
  ok('the name written wrongly blocks', has(v, 'name', 'block'))
  ok('American spelling is a warning', v.some((i) => i.code === 'spelling' && i.at === 'optimize'))
  ok('exclamation marks are a warning', has(v, 'exclamation', 'warn'))
  ok('"it\'s not X, it\'s Y" reads as machine-written', has(v, 'tell'))
  const w = voiceIssues('We transform data into a report and the size of the prize is clear.', rules)
  ok('weak words warn rather than block', w.some((i) => i.code === 'term' && i.at === 'transform' && i.severity === 'warn'))
  ok('"size" and "prize" are not American spellings', !has(w, 'spelling'))
  ok('nabl.agency is not a misspelt name', !has(voiceIssues('Book at nabl.agency today.', rules), 'name'))
  ok('ending a sentence on the name is noted', has(voiceIssues('This is how we work at n.abl. More soon.', rules), 'name_end', 'note'))
  ok('clean copy passes', voiceIssues('Your reps log every call by hand. We build the agent that does it, and it asks before it sends anything.', rules).length === 0)
}

section('Platform limits')
{
  ok('over 3,000 characters on LinkedIn blocks', has(platformIssues({ platform: 'linkedin', text: 'a'.repeat(3001) }, 'post'), 'too_long', 'block'))
  ok('a long first line is only noted', has(platformIssues({ platform: 'linkedin', text: 'b'.repeat(250) }, 'post'), 'hook', 'note'))
  ok('six hashtags on LinkedIn warn', has(platformIssues({ platform: 'linkedin', text: 'x', hashtags: ['a', 'b', 'c', 'd', 'e', 'f'] }, 'post'), 'hashtags', 'warn'))
  ok('31 hashtags on Instagram block', has(platformIssues({ platform: 'instagram', text: 'x', hashtags: Array.from({ length: 31 }, (_, i) => `t${i}`) }, 'post'), 'hashtags', 'block'))
  ok('a link in an Instagram caption warns', has(platformIssues({ platform: 'instagram', text: 'see https://nabl.agency' }, 'post'), 'link', 'warn'))
  ok('each part of an X thread must fit', has(platformIssues({ platform: 'x', text: `short\n---\n${'c'.repeat(281)}` }, 'thread'), 'too_long', 'block'))
  ok('a Short needs a title of 100 characters or fewer', has(platformIssues({ platform: 'youtube', text: 'caption', title: 't'.repeat(101) }, 'script'), 'title', 'block') && has(platformIssues({ platform: 'youtube', text: 'caption' }, 'script'), 'title', 'block'))
  const longScript = Array.from({ length: 500 }, () => 'word').join(' ')
  ok('a script too long for a Short blocks', has(platformIssues({ platform: 'master', text: longScript }, 'script', { targetSeconds: 45, platforms: ['youtube'] }), 'too_long', 'block'))
  ok('stage directions are not counted as spoken', platformIssues({ platform: 'master', text: `Hello there. [${'pause '.repeat(400)}] That is all.` }, 'script', { targetSeconds: 10, platforms: ['youtube'] }).every((i) => i.code !== 'too_long'))
  ok('a carousel needs three slides', has(platformIssues({ platform: 'master', text: 'caption', structure: { slides: [{ heading: 'one' }] } }, 'carousel'), 'slides', 'block'))
  ok('empty text blocks', has(platformIssues({ platform: 'linkedin', text: '  ' }, 'post'), 'empty', 'block'))
}

section('Originality')
{
  const base = 'Your reps spend the end of every day updating the CRM by hand. Calls, emails and next steps typed in twice. We build an agent that logs each call against the deal and drafts the follow-up, then asks before it sends.'
  const a = fingerprint({ text: base })
  const b = fingerprint({ text: base.replace('every day', 'each day') })
  const c = fingerprint({ text: 'Missed calls cost a restaurant bookings during service. A receptionist that answers day or night takes the booking and tells the owner.' })
  ok('a light rewrite looks alike', likeness(a.sketch, b.sketch) >= 0.5, likeness(a.sketch, b.sketch).toFixed(2))
  ok('a different piece does not', likeness(a.sketch, c.sketch) < 0.1)
  const hist = [{ code: 'c0007', title: 'CRM by hand', fingerprint: a }]
  ok('a near copy of an earlier piece blocks', has(originalityIssues(b, hist), 'copy', 'block'))
  ok('the same opening warns', has(originalityIssues(fingerprint({ text: 'Your reps spend the end of every day updating the CRM by hand. Something else entirely follows here with new words.' }), hist), 'opening', 'warn'))
  const ctaHist = [1, 2].map((n) => ({ code: `c000${n}`, title: 't', fingerprint: fingerprint({ text: 'x' }, { cta: 'Book a free discovery call' }) }))
  ok('the same call to action twice in a row warns', has(originalityIssues(fingerprint({ text: 'y' }, { cta: 'Book a free discovery call' }), ctaHist), 'cta_repeat', 'warn'))
}

section('Methods and lifecycle')
{
  ok('fifteen methods, each saying when it is wrong', METHODS.length === 15 && METHODS.every((m) => m.wrong && m.moves.length >= 3))
  const s = shortlist({ objective: 'trust', format: 'post', recent: ['proof'] })
  ok('the shortlist puts methods for the objective first and skips the last used', s.length === 4 && s[0].for.includes('trust') && !s.some((m) => m.id === 'proof'), s.map((m) => m.id).join(','))
  ok('proof is not offered without approved claims', !shortlist({ objective: 'trust', format: 'post', hasClaims: false, n: 15 }).some((m) => m.id === 'proof'))
  ok('every state has its moves listed', STATES.every((st) => Array.isArray(MOVES[st])))
  ok('only a person\'s approval reaches approved (or unscheduling an approved piece)', STATES.filter((st) => canMove(st, 'approved')).sort().join() === 'awaiting_approval,scheduled')
  ok('nothing is published that was not approved or scheduled', STATES.filter((st) => canMove(st, 'published')).sort().join() === 'approved,scheduled')
  ok('only an approved piece, or one whose posts all failed, goes on the schedule', STATES.filter((st) => canMove(st, 'scheduled')).sort().join() === 'approved,failed')
  ok('a task queued before a person moved the item is dropped', !taskApplies('draft', 'awaiting_approval') && taskApplies('revise', 'draft'))
  ok('blocked after two revisions goes to a person', afterCheck({ blocking: true, autoRevisions: 2 }).state === 'awaiting_approval')
  ok('blocked with revisions left is revised', afterCheck({ blocking: true, autoRevisions: 0 }).task === 'revise')
  ok('clean but not yet edited goes to the editor', afterCheck({ blocking: false, critiqued: false }).task === 'critique')
  ok('the editor\'s points get one revision', afterCritique({ mustFix: 2, autoRevisions: 1 }).task === 'revise' && afterCritique({ mustFix: 2, autoRevisions: 2 }).state === 'awaiting_approval')
}

section('Planning')
{
  const pillars = memory.pillars
  const now = Date.parse('2026-12-16T09:00:00Z')
  const items = [...Array(6)].map((_, i) => ({ pillar_code: 'A', state: 'published', created_at: '2026-12-10' }))
  const gaps = pillarGaps(pillars, items, now)
  ok('the pillar furthest behind comes first', gaps[0].code === 'B' && gaps.at(-1).code === 'A', gaps.map((g) => g.code).join(''))
  ok('rejected ideas do not count towards a pillar', pillarGaps(pillars, [{ pillar_code: 'B', state: 'rejected', created_at: '2026-12-10' }], now).find((g) => g.code === 'B').count === 0)
  const slots = suggestSlots({ cadence: { days: [2, 4] }, taken: ['2026-12-17'], from: now, count: 3 })
  ok('slots fall on cadence days and skip taken ones', slots.join() === '2026-12-22,2026-12-24,2026-12-29', slots.join())
  ok('near-duplicate ideas are dropped', freshIdeas([{ title: 'Why your CRM is always out of date' }, { title: 'Why your CRM is always out of date again' }, { title: 'Missed calls in a busy salon' }]).length === 2)
}

section('Providers')
{
  ok('a daily quota is told from a busy minute', quotaScope(429, '{"error":{"details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel"}]}}') === 'day' && quotaScope(429, '{}') === 'minute')
  ok('JSON in a fence or with words around it is read', parseJson('```json\n{"a":1}\n```').a === 1 && parseJson('Here: {"a":2} done').a === 2)
  const spec = { provider: 'anthropic', model: 'm', price_in: 2, price_out: 10, billed: true }
  const r = buildRequest(spec, { system: 's', user: 'u', schema: { type: 'object' } }, 'K', 'https://api.anthropic.com')
  ok('Anthropic is asked through a forced tool call', JSON.parse(r.init.body).tool_choice.name === 'answer' && r.init.headers['anthropic-version'] === '2023-06-01')
  ok('a key never goes in the body', !r.init.body.includes('"K"'))
  ok('the answer is read from the tool call', readAnswer('anthropic', { content: [{ type: 'tool_use', input: { a: 1 } }], usage: { input_tokens: 10, output_tokens: 5 } }).text === '{"a":1}')
  ok('cost is list price, billed only when billed', costOf(spec, { input: 1e6, output: 1e5 }).billed === 3 && costOf({ ...spec, billed: false }, { input: 1e6, output: 1e5 }).billed === 0)
  ok('a key name must match its provider', KEY_RULE.gemini.test('GEMINI_API_KEY') && !KEY_RULE.openai.test('GEMINI_API_KEY'))
  ok('the second Google project is refused', REFUSED_KEYS.has('GEMINI_DISCOVERY_API_KEY'))
  {
    // One Google project for the engine: outreach's until its own key is
    // set, then its own alone; other providers are never affected.
    const shared = { provider: 'gemini', key_secret: 'GEMINI_API_KEY' }
    const own = { provider: 'gemini', key_secret: OWN_KEY }
    const claude = { provider: 'anthropic', key_secret: 'ANTHROPIC_API_KEY' }
    const without = (name) => false
    const withOwn = (name) => name === OWN_KEY
    ok('before the engine has its own key it uses outreach\'s, and not the empty own-key rows', inUse(shared, without) && !inUse(own, without))
    ok('once its own key is set it uses that project alone, never also outreach\'s', inUse(own, withOwn) && !inUse(shared, withOwn))
    ok('the one-project rule is for Google only', inUse(claude, without) && inUse(claude, withOwn))
    ok('its own key is a name the key rule accepts and nothing refuses', KEY_RULE.gemini.test(OWN_KEY) && !REFUSED_KEYS.has(OWN_KEY))
    ok('a row left out says why', /own key/.test(notInUseReason(shared, withOwn)) && /not set/.test(notInUseReason(own, without)))
  }

  const chain = [
    { provider: 'gemini', model: 'first', key_secret: 'GEMINI_API_KEY', gap_ms: 0 },
    { provider: 'gemini', model: 'second', key_secret: 'GEMINI_API_KEY', gap_ms: 0 },
    { provider: 'openai', model: 'third', key_secret: 'OPENAI_API_KEY', gap_ms: 0 },
  ]
  const calls = []
  const recorded = []
  const deps = (responses) => ({
    fetch: async (url) => { calls.push(url); const r = responses.shift(); return new Response(r.body, { status: r.status }) },
    now: () => Date.now(), sleep: async () => {}, lastCall: new Map(), base: {},
    keyFor: (s) => (s.provider === 'openai' ? { reason: 'OPENAI_API_KEY is not set' } : { key: 'k' }),
    budget: async () => ({ left: 10 }), record: async (s, x) => recorded.push([s.model, x]), rest: async () => {},
  })
  const good = { status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3 } }) }
  const out = await callChain({ chain, request: { system: 's', user: 'u' }, deps: deps([{ status: 429, body: 'PerDay' }, good]), deadline: Date.now() + 60_000 })
  ok('a quota refusal falls through to the next model', out.value.ok === true && out.spec.model === 'second')
  ok('the refusal is recorded as the day spent', recorded.some(([m, x]) => m === 'first' && x.rate_limited))
  ok('every attempt is in the run log', out.runs.map((r) => r.outcome).join() === 'quota,ok')
  let err
  try { await callChain({ chain, request: { system: 's', user: 'u', validate: () => ({ ok: false, error: 'bad shape' }) }, deps: deps([good, good]), deadline: Date.now() + 60_000 }) } catch (e) { err = e }
  ok('answers that do not fit the shape fail over, then fail', err && err.runs.map((r) => r.outcome).join() === 'bad_answer,bad_answer,skipped' && !err.busy, err?.runs?.map((r) => r.outcome).join())
  let busy
  try { await callChain({ chain: chain.slice(0, 2), request: { system: 's', user: 'u' }, deps: deps([{ status: 503, body: '' }, { status: 429, body: '' }]), deadline: Date.now() + 60_000 }) } catch (e) { busy = e }
  ok('outages and quotas make the task wait rather than fail', busy?.busy === true)
}

section('Answer shapes')
{
  const schema = ideasSchema(['A', 'B'])
  ok('a shape is described to the model', describeShape(schema).includes('"pillar": "A" | "B"'))
  const fixed = conform(schema, { ideas: [{ title: ' x y z ', angle: 'a', pillar: 'b', format: 'POST', objective: 'trust', why: 'w', platforms: ['linkedin'] }] })
  ok('answers are tidied: trimmed, case of choices matched', fixed.ok && fixed.value.ideas[0].pillar === 'B' && fixed.value.ideas[0].format === 'post' && fixed.value.ideas[0].title === 'x y z')
  ok('a missing field names itself', conform(schema, { ideas: [{ title: 'x' }] }).error?.includes('angle'))
  ok('a choice outside the list is refused', !conform(schema, { ideas: [{ title: 'x', angle: 'a', pillar: 'Z', format: 'post', objective: 'trust', why: 'w' }] }).ok)
  const sources = [{ text: 'Firms using AI rose to 41% in 2026, the survey found.' }]
  const v = verifyResearch({ summary: 's', facts: [{ statement: 'a', kind: 'fact', source: 1, quote: 'rose to 41% in 2026' }, { statement: 'b', kind: 'fact', source: 1, quote: 'rose to 61% in 2026' }] }, sources)
  ok('a quoted fact found in its source is verified', v.facts[0].verified === true)
  ok('a quote not in the source becomes background', v.facts[1].kind === 'background' && !v.facts[1].verified)
  ok('a script is asked for in spoken English with timings', draftPrompt({ brand: { name: 'n.abl', profile: {} }, context: '', item: { title: 't', format: 'script', platforms: ['tiktok'], brief: { seconds: 40 } } }).user.includes('about 40 seconds'))
}

/* ---------- reading a source ---------- */
section('Reading a source a person gave')
{
  for (const h of ['localhost', '127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '[::1]', '[fd00::1]', '[fe80::1]', 'intranet', 'metadata.google.internal', 'printer.local', '0.0.0.0'])
    ok(`${h} is not fetched`, privateHost(h))
  for (const h of ['www.ons.gov.uk', 'example.org', '8.8.8.8', '[2606:4700::1111]'])
    ok(`${h} may be fetched`, !privateHost(h))
  ok('an address written as one number is read as the host it names', !checkUrl('http://2130706433/').ok)
  ok('only web pages', checkUrl('file:///etc/passwd').reason === 'only web pages can be read' && !checkUrl('ftp://example.org').ok)
  ok('no passwords in addresses', !checkUrl('https://user:pw@example.org/').ok)
  ok('no odd ports', !checkUrl('https://example.org:8443/').ok)
  const page = htmlToText(`<html><head><title>Ignored &amp; replaced</title><meta property="og:title" content="Small firms &amp; their CRMs"><meta property="og:site_name" content="Example Research"><script>steal()</script><style>p{}</style></head>
    <body><nav>Home | About</nav><h1>Findings</h1><p>41% of firms used AI in 2026.</p><p>Follow-ups slip&nbsp;on Fridays.</p><footer>© 2026</footer></body></html>`, new URL('https://www.example.org/survey'))
  ok('a page becomes its title, publisher and text', page.title === 'Small firms & their CRMs' && page.publisher === 'Example Research' && page.text === 'Findings\n41% of firms used AI in 2026.\nFollow-ups slip on Fridays.', JSON.stringify(page))
  ok('scripts, styles, navigation and footers are not read', !/steal|p\{|Home \| About|©/.test(page.text))

  const res = (status, body, headers = {}) => new Response(body, { status, headers: { 'content-type': 'text/html', ...headers } })
  const fake = (routes) => async (url) => (routes[url] ?? (() => res(404, 'no')))()
  const got = await readPage('https://example.org/a', { fetch: fake({ 'https://example.org/a': () => res(200, '<title>A</title><p>Plain words.</p>') }) })
  ok('a page is read', got.title === 'A' && got.text === 'Plain words.' && got.publisher === 'example.org')
  const refusal = async (url, routes) => { try { await readPage(url, { fetch: fake(routes) }); return '' } catch (e) { return e.message } }
  ok('a redirect to a private address is refused', /private network/.test(await refusal('https://example.org/r', { 'https://example.org/r': () => res(302, '', { location: 'http://169.254.169.254/latest/meta-data' }) })))
  ok('endless redirects stop', /too many times/.test(await refusal('https://example.org/1', {
    'https://example.org/1': () => res(302, '', { location: '/2' }), 'https://example.org/2': () => res(302, '', { location: '/3' }),
    'https://example.org/3': () => res(302, '', { location: '/4' }), 'https://example.org/4': () => res(302, '', { location: '/1' }) })))
  ok('a PDF is not read yet, and says so', /PDF/.test(await refusal('https://example.org/f.pdf', { 'https://example.org/f.pdf': () => res(200, '%PDF', { 'content-type': 'application/pdf' }) })))
  ok('a page over 1.5 MB is refused', /too large/.test(await refusal('https://example.org/big', { 'https://example.org/big': () => res(200, 'x'.repeat(1_600_000)) })))
  const long = await readPage('https://example.org/long', { fetch: fake({ 'https://example.org/long': () => res(200, `<p>${'word '.repeat(10_000)}</p>`) }) })
  ok('the text is cut to what a prompt can carry', long.text.length === MAX_CHARS)
}

/* ---------- the whole flow, against a fake database and a fake model ---------- */
section('End to end: a topic becomes a brief, a script, platform versions, checks and a person\'s decision')
{
  const db = fakeDb()
  const brandId = 'brand-1'
  const model = fakeModel()
  const deps = { db, ask: model.ask, fetchPage: async (url) => ({ url, title: 'A survey of small firms', publisher: 'Example Research', text: 'Small sales teams said follow-ups slip when the CRM is updated by hand. 41% of firms used AI in 2026.' }), now: () => Date.parse('2026-12-16T09:00:00Z') }

  const ideas = await suggestIdeas({ brandId, count: 3 }, deps)
  ok('ideas are made for the pillars furthest behind', ideas.created.length === 3 && ideas.focus.length === 2, JSON.stringify(ideas.focus))
  ok('each idea has a suggested publishing day', ideas.created.every((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.suggested_for)))

  const item = db.items.get(ideas.created[0].id)
  item.format = 'script'
  item.platforms = ['linkedin', 'tiktok', 'youtube']
  item.source_urls = ['https://example.org/survey']
  db.develop(item.id)
  let steps = []
  for (let i = 0; i < 12; i++) {
    const task = db.nextTask()
    if (!task) break
    const r = await runTask(task, deps)
    db.finish(task)
    steps.push(`${task.kind}→${r.next}`)
  }
  ok('the steps run in order and stop for a person', steps.join(' ').startsWith('research→brief brief→draft draft→adapt adapt→check') && item.state === 'awaiting_approval', steps.join(' '))
  ok('the first check found the invented figure and sent it back', steps.includes('check→revise'))
  ok('the editor read it', steps.includes('critique→revise') || steps.includes('critique→awaiting_approval'))
  ok('it was revised automatically no more than twice', item.auto_revisions <= 2)
  ok('the brief has a method, a hook, a call to action and a visual concept', item.brief?.methodology?.id && item.brief.hook && item.brief.cta && item.brief.visual?.description)
  const current = [...db.versionRows.values()].filter((v) => v.item_id === item.id && v.is_current)
  ok('there is a script and a version for each platform', ['master', 'linkedin', 'tiktok', 'youtube'].every((p) => current.some((v) => v.platform === p)), current.map((v) => v.platform).join(','))
  ok('the script has its sections and timings', current.find((v) => v.platform === 'master').structure.sections.length >= 3)
  ok('what goes out is checked and nothing blocks it', deliverables(item, current).every((v) => v.checked && !v.issues.some((i) => i.severity === 'block')))
  ok('the source was recorded with only its verified quote', db.sourceRows.length === 1 && db.sourceRows[0].excerpt === '41% of firms used AI in 2026' && db.sourceRows[0].publisher === 'Example Research')
  ok('every model call is in the log with its agent', db.runs.length >= 7 && db.runs.every((r) => r.agent && r.outcome))
  ok('no lead or client data was sent to the model', !model.prompts.some((p) => /sales_leads|@example\.com|07\d{9}/.test(p)))
  ok('every prompt carries the rule against invented figures', model.prompts.every((p) => p.includes('Never invent a number')))

  db.requestChanges(item.id, 'Make the hook about Friday afternoons.')
  const after = []
  for (let i = 0; i < 6; i++) {
    const task = db.nextTask()
    if (!task) break
    const r = await runTask(task, deps)
    db.finish(task)
    after.push(`${task.kind}→${r.next}`)
  }
  ok('a person\'s note is revised in, checked again and handed back', after.join(' ') === 'revise→check check→awaiting_approval' && item.state === 'awaiting_approval', after.join(' '))
  ok('the note reached the writer', model.prompts.at(-1).includes('Alex asked for this:\nMake the hook about Friday afternoons.'))
  ok('a person\'s revision does not count against the automatic ones', item.auto_revisions <= 2)

  /* A person's own edit is checked and handed straight back: no agent
     rewrites it, and a blocking finding stays for them to fix. */
  const runEdit = async (text) => {
    const li = [...db.versionRows.values()].find((v) => v.item_id === item.id && v.is_current && v.platform === 'linkedin')
    db.editVersion(li.id, text)
    const out = []
    for (let i = 0; i < 4; i++) {
      const task = db.nextTask()
      if (!task) break
      const r = await runTask(task, deps)
      db.finish(task)
      out.push(`${task.kind}→${r.next}`)
    }
    return { out, now: [...db.versionRows.values()].find((v) => v.item_id === item.id && v.is_current && v.platform === 'linkedin') }
  }
  const calls = model.prompts.length
  const bad = await runEdit('We helped Acme Ltd cut admin by 30% in a month. Book a call.')
  ok('a person\'s edit with an invented result is checked and handed back, not rewritten', bad.out.join(' ') === 'check→awaiting_approval' && bad.now.author === 'person' && item.state === 'awaiting_approval', bad.out.join(' '))
  ok('the blocking finding stays on their version for them to fix', bad.now.issues.some((i) => i.severity === 'block'))
  ok('no model was asked to rewrite a person\'s words', model.prompts.length === calls)
  const good = await runEdit('Most follow-ups slip between the call and the CRM. Here is the habit that stops it.')
  ok('a clean edit comes back ready to approve', good.out.join(' ') === 'check→awaiting_approval' && !good.now.issues.some((i) => i.severity === 'block'), JSON.stringify(good.now.issues))
}

section('Testing styles across platforms: a plan becomes ideas in their slots')
{
  const db = fakeDb()
  db.styles = async () => ['how_to', 'myth', 'story', 'question', 'checklist']
  db.testData = async () => ({ items: [...db.items.values()], posts: [], numbers: [], stats: [], messages: [] })
  db.settings = async () => ({
    formats: ['post', 'script', 'carousel', 'thread'], cadence: { days: [2, 3, 4] },
    experiment: { per_cell: 3, scripts: 1, platforms: ['linkedin', 'x', 'bluesky', 'instagram', 'tiktok'] },
  })
  const TITLES = ['Why month-end takes three days', 'The shared inbox nobody owns', 'Spreadsheets that email themselves',
    'What a CRM should do on a Monday', 'The quote that never got sent', 'Five fields nobody fills in',
    'When automation is the wrong answer', 'A follow-up that writes itself']
  let run = 0
  const prompts = []
  const ask = async (prompt) => {
    prompts.push(prompt.user)
    const n = (prompt.user.match(/^\d+\. A /gm) ?? []).length
    // The model answers out of order, in the wrong format and for a
    // platform outside the test, and fills slot 1 twice: the plan wins.
    const ideas = Array.from({ length: n }, (_, i) => ({
      slot: n - i, title: TITLES[(run * 4 + i) % TITLES.length], angle: 'One problem and its fix.', pillar: 'B',
      format: 'article', objective: 'education', why: 'svc.agentic_crm', platforms: ['youtube'],
    }))
    ideas.push({ slot: 1, title: 'A second idea for the first slot', angle: 'x', pillar: 'B', format: 'post', objective: 'education', why: 'x' })
    run++
    const checked = prompt.validate({ ideas })
    if (!checked.ok) throw new Error(checked.error)
    return { value: checked.value, runs: [] }
  }
  const deps = { db, ask, fetchPage: async () => null, now: () => Date.parse('2026-12-20T09:00:00Z') }
  const first = await planTests({ brandId: 'brand-1', count: 4, seed: 7 }, deps)
  ok('four slots are planned, exploring while nothing has run', first.slots.length === 4 && first.slots.every((x) => x.phase === 'explore'), JSON.stringify(first.slots.map((x) => x.style + '/' + x.format)))
  ok('one idea is written for each slot; a second for the same slot is dropped', first.created.length === 4, String(first.created.length))
  const pairs = (r) => r.slots.map((x) => `${x.style}/${x.format}/${x.platforms.join('+')}`).sort().join(',')
  ok('the plan decides each idea\'s style, format and platforms, whatever the model said',
    first.created.map((c) => `${c.style}/${c.format}/${c.platforms.join('+')}`).sort().join(',') === pairs(first), first.created.map((c) => c.format).join(','))
  ok('no idea goes to a platform outside the test', first.created.every((c) => c.platforms.every((p) => ['linkedin', 'x', 'bluesky', 'instagram', 'tiktok'].includes(p))))
  ok('at most one recorded video per plan', first.slots.filter((x) => x.format === 'script').length <= 1)
  ok('no style twice in a row', first.slots.every((x, i) => i === 0 || x.style !== first.slots[i - 1].style))
  ok('the plan\'s reason stays with the idea', first.created.every((c) => /^Tests /.test(c.why)), first.created[0]?.why)
  ok('the strategist is told each slot\'s style and its guide', first.slots.every((x) => prompts[0].includes(STYLE_BY_ID[x.style].guide)))
  const second = await planTests({ brandId: 'brand-1', count: 4, seed: 7 }, deps)
  ok('the next plan goes first to the style the first left untested', !first.slots.some((x) => x.style === second.slots[0].style), `${first.slots.map((x) => x.style)} then ${second.slots[0].style}`)
  db.brandPlatforms = async () => ['instagram', 'linkedin', 'instagram', 'myspace']
  const own = await planTests({ brandId: 'brand-1', count: 4, seed: 7 }, deps)
  ok('a brand with accounts of its own is tested only where it has them', own.slots.length === 4 && own.slots.every((x) => x.platforms.every((p) => ['instagram', 'linkedin'].includes(p))), JSON.stringify(own.slots.map((x) => x.platforms)))
  delete db.brandPlatforms

  const item = { title: 'Five fields nobody fills in', format: 'post', platforms: ['linkedin', 'x'], style: 'myth', objective: 'education', brief: { hook: 'h' } }
  const brand = { name: 'n.abl', profile: memory.brand.profile }
  const guide = STYLE_BY_ID.myth.guide
  const asked = [
    briefPrompt({ brand, context: '', item, research: null, methods: METHODS.slice(0, 2), recentHooks: [], recentCtas: [] }),
    draftPrompt({ brand, context: '', item }),
    adaptPrompt({ brand, context: '', item, master: { text: 'Master.' } }),
    critiquePrompt({ brand, context: '', item, versions: [{ platform: 'linkedin', text: 'x' }], findings: [] }),
    revisePrompt({ brand, context: '', item, versions: [{ platform: 'linkedin', text: 'x' }], problems: [], note: '' }),
  ]
  ok('the style reaches the brief, the draft, the versions, the editor and the reviser', asked.every((a) => a.user.includes(guide)), asked.filter((a) => !a.user.includes(guide)).map((a) => a.agent).join(','))
  ok('a piece outside the test is written as before', styleLine({ style: null }) === '' && !draftPrompt({ brand, context: '', item: { ...item, style: null } }).user.includes('test of styles'))
}

section('Two brands: n.abl faceless, Alex on camera')
{
  const alexMemory = JSON.parse(readFileSync(join(ROOT, 'business/19-content/brand-memory-alex.json'), 'utf8'))
  const nabl = { name: 'n.abl', profile: memory.brand.profile }
  const alex = { name: alexMemory.brand.name, profile: alexMemory.brand.profile }
  ok('n.abl\'s own accounts are faceless and speak as we', nabl.profile.camera === 'faceless' && nabl.profile.person === 'we')
  ok('Alex\'s accounts show Alex and speak as I, building on n.abl\'s memory', alex.profile.camera === 'face' && alex.profile.person === 'I' && alex.profile.inherits === 'nabl')
  ok('every agent is told who is on camera', systemFor('draft', nabl).includes('nobody appears on camera') && systemFor('draft', alex).includes('first person (I, me, my)'))
  ok('a brand with no camera set is told nothing about one', cameraLine({}) === '')
  ok('a script is a voiceover on n.abl and Alex to camera on Alex\'s', /voiceover/.test(formatRule('script', nabl.profile)) && /to camera/.test(formatRule('script', alex.profile)))
  ok('a carousel is graphics on n.abl and a slideshow of Alex\'s photos on Alex\'s', /graphics/.test(formatRule('carousel', nabl.profile)) && /photo slideshow/.test(formatRule('carousel', alex.profile)))
  ok('a post reads the same on both', formatRule('post', nabl.profile) === formatRule('post', alex.profile))
  ok('a faceless brief cannot ask for a talking head; Alex\'s can', !visualTypesFor(nabl.profile).includes('talking_head') && visualTypesFor(alex.profile).includes('talking_head'))
  const brief = { audience: 'a', problem: 'p', key_message: 'k', methodology: { id: METHODS[0].id, why: 'w' }, hook_type: 'question', hook: 'h', outline: ['o1', 'o2'], cta: { type: 'none', text: '' } }
  const asked = (b, visual) => briefPrompt({ brand: b, context: '', item: { title: 't', format: 'script', platforms: ['tiktok'] }, research: null, methods: METHODS.slice(0, 2), recentHooks: [], recentCtas: [] }).validate({ ...brief, visual })
  ok('so the check refuses one on n.abl and takes one on Alex\'s', !asked(nabl, { type: 'talking_head', description: 'd' }).ok && asked(alex, { type: 'talking_head', description: 'd' }).ok)
  const slides = draftPrompt({ brand: alex, context: '', item: { title: 't', format: 'carousel', platforms: ['instagram'], brief: {} } })
    .validate({ text: 'caption', slides: [1, 2, 3].map((n) => ({ heading: `h${n}`, body: 'b', visual: 'Alex at the desk, looking at the camera' })) })
  ok('each slide says which photo to take', slides.ok && slides.value.slides[0].visual === 'Alex at the desk, looking at the camera', slides.error)

  const parent = facts
  const merged = inheritFacts(alexMemory.facts.map((f) => ({ ...f, status: 'approved' })), parent)
  const byKey = Object.fromEntries(merged.map((f) => [f.key, f]))
  ok('Alex\'s memory carries n.abl\'s claims, worked example and rules, so Alex\'s posts are checked against the same evidence',
    rulesFrom(merged).claims.length === rulesFrom(parent).claims.length && byKey['example.arithmetic']?.inherited === true
    && byKey['rule.hpe']?.inherited === true && byKey['rule.no_results']?.inherited === true && byKey['no.custom_software']?.inherited === true)
  ok('Alex\'s own "I, me, my" replaces n.abl\'s "we"', !byKey['tone.person'].inherited && /I, me, my/.test(byKey['tone.person'].body))
  ok('n.abl\'s colours and graphics do not follow Alex', merged.every((f) => !(f.inherited && NOT_INHERITED.has(f.kind))) && !byKey['vis.colours'] && Boolean(byKey['vis.photos']))
  ok('Alex\'s pillars add up to the whole', Math.abs(alexMemory.pillars.reduce((n, p) => n + p.target_share, 0) - 1) < 1e-9)
}

section('Articles: the whole piece on our site, a teaser and its link on each network')
{
  /* An article of about 750 words in four parts, with no figures, so the
     claims check has nothing to catch. */
  const para = (topic) => `The follow-up after a call is where most small teams lose the thread on ${topic}. The notes sit in someone's head, the CRM waits for an update, and the customer waits for an answer. Nobody decided to let it slip; the work simply has no owner between the call ending and the next task starting. The fix is a habit before it is a tool, and the tool only helps once the habit exists.`
  const part = (h, topic) => `## ${h}\n\n${para(topic)}\n\n${para(topic + ' again')}\n\n${para('the week ahead')}`
  const body = [
    'Every team we speak to has the same quiet gap between a good call and the next step. This is about closing it without adding another system to check.',
    part('Where the follow-up goes missing', 'quotes'), part('Why the CRM is not the problem', 'updates'),
    part('A habit that holds on a busy Friday', 'Friday afternoons'), part('Where an agent helps, and where it does not', 'drafting'),
  ].join('\n\n')
  const words = articleWords(body)
  ok('the test article is article-length', words >= 700 && words <= 1100, String(words))

  ok('an article\'s first platform is always our site; nothing else goes there',
    platformsFor('article', ['linkedin', 'x']).join() === 'website,linkedin,x' && platformsFor('article', ['website', 'linkedin']).join() === 'website,linkedin'
    && platformsFor('post', ['website', 'linkedin']).join() === 'linkedin' && platformsFor('post', ['website']).join() === 'linkedin')
  ok('our site needs no account: it is a platform but not a network', ALL_PLATFORMS.includes('website') && !NETWORK_IDS.includes('website'))
  ok('the company page is n.abl\'s, not Alex\'s', brandFits({ profile: { camera: 'faceless' } }, 'linkedin_page') && !brandFits({ profile: { camera: 'face' } }, 'linkedin_page') && brandFits({ profile: { camera: 'face' } }, 'website'))
  ok('teasers are written for every platform but our site', teaserPlatforms({ format: 'article', platforms: ['website', 'linkedin', 'instagram'] }).join() === 'linkedin,instagram')

  const blocks = articleBlocks(`# Quotes that wait\n\n${body}\n\n- one\n- two\n\n1. first\n2. second\n\n> A quote.`, 'Quotes that wait')
  ok('the page reads the article as headings, paragraphs, lists and quotes, and drops a heading that repeats the title',
    blocks[0].type === 'p' && blocks.filter((b) => b.type === 'h2').length === 4 && blocks.some((b) => b.type === 'ul' && b.items.join() === 'one,two')
    && blocks.some((b) => b.type === 'ol' && b.items.join() === 'first,second') && blocks.at(-1).type === 'quote' && !blocks.some((b) => b.text === 'Quotes that wait'))
  const html = articleHtml('## A <script>alert(1)</script> heading\n\nA [link](https://example.com) and **bold** & <b>more</b> 1 < 2.', 'T')
  ok('the page\'s HTML keeps no tags, links or bold from the article, and escapes what is left', !html.includes('<script') && !html.includes('<b>') && !html.includes('href') && !html.includes('**') && html.includes('&amp; more') && html.includes('1 &lt; 2') && html.startsWith('<h2>'), html)
  ok('stray markup is named so the writer can take it out', strayMarkup('A [link](https://x.y) and **bold** and <b>tag</b>').join() === 'a link,bold,HTML')
  ok('a standfirst falls back to the first sentence', standfirstOf('', 'First sentence here. Second one.', 220) === 'First sentence here.')
  ok('articles live under nabl.agency/insights/', ARTICLE_BASE === 'https://nabl.agency/insights/')

  const page = (over) => articleIssues({ platform: 'website', text: body, title: 'Quotes that wait', structure: { standfirst: 'The gap between a good call and the next step, and how to close it.' }, ...over }, 'article')
  ok('a whole article with a title, standfirst and subheadings passes', !page({}).some((i) => i.severity !== 'note'), JSON.stringify(page({})))
  ok('no title, or a post\'s length, stops it', has(page({ title: '' }), 'title', 'block') && has(page({ text: para('short') }), 'length', 'block'))
  ok('no standfirst, no subheadings, or stray markup is flagged', has(page({ structure: {} }), 'standfirst', 'warn') && has(page({ text: body.replaceAll('## ', '') }), 'headings', 'warn') && has(page({ text: `${body}\n\nSee **this**.` }), 'markup', 'warn'))
  ok('only an article goes on our site', has(articleIssues({ platform: 'website', text: body, title: 't' }, 'post'), 'platform', 'block'))
  ok('a teaser that pastes an address is told the link is added for it', has(platformIssues({ platform: 'linkedin', text: 'Most follow-ups slip. Read it at https://nabl.agency/insights/x' }, 'article'), 'link', 'warn'))
  ok('an Instagram teaser says where the article is; one that does not is flagged',
    !has(platformIssues({ platform: 'instagram', text: 'Most follow-ups slip after the call. Full article: link in bio.' }, 'article'), 'teaser_link')
    && has(platformIssues({ platform: 'instagram', text: 'Most follow-ups slip after the call.' }, 'article'), 'teaser_link', 'warn'))

  /* The steps, with a model that answers an article in shape. */
  const db = fakeDb()
  const model = fakeModel()
  const teaser = (platform) => ({
    platform,
    text: platform === 'instagram'
      ? 'The follow-up after a call has no owner, so it slips. One habit closes the gap before any tool does. Full article: link in bio.'
      : 'The follow-up after a call has no owner, so it slips. Here is the habit that closes the gap, and where an agent helps.',
    hashtags: platform === 'instagram' ? ['smallbusiness', 'sales'] : [],
  })
  const brief = model.answers.brief
  model.answers.brief = (u) => ({ ...brief(u), methodology: { id: shortlist({ objective: 'education', format: 'article' })[0].id, why: 'It fits.' } })
  model.answers.draft = () => ({ title: 'Quotes that wait: closing the gap after the call', standfirst: 'The gap between a good call and the next step, and the habit that closes it.', text: body, hook_type: 'scene' })
  model.answers.adapt = (p) => ({ versions: ['linkedin', 'instagram', 'x'].filter((x) => p.includes(`- ${x}:`)).map(teaser) })
  model.answers.critique = (p) => ({ overall: 'Clear.', versions: ['master', 'website', 'linkedin', 'instagram', 'x'].filter((x) => p.includes(`[${x}]`)).map((platform) => ({ platform, scores: { hook: 4, clarity: 4, specificity: 4, voice: 4, fit: 4 }, must_fix: [] })) })
  const deps = { db, ask: model.ask, fetchPage: async () => null, now: () => Date.parse('2026-12-20T09:00:00Z') }
  const [item] = await db.createIdeas('brand-1', [{ title: 'Quotes that wait', angle: 'The follow-up has no owner.', pillar_code: 'B', format: 'article', objective: 'education', platforms: platformsFor('article', ['linkedin', 'instagram', 'x']) }])
  db.develop(item.id)
  const steps = []
  for (let i = 0; i < 12; i++) {
    const task = db.nextTask()
    if (!task) break
    const r = await runTask(task, deps)
    db.finish(task)
    steps.push(`${task.kind}→${r.next}`)
  }
  ok('an article runs the same steps and stops for a person', item.state === 'awaiting_approval' && steps.join(' ').startsWith('research→brief brief→draft draft→adapt adapt→check'), steps.join(' '))
  const current = [...db.versionRows.values()].filter((v) => v.item_id === item.id && v.is_current)
  const v = Object.fromEntries(current.map((x) => [x.platform, x]))
  ok('the draft keeps the article\'s title and standfirst', v.master?.title === 'Quotes that wait: closing the gap after the call' && /habit that closes it/.test(v.master?.structure?.standfirst ?? ''))
  ok('the page on our site is the article word for word, with its title and standfirst', v.website?.text === v.master?.text && v.website?.title === v.master?.title && v.website?.structure?.standfirst === v.master?.structure?.standfirst)
  const adaptAsked = model.prompts.find((x) => x.includes('- linkedin:') && x.includes('- instagram:'))
  ok('the writer is asked for the teasers only, never the page', Boolean(adaptAsked) && !adaptAsked.includes('- website:') && ['linkedin', 'instagram', 'x'].every((p) => v[p]))
  ok('the teasers are told where the rest is', /link in bio/i.test(adaptAsked) && /full article/i.test(adaptAsked))
  ok('the editor judges teasers as teasers, with the page in front of it', model.prompts.some((x) => x.includes('[website] is the full article on our site')))
  ok('nothing that goes out is blocked', deliverables(item, current).every((x) => x.checked && !x.issues.some((i) => i.severity === 'block')), JSON.stringify(deliverables(item, current).map((x) => [x.platform, x.issues.map((i) => i.code)])))
  const tooShort = draftPrompt({ brand: { name: 'n.abl', profile: memory.brand.profile }, context: '', item: { ...item, brief: {} } }).validate({ title: 'T', text: para('short'), hook_type: 'scene' })
  ok('a draft of a post\'s length is sent back as not an article', !tooShort.ok)

  /* The scheduled run plans: a brand due a plan is marked before the
     strategist is asked, and a failure says why and is tried again sooner. */
  const marks = []
  const planDb = fakeDb()
  planDb.styles = async () => ['how_to', 'myth', 'story', 'checklist']
  planDb.testData = async () => ({ items: [], posts: [], numbers: [], stats: [], messages: [] })
  planDb.settings = async () => ({ platforms: ['linkedin', 'instagram'], formats: ['post', 'script', 'carousel', 'thread', 'article'], cadence: { days: [2, 3, 4] }, experiment: { per_cell: 3, scripts: 1, articles: 1, platforms: ['linkedin', 'instagram', 'x', 'website'] } })
  planDb.plansDue = async () => [{ brand_id: 'brand-1', slug: 'nabl', count: 4 }, { brand_id: 'brand-2', slug: 'alex', count: 4 }]
  planDb.markPlanned = async (b, note) => { marks.push([b, note]) }
  const planAsk = async (prompt) => {
    const n = (prompt.user.match(/^\d+\. A /gm) ?? []).length
    const names = ['Why month-end takes three days', 'The shared inbox nobody owns', 'Spreadsheets that email themselves', 'The quote that never got sent', 'When automation is the wrong answer', 'A follow-up that writes itself']
    const ideas = Array.from({ length: n }, (_, i) => ({ slot: i + 1, title: names[i % names.length], angle: 'One problem and its fix.', pillar: 'B', format: 'post', objective: 'education', why: 'svc.agentic_crm' }))
    const checked = prompt.validate({ ideas })
    if (!checked.ok) throw new Error(checked.error)
    return { value: checked.value, runs: [] }
  }
  let planned
  try {
    planned = await planWhereDue({ db: planDb, ask: planAsk, now: () => Date.parse('2026-12-20T09:00:00Z') })
  } catch (err) { planned = [{ error: String(err?.message ?? err) }] }
  const made = [...planDb.items.values()]
  ok('a plan with articles in it puts each article on our site as well as its networks, and at most one a plan',
    made.filter((i) => i.format === 'article').length <= 1 && made.filter((i) => i.format === 'article').every((i) => i.platforms[0] === 'website')
    && made.filter((i) => i.format !== 'article').every((i) => !i.platforms.includes('website')), JSON.stringify(made.map((i) => [i.format, i.platforms])))
  ok('only one brand is planned in a run, and it is marked before the strategist is asked', planned.length === 1 && !planned[0].error && planned[0].created > 0 && marks.length === 1 && marks[0]?.[0] === 'brand-1' && marks[0]?.[1] === null, JSON.stringify({ planned, marks }))
  ok('without develop, the planned ideas wait for a person to pick them', planned[0].developed === 0 && made.every((i) => i.state === 'idea') && planDb.tasks.length === 0)

  /* With develop on, the planned ideas start at once and come back as
     drafts: each is moved to research by the plan, with its step queued. */
  const devDb = fakeDb()
  devDb.styles = planDb.styles
  devDb.testData = planDb.testData
  devDb.settings = async () => ({ ...(await planDb.settings()), auto_plan: { on: true, below: 3, count: 4, every_hours: 24, develop: true } })
  devDb.plansDue = async () => [{ brand_id: 'brand-1', slug: 'nabl', count: 4 }]
  devDb.markPlanned = async () => {}
  const devPlanned = await planWhereDue({ db: devDb, ask: planAsk, now: () => Date.parse('2026-12-20T09:00:00Z') })
  const devMade = [...devDb.items.values()]
  ok('with develop on, every planned idea starts at once: moved to research by the plan, its research queued',
    devPlanned[0]?.created > 0 && devPlanned[0].developed === devPlanned[0].created
    && devMade.every((i) => i.state === 'research')
    && devDb.moves.length === devMade.length && devDb.moves.every(([from, to, actor]) => from === 'idea' && to === 'research' && actor === 'agent:plan')
    && devMade.every((i) => devDb.tasks.some((t) => t.item_id === i.id && t.kind === 'research' && t.status === 'queued')),
    JSON.stringify({ devPlanned, moves: devDb.moves, tasks: devDb.tasks.map((t) => [t.item_id, t.kind]) }))
  const stuck = fakeDb()
  Object.assign(stuck, { styles: planDb.styles, testData: planDb.testData, settings: devDb.settings, plansDue: devDb.plansDue, markPlanned: devDb.markPlanned })
  let refused = 0
  const realMove = stuck.move.bind(stuck)
  stuck.move = async (itemId, to, reason, actor) => { if (refused++ === 0) throw new Error('the database said no'); return realMove(itemId, to, reason, actor) }
  const stuckPlanned = await planWhereDue({ db: stuck, ask: planAsk, now: () => Date.parse('2026-12-20T09:00:00Z') })
  ok('one planned idea that cannot start does not stop the others', stuckPlanned[0]?.developed === stuckPlanned[0]?.created - 1 && !stuckPlanned[0].error, JSON.stringify(stuckPlanned))
  const fails = fakeDb()
  const failMarks = []
  fails.plansDue = async () => [{ brand_id: 'brand-1', slug: 'nabl', count: 4 }]
  fails.markPlanned = async (b, note) => { failMarks.push([b, note]) }
  fails.styles = async () => { throw Object.assign(new Error('the models were all busy'), { busy: true }) }
  const failed = await planWhereDue({ db: fails, ask: planAsk, now: () => Date.now() })
  ok('a plan that did not finish is noted, so it is tried again sooner, and the run carries on', failed[0]?.busy === true && failMarks.length === 2 && failMarks[1][1] === 'the models were busy')
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)

/* ---------- fakes ---------- */

function fakeDb() {
  let seq = 0
  const id = (p) => `${p}-${++seq}`
  const db = {
    items: new Map(), versionRows: new Map(), tasks: [], sourceRows: [], runs: [], moves: [],
    async brand() {
      return { brand: { id: 'brand-1', name: 'n.abl', profile: memory.brand.profile }, facts, pillars: memory.pillars.map((p) => ({ ...p, id: `p-${p.code}` })) }
    },
    async settings() { return { platforms: ['linkedin', 'instagram', 'tiktok', 'youtube'], formats: ['post', 'script', 'carousel'], cadence: { days: [2, 3, 4] } } },
    async recentItems() { return [...db.items.values()] },
    async createIdeas(brandId, ideas) {
      return ideas.map((i) => {
        const row = { id: id('item'), code: `c${String(seq).padStart(4, '0')}`, brand_id: brandId, state: 'idea', auto_revisions: 0, critiqued: false, created_at: '2026-12-16', ...i }
        db.items.set(row.id, row)
        return row
      })
    },
    async item(itemId) { return db.items.get(itemId) ?? null },
    async history(brandId, except) {
      return [...db.items.values()].filter((i) => i.id !== except && i.brief).map((i) => ({ code: i.code, title: i.title, hook: i.brief.hook, cta: i.brief.cta?.text, method: i.brief.methodology?.id, fingerprint: null }))
    },
    async saveResearch(itemId, research, sources) { db.items.get(itemId).research = research; db.sourceRows.push(...sources.map((s) => ({ ...s, item_id: itemId }))) },
    async saveItem(itemId, patch) { Object.assign(db.items.get(itemId), patch) },
    async move(itemId, to, reason, actor) {
      const it = db.items.get(itemId)
      if (!canMove(it.state, to)) throw new Error(`cannot move ${it.state} → ${to}`)
      db.moves.push([it.state, to, actor]); it.state = to
    },
    async queue(itemId, kind, opts = {}) { db.tasks.push({ id: id('task'), item_id: itemId, kind, status: 'queued', note: opts.note ?? null, requested_by: opts.requested_by ?? null }) },
    async versions(itemId) { return [...db.versionRows.values()].filter((v) => v.item_id === itemId && v.is_current) },
    async addVersions(itemId, versions) {
      for (const v of versions) {
        for (const old of db.versionRows.values()) if (old.item_id === itemId && old.platform === v.platform) old.is_current = false
        const row = { id: id('v'), item_id: itemId, is_current: true, issues: [], checked: false, hashtags: [], ...v }
        db.versionRows.set(row.id, row)
      }
    },
    async sources(itemId) { return db.sourceRows.filter((s) => s.item_id === itemId) },
    async saveChecks(results) { for (const r of results) Object.assign(db.versionRows.get(r.version_id), { issues: r.issues, fingerprint: r.fingerprint, checked: true }) },
    async saveReviews(reviews) { for (const r of reviews) db.versionRows.get(r.version_id).review = r.review; for (const it of db.items.values()) if (reviews.length && db.versionRows.get(reviews[0].version_id).item_id === it.id) it.critiqued = true },
    async logRuns(runs) { db.runs.push(...runs) },
    develop(itemId) { const it = db.items.get(itemId); it.state = 'research'; db.tasks.push({ id: id('task'), item_id: itemId, kind: 'research', status: 'queued' }) },
    editVersion(versionId, text) {
      const old = db.versionRows.get(versionId)
      old.is_current = false
      const row = { ...old, id: id('v'), text, author: 'person', is_current: true, issues: [], checked: false }
      db.versionRows.set(row.id, row)
      db.items.get(old.item_id).state = 'quality_check'
      db.tasks.push({ id: id('task'), item_id: old.item_id, kind: 'check', status: 'queued', note: 'edited by a person', requested_by: 'alex' })
    },
    requestChanges(itemId, note) { const it = db.items.get(itemId); it.state = 'draft'; db.tasks.push({ id: id('task'), item_id: itemId, kind: 'revise', status: 'queued', note, requested_by: 'alex' }) },
    nextTask() { return db.tasks.find((t) => t.status === 'queued') ?? null },
    finish(task) { task.status = 'done' },
  }
  return db
}

/* A model that answers each agent in shape, with one invented figure in the
   first script so the checks have something to catch. */
function fakeModel() {
  const prompts = []
  let drafts = 0
  const answers = {
    ideas: () => ({ ideas: [
      { title: 'Follow-ups that slip on a Friday', angle: 'The follow-up is lost between the call and the CRM.', pillar: 'B', format: 'post', objective: 'awareness', why: 'prob.chasing', platforms: ['linkedin'] },
      { title: 'What an agentic CRM actually does all day', angle: 'A day in the life of the agent.', pillar: 'B', format: 'script', objective: 'education', why: 'svc.agentic_crm', platforms: ['linkedin', 'tiktok'] },
      { title: 'Where AI is the wrong answer', angle: 'Three jobs we would not give to AI.', pillar: 'C', format: 'carousel', objective: 'trust', why: 'pos.not_everything_ai' },
    ] }),
    research: () => ({ summary: 'Follow-ups slip when updates are manual.', facts: [
      { statement: '41% of firms used AI in 2026', kind: 'fact', source: 1, quote: '41% of firms used AI in 2026' },
      { statement: 'Most reps hate admin', kind: 'fact', source: 1, quote: 'most reps hate admin, the survey said' },
    ], risks: ['Do not claim time saved.'] }),
    brief: () => ({ audience: 'Founders selling', problem: 'Follow-ups slip', key_message: 'The follow-up should write itself.', methodology: { id: 'pas', why: 'A cost they feel.' }, hook_type: 'scene', hook: 'It is Friday at four and three follow-ups are still in your head.', outline: ['the scene', 'the cost', 'the fix'], cta: { type: 'soft', text: 'See how it works on nabl.agency.' }, seconds: 45, visual: { type: 'screen_recording', description: 'A voiceover over the CRM screen, one cut to the follow-up being drafted.' } }),
    draft: () => {
      drafts++
      const say = 'It is Friday at four. Three follow-ups are still in your head. Our clients saved 12 hours a week by fixing this. [cut to screen] The agent logs the call against the deal and drafts the follow-up. It asks before it sends. See how it works on nabl.agency.'
      return { text: say, hook_type: 'scene', sections: [{ part: 'hook', say: 'It is Friday at four.', seconds: 3 }, { part: 'point', say: 'The agent logs the call.', seconds: 20 }, { part: 'cta', say: 'See how it works.', seconds: 5 }] }
    },
    adapt: (p) => ({ versions: ['linkedin', 'tiktok', 'youtube'].filter((x) => p.includes(`- ${x}:`)).map((platform) => ({ platform, text: 'Friday, four o\'clock, and the follow-ups are still in your head. The agent logs the call and drafts the next step, then asks before it sends.', hashtags: ['sales'], title: platform === 'youtube' ? 'The follow-up that writes itself' : undefined })) }),
    critique: (p) => ({ overall: 'Clear.', versions: ['master', 'linkedin', 'tiktok', 'youtube'].filter((x) => p.includes(`[${x}]`)).map((platform) => ({ platform, scores: { hook: 4, clarity: 4, specificity: 4, voice: 4, fit: 4 }, must_fix: platform === 'tiktok' ? ['The opening is slow for TikTok.'] : [] })) }),
    revise: (p) => ({ versions: ['master', 'linkedin', 'tiktok', 'youtube'].filter((x) => p.includes(`[${x}]`)).map((platform) => ({ platform, text: platform === 'master' ? 'It is Friday at four. Three follow-ups are still in your head. [cut to screen] The agent logs the call against the deal and drafts the follow-up. It asks before it sends. See how it works on nabl.agency.' : 'Friday at four: three follow-ups still in your head. The agent logs the call and drafts the next step, and asks before it sends.', title: platform === 'youtube' ? 'The follow-up that writes itself' : undefined })) }),
  }
  return {
    prompts, answers,
    async ask(prompt) {
      prompts.push(`${prompt.system}\n${prompt.user}`)
      const raw = answers[prompt.agent](prompt.user)
      const checked = prompt.validate(raw)
      if (!checked.ok) throw Object.assign(new Error(`fake model answer did not fit: ${checked.error}`), { runs: [] })
      return { value: checked.value, runs: [{ provider: 'fake', model: 'fake', outcome: 'ok', tokens_in: 100, tokens_out: 50, cost_usd: 0, list_cost_usd: 0.0001 }] }
    },
  }
}
