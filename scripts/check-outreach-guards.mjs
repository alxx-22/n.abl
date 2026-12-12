#!/usr/bin/env node
/* ============================================================
   THE GUARDS IN THE OUTREACH WRITER, TESTED

   Three models negotiate over what a stranger reads first. Everything
   they are allowed to think - the vocabulary, the models, the
   thresholds, the prompts - is rows in the database, editable without
   a deploy. The guards are the part that is not.

   This imports supabase/functions/outreach-writer/guards.mjs DIRECTLY.
   Not a copy, not an extraction: the same file the edge function
   imports, which is why guards.mjs is plain JavaScript with no Deno in
   it. The previous version sliced TypeScript out of index.ts and
   stripped the annotations with a list of string replacements, and
   every restructure broke it. A test that can drift from the thing it
   tests is worse than no test, because it reports green.

   WHAT IS UNDER TEST

     1. A term the registry marks needs_evidence, used without a quote
        that is literally on the page, is DEMOTED - and the guard finds
        out which term to demote to by asking the registry, so it never
        names one.
     2. A fit that demands evidence cannot stand on a confidence that
        does not. The expensive one: without it a sector prior saying
        "care homes usually have rota problems" becomes "this care home
        definitely has rota problems", and we are wrong in the first
        sentence a stranger reads.
     3. An angle the editor can promote must already have been checked
        against the page, because the editor never sees the page.
     4. A clause may not contain a number nobody supplied.
     5. The negotiation terminates, never re-offers a refused angle,
        and never loses the reason a lead came to nothing. This one is
        here because index.ts needs Deno and cannot be run on a machine
        that has only Node - so the loop was moved into guards.mjs
        specifically to be testable, and the agents are callbacks.

     node scripts/check-outreach-guards.mjs
   ============================================================ */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const {
  makeVocab, coerce, applyRequirement, validateServices, validateAngles,
  validatePromotion, validateClause, buildFacts, detectSignals, clampSettings, ENVELOPE,
  negotiate, validateReview, chooseDraft, registryBlock, quotaScope,
  tradingName, bannedIn, validateHook, validateLetter, fillLetter,
  aiTells, lintEmail, validateEmail, PROOF_FACTS,
} = await import(`file://${join(ROOT, 'supabase', 'functions', 'outreach-writer', 'guards.mjs')}`)

let fail = 0
const ok = (n, c, d = '') => {
  console.log(`  ${c ? 'ok  ' : 'FAIL'}  ${n}${c ? '' : '  → ' + d}`)
  if (!c) fail++
}

/* The registry as the live migration seeds it. Deliberately restated
   rather than fetched: this test has to run without a database, and
   what it is testing is that the guards obey whatever registry they
   are handed - not that this particular registry is right. The names
   below could all be different and every assertion should still pass. */
const VOCAB = makeVocab({
  category: [
    { term: 'save_time', rank: 0, meaning: '' },
    { term: 'understand_data', rank: 0, meaning: '' },
  ],
  capability: [
    { term: 'automation', rank: 0, meaning: 'work happens on its own' },
    { term: 'web', rank: 0, meaning: 'the public-facing thing' },
  ],
  fit: [
    { term: 'ruled_out', rank: 0, meaning: '' },
    { term: 'unlikely', rank: 1, meaning: '' },
    { term: 'possible', rank: 2, meaning: '', is_default: true },
    { term: 'strong', rank: 3, meaning: '', needs_evidence: true },
  ],
  confidence: [
    { term: 'guessed', rank: 0, meaning: '', is_default: true },
    { term: 'inferred', rank: 1, meaning: '' },
    { term: 'observed', rank: 2, meaning: '', needs_evidence: true },
  ],
  technical_capacity: [
    { term: 'unlikely', rank: 0, meaning: '' },
    { term: 'mixed', rank: 1, meaning: '', is_default: true },
    { term: 'likely', rank: 2, meaning: '' },
  ],
  credit: [
    { term: 'assist', rank: 0, meaning: '', is_default: true },
    { term: 'build', rank: 1, meaning: '' },
    { term: 'educate', rank: 2, meaning: '', requires_dimension: 'technical_capacity', requires_min_rank: 1 },
  ],
})

const PAGE = 'Mountford House Nursery. Places are limited so please call the office to arrange a visit. Our fees are set out in the parent handbook.'
const base = { rationale: 'r', confirm_question: 'q', disqualifier: 'd' }

console.log('\nEVIDENCE CHECKING\n')
let r = validateServices(VOCAB, [{ ...base, category: 'save_time', fit: 'strong', confidence: 'observed',
  evidence: 'please call the office to arrange a visit' }], PAGE)
ok('a real quote keeps the evidence-backed terms',
  r.services[0].confidence === 'observed' && r.services[0].fit === 'strong')

r = validateServices(VOCAB, [{ ...base, category: 'save_time', fit: 'strong', confidence: 'observed',
  evidence: 'we use a paper diary for every booking' }], PAGE)
ok('a FABRICATED quote is demoted and the quote discarded',
  r.services[0].confidence === 'inferred' && r.services[0].evidence === null)
ok('  …and the fit falls to the strongest term needing no evidence', r.services[0].fit === 'possible')
ok('  …and the demotion is recorded', /is on the page/.test(r.notes.join(' ')))

console.log('\nTHE EXPENSIVE FAILURE MODE\n')
for (const c of ['inferred', 'guessed']) {
  r = validateServices(VOCAB, [{ ...base, category: 'understand_data', fit: 'strong', confidence: c }], PAGE)
  ok(`a ${c} verdict can never reach the evidence-backed fit`, r.services[0].fit === 'possible')
}
r = validateServices(VOCAB, [{ ...base, category: 'save_time', fit: 'strong', confidence: 'observed', evidence: 'anything' }], null)
ok('with no page at all, nothing can be observed',
  r.services[0].confidence === 'inferred' && r.services[0].fit === 'possible')

console.log('\nTHE GUARD DOES NOT KNOW THE WORDS\n')
/* The same registry with every term renamed and the ranks reordered.
   If any assertion below fails, a term name has leaked into the rules
   and a change to the vocabulary would silently stop being enforced. */
const ALIEN = makeVocab({
  category: [{ term: 'aaa', rank: 0, meaning: '' }],
  fit: [
    { term: 'nope', rank: 0, meaning: '' },
    { term: 'maybe', rank: 1, meaning: '', is_default: true },
    { term: 'certain', rank: 2, meaning: '', needs_evidence: true },
  ],
  confidence: [
    { term: 'hunch', rank: 0, meaning: '', is_default: true },
    { term: 'seen_it', rank: 1, meaning: '', needs_evidence: true },
  ],
})
r = validateServices(ALIEN, [{ ...base, category: 'aaa', fit: 'certain', confidence: 'seen_it',
  evidence: 'not on this page at all' }], PAGE)
ok('a renamed vocabulary is enforced exactly the same way',
  r.services[0].confidence === 'hunch' && r.services[0].fit === 'maybe')
r = validateServices(ALIEN, [{ ...base, category: 'aaa', fit: 'certain', confidence: 'seen_it',
  evidence: 'Our fees are set out in the parent handbook' }], PAGE)
ok('  …and a real quote still survives it', r.services[0].fit === 'certain')

console.log('\nTHE FIELDS THAT MAKE IT A HYPOTHESIS\n')
r = validateServices(VOCAB, [{ category: 'save_time', fit: 'possible', confidence: 'inferred',
  rationale: 'r', confirm_question: '', disqualifier: 'd' }], PAGE)
ok('no confirm_question means the verdict is dropped entirely', r.services.length === 0)
r = validateServices(VOCAB, [{ category: 'save_time', fit: 'possible', confidence: 'inferred',
  rationale: 'r', confirm_question: 'q', disqualifier: '' }], PAGE)
ok('no disqualifier means it is dropped entirely', r.services.length === 0)

console.log('\nJUNK\n')
r = validateServices(VOCAB, [{ ...base, category: 'make_tea', fit: 'strong', confidence: 'observed', evidence: 'x' }], PAGE)
ok('an invented category is rejected', r.services.length === 0 && /unknown category/.test(r.notes.join(' ')))
r = validateServices(VOCAB, [
  { ...base, category: 'save_time', fit: 'possible', confidence: 'inferred' },
  { ...base, category: 'save_time', fit: 'strong', confidence: 'inferred' }], PAGE)
ok('a duplicate category is rejected', r.services.length === 1 && /duplicate/.test(r.notes.join(' ')))
r = validateServices(VOCAB, [{ ...base, category: 'save_time', fit: 'enormous', confidence: 'certain' }], PAGE)
ok('out-of-vocabulary terms fall back to the registry default',
  r.services[0].fit === 'possible' && r.services[0].confidence === 'guessed')
ok('a non-array does not throw', validateServices(VOCAB, 'not an array', PAGE).services.length === 0)
ok('coerce keeps a known term', coerce(VOCAB, 'fit', 'unlikely') === 'unlikely')
ok('coerce falls back on junk', coerce(VOCAB, 'fit', 'lovely') === 'possible')

console.log('\nCREDITS AGAINST CAPACITY\n')
let notes = []
ok('training credits survive where there is somebody to train',
  applyRequirement(VOCAB, 'credit', 'educate', { technical_capacity: 'likely' }, notes) === 'educate')
notes = []
const downgraded = applyRequirement(VOCAB, 'credit', 'educate', { technical_capacity: 'unlikely' }, notes)
ok('training credits are impossible where nobody would attend', downgraded === 'build')
ok('  …and the change is explained', /needs technical_capacity/.test(notes.join(' ')))
notes = []
ok('an unassessed capacity also blocks it',
  applyRequirement(VOCAB, 'credit', 'educate', {}, notes) === 'build')
notes = []
ok('a credit with no requirement passes straight through',
  applyRequirement(VOCAB, 'credit', 'assist', { technical_capacity: 'unlikely' }, notes) === 'assist' && notes.length === 0)

console.log('\nTHE CASES THE EDITOR IS ALLOWED TO SEE\n')
const FACTS = [{ key: 'long_established', fact: 'Trading 22 years.', angle: 'a', evidence: 'Companies House' }]
let a = validateAngles(VOCAB, [
  { key: 'real', claim: 'c', why: 'w', risk: 'k', basis: 'page', quote: 'Places are limited' },
  { key: 'fake', claim: 'c', why: 'w', risk: 'k', basis: 'page', quote: 'we still use paper' },
  { key: 'reg', claim: 'c', why: 'w', risk: 'k', basis: 'register', fact_key: 'long_established' },
  { key: 'badreg', claim: 'c', why: 'w', risk: 'k', basis: 'register', fact_key: 'cqc_registered' },
  { key: 'norisk', claim: 'c', why: 'w', basis: 'page', quote: 'Places are limited' },
], { pageText: PAGE, facts: FACTS, max: 8 })
ok('an angle quoting the page survives', a.angles.some((x) => x.key === 'real'))
ok('an angle quoting something NOT on the page is dropped', !a.angles.some((x) => x.key === 'fake'))
ok('an angle citing a supplied register fact survives', a.angles.some((x) => x.key === 'reg'))
ok('an angle citing a fact nobody supplied is dropped', !a.angles.some((x) => x.key === 'badreg'))
ok('an angle with no named risk is dropped', !a.angles.some((x) => x.key === 'norisk'))
a = validateAngles(VOCAB, [
  { key: 'a', claim: 'c', why: 'w', risk: 'k', basis: 'page', quote: 'Places are limited' },
  { key: 'a', claim: 'c', why: 'w', risk: 'k', basis: 'page', quote: 'parent handbook' },
], { pageText: PAGE, facts: FACTS, max: 8 })
ok('a duplicate angle key is dropped', a.angles.length === 1)
a = validateAngles(VOCAB, Array.from({ length: 9 }, (_, i) => (
  { key: `k${i}`, claim: 'c', why: 'w', risk: 'k', basis: 'page', quote: 'parent handbook' })),
  { pageText: PAGE, facts: FACTS, max: 4 })
ok('the number of angles is capped', a.angles.length === 4)
ok('no angles at all does not throw', validateAngles(VOCAB, null, { pageText: PAGE, facts: FACTS, max: 4 }).angles.length === 0)

console.log('\nWHAT THE EDITOR IS ALLOWED TO PROMOTE\n')
const ANGLES = [
  { key: 'one', claim: 'c', basis: 'page', quote: 'Places are limited', risk: 'k' },
  { key: 'two', claim: 'c', basis: 'register', fact_key: 'long_established', risk: 'k' },
]
ok('promoting a case that was argued works',
  validatePromotion({ promote: 'one', because: 'b', brief: 'br' }, ANGLES, []).ok === true)
ok('promoting a case that was NEVER argued is refused',
  validatePromotion({ promote: 'invented', because: 'b' }, ANGLES, []).ok === false)
ok('promoting nothing is a legitimate answer, and is not an error',
  validatePromotion({ promote: null, because: 'all generic' }, ANGLES, []).ok === false)
ok('re-promoting something the writer handed back is refused',
  validatePromotion({ promote: 'one', because: 'b' }, ANGLES, ['one']).ok === false)

console.log('\nTHE CLAUSE\n')
const SET = { min_words: 6, max_words: 45 }
const ANGLE = { basis: 'page', quote: 'Places are limited so please call the office to arrange a visit', key: 'one' }
const cl = (o, angle = ANGLE, facts = FACTS) => validateClause(o, { angle, facts, settings: SET })
/* This fixture used to read "...which usually means somebody keeps that
   diary", and it passed. It is the exact shape sales-language.md §1 was
   written about: a quote, a paraphrase, and a hedge admitting the
   paraphrase was a guess. The guard now refuses it, and the fixture had
   to be rewritten to something worth sending - which is the useful kind
   of test failure. */
ok('a good clause passes',
  cl({ observation: 'visits are arranged by ringing the office, so the diary is only as current as the last call somebody wrote down' }).ok)
ok('a refusal is reported as a refusal, not a failure',
  cl({ refuse: 'cannot say this without implying criticism' }).refused === true)
ok('too short is rejected', cl({ observation: 'you take bookings' }).ok === false)
ok('too long is rejected', cl({ observation: 'word '.repeat(60).trim() }).ok === false)
ok('a capitalised opening is rejected',
  cl({ observation: 'Noticed visits are arranged by ringing the office and somebody keeps that diary' }).ok === false)
ok('a full stop at the end is rejected',
  cl({ observation: 'noticed visits are arranged by ringing the office and somebody keeps a diary.' }).ok === false)
ok('naming a person is rejected',
  cl({ observation: 'noticed Mrs Hopkins arranges the visits herself and keeps that diary by hand' }).ok === false)
ok('a number nobody supplied is rejected',
  cl({ observation: 'noticed you have been arranging visits by phone since 1998 and somebody keeps that diary' }).ok === false)
ok('  …but a number that IS in the material passes',
  cl({ observation: 'you have been doing this 22 years, which is long enough that the diary predates anyone asking why',
       basis: 'register' }, { basis: 'register', fact_key: 'long_established', key: 'two' }).ok)
ok('an angle carrying no usable evidence is rejected',
  cl({ observation: 'noticed visits are arranged by ringing the office and somebody keeps that diary' },
     { basis: 'register', fact_key: 'nothing_supplied', key: 'x' }).ok === false)
ok('an empty reply is rejected', cl({}).ok === false)
ok('the evidence returned is the quote the editor promoted',
  cl({ observation: 'visits are arranged by ringing the office, so the diary is only as current as the last call somebody wrote down' })
    .evidence === ANGLE.quote)

console.log('\nREGISTER FACTS FROM ROWS\n')
const RULES = [
  { key: 'old_no_site', min_trading_years: 10, requires_website: false, fact_template: 'Trading {years} years. No website could be found.', angle: 'a', evidence_template: 'Companies House' },
  { key: 'old', min_trading_years: 15, fact_template: 'Trading {years} years.', angle: 'a', evidence_template: 'Companies House' },
  { key: 'sic', requires_industry: true, fact_template: 'Recorded activity: {industry}.', angle: 'a', evidence_template: 'SIC: {industry}' },
]
let f = buildFacts(RULES, { trading_years: 22, website: null, industry: 'Child day-care activities' })
ok('a long-established lead with no site gets both year facts', f.some((x) => x.key === 'old_no_site') && f.some((x) => x.key === 'old'))
ok('  …and the years are substituted', f[0].fact.includes('22'))
ok('  …and the SIC fact carries its own evidence string',
  f.find((x) => x.key === 'sic').evidence === 'SIC: Child day-care activities')
f = buildFacts(RULES, { trading_years: 22, website: 'https://x.test', industry: null })
ok('a lead WITH a website does not get the no-website fact', !f.some((x) => x.key === 'old_no_site'))
ok('  …and no industry means no SIC fact', !f.some((x) => x.key === 'sic'))
f = buildFacts(RULES, { trading_years: 3, website: null, industry: null })
ok('a young business gets neither year fact', f.length === 0)
ok('unknown trading years does not satisfy a minimum',
  buildFacts(RULES, { trading_years: null, website: null, industry: null }).length === 0)

console.log('\nPAGE SOURCE PATTERNS\n')
let d = detectSignals([
  { key: 'booking', pattern: 'calendly', flags: 'i', description: 'a booking tool is embedded' },
  { key: 'broken', pattern: '([unclosed', flags: 'i', description: 'never matches' },
], '<script src="https://CALENDLY.com/x"></script>')
ok('a pattern from the table matches case-insensitively', d.found.includes('a booking tool is embedded'))
ok('  …and reports its key, which is what the score is computed from',
  d.keys.length === 1 && d.keys[0] === 'booking')
ok('a pattern that will not compile is skipped, not fatal', d.notes.length === 1 && /will not compile/.test(d.notes[0]))

console.log('\nTHE ENVELOPE THE SETTINGS CANNOT LEAVE\n')
let c = clampSettings({ max_words: 10000, min_words: 0, max_rounds: 99, batch_size: 0, user_agent: '  ' })
ok('max_words cannot be set high enough to disable the length check', c.max_words <= ENVELOPE.max_words[1])
ok('min_words cannot be set to zero', c.min_words >= ENVELOPE.min_words[0])
ok('rounds cannot be set high enough to burn the day allowance', c.max_rounds <= ENVELOPE.max_rounds[1])
ok('batch size cannot be zero', c.batch_size >= 1)
ok('an empty user agent falls back to an identifying one', /nabl/.test(c.user_agent))
c = clampSettings({ max_words: 'banana' })
ok('a non-numeric setting does not produce NaN', Number.isFinite(c.max_words))
c = clampSettings({ min_words: 20, max_words: 20 })
ok('min and max words cannot collapse onto each other', c.max_words > c.min_words)

console.log('\nTHE NEGOTIATION\n')

/* Fakes for the three agents. No models, no network: what is under
   test is the handoff, which is where a loop like this goes wrong. */
const A = [
  { key: 'one', claim: 'c', basis: 'page', quote: 'q1', risk: 'k' },
  { key: 'two', claim: 'c', basis: 'page', quote: 'q2', risk: 'k' },
]
const promoter = (order) => {
  let i = 0
  return async ({ refusals }) => {
    while (i < order.length && refusals.some((r) => r.key === order[i])) i++
    const key = order[i]
    const angle = A.find((a) => a.key === key)
    return angle
      ? { ok: true, angle, because: 'b', brief: 'br', model: 'fake-editor' }
      : { ok: false, because: 'nothing left worth promoting', model: 'fake-editor' }
  }
}
const run = (callEditor, callWriter, maxRounds = 2) => {
  const log = []
  return negotiate({
    angles: A, summary: 's', maxRounds, callEditor, callWriter,
    onRound: (m) => log.push(`${m.round}:${m.agent}:${m.decision}:${m.angle_key ?? '-'}`),
  }).then((r) => ({ ...r, log }))
}

let n = await run(promoter(['one', 'two']),
  async ({ angle }) => ({ ok: true, observation: 'x', basis: 'page', evidence: angle.quote, model: 'fake-writer' }))
ok('a clause on the first round ends it there', n.ok && n.rounds === 1)
ok('  …and the argument is logged in order',
  n.log.join(' ') === '1:editor:promoted:one 1:writer:wrote:one', n.log.join(' '))

let offered = []
n = await run(promoter(['one', 'two']), async ({ angle, round }) => {
  offered.push(angle.key)
  return round === 1
    ? { ok: false, refused: true, why: 'cannot say this without implying criticism', model: 'fake-writer' }
    : { ok: true, observation: 'x', basis: 'page', evidence: angle.quote, model: 'fake-writer' }
})
ok('a refusal sends the editor back for a different case', n.ok && n.rounds === 2)
ok('  …and the writer is never offered the refused one twice',
  offered.join(',') === 'one,two', offered.join(','))
ok('  …and the refusal is recorded', n.log.includes('1:writer:refused:one'))

n = await run(promoter(['one', 'two']),
  async () => ({ ok: false, refused: true, why: 'all generic', model: 'fake-writer' }))
ok('refusing everything gives up rather than looping', !n.ok && n.rounds === 2)
ok('  …and both refusals are carried out', n.refusals.length === 2)
ok('  …and the reason survives to the caller', /all generic/.test(n.why))

n = await run(promoter(['one', 'two']),
  async () => ({ ok: false, refused: false, why: 'not a lower-case clause', model: 'fake-writer' }))
ok('a shape failure is NOT a refusal and stops immediately', !n.ok && n.rounds === 1)
ok('  …and it is logged as rejected, not refused', n.log.includes('1:writer:rejected:one'))

n = await run(async () => ({ ok: false, because: 'everything on offer is generic', model: 'fake-editor' }),
  async () => { throw new Error('the writer must never be called when nothing was promoted') })
ok('the editor promoting nothing is an answer, not a crash', !n.ok && /generic/.test(n.why))

n = await run(promoter(['one', 'two']),
  async ({ angle }) => ({ ok: true, observation: 'x', basis: 'page', evidence: angle.quote, model: 'fake-writer' }), 1)
ok('max_rounds of 1 means exactly one attempt', n.rounds === 1)

let calls = 0
n = await run(promoter(['one', 'two']), async () => {
  calls++
  return { ok: false, refused: true, why: 'no', model: 'fake-writer' }
}, 4)
ok('the loop cannot outlast the cases the scout argued', calls === 2 && !n.ok)

console.log('\nTHE REVISION ROUND\n')

/* By the time a clause reaches review it has already passed every
   guard. So the reviewer may ask for a change and may not veto, and a
   revision that fails must never cost us the draft we already had. */
ok('an accepted draft stands', validateReview({ verdict: 'accept' }).accept === true)
ok('a reviewer that returns junk is treated as acceptance',
  validateReview(null).accept === true && validateReview('nope').accept === true)
ok('  …and says so, so the silence is on the record',
  /did not answer usably/.test(validateReview(null).note))
ok('"revise" with no instruction is acceptance, not a veto',
  validateReview({ verdict: 'revise', change: '   ' }).accept === true)
ok('  …and that is recorded too',
  /without saying what to change/.test(validateReview({ verdict: 'revise' }).note))
let rv = validateReview({ verdict: 'revise', change: 'cut the second clause', because: 'two things' })
ok('a real instruction is passed through', rv.accept === false && rv.change === 'cut the second clause')
ok('the reviewer has no way to reject outright',
  validateReview({ verdict: 'reject', change: 'bin it' }).accept === true)

const first = { ok: true, observation: 'first', model: 'm' }
const better = { ok: true, observation: 'second', model: 'm' }
ok('a revision that passed is the one that ships',
  chooseDraft(first, better).clause.observation === 'second')
ok('a revision that FAILED never loses the original',
  chooseDraft(first, { ok: false, why: 'names a person' }).clause.observation === 'first')
ok('  …and the reason survives', /names a person/.test(chooseDraft(first, { ok:false, why:'names a person' }).why))
ok('no revision at all keeps the original', chooseDraft(first, null).clause.observation === 'first')

const ANG = [{ key: 'one', claim: 'c', basis: 'page', quote: 'q1', risk: 'k' }]
const editorAlways = async () => ({ ok: true, angle: ANG[0], because: 'b', brief: 'br', model: 'fake-editor' })
function runRev(callReview, writerFn, maxRevisions = 1) {
  const log = []
  return negotiate({
    angles: ANG, summary: 's', maxRounds: 2, maxRevisions,
    callEditor: editorAlways, callWriter: writerFn, callReview,
    onRound: (m) => log.push(`${m.agent}:${m.decision}`),
  }).then((r) => ({ ...r, log }))
}
const writesOnce = async (a) => ({
  ok: true, model: 'fake-writer',
  observation: a.revise ? 'the revised clause' : 'the first clause',
  basis: 'page', evidence: 'q1',
})

let rr = await runRev(async () => ({ parsed: { verdict: 'accept', because: 'reads well' }, model: 'fake-editor' }), writesOnce)
ok('an accepted first draft ships unchanged',
  rr.ok && rr.clause.observation === 'the first clause' && rr.revisions === 0)
ok('  …and the acceptance is logged', rr.log.join(' ').includes('editor:accepted'))

rr = await runRev(async () => ({ parsed: { verdict: 'revise', change: 'drop the adverb' }, model: 'fake-editor' }), writesOnce)
ok('a requested change produces a revised clause',
  rr.ok && rr.clause.observation === 'the revised clause' && rr.revisions === 1)
ok('  …and the whole exchange is on the record',
  rr.log.join(' ') === 'editor:promoted writer:wrote editor:asked_for_a_change writer:revised', rr.log.join(' '))

let writerCalls = 0
rr = await runRev(
  async () => ({ parsed: { verdict: 'revise', change: 'sharpen it' }, model: 'fake-editor' }),
  async (a) => { writerCalls++; return a.revise
    ? { ok: false, why: 'uses a number nobody supplied: 2003', model: 'fake-writer' }
    : { ok: true, observation: 'the first clause', basis: 'page', evidence: 'q1', model: 'fake-writer' }; })
ok('a FAILED revision keeps the first draft rather than losing the lead',
  rr.ok && rr.clause.observation === 'the first clause')
ok('  …and the editor\'s objection stays on the record for the human gate',
  rr.log.join(' ').includes('writer:revision_failed'))
ok('  …and it does not try again', writerCalls === 2)

rr = await runRev(async () => ({ parsed: { verdict: 'revise', change: 'again' }, model: 'fake-editor' }),
  async (a) => ({ ok: true, model: 'm', basis: 'page', evidence: 'q1',
                  observation: a.revise ? 'rev' + Math.random() : 'first' }), 1)
ok('max_revisions of 1 means exactly one revision', rr.revisions === 1)

rr = await runRev(null, writesOnce)
ok('with no reviewer wired the loop behaves exactly as before',
  rr.ok && rr.clause.observation === 'the first clause' && rr.revisions === 0)
ok('  …and nothing extra is logged',
  rr.log.join(' ') === 'editor:promoted writer:wrote', rr.log.join(' '))

const capped = clampSettings({ max_revisions: 99 })
ok('revisions cannot be set high enough to burn the day allowance',
  capped.max_revisions <= ENVELOPE.max_revisions[1])

console.log('\nCAPABILITY \u2014 WHOSE DESK IT LANDS ON\n')

r = validateServices(VOCAB, [{ ...base, category: 'save_time', capability: 'automation',
  fit: 'possible', confidence: 'inferred' }], PAGE)
ok('a real capability is kept', r.services[0].capability === 'automation')
r = validateServices(VOCAB, [{ ...base, category: 'save_time', capability: 'blockchain',
  fit: 'possible', confidence: 'inferred' }], PAGE)
ok('an invented capability becomes null rather than a wrong desk',
  r.services[0].capability === null)
r = validateServices(VOCAB, [{ ...base, category: 'save_time', fit: 'possible', confidence: 'inferred' }], PAGE)
ok('a missing capability is null, never defaulted', r.services[0].capability === null)
ok('  \u2026and the verdict still stands without one', r.services.length === 1)

console.log('\nTHE PROMPT BLOCK COMES FROM THE REGISTRY\n')
const block = registryBlock(VOCAB, [
  { dimension: 'capability', heading: 'CAPABILITY' },
  { dimension: 'fit', heading: 'FIT' },
])
ok('only the dimensions the registry names are described',
  block.indexOf('CAPABILITY') > -1 && block.indexOf('FIT') > -1 && block.indexOf('CONFIDENCE') === -1)
ok('  \u2026in the order given', block.indexOf('CAPABILITY') < block.indexOf('FIT'))
ok('a dimension with no terms is skipped rather than left as a bare heading',
  registryBlock(VOCAB, [{ dimension: 'nonexistent', heading: 'GHOST' }]) === '')
ok('no dimensions at all does not throw', registryBlock(VOCAB, null) === '')

console.log('\nHOW A BUSINESS IS NAMED TO ITS FACE\n')

for (const [registered, want] of [
  ['ACCOUNTING SOLUTIONS (AS) LTD',        'Accounting Solutions'],
  ['THE ALBERT HALL (NOTTINGHAM) LIMITED', 'The Albert Hall'],
  ['AEROCOM (UK) LIMITED',                 'Aerocom'],
  ["AKHTER'S ESTATES LTD",                 "Akhter's Estates"],
  ['C & M PROPERTY SOLUTIONS LTD',         'C & M Property Solutions'],
  ['3D LETS LTD',                          '3D Lets'],
  ['DPR MOTORS AND SERVICE CENTRE LTD',    'DPR Motors and Service Centre'],
  ['Indus Valley Furniture Limited',       'Indus Valley Furniture'],
]) ok(`"${registered}" reads as "${want}"`, tradingName(registered) === want)

ok('a name that is only a suffix is left alone rather than emptied',
  tradingName('LIMITED') === 'LIMITED')
ok('an override always wins, because a heuristic must be correctable',
  tradingName('DPR MOTORS MOT AND SERVICE CENTRE LTD', 'DPR Motors MOT') === 'DPR Motors MOT')
ok('nothing in, nothing out', tradingName(null) === '')

console.log('\nTHE CONSTRUCTIONS THAT GIVE THE SENDER AWAY\n')

for (const [text, what] of [
  ['I came across your site and noticed the form', 'the automation opener'],
  ['we found you on Companies House',              'saying where we found them'],
  ['which typically relies on someone updating it','a hedge'],
  ['most businesses have moved on from this',      'a comparison to businesses in general'],
  ['you just need a better form',                  'minimising their work'],
  ['I hope this finds you well',                   'filler'],
  ['let me know if you would like to hear more',   'a non-ask'],
  ['Re: our conversation',                         'a thread that never happened'],
]) ok(`${what} is caught`, bannedIn(text) !== null)

ok('an honest sentence passes',
  bannedIn('the booking form sits on your contact page but not on the three service pages') === null)
ok('  …and "just" as an ordinary adverb is not a false positive',
  bannedIn('the form was just added last month') === null)

console.log('\nTHE STRATEGIST MUST NAME A TENSION\n')

const HOOK = { tension: 'the diary is only as good as the last update',
               recognition: 'checking it against HMRC and finding a gap',
               must_not_imply: 'that their system is amateur', brief: 'lead with the dependency' }

ok('a brief with a tension and a recognition passes', validateHook(HOOK).ok)
ok('a brief with no tension is refused', !validateHook({ ...HOOK, tension: '' }).ok)
ok('  …and says why', /description/.test(validateHook({ ...HOOK, tension: '' }).why))
ok('a brief with nothing recognisable is refused', !validateHook({ ...HOOK, recognition: '' }).ok)
ok('a brief that hedges is refused, so the writer is never taught to hedge',
  !validateHook({ ...HOOK, tension: 'which typically relies on manual updating' }).ok)
ok('nothing at all is refused rather than thrown', !validateHook(null).ok)
ok('the brief falls back to the tension when none was given',
  validateHook({ ...HOOK, brief: '' }).brief === HOOK.tension)

console.log('\nTHE LETTER IS WRITTEN, AND CHECKED\n')

const CLAUSE = 'the booking form sits on your contact page but not on the three service pages'
const GOOD = [
  'Hi there,',
  `Something stood out about how {business} takes enquiries: ${CLAUSE}, so anyone landing on emergency callouts has to go looking for it.`,
  "I'm Alex. I run n.abl, a small technology implementation business in Nottingham. We take a job that is costing a business time or accuracy and build the right fix for it.",
  'If that is not useful, no reply needed and I will not chase you.',
  'Alex',
].join('\n\n')
const L = (body, over) => validateLetter({ body }, { clause: CLAUSE, ...over })

ok('a letter that does the job passes', L(GOOD).ok)
ok('two paragraphs is a note, not a letter', !L('Hi there,\n\nAlex').ok)
ok('a letter that lost the observation is refused',
  !L(GOOD.replace(CLAUSE, 'you seem busy')).ok)
ok('  …because that observation is the necessity limb',
  /observation/.test(L(GOOD.replace(CLAUSE, 'you seem busy')).why))
ok('a letter that says where we found them is refused',
  !L(GOOD.replace('Something stood out', 'I came across you on Companies House and noticed')).ok)
/* Addressing them as "you" throughout is good writing, not a fault.
   The first version of this guard REQUIRED {business} and threw away a
   real letter for it. */
ok('a letter that says "you" rather than naming them is fine',
  L(GOOD.replace('{business}', 'your business')).ok)
ok('a letter shouting a registered name is refused',
  !L(GOOD.replace('{business}', 'AEROCOM UK')).ok)
ok('  \u2026but ordinary initialisms are how people write, and pass',
  L(GOOD.replace('takes enquiries', 'handles HMRC VAT returns')).ok)
ok('a letter using the legal suffix is refused',
  !L(GOOD.replace('{business}', 'Aerocom Ltd')).ok)
ok('an unfilled merge field from anywhere else is refused',
  !L(GOOD.replace('enquiries', 'enquiries at {first_name}')).ok)
ok('the slot is filled only after the checks pass',
  fillLetter('hello {business}, and {business}', 'Aerocom') === 'hello Aerocom, and Aerocom')
ok('  \u2026and an empty name still leaves readable English',
  fillLetter('hello {business}', '') === 'hello your business')
ok('a letter inventing a saving is refused',
  !L(GOOD.replace('time or accuracy', 'about 12 hours a month')).ok)
ok('  …and names the number it could not source',
  /12/.test(L(GOOD.replace('time or accuracy', 'about 12 hours a month')).why))
ok('a letter naming a person is refused',
  !L(GOOD.replace('Hi there,', 'Hi Mr Smith,')).ok)
ok('an empty letter is refused rather than thrown', !L('').ok)

console.log('\nTHE STRATEGIST IN THE LOOP\n')

const fakeAngle = { key: 'one', claim: 'c', basis: 'page', quote: 'q', risk: 'r' }
async function runLoop({ strategist, writerSees }) {
  const moves = []
  const r = await negotiate({
    angles: [fakeAngle], summary: 's', maxRounds: 2, maxRevisions: 0,
    callEditor: async () => ({ ok: true, angle: fakeAngle, because: 'b', brief: 'editor brief', model: 'm' }),
    callStrategist: strategist,
    callWriter: async (a) => { writerSees.push(a.hook); return { ok: true, observation: 'o', basis: 'page', evidence: 'q', model: 'm' } },
    callReview: null,
    onRound: (m) => { moves.push(m) },
  })
  return { r, moves }
}

let seen = []
let out = await runLoop({ strategist: async () => ({ parsed: { tension: 't', recognition: 'g' }, model: 'm' }), writerSees: seen })
ok('a good brief reaches the writer', seen[0] && seen[0].tension === 't')
ok('  …and is recorded as a move in the argument',
  out.moves.some((m) => m.agent === 'strategist' && m.decision === 'framed'))
ok('  …and comes back with the clause for the letter to use', out.r.hook.recognition === 'g')

seen = []
out = await runLoop({ strategist: async () => ({ parsed: { tension: '' }, model: 'm' }), writerSees: seen })
ok('a strategist that failed does NOT cost the lead', out.r.ok === true)
ok('  …the writer is told there is no hook rather than given a bad one', seen[0] === null)
ok('  …and the failure is on the record',
  out.moves.some((m) => m.decision === 'no_hook'))

seen = []
out = await runLoop({ strategist: null, writerSees: seen })
ok('no strategist configured at all still writes', out.r.ok === true && seen[0] === null)

console.log('\nTHE LOG IS WHAT THEY SAID\n')

/* The argument log is read by a person who wants the agents' own words,
   not this file's summary of them. Every move carries the reply exactly as
   the model sent it, and `reason` is kept for the guard's verdict alone. */
{
  const moves = []
  const EDITOR_RAW = '{"promote":"one","because":"the only case with a quote","brief":"say it plainly"}'
  const WRITER_RAW = '{"observation":"o","basis":"page"}'
  const r = await negotiate({
    angles: [fakeAngle], summary: 's', maxRounds: 2, maxRevisions: 1,
    callEditor: async () => ({ ok: true, angle: fakeAngle, because: 'b', brief: 'br', model: 'm', raw: EDITOR_RAW }),
    callStrategist: async () => ({ parsed: { tension: 't', recognition: 'g' }, model: 'm', raw: '{"tension":"t","recognition":"g"}' }),
    callWriter: async () => ({ ok: true, observation: 'o', basis: 'page', evidence: 'q', model: 'm', raw: WRITER_RAW }),
    callReview: async () => ({ parsed: { verdict: 'accept' }, model: 'm', raw: '{"verdict":"accept"}' }),
    onRound: (m) => { moves.push(m) },
  })
  const by = (a, d) => moves.find((m) => m.agent === a && m.decision === d)
  ok('the editor\'s reply is logged word for word', r.ok && by('editor', 'promoted').said === EDITOR_RAW)
  ok('  …with no summary beside it', by('editor', 'promoted').reason === null)
  ok('  …and addressed to the agent that hears it next', by('editor', 'promoted').to === 'strategist')
  ok('the writer\'s reply is logged word for word', by('writer', 'wrote').said === WRITER_RAW && by('writer', 'wrote').to === 'editor')
  ok('the strategist speaks to the writer', by('strategist', 'framed').to === 'writer' && by('strategist', 'framed').reason === null)
  ok('an accepted sentence goes to the letter', by('editor', 'accepted').to === 'letter')
}
{
  const moves = []
  await negotiate({
    angles: [fakeAngle], summary: 's', maxRounds: 1,
    callEditor: async () => ({ ok: true, angle: fakeAngle, because: 'b', brief: 'br', model: 'm', raw: '{}' }),
    callWriter: async () => ({ ok: false, refused: false, why: 'not a lower-case clause', model: 'm', raw: '{"observation":"Loud"}' }),
    onRound: (m) => { moves.push(m) },
  })
  const rej = moves.find((m) => m.decision === 'rejected')
  ok('a guard overruling the writer keeps the guard\'s reason', rej && rej.reason === 'not a lower-case clause')
  ok('  …beside what the writer actually said', rej && rej.said === '{"observation":"Loud"}')
}
{
  const moves = []
  await negotiate({
    angles: [fakeAngle], summary: 's', maxRounds: 1,
    callEditor: async () => ({ ok: true, angle: fakeAngle, because: 'b', brief: 'br', model: 'm' }),
    callWriter: async () => ({ ok: true, observation: 'o', basis: 'page', evidence: 'q', model: 'm' }),
    onRound: (m) => { moves.push(m) },
  })
  ok('a caller that has no raw reply still gets a readable reason',
    moves[0].said === null && /b/.test(moves[0].reason) && moves[1].reason === 'o')
}

console.log('\nWHICH 429 THIS IS\n')

const DAY_429 = JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED',
  message: 'You exceeded your current quota',
  details: [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{
    quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests',
    quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } })
const MIN_429 = JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED',
  message: 'You exceeded your current quota',
  details: [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{
    quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] }] } })

ok('a daily refusal closes the model', quotaScope(429, DAY_429) === 'day')
ok('a per-minute refusal does not', quotaScope(429, MIN_429) === 'minute')
ok('  \u2026and an unreadable 429 is read as the minute, never the day',
  quotaScope(429, 'something we have never seen') === 'minute')
ok('  \u2026including an empty body', quotaScope(429, '') === 'minute')
ok('an object body is read the same as a string',
  quotaScope(429, JSON.parse(DAY_429)) === 'day')
ok('nothing else is a quota refusal at all',
  quotaScope(503, DAY_429) === 'none' && quotaScope(200, '') === 'none')

console.log('\nTHE SHORT EMAIL: AI TELLS\n')
/* The drafts that started PLAN-2026-12, and the marks people now read as
   machine-written. Each must be caught on its own. */
const tells = [
  ['I came across Flowly on LinkedIn.', 'came across'],
  ['I noticed you are hiring.', 'I noticed'],
  ['I hope this finds you well.', 'I hope'],
  ['We help teams — like yours — sell more.', 'em dash'],
  ['Big news!', 'exclamation'],
  ['Just following up on my last email.', 'following up'],
  ['We leverage AI to streamline your pipeline.', 'leverage'],
  ['It is a game-changer for sales.', 'game-changer'],
  ['Unlock more pipeline.', 'unlock'],
  ['In today\'s fast-paced market.', 'in today'],
  ['It is not just a CRM but a teammate.', 'not just'],
  ['It\'s not about tools, it\'s about time.', 'not X'],
  ['Our tools are intuitive, powerful and seamless.', 'seamless'],
  ['Faster, smarter and simpler selling.', 'three adjectives'],
  ['Is that you? Or not?', 'more than one question'],
  ['Quick question for you.', 'quick question'],
  ['Great news 🚀', 'emoji'],
]
for (const [text, label] of tells) ok(`catches ${label}`, aiTells(text).length > 0, JSON.stringify(aiTells(text)))

ok('a plain human sentence passes',
  aiTells('Saw you\'re hiring two SDRs at {company}. Is that something you\'re seeing, or not really?').length === 0,
  JSON.stringify(aiTells('Saw you\'re hiring two SDRs at {company}. Is that something you\'re seeing, or not really?')))
ok('a list of nouns is not a triad of adjectives',
  aiTells('Reps spend the afternoon on research, notes and updates.').length === 0)
ok('a range with an unspaced en dash is not an em dash',
  aiTells('Teams of 5–20 sellers.').length === 0)

console.log('\nTHE SHORT EMAIL: SHAPE\n')
const EMAIL_OK = {
  subject: 'your two sdr roles',
  body: [
    'Hi {first_name},',
    '',
    'You\'re hiring two SDRs at {company}, and both adverts ask them to keep the CRM up to date from day one.',
    '',
    'Until they start, that probably lands on you. I spent two years building AI tools for HPE\'s sales teams, and the research and CRM updates are where I\'d start for a team your size.',
    '',
    'Is that a job you\'d hand over yet, or too early?',
  ].join('\n'),
}
const EMAIL_TRIGGER = 'Hiring two SDRs (posted on their careers page this week)'
let e = validateEmail(EMAIL_OK, { trigger: EMAIL_TRIGGER })
ok('the playbook example passes every check', e.ok, JSON.stringify(e.problems))

e = validateEmail({ ...EMAIL_OK, subject: 'Quick Question About Your Sales Process Today' }, { trigger: EMAIL_TRIGGER })
ok('a long title-case subject fails', !e.ok && e.problems.some((p) => /subject/.test(p)))

e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body.replace('two SDRs', '4 SDRs') }, { trigger: 'Hiring SDRs' })
ok('a number not in the evidence fails', !e.ok && e.problems.some((p) => /number nobody supplied: 4/.test(p)), JSON.stringify(e.problems))
e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body.replace('two SDRs', '4 SDRs') }, { trigger: 'Hiring 4 SDRs' })
ok('  …but passes when the evidence has it', e.ok, JSON.stringify(e.problems))
ok('the published proof figures are always allowed', PROOF_FACTS.includes('90') && PROOF_FACTS.includes('560'))
e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body.replace('Is that a job you\'d hand over yet, or too early?', 'Could I show you in 20 minutes, or is it too early?') }, { trigger: EMAIL_TRIGGER })
ok('a length of time is an offer, not a claim', e.ok, JSON.stringify(e.problems))

e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body + '\n\nMore here: https://nabl.agency' }, { trigger: EMAIL_TRIGGER })
ok('a link in the body fails', !e.ok && e.problems.some((p) => /link/.test(p)))
e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body.replace('{company}', '{company_name}') }, { trigger: EMAIL_TRIGGER })
ok('an unknown merge field fails', !e.ok && e.problems.some((p) => /merge field/.test(p)))
e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body.replace('Is that a job you\'d hand over yet, or too early?', 'Happy to show you what that looks like for a team your size.') }, { trigger: EMAIL_TRIGGER })
ok('a first email that asks nothing fails', !e.ok && e.problems.some((p) => /asks nothing/.test(p)))
e = validateEmail({ subject: '', body: 'Hi {first_name},\n\nI\'ll leave it here. If ramping the new reps ever comes up, reply "later" and I\'ll check back in the new year. Either way, good luck with the hires and the quarter ahead, it sounds like a busy one for the whole team.' }, { step: 3 })
ok('a close-the-loop email may ask nothing', e.ok, JSON.stringify(e.problems))
e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body.replace('two SDRs', 'two business development reps') }, { trigger: 'Funding round announced by Companies House filing' })
ok('a first email that drops its trigger fails', !e.ok && e.problems.some((p) => /trigger/.test(p)), JSON.stringify(e.problems))
e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body.replace('{company}', 'Flowly Ltd') }, { trigger: EMAIL_TRIGGER })
ok('the legal suffix fails', !e.ok && e.problems.some((p) => /legal suffix/.test(p)))
e = validateEmail({ ...EMAIL_OK, body: `${EMAIL_OK.body}\n\nKind regards` }, { trigger: EMAIL_TRIGGER })
ok('a sign-off inside the body fails', !e.ok && e.problems.some((p) => /signs off/.test(p)))
e = validateEmail({ ...EMAIL_OK, body: `${EMAIL_OK.body} ${'More words here to pad it out. '.repeat(12)}` }, { trigger: EMAIL_TRIGGER })
ok('a long body fails', !e.ok && e.problems.some((p) => /too long/.test(p)))
ok('the email word limits cannot be switched off by a setting',
  clampSettings({ email_max_words: 100000 }).email_max_words === ENVELOPE.email_max_words[1] &&
  clampSettings({ email_min_words: 0 }).email_min_words === ENVELOPE.email_min_words[0])
ok('lintEmail: a time put on their work, in words, is invented',
  lintEmail({ subject: 'vsoc alert enquiries', body: 'Hi {first_name},\n\nWhen vSOC Alert enquiries land, your experts usually spend twenty minutes digging up account context before the first call. We pull that together in the background. Is that already sorted?' }, { evidence: 'vSOC Alert' })
    .some((p) => /nobody measured: "twenty minutes"/.test(p)))
ok('  …and "half the afternoon" too',
  lintEmail({ subject: 'x y', body: 'The research before the first call usually takes half the afternoon.' }).some((p) => /half the afternoon/.test(p)))
ok('  …but an offer of time, asked as a question, passes',
  !lintEmail({ subject: 'x y', body: 'Would a 15 minute look be unreasonable?' }).some((p) => /nobody measured/.test(p)))
ok('  …and so does a length the evidence gives',
  !lintEmail({ subject: 'x y', body: 'Your SDR role has been open about three weeks.' }, { evidence: 'posted 21 days ago (about three weeks)' }).some((p) => /nobody measured/.test(p)))
ok('  …and "one day" that is not a measure of their work',
  !lintEmail({ subject: 'x y', body: 'One day the new reps will thank you for it.' }).some((p) => /nobody measured/.test(p)))
const sized = (body) => lintEmail({ subject: 'x y', body }).some((p) => /weighs their output against their size/.test(p))
ok('lintEmail: output weighed against their size is the small-firm template',
  sized('Keeping up with vSOC Assure is a lot for a team of 8.') && sized('Executing large scale assignments for AI teams is a lot to carry with just two directors.')
  && sized('"Measurable assurance" is a big promise for a team of eight to keep every month.'))
ok('  …but "a lot" about their work, with no headcount, passes',
  !sized("That's a lot of candidate history to keep in Vincere.") && !sized('Running perm and contract means a lot of notes after each call.'))
const sizedUp = (body) => lintEmail({ subject: 'x y', body }).some((p) => /sizes up their work for them/.test(p))
ok('lintEmail: sizing up their work for them is refused too',
  sizedUp('Managing the full lifecycle from survey to installation is a lot to coordinate.') && sizedUp('Taking a signage project from survey to install is a long chain to manage.'))
ok('  …but saying what happens in the work passes',
  !sizedUp('The slow part is usually turning survey notes into a price.') && !sizedUp("That's a lot of Vincere to keep current between calls."))
const stockOpen = (body) => lintEmail({ subject: 'x y', body }).some((p) => /general claim about their trade/.test(p))
ok('lintEmail: opening on a general claim about their trade is the new template',
  stockOpen('Hi {first_name},\n\nRemedial work quotes usually stall between the field survey and the final price.\n\nWho prices them?')
  && stockOpen('Hi {first_name},\n\nMedia proposals for tourism boards usually stall at the custom scoping stage.')
  && stockOpen('Hi {first_name},\n\nPosting leads straight to client sales teams in real time usually gets sticky when every buyer expects a different CRM format.'))
ok('  …but a detail of theirs to open, and the same guess later on, pass',
  !stockOpen('Hi {first_name},\n\nFive sectors on your demo page, from care homes to logistics.\n\nThe follow-ups usually pile up after the demos.')
  && !stockOpen('Hi {first_name},\n\nYour founding AE role has been up about five weeks now.'))
ok('  …and so is any generalisation in the first line, with or without a stall in it',
  stockOpen('Hi {first_name},\n\nSelling to networks like Velocity usually involves a lot of site-specific context.')
  && stockOpen('Hi {first_name},\n\nMarine and aviation placements typically mean a CRM full of screening notes.')
  && stockOpen('Hi {first_name},\n\nRail recruiters tend to run thin on notes.'))
ok('  …but a plain detail of theirs to open passes', !stockOpen('Hi {first_name},\n\nYour BD manager advert wants someone to keep the CRM honest.\n\nWho does it now?'))
const listed = (body) => lintEmail({ subject: 'x y', body }).some((p) => /lists three things/.test(p))
ok('lintEmail: a list of three jobs or tools is refused',
  listed('I set up tools to handle the account research, CRM logging, and outreach drafting so your hire sells.')
  && listed('It works with Sage, Xero and QuickBooks.') && listed('Do you quote, scope or invoice it?'))
ok('  …but two things, or a clause before two things, pass',
  !listed('I take the call notes and the proposal draft off small teams.')
  && !listed('When you bring on that many reps at once, setting up call prep and logging standards falls back on you.'))
ok('lintEmail lists every problem, not just the first',
  lintEmail({ subject: 'Hello There Friend Of Mine Today', body: 'I hope you are well! I came across your site.' }).length >= 4)

/* 11 December: Alex read "That pull is the kind of job I build agents
   for" as the most AI part of every email. */
const vendor = (line) => lintEmail({ subject: 'review decks', body: `Hi {first_name},\n\nWho pulls the SLA figures for the review deck?\n\n${line}` }, { step: 1 })
ok('Alex described in vendor words fails', /vendor words \("agents"\)/.test(vendor('That pull is the kind of job I build agents for, so the figures are ready.').join()))
ok('  …"automation", "platform" and "solutions" too',
  ['I set up automation for that.', 'Our platform does it.', 'We build solutions for teams like that.'].every((l) => vendor(l).some((p) => /vendor words/.test(p))))
ok('  …but two years building AI tools for HPE\'s sales teams is plain', !vendor('I ask because I spent two years building AI tools for HPE\'s sales teams.').some((p) => /vendor words/.test(p)))
ok('  …and their own agents are theirs to mention', !vendor('Do your letting agents write those up after each viewing.').some((p) => /vendor words/.test(p)))
ok('the job hung off the HPE line after a colon fails', vendor('I spent two years building AI tools for the sales teams at HPE, and now I do the same for smaller firms: getting those proposal drafts written up.').some((p) => /hangs the job off the line about Alex after a colon/.test(p)))
ok('  …but a colon before HPE, or the job in its own sentence, is fine',
  !vendor('Bit of background: two years at HPE building AI for enterprise sales teams. The review deck is where I\'d start.').some((p) => /after a colon/.test(p)))
ok('a clause starting "and" is not a third item', !lintEmail({ subject: 'x y', body: 'Hi {first_name},\n\nI spent two years building AI tools for HPE\'s sales teams, and the research and CRM updates are where I\'d start.' }).some((p) => /lists three/.test(p)))
{
  const named = (body, company = 'Wanderlust Travel Media') => lintEmail({ subject: 'x y', body }, { step: 1, company })
  ok('an opener on their company name fails', named('Hi {first_name},\n\nWanderlust produces bespoke destination microsites for tourism boards.').some((p) => /opens on their company name/.test(p)))
  ok('  …and so does one on their website', named('Hi {first_name},\n\nYour website lists three tourism boards.').some((p) => /opens on their website/.test(p)))
  ok('  …but their name later on, or no name known, is fine',
    !named('Hi {first_name},\n\nThe South Korea microsite went up this month. Who scoped it at Wanderlust?').some((p) => /opens on/.test(p))
    && !named('Hi {first_name},\n\nWanderlust produces microsites.', null).some((p) => /opens on/.test(p)))
}
ok('an either/or question is not a list of three', !lintEmail({ subject: 'x y', body: 'Hi {first_name},\n\nWho writes up the screening calls for it, the consultants or you?' }).some((p) => /lists three/.test(p)))
ok('  …but an "and" list in a question, or an "or" list in a statement, still fails',
  lintEmail({ subject: 'x y', body: 'Hi {first_name},\n\nWho handles the quotes, renewals and onboarding?' }).some((p) => /lists three/.test(p))
  && lintEmail({ subject: 'x y', body: 'Hi {first_name},\n\nI would take the quotes, renewals or onboarding off you.' }).some((p) => /lists three/.test(p)))
ok('  …but a real list of three still fails', lintEmail({ subject: 'x y', body: 'Hi {first_name},\n\nI take the account research, CRM logging and outreach drafting off you.' }).some((p) => /lists three/.test(p)))

e = validateEmail({ ...EMAIL_OK, body: EMAIL_OK.body.replace('You\'re hiring two SDRs at {company}, and both adverts ask them to keep the CRM up to date from day one.', '[The trigger: what changed, and when.]') }, {})
ok('a template placeholder left in the body fails', !e.ok && e.problems.some((p) => /placeholder/.test(p)), JSON.stringify(e.problems))

console.log(`\n${fail ? fail + ' failed' : 'all guard checks passed'}`)
process.exit(fail ? 1 : 0)
