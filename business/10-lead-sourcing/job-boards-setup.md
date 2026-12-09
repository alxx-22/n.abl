# Job boards and LinkedIn: what to switch on, and where the keys go

*Written 9 December 2026. The code is live and idle: each source starts working the moment its key is added. Nothing here needs a code change or a deploy.*

## Why job boards

A company advertising for an SDR, an account executive or a head of sales is spending money on pipeline right now. That is the strongest buying signal in the plan (B2). The old pipeline only had Companies House: it found companies by industry code and age, so most of what it found was one-person contractors. Job boards turn that around: we start from companies that are **hiring sellers**, then check them on Companies House.

## How it works

1. **`job-signals`** (Supabase edge function, every half hour at :17 and :47). For each board whose key is set, it runs one search for a selling role in the UK. The ten queries rotate, so it never runs the same one twice in a row, and each board has a daily allowance.
2. **It keeps** adverts for a selling role that a company placed itself.
   - A recruiter's advert "for our client" is dropped, because the client isn't named.
   - "Confidential" employers are dropped.
   - Engineering and other non-selling roles are dropped.
3. **It matches the employer to Companies House by exact name** (Ltd/Limited, "&"/"and" and punctuation are ignored).
   - Two live companies with the same name are skipped, never guessed.
   - Dissolved companies are skipped.
4. **Matched companies are queued for the research agents**, ahead of the industry-code searches, under the target "UK companies hiring sellers (job boards)". That target can't be started by hand: the function fills it.
5. **The lead writer reads each company's adverts as evidence**, so an email can open on the exact role and how long it has been open.

Companies' **own careers boards** (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee, Personio) need no key and are already read by the lead writer for every company it qualifies.

## The keys (all free)

Add each one as a **Supabase secret**: Supabase → project `rrkcoqopcqtowbyismcq` → Edge Functions → Secrets → Add new secret. Use the name exactly as written. Never paste a key into chat or into the repo.

| Source | Secret name(s) | Where to get it | Free allowance | Daily searches we use |
|---|---|---|---|---|
| **Reed** | `REED_API_KEY` | reed.co.uk/developers → "Jobseeker API" → sign up; the key is emailed | Generous | 40 |
| **Adzuna** (also carries many Indeed and Totaljobs listings) | `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` | developer.adzuna.com → Register → your dashboard shows both | 250 calls a day | 40 |
| **Jooble** | `JOOBLE_API_KEY` | jooble.org/api/about → request a key (a form; usually a day) | Generous | 30 |
| **Careerjet** | `CAREERJET_AFFID` | careerjet.co.uk/partners/api → sign up as a partner; the affiliate id is on your account page | Generous | 30 |
| **Google Jobs via SerpApi** (listings from **Indeed, Glassdoor, LinkedIn** and the rest) | `SERPAPI_API_KEY` | serpapi.com → Register → Dashboard → API key | 100 searches **a month** | 3 |

**Start with Reed and Adzuna.** Between them they cover most UK sales vacancies. SerpApi is the only lawful route to what Indeed and Glassdoor show, because neither has a public jobs API.

**Companies House** is already set (`COMPANIES_HOUSE_API_KEY`). The function uses it to match employers.

### To change how much each board is used

Supabase → SQL editor:

```sql
update public.prospect_setting set value = '{"reed": 40, "adzuna": 40, "jooble": 30, "careerjet": 30, "serpapi": 3}'
 where key = 'job_signals_daily';
-- stop all job-board searches:
update public.prospect_setting set value = 'false' where key = 'job_signals_enabled';
```

### To check it's working

After adding a key, wait for the next :17 or :47, then in the SQL editor:

```sql
select provider, used, last_run, last_error from public.job_signal_board;
select status, count(*) from public.job_signal group by status;
```

## LinkedIn (runs on Alex's PC only)

**It never runs in the cloud.** LinkedIn blocks cloud addresses, and no LinkedIn login should ever sit in a cloud secret.

**Job 1, built: LinkedIn jobs search.** `scripts/linkedin/jobs.mjs` reads LinkedIn's **public** jobs search. That needs no LinkedIn login. It keeps adverts for selling roles placed by the company itself and uploads them to the CRM, signed in with Alex's CRM login. The CRM then matches them to Companies House like any other board.

To switch it on, on Alex's PC:

1. Install Node.js 20 or later, then `git pull` and `npm install` in the repo.
2. Run `npx playwright install chromium` once.
3. Copy `scripts/linkedin/.env.example` to `scripts/linkedin/.env` (git ignores it). Fill in:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`: the CRM's public values, the same as the website uses.
   - `CRM_EMAIL`, `CRM_PASSWORD`: Alex's CRM login.
4. Try it with `node scripts/linkedin/jobs.mjs --dry-run`. It prints what it found and uploads nothing.
5. Then run `node scripts/linkedin/jobs.mjs` once or twice a day, or put it in Windows Task Scheduler.

**Safety rails:**
- At most 6 searches a run, 8–20 seconds apart.
- It stops at the first sign-in wall or security check.
- It never opens a profile, never connects, and never messages.
- It stores only what an advert shows: its id, title, company, place and date.

**Jobs 2 and 3: not built, waiting on a decision and a login.**
- **Job 2: find the decision-maker** at companies already qualified.
- **Job 3: collect engagers** on chosen posts.

Both need a **separate LinkedIn account**, not Alex's own, logged in on Alex's PC. Before building them:

1. **Create the separate account and keep it on Alex's PC only.** The session would be saved in `scripts/linkedin/.session/` (git ignores it) by logging in once in a Playwright window. No password goes in any file.
2. **Accept the risk once more, knowingly.** Automating a logged-in account breaches LinkedIn's User Agreement. The account can be restricted at any time, and LinkedIn has taken scrapers to court. LIA v3 and the privacy notice already name LinkedIn as a source.

Until then, the lead writer picks the recipient from the Companies House register: a serving director, the founder or chief executive where the register says so.

## What changed on 9 December (for the record)

- New function `job-signals`, and migration `202612090400_job_signals.sql`:
  - tables `job_signal` and `job_signal_board`;
  - the holding target;
  - settings `job_signals_*`;
  - the half-hourly cron.
- The lead writer reads matched adverts (`lead_writer_row` returns `job_ads`).
- Tests:
  - `npm run test:job-signals`: every board's request and answer, the filters, exact matching, and the LinkedIn parser;
  - `npm run test:prospect-targets`: the database side, on a throwaway Postgres.
