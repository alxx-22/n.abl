#!/usr/bin/env node
/* The lead writer's pure parts (supabase/functions/lead-writer/writer.mjs),
   on saved shapes of each board's public API and of Companies House.
   No network. npm run test:lead-writer */

import {
  jobBoards, boardApi, parseBoard, roleKind, salesRoles, careerRoles, inUk, firstName, pickRecipient, newDirectors, allotments,
  evidencePack, packText, ruleScore, validateQualify, validateCritique, shortName, fillEmail, withFooter, afterCritique, hookIndex, settlePriority, usedLines, ageWords, serviceLines, proofLine,
  SHAPES, pickShape, repeatsRecent,
} from '../supabase/functions/lead-writer/writer.mjs'
import { liveAsk, liveSetup, isLiveModel, jsonFromSpeech, liveTrouble } from '../supabase/functions/lead-writer/live.mjs'

let pass = 0, fail = 0
const ok = (name, cond, why = '') => { if (cond) { pass++; console.log(`  ok      ${name}`) } else { fail++; console.log(`  FAILED  ${name}${why ? ` — ${why}` : ''}`) } }
const section = (s) => console.log(`\n${s}`)
const today = new Date('2026-12-09T12:00:00Z')

section('JOB BOARDS ON A CAREERS PAGE')
const page = `
  <script src="https://boards.greenhouse.io/embed/job_board/js?for=acmeanalytics"></script>
  <a href="https://jobs.eu.lever.co/northwind">Jobs</a>
  <a href="https://jobs.ashbyhq.com/Brightly">Open roles</a>
  <p>We integrate with Greenhouse, Lever and Workable.</p>`
const boards = jobBoards(page)
ok('the Greenhouse embed is read with its slug', boards.some((b) => b.provider === 'greenhouse' && b.slug === 'acmeanalytics'))
ok('  …Lever on its EU host keeps the region', boards.some((b) => b.provider === 'lever' && b.slug === 'northwind' && b.region === 'eu'))
ok('  …Ashby keeps its case', boards.some((b) => b.provider === 'ashby' && b.slug === 'Brightly'))
ok('  …a product only named in their copy is not their board', !boards.some((b) => b.provider === 'workable'))
ok('  …"embed" is never taken as a slug', !jobBoards('https://boards.greenhouse.io/embed/').length)
ok('each board has its public endpoint',
  boardApi({ provider: 'greenhouse', slug: 'acme' }) === 'https://boards-api.greenhouse.io/v1/boards/acme/jobs'
  && boardApi({ provider: 'lever', slug: 'n', region: 'eu' }) === 'https://api.eu.lever.co/v0/postings/n?mode=json'
  && boardApi({ provider: 'teamtailor', slug: 'x' }) === null)

section('READING EACH BOARD')
const gh = parseBoard('greenhouse', JSON.stringify({ jobs: [
  { title: 'Founding Account Executive', first_published: '2026-11-20T09:00:00Z', location: { name: 'London' } },
  { title: 'Senior Backend Engineer', first_published: '2026-10-01T09:00:00Z', location: { name: 'Remote' } }] }))
ok('Greenhouse: title, date and place', gh[0].title === 'Founding Account Executive' && gh[0].posted === '2026-11-20' && gh[0].location === 'London')
const lv = parseBoard('lever', JSON.stringify([{ text: 'SDR', createdAt: Date.parse('2026-11-30'), categories: { location: 'Leeds' } }]))
ok('Lever: milliseconds become a date', lv[0].posted === '2026-11-30' && lv[0].location === 'Leeds')
const ash = parseBoard('ashby', JSON.stringify({ jobs: [{ title: 'RevOps Lead', publishedAt: '2026-11-01', isListed: true }, { title: 'Hidden', isListed: false }] }))
ok('Ashby: an unlisted role is left out', ash.length === 1 && ash[0].title === 'RevOps Lead')
const pers = parseBoard('personio', '<workzag-jobs><position><name>Business Development Manager</name><office>Bristol</office><createdAt>2026-11-15T10:00:00+00:00</createdAt></position></workzag-jobs>')
ok('Personio XML', pers[0].title === 'Business Development Manager' && pers[0].location === 'Bristol' && pers[0].posted === '2026-11-15')
ok('a broken answer is no roles, not an error', parseBoard('greenhouse', '<html>').length === 0)

section('WHICH ROLES ARE SELLING ROLES')
{
  const page = `<html><head><title>Careers</title></head><body><nav><a href="/sales">Talk to sales</a><a href="/careers">Careers</a></nav>
    <h1>Join us</h1><p>We are hiring. Build and lead the revenue engine that converts our interest into signed customers.</p>
    <div class="job"><header><span>Full-time · Senior / Lead Sales Management</span><h3>Senior / Lead Sales Management</h3></header>
    <ul><li>Hire, train, and lead a team of 3–8 account executives and sales ops</li><li>Remote</li></ul></div>
    <a href="/jobs/sdr">Sales Development Representative</a><a href="/jobs/sdr">Sales Development Representative</a>
    <h3>Senior Software Engineer</h3><li>Contact our sales team</li><b>Sales</b><a href="/book">Book a demo with sales</a>
    <footer><a>Head of Sales</a></footer></body></html>`
  const r = careerRoles(page)
  ok('a careers page names its selling roles: the sales manager and the SDR, once each', r.length === 2 && r[0].title === 'Senior / Lead Sales Management' && r[1].title === 'Sales Development Representative' && r.every((x) => x.board === 'site'), JSON.stringify(r))
  ok('  …never a menu link, a sentence, an engineer, a bare "Sales" or the footer', !r.some((x) => /talk|book|contact|engineer|^sales$|head of sales|hire, train/i.test(x.title)))
  ok('  …nothing from an empty page', careerRoles('').length === 0 && careerRoles(null).length === 0)
  const pk = evidencePack({ roles: salesRoles(r) })
  ok('  …and the evidence says where it was read, with no posting date', pk[0].kind === 'open role on their own careers page' && /posting date not given/.test(pk[0].text))
  const rs = ruleScore({ employees: 12, roles: salesRoles(r), agentScore: 60, recipient: { why: 'x' } })
  ok('  …so the rules count it: a selling role open, and a sales leader hired', rs.intent === 50 && rs.priority === 'P1', JSON.stringify(rs))
}
{
  const long = 'Wanderlust produces bespoke destination microsites and print supplements for international trade partners like South Korea, Qatar, Taiwan, and Spain, each scoped and priced on its own'
  const q = validateQualify({ priority: 'P2', reason: long + ' ' + long + ' ' + long, hooks: [{ observation: long, evidence: ['f1'], problem: 'p', strength: 3 }] }, [{ id: 'f1' }])
  ok('a hook reaches the writer whole, not cut at 140 characters', q.hooks[0].observation === long, q.hooks[0].observation)
  ok('  …and a reason too long to keep is cut at a word, with an ellipsis', q.reason.length <= 361 && q.reason.endsWith('…') && !/\s…$/.test(q.reason) && /\b(?:each|scoped|priced|on|its|own|Spain|and|Qatar|Taiwan|Korea|South|like|partners)…$/.test(q.reason), q.reason.slice(-40))
}
{
  ok('a role in Canada is not a UK trigger; London, plain "Remote", "EMEA" and no location are', !inUk('Canada') && !inUk('Montréal, QC') && !inUk('Remote - US') && inUk('London, UK') && inUk('Remote') && inUk('EMEA') && inUk('') && inUk(null) && inUk('Nottingham'))
  const roles = salesRoles([{ title: 'Technical Account Manager | Gestionnaire de comptes technique', location: 'Canada', posted: '2026-10-28' }, { title: 'Account Executive', location: 'London' }], { today: new Date('2026-12-09') })
  ok('  …so the UK arm of a Canadian firm keeps only its London role', roles.length === 1 && roles[0].title === 'Account Executive')
  const abroad = pickRecipient([
    { name: 'DOE, Jane', officer_role: 'director', appointed_on: '2021-12-17', country_of_residence: 'Canada' },
    { name: 'ROE, Sam', officer_role: 'director', appointed_on: '2022-01-01', country_of_residence: 'United States' },
    { name: 'GONE, Old', officer_role: 'director', appointed_on: '2020-01-01', resigned_on: '2021-01-01', country_of_residence: 'England' }])
  ok('every serving director living abroad marks the company as run from abroad', abroad.abroad === true && abroad.lives === 'Canada')
  ok('  …one director in England is enough to count as here', pickRecipient([
    { name: 'DOE, Jane', officer_role: 'director', appointed_on: '2021-12-17', country_of_residence: 'Canada' },
    { name: 'ROE, Sam', officer_role: 'director', appointed_on: '2022-01-01', country_of_residence: 'England' }]).abroad === false)
  ok('  …and no residence given is not abroad', pickRecipient([{ name: 'DOE, Jane', officer_role: 'director', appointed_on: '2021-12-17' }]).abroad === false)
  const rsA = ruleScore({ employees: 7, roles, agentScore: 65, recipient: abroad })
  ok('  …the rules stop it, whatever else it has', rsA.stop && rsA.priority === 'P3' && rsA.fit <= 35, JSON.stringify(rsA))
  ok('  …and a P1 or P2 from the qualifier is held at P3', settlePriority('P1', rsA).priority === 'P3' && settlePriority('P2', rsA).priority === 'P3' && settlePriority('DQ', rsA).priority === 'DQ')
  ok('  …the evidence says where the director lives and what it means', /living in Canada; .*every serving director lives outside the UK/.test(evidencePack({ recipient: abroad }).find((e) => e.id === 'r1').text))
  ok('the register\'s parent-company line reaches the triage', evidencePack({ state: { register: [{ key: 'r_parent', text: 'Controlled by another company (X Ltd), so part of a group' }] } }).some((e) => e.id === 'r_parent'))
}
ok('"Founding AE" is a sales leader', roleKind('Founding AE') === 'leader')
ok('"Sales Development Representative" is an SDR', roleKind('Sales Development Representative') === 'sdr')
ok('"Revenue Operations Manager" is sales ops', roleKind('Revenue Operations Manager') === 'ops')
ok('"Account Executive, Mid-Market" is an AE', roleKind('Account Executive, Mid-Market') === 'ae')
ok('"Software Engineer" is not selling', roleKind('Software Engineer') === null)
ok('"Salesforce Developer" is not selling', roleKind('Salesforce Developer') === null)
ok('"Internal Recruiter" is not selling', roleKind('Internal Recruiter') === null)
const roles = salesRoles([...gh, ...lv, ...ash], { today })
ok('only the selling roles, newest first, with their age',
  roles.map((r) => r.title).join('|') === 'SDR|Founding Account Executive|RevOps Lead' && roles[0].days === 10)

section('WHO WE WRITE TO')
ok('"SMITH, Jane Anne" is Jane', firstName('SMITH, Jane Anne') === 'Jane')
ok('a company as officer has no first name', firstName('ACME HOLDINGS LIMITED') === null)
const officers = [
  { name: 'OLDEST, Peter', officer_role: 'director', appointed_on: '2015-01-01', occupation: 'Engineer' },
  { name: 'FOUNDER, Priya', officer_role: 'director', appointed_on: '2016-03-01', occupation: 'Chief Executive Officer' },
  { name: 'GONE, Sam', officer_role: 'director', appointed_on: '2014-01-01', resigned_on: '2020-01-01', occupation: 'Managing Director' },
  { name: 'NEWSALES, Tom', officer_role: 'director', appointed_on: '2026-10-20', occupation: 'Sales Director' },
  { name: 'SECRETARY, Ann', officer_role: 'secretary', appointed_on: '2015-01-01' },
  { name: 'PARENT HOLDINGS LIMITED', officer_role: 'corporate-director', appointed_on: '2015-01-01' }]
const who = pickRecipient(officers)
ok('the chief executive over the longest-serving', who.first_name === 'Priya' && /running the company/.test(who.why))
ok('  …a resigned director is never picked, and only serving people directors are counted', who.directors === 3)
ok('  …with no occupation to go on, the longest-serving', pickRecipient([officers[0], { ...officers[3], occupation: null }]).first_name === 'Peter')
ok('  …nobody to write to is null', pickRecipient([officers[4], officers[5]]) === null)
const fresh = newDirectors(officers, { today })
ok('a director appointed 50 days ago is new, and selling', fresh.length === 1 && fresh[0].sells === true && !('name' in fresh[0]))
const sh = allotments([
  { type: 'SH01', date: '2026-09-01', description_values: { date: '2026-08-20' } },
  { type: 'SH01', date: '2024-01-01' },
  { type: 'SH02', date: '2026-10-01' }], { today })
ok('only SH01 within the year, with no amount', sh.length === 1 && sh[0].allotted_on === '2026-08-20' && !('capital' in sh[0]))

section('THE EVIDENCE PACK')
const state = {
  facts: [{ id: 'f1', fact: 'Sells a reporting tool to finance teams', source: 'page', quote: 'Board packs in minutes, not days' }],
  signals: [{ id: 's1', signal: 'Buyers book a demo through HubSpot meetings', strength: 'strong' }],
  measured: [{ key: 'm_tools', text: 'Other companies\' products in the site\'s code: HubSpot (CRM)' }],
  register: [{ key: 'r_name', text: 'Registered name: X' }, { key: 'r_age', text: 'Incorporated in 2017' }],
}
const pack = evidencePack({ state, roles, boards, newDirs: fresh, shares: sh, recipient: who, employees: 14 })
const ids = pack.map((e) => e.id)
ok('every source has its id', ['f1', 's1', 'm_tools', 'r_age', 'j1', 'j2', 'j3', 'c1', 'c2', 'c0', 'r1'].every((i) => ids.includes(i)), ids.join(','))
ok('  …the registered name is not in it', !ids.includes('r_name'))
ok('  …no person\'s name reaches the pack', !/Priya|Tom|NEWSALES|FOUNDER/.test(JSON.stringify(pack)))
ok('  …a role says how long it has been open', /posted 10 days ago/.test(pack.find((e) => e.id === 'j1').text))
ok('the text form shows their own words', /their words: "Board packs in minutes, not days"/.test(packText(pack)))
ok('a board with no selling role still says so',
  evidencePack({ state: {}, roles: [], boards: [{ provider: 'lever', slug: 'x' }] }).some((e) => e.id === 'j0'))

ok('a role from a job site says which', evidencePack({ state: {}, roles: salesRoles([{ title: 'SDR', posted: '2026-12-01', board: 'reed' }], { today }) })[0].kind === 'job advert on reed')
ok('  …and the same title from two places is one role', salesRoles([{ title: 'SDR', board: 'reed' }, { title: 'sdr', board: 'greenhouse' }], { today }).length === 1)

section('THE RULES-ONLY SCORE (method B)')
const rs = ruleScore({ employees: 14, roles, newDirs: fresh, shares: sh, recipient: who, agentScore: 60 })
ok('in the band, fresh roles, new money and a director: P1', rs.priority === 'P1' && rs.fit >= 55 && rs.intent >= 50, JSON.stringify(rs))
ok('  …nobody on the payroll is DQ', ruleScore({ employees: 0, recipient: who }).priority === 'DQ')
ok('  …but a firm of under 5 is small, not out (11 December)', ruleScore({ employees: 3, recipient: who }).priority !== 'DQ'
  && ruleScore({ employees: 3, recipient: who, agentScore: 50 }).priority === 'P2' && /the founder probably sells/.test(ruleScore({ employees: 3, recipient: who }).parts.join()))
ok('  …fits but nothing new: P2', ruleScore({ employees: 20, recipient: who, agentScore: 50 }).priority === 'P2')
ok('  …a caution caps the fit', ruleScore({ employees: 20, recipient: who, agentScore: 90, cautions: ['accounts overdue'] }).fit <= 35)

section('CHECKING THE QUALIFIER')
const q = validateQualify({
  fit: { sells_to_businesses: { rating: 'Strong', evidence: ['f1', 'zz9'] }, people_selling: { rating: 'odd' } },
  priority: 'p1',
  hooks: [
    { observation: 'Founding AE open 9 days', evidence: ['j2'], problem: 'founder still sells', strength: 5 },
    { observation: 'Invented funding round', evidence: ['x1'], strength: 5 },
    { observation: 'HubSpot meetings for demos', evidence: ['s1', 'm_tools'], strength: 3 }],
}, pack)
ok('a rating is normalised and unknown ids are struck', q.fit.sells_to_businesses.rating === 'strong' && q.fit.sells_to_businesses.evidence.join() === 'f1')
ok('  …an unknown rating becomes unknown', q.fit.people_selling.rating === 'unknown')
ok('  …a hook citing evidence we do not hold is struck, and said', q.hooks.length === 2 && q.problems.some((p) => /struck/.test(p)))
ok('  …priority upper-cased, hooks strongest first, renumbered by position', q.priority === 'P1' && q.hooks[0].strength === 5)
const noHook = validateQualify({ priority: 'P1', hooks: [{ observation: 'x', evidence: ['nope'] }] }, pack)
ok('P1 with no hook we can stand behind becomes P3', noHook.priority === 'P3')
ok('no priority at all is P3, and said', validateQualify({}, pack).priority === 'P3' && validateQualify({}, pack).problems.includes('no priority'))

section('CHECKING THE CRITIC')
const c1 = validateCritique({ scores: { specific: 5, relevant: 5, human: 5, brief: 5, easy_reply: 5, true: 3 }, verdict: 'send' })
ok('"send" with a weak truth mark becomes "revise"', c1.verdict === 'revise' && c1.total === 28)
const c2 = validateCritique({ scores: { specific: 9, relevant: 'x' }, verdict: 'maybe', edits: ['a', '', 'b'] })
ok('marks are held to 1–5 and an unknown verdict is revise', c2.scores.specific === 5 && c2.scores.relevant === 1 && c2.verdict === 'revise' && c2.edits.length === 2)

section('HOW LONG, IN WORDS')
ok('ages read the way a person says them', [ageWords(0), ageWords(4), ageWords(8), ageWords(21), ageWords(45), ageWords(61)].join('|') === 'a day or less|four days|eight days|about three weeks|about six weeks|about two months')

section('WHAT THE TRIAGE AND THE WRITER ARE TOLD')
const sl = serviceLines([{ service: 'automation', score: 65, status: 'agreed', confirm_question: 'Which proposal do you build again and again?' }, { service: 'ai', score: null, status: 'disputed', confirm_question: 'x' }], 65)
ok('each service is named as our product, with the agents\' question', /automation \(back-office agent\): 65, agreed\. They would ask: "Which proposal do you build again and again\?"/.test(sl))
ok('  …and a disputed one says so, without a question', /ai \(sales co-pilot or document AI\): no agreement\.$/m.test(sl))
ok('every brief says who Alex is: two years at HPE, enterprise, no figures', [8, 20, 40, null].every((n) => /two years at HPE building AI for its enterprise sales teams/.test(proofLine(n)) && /no HPE figures/.test(proofLine(n)) && /sentence of its own, never hung off the line about him after a colon/.test(proofLine(n))))
ok('  …and to a small firm the weight goes on the job', /They file 8 staff: keep HPE to one short sentence and put the weight on the job/.test(proofLine(8)) && /size is unknown/.test(proofLine(null)) && !/weight on the job/.test(proofLine(20)))

section('AFTER THE CRITIC')
const hooks3 = [{ id: 'h1', strength: 5 }, { id: 'h2', strength: 4 }, { id: 'h3', strength: 2 }]
const dropped = (n) => Array.from({ length: n }, () => ({ critique: { verdict: 'drop' } }))
ok('no drafts dropped: the first hook', hookIndex([]) === 0 && hookIndex([{ critique: { verdict: 'revise' } }]) === 0)
ok('one draft dropped: the second hook', hookIndex(dropped(1)) === 1)
ok('a dropped hook with a strong one left: write again on it',
  JSON.stringify(afterCritique({ stage: 'critic', verdict: 'drop', clean: true, hooks: hooks3, drafts: dropped(1) })) === JSON.stringify({ stage: 'write', status: 'working' }))
ok('  …but not on a hook weaker than 3',
  afterCritique({ stage: 'critic', verdict: 'drop', clean: true, hooks: hooks3, drafts: dropped(2) }).status === 'dropped')
ok('  …and not when no hook is left',
  afterCritique({ stage: 'critic', verdict: 'drop', clean: true, hooks: hooks3.slice(0, 1), drafts: dropped(1) }).status === 'dropped')
ok('  …and never past four drafts',
  afterCritique({ stage: 'critic2', verdict: 'drop', clean: true, hooks: [...hooks3, { strength: 5 }, { strength: 5 }], drafts: [...dropped(1), {}, {}, { critique: { verdict: 'drop' } }] }).status === 'dropped')
ok('first critique "revise": rewrite once', afterCritique({ stage: 'critic', verdict: 'revise', clean: true }).stage === 'revise')
ok('first critique "send" with a lint problem: rewrite', afterCritique({ stage: 'critic', verdict: 'send', clean: false }).stage === 'revise')
ok('first critique "send" and clean: ready', afterCritique({ stage: 'critic', verdict: 'send', clean: true }).status === 'ready')
ok('second critique "revise": a person edits it', JSON.stringify(afterCritique({ stage: 'critic2', verdict: 'revise', clean: true })) === JSON.stringify({ stage: 'done', status: 'needs_edit' }))

section('LINES ALREADY USED THIS WEEK')
const used = usedLines([
  { subject: 'your bdm role', body: 'Hi {first_name},\n\nA BDM role on your careers page since March. That usually means the MD still writes every proposal.\n\nIs that you, or is it handled?' },
  { subject: '', body: 'Hi {first_name}, Your pricing page sends every plan above Starter to a call. Worth a look?' },
  { subject: 'x', body: '' },
])
ok('subjects are kept, empty ones skipped', used.subjects.join('|') === 'your bdm role|x')
ok('the opener is the first sentence after the greeting', used.openers[0] === 'A BDM role on your careers page since March.' && used.openers[1] === 'Your pricing page sends every plan above Starter to a call.')
ok('the question is the last sentence ending in a question mark', used.questions.join('|') === 'Is that you, or is it handled?|Worth a look?')

section('NAMES, SLOTS AND THE FOOTER')
ok('"ACME ANALYTICS LTD" is "Acme Analytics"', shortName('ACME ANALYTICS LTD') === 'Acme Analytics')
ok('"BRIGHT AI SOLUTIONS LIMITED" keeps AI in capitals', shortName('BRIGHT AI SOLUTIONS LIMITED') === 'Bright AI Solutions')
ok('"Northwind (UK) Ltd" keeps its own case', shortName('Northwind (UK) Ltd') === 'Northwind')
ok('the first name is filled, or "there"', fillEmail('Hi {first_name},', { first_name: 'Jane' }) === 'Hi Jane,' && fillEmail('Hi {first_name},', {}) === 'Hi there,')
ok('the footer signs it Alex, names the notice and the opt-out',
  /\nAlex\n/.test(withFooter('Body')) && /nabl\.agency\/privacy/.test(withFooter('Body')) && /I won't email again/.test(withFooter('Body')))

section('TWO METHODS FOR P1')
const capped = settlePriority('P1', { priority: 'P2' })
ok('a qualifier P1 the rule score does not back is held at P2, with the reason', capped.priority === 'P2' && /no measured trigger/.test(capped.note), capped)
ok('  …and one the rule score backs stays P1', settlePriority('P1', { priority: 'P1' }).priority === 'P1' && settlePriority('P1', { priority: 'P1' }).note === null)
ok('  …and P2, P3 and DQ pass through whatever the rule says', ['P2', 'P3', 'DQ'].every((p) => settlePriority(p, { priority: 'DQ' }).priority === p))
ok('  …and a missing rule score cannot make P1', settlePriority('p1', null).priority === 'P2')

section('THREE SHAPES, AND THE CRUTCHES A BATCH SHARES')
const leadIds = Array.from({ length: 60 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)
const shapes = leadIds.map(pickShape)
ok('a lead always gets the same shape', leadIds.every((id) => pickShape(id) === pickShape(id)))
ok('  …and all three shapes are given out, none to most of the batch',
  Object.keys(SHAPES).every((k) => shapes.filter((x) => x === k).length >= 10), Object.keys(SHAPES).map((k) => shapes.filter((x) => x === k).length))
ok('  …and each shape says who Alex is and the one job he would take off them', Object.values(SHAPES).every((t) => /[Ww]ho Alex is/.test(t) && /would take off them/.test(t)))
const batch = [
  { body: "Hi {first_name},\n\nI'd guess the write-ups land on you.\n\nAre they still done by hand?" },
  { body: "Hi {first_name},\n\nI’d guess the quotes wait for the engineer.\n\nWho writes them?" },
  { body: 'Hi {first_name},\n\nYour BD advert wants a CRM owner.\n\nWho owns it now?' },
]
const rr = repeatsRecent("Hi {first_name},\n\nYour demo page names site networks. I'd guess the notes slip after each call.\n\nWho writes them up?", batch)
ok('"I\'d guess" in this email and in two recent ones is the template showing', rr.length === 1 && /reuses "i'd guess", which 2 of Alex's last 3/.test(rr[0]), rr)
ok('  …a curly apostrophe counts the same', repeatsRecent('I’d guess so.', batch).length === 1)
ok('  …a crutch only one recent email used passes', repeatsRecent('Is it done by hand?', batch).length === 0)
ok('  …and "by hand" is not found inside "beforehand"', repeatsRecent('Prepared beforehand?', [{ body: 'by hand' }, { body: 'by hand' }]).length === 0)
ok('  …and an email with none of them passes', repeatsRecent('Who keeps the CRM honest until they start?', batch).length === 0)

section('GEMINI LIVE: ONE QUESTION OVER A SOCKET, ANSWERED IN SPEECH')
ok('the Live models are told apart from the rest', ['gemini-4-live', 'gemini-3.8-live', 'gemini-3.8-live-extended-thinking'].every(isLiveModel)
  && !['gemini-3.6-flash', 'gemini-flash-latest', 'olive-1'].some(isLiveModel))
const su = liveSetup({ model: 'gemini-3.8-live-extended-thinking', system: 'S', thinking: 'high', modality: 'AUDIO', temperature: 0.4 }).setup
ok('the setup asks for speech with its transcript, and thinking in capitals',
  su.model === 'models/gemini-3.8-live-extended-thinking' && su.generationConfig.responseModalities[0] === 'AUDIO'
  && su.outputAudioTranscription && su.generationConfig.thinkingConfig.thinkingLevel === 'HIGH' && su.generationConfig.temperature === 0.4)
ok('  …and a model without thinking is sent none', !liveSetup({ model: 'gemini-3.8-live', system: 'S' }).setup.generationConfig.thinkingConfig)
ok('JSON is found after spoken filler and inside a fence',
  jsonFromSpeech('Let me organise those details.I am drafting it now.```json\n{"subject": "a", "body": "Hi {first_name},\\n\\nx"}\n```').body === 'Hi {first_name},\n\nx')
ok('  …and with no fence', jsonFromSpeech('Thinking it through.{"verdict": "send"}').verdict === 'send')
ok('  …and a misheard bracket is no answer, so the next model is asked', (() => { try { jsonFromSpeech('{"note": "x"),}'); return false } catch { return true } })())
{
  const lost = '{"subject": "sales team hires", "body": "Hi {first_name},\n\nIs that a job you would rather skip?"'
  ok('a lost closing brace is no whole answer while the turn runs', (() => { try { jsonFromSpeech(lost); return false } catch { return true } })())
  ok('  …once the turn is over it is put back', jsonFromSpeech(lost, { close: true }).subject === 'sales team hires')
  ok('  …and a closing brace heard as ")" is put right', jsonFromSpeech('{"verdict": "send", "note": "fine")', { close: true }).verdict === 'send')
  ok('  …but a sentence cut off mid-string is never patched into an answer',
    (() => { try { jsonFromSpeech('{"body": "Hi, I spent two years at HPE and', { close: true }); return false } catch { return true } })())
}
ok('a line break the transcript put inside a string is escaped',jsonFromSpeech('{"body": "Hi {first_name},\n\nWho writes them?"}'.replace(/\\n/g, '\n')).body === 'Hi {first_name},\n\nWho writes them?')
ok('the model called "...-extended-thinking" is not read as refusing thinking',
  liveTrouble({ code: 1011, reason: 'Internal error occurred.', message: 'gemini-3.8-live-extended-thinking: closed 1011 Internal error occurred.' }) === 'other'
  && liveTrouble({ code: 1007, reason: 'thinking_level is not supported for this model' }) === 'thinking')
ok('a closed socket is read for what to do next',
  liveTrouble({ timedOut: true }) === 'timeout' && liveTrouble(new Error('m: closed 1011 RESOURCE_EXHAUSTED quota')) === 'quota'
  && liveTrouble(new Error('m: closed 1007 thinking_level is not supported')) === 'thinking'
  && liveTrouble(new Error('m: closed 1008 models/m is not found for API version v1beta')) === 'gone'
  && liveTrouble(new Error('m: closed 1007 API key not valid')) === 'key' && liveTrouble(new Error('m: closed 1011 internal')) === 'other')

/* A socket that plays back a script of server messages once the user turn arrives. */
function fakeSocket(script, { closeWith = null } = {}) {
  const sent = []
  class Fake {
    constructor(url) { this.url = url; Fake.last = this; setTimeout(() => this.onopen?.(), 0) }
    send(raw) {
      const m = JSON.parse(raw); sent.push(m)
      if (m.setup) setTimeout(() => this.onmessage?.({ data: JSON.stringify({ setupComplete: {} }) }), 0)
      if (m.clientContent) {
        script.forEach((msg, i) => setTimeout(() => this.onmessage?.({ data: new TextEncoder().encode(JSON.stringify(msg)).buffer }), 2 * (i + 1)))
        if (closeWith) setTimeout(() => this.onclose?.(closeWith), 2 * (script.length + 2))
      }
    }
    close() { this.closed = true }
  }
  return { Fake, sent }
}
const said = (t) => ({ serverContent: { outputTranscription: { text: t } } })
{
  const { Fake, sent } = fakeSocket([said('Let me think. '), { serverContent: { turnComplete: true, interactionStatus: 'IN_PROGRESS' } },
    said('{"subject": "x", '), said('"body": "y"}'), { serverContent: { turnComplete: true, interactionStatus: 'IDLE' } }])
  const r = await liveAsk({ WebSocketImpl: Fake, key: 'k', model: 'gemini-4-live', system: 'S', user: 'U', modality: 'AUDIO', graceMs: 20 })
  ok('a turn that ends "in progress" is not the end: the answer after it is kept', jsonFromSpeech(r.spoken).body === 'y', r.spoken)
  ok('  …the key goes in the address and the question after setup', /\?key=k$/.test(Fake.last.url) && sent[0].setup && sent[1].clientContent.turns[0].parts[0].text === 'U')
  ok('  …and the socket is closed after', Fake.last.closed === true)
}
{
  const { Fake } = fakeSocket([said('{"verdict": "send"}'), { serverContent: { turnComplete: true, interactionStatus: 'IN_PROGRESS' } }])
  const t0 = Date.now()
  const r = await liveAsk({ WebSocketImpl: Fake, key: 'k', model: 'gemini-4-live', system: 'S', user: 'U', modality: 'AUDIO', graceMs: 20, timeoutMs: 3000,
    answered: (t) => { try { jsonFromSpeech(t); return true } catch { return false } } })
  ok('a whole answer before the model signs off is taken without waiting for it', r.spoken === '{"verdict": "send"}' && Date.now() - t0 < 1000)
}
{
  const { Fake } = fakeSocket([said('Let me look. '), said('{"verdict": '), said('"drop"}'), said(' Anything else?')])
  const t0 = Date.now()
  const r = await liveAsk({ WebSocketImpl: Fake, key: 'k', model: 'gemini-4-live', system: 'S', user: 'U', modality: 'AUDIO', graceMs: 20, timeoutMs: 3000,
    answered: (t) => { try { jsonFromSpeech(t); return true } catch { return false } } })
  ok('  …even with no turn end at all, and half an answer is not taken as whole', jsonFromSpeech(r.spoken).verdict === 'drop' && !/Anything else/.test(r.spoken) && Date.now() - t0 < 1000, r.spoken)
}
{
  const { Fake } = fakeSocket([], { closeWith: { code: 1007, reason: 'The requested combination of response modalities (TEXT) is not supported' } })
  const e = await liveAsk({ WebSocketImpl: Fake, key: 'k', model: 'gemini-4-live', system: 'S', user: 'U' }).then(() => null, (x) => x)
  ok('a refusal closes with its code and reason', e && e.code === 1007 && /closed 1007 The requested combination/.test(e.message), e?.message)
}
{
  const { Fake } = fakeSocket([said('Still thinking.')])
  const e = await liveAsk({ WebSocketImpl: Fake, key: 'k', model: 'gemini-4-live', system: 'S', user: 'U', modality: 'AUDIO', timeoutMs: 60 }).then(() => null, (x) => x)
  ok('silence past the limit times out, keeping what was said', e?.timedOut === true && e.partial === 'Still thinking.' && liveTrouble(e) === 'timeout')
}

console.log(`\n${fail ? `${fail} FAILED, ` : ''}${pass} passed`)
process.exit(fail ? 1 : 0)
