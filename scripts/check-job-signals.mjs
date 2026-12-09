#!/usr/bin/env node
/* Job signals (supabase/functions/job-signals/boards.mjs) on saved
   shapes of each board's answer and of a Companies House search.
   No network, no keys. npm run test:job-signals */

import { BOARDS, QUERIES, boardsReady, keep, nameKey, matchCompany, byEmployer, relativeDate } from '../supabase/functions/job-signals/boards.mjs'
import { parseJobCards, linkedinAdverts, stopSign } from './linkedin/parse.mjs'

let pass = 0, fail = 0
const ok = (name, cond, why = '') => { if (cond) { pass++; console.log(`  ok      ${name}`) } else { fail++; console.log(`  FAILED  ${name}${why ? ` — ${why}` : ''}`) } }
const section = (s) => console.log(`\n${s}`)

section('NOTHING RUNS WITHOUT A KEY')
ok('no secrets, no boards', boardsReady(() => undefined).length === 0)
ok('Adzuna needs both its id and its key', boardsReady((n) => (n === 'ADZUNA_APP_ID' ? 'x' : '')).length === 0)
ok('  …and is ready with both', boardsReady((n) => ({ ADZUNA_APP_ID: 'a', ADZUNA_APP_KEY: 'b' })[n]).map((b) => b.name).join() === 'adzuna')
ok('every board names its secrets and where to get them', Object.values(BOARDS).every((b) => b.secrets.length && b.terms && b.label))
ok('the queries are all selling roles', QUERIES.length >= 8)

section('EACH BOARD\'S REQUEST')
const reed = BOARDS.reed.request('head of sales', { REED_API_KEY: 'k' })
ok('Reed: basic auth with the key as the user, nothing in the URL', reed.headers.authorization === `Basic ${btoa('k:')}` && !reed.url.includes('k:') && /keywords=head%20of%20sales/.test(reed.url))
const adz = BOARDS.adzuna.request('sdr', { ADZUNA_APP_ID: 'id1', ADZUNA_APP_KEY: 'key1' }, 1)
ok('Adzuna: the UK index, page 2, last 45 days', /\/jobs\/gb\/search\/2\?/.test(adz.url) && /max_days_old=45/.test(adz.url) && /app_id=id1/.test(adz.url))
const joo = BOARDS.jooble.request('sdr', { JOOBLE_API_KEY: 'jk' })
ok('Jooble: a POST with the UK as location', joo.method === 'POST' && JSON.parse(joo.body).location === 'United Kingdom')
ok('SerpApi: Google Jobs, UK', /engine=google_jobs/.test(BOARDS.serpapi.request('sdr', { SERPAPI_API_KEY: 's' }).url))

section('READING EACH BOARD')
const reedJobs = BOARDS.reed.parse({ results: [
  { jobId: 101, employerName: 'Acme Analytics Ltd', jobTitle: 'Sales Development Representative', locationName: 'Manchester', date: '01/12/2026', jobUrl: 'https://www.reed.co.uk/jobs/101', jobDescription: 'Join our growing team' },
  { jobId: 102, employerName: 'Hays', jobTitle: 'Account Executive', locationName: 'London', date: '02/12/2026', jobDescription: 'Our client, a fast-growing SaaS business...' },
  { jobId: 103, employerName: 'Acme Analytics Ltd', jobTitle: 'Software Engineer', locationName: 'Manchester', date: '01/12/2026' }] })
ok('Reed: its dd/mm/yyyy date is read', reedJobs[0].posted === '2026-12-01' && reedJobs[0].employer === 'Acme Analytics Ltd')
ok('  …a recruiter\'s advert for a client is marked', reedJobs[1].agency === true)
const adzJobs = BOARDS.adzuna.parse({ results: [{ id: '9', title: 'Head of Sales', company: { display_name: 'Northwind Data' }, location: { display_name: 'Leeds, West Yorkshire' }, created: '2026-11-28T10:00:00Z', description: 'We are hiring' }] })
ok('Adzuna: company, place and date', adzJobs[0].employer === 'Northwind Data' && adzJobs[0].posted === '2026-11-28')
const serp = BOARDS.serpapi.parse({ jobs_results: [{ job_id: 'abc', title: 'Founding AE', company_name: 'Brightly', location: 'London, UK', via: 'LinkedIn', detected_extensions: { posted_at: '3 days ago' } }] })
ok('SerpApi: which site it came from is kept', serp[0].via === 'LinkedIn' && serp[0].posted !== null)
ok('"3 days ago" is three days before today', relativeDate('3 days ago', new Date('2026-12-09T12:00:00Z')) === '2026-12-06')
ok('  …"2 weeks ago" is fourteen', relativeDate('2 weeks ago', new Date('2026-12-09T12:00:00Z')) === '2026-11-25')

section('WHICH ADVERTS COUNT')
const kept = keep([...reedJobs, ...adzJobs, { id: 'x', employer: 'Confidential', title: 'SDR' }, { id: 'y', employer: 'Acme', title: '' }])
ok('a selling role a company placed itself is kept', kept.some((j) => j.id === '101' && j.kind === 'sdr'))
ok('  …a recruiter\'s client advert is not', !kept.some((j) => j.id === '102'))
ok('  …an engineering role is not', !kept.some((j) => j.id === '103'))
ok('  …"Confidential" is no employer', !kept.some((j) => j.id === 'x'))
ok('  …a head of sales is a leader', kept.find((j) => j.id === '9').kind === 'leader')

section('MATCHING TO COMPANIES HOUSE, EXACT NAMES ONLY')
ok('"Acme Analytics Ltd." and "ACME ANALYTICS LIMITED" are one name', nameKey('Acme Analytics Ltd.') === nameKey('ACME ANALYTICS LIMITED'))
ok('  …"&" and "and" are the same', nameKey('Smith & Jones Ltd') === nameKey('SMITH AND JONES LIMITED'))
ok('  …"Acme" and "Acme Analytics" are not', nameKey('Acme') !== nameKey('Acme Analytics'))
const items = [
  { title: 'ACME ANALYTICS LIMITED', company_number: '01234567', company_status: 'active', company_type: 'ltd', date_of_creation: '2017-03-01', address: { locality: 'Manchester' } },
  { title: 'ACME ANALYTICS (NORTH) LIMITED', company_number: '07654321', company_status: 'active', company_type: 'ltd' }]
const m1 = matchCompany('Acme Analytics Ltd', items)
ok('one live company of exactly that name is matched', m1.match?.company_number === '01234567' && m1.match.town === 'Manchester')
ok('  …a similar name is not', matchCompany('Acme', items).match === null)
ok('  …two live companies of the same name are skipped, never guessed',
  /share that name/.test(matchCompany('Acme Analytics', [items[0], { ...items[0], company_number: '09999999' }]).why))
ok('  …a dissolved company is not matched', matchCompany('Acme Analytics', [{ ...items[0], company_status: 'dissolved' }]).match === null)
const grouped = byEmployer(keep([...reedJobs, ...adzJobs, { id: '104', employer: 'ACME ANALYTICS LIMITED', title: 'Account Executive', posted: '2026-12-03' }]))
ok('adverts group by employer, newest first', grouped.find((g) => g.key === nameKey('Acme Analytics')).roles.map((r) => r.id).join() === '104,101')

section('THE LINKEDIN MODULE (Alex\'s PC)')
const cards = `<ul class="jobs-search__results-list">
<li><div class="base-card base-search-card job-search-card" data-entity-urn="urn:li:jobPosting:4012345678">
  <h3 class="base-search-card__title">  Founding Account Executive  </h3>
  <h4 class="base-search-card__subtitle"><a class="hidden-nested-link" href="https://uk.linkedin.com/company/brightly">Brightly &amp; Co</a></h4>
  <span class="job-search-card__location">London, England, United Kingdom</span>
  <time class="job-search-card__listdate" datetime="2026-12-02">1 week ago</time></div></li>
<li><div class="base-card" data-entity-urn="urn:li:jobPosting:4012345679">
  <h3 class="base-search-card__title">Frontend Engineer</h3>
  <h4 class="base-search-card__subtitle"><a>Brightly &amp; Co</a></h4>
  <span class="job-search-card__location">Remote</span></div></li></ul>`
const parsed = parseJobCards(cards)
ok('each card: id, title, company, place and date, nothing else', parsed.length === 2 && parsed[0].id === '4012345678'
  && parsed[0].title === 'Founding Account Executive' && parsed[0].employer === 'Brightly & Co' && parsed[0].posted === '2026-12-02'
  && Object.keys(parsed[0]).join() === 'id,title,employer,location,posted,url')
ok('  …only the selling role is uploaded', linkedinAdverts(cards).map((a) => a.id).join() === '4012345678')
ok('a sign-in wall or a security check stops it', stopSign('', 'https://www.linkedin.com/authwall?x') && stopSign('<title>Security Verification | LinkedIn</title>') && !stopSign(cards, 'https://www.linkedin.com/jobs/search'))

console.log(`\n${fail ? `${fail} FAILED, ` : ''}${pass} passed`)
process.exit(fail ? 1 : 0)
