/* ============================================================
   Stand-in content engine for the UI walkthrough (e2e-ui.mjs).

   The Content tab reads the content_ tables and acts through the
   content_ functions and the content-engine edge function. This file
   gives mock-supabase.mjs the rows, the functions and the edge function
   it needs, so the tab is driven by the real supabase-js client.

   The functions refuse on the same conditions as the database, with the
   same sentences, using the lifecycle's own move table. It is NOT a
   second implementation of the database: check-content-schema.mjs proves
   the real one in Postgres. What matters here is that a test of "the gate
   stops an approval" cannot pass while the stand-in lets it through.

   The pieces are made up for the test; the words avoid every figure the
   checks would refuse, except in the one piece written to be refused.
   ============================================================ */

import { canMove } from '../supabase/functions/content-engine/lifecycle.mjs'

const DAY = 86_400_000
const at = (days, hour = 9) => { const d = new Date(Date.now() + days * DAY); d.setHours(hour, 0, 0, 0); return d.toISOString() }
/* The next weekday on or after `from` days ahead that is in the cadence (ISO weekdays). */
function nextCadenceDay(from, days = [2, 3, 4]) {
  for (let i = from; i < from + 14; i++) {
    const d = new Date(Date.now() + i * DAY)
    if (days.includes(((d.getDay() + 6) % 7) + 1)) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  return null
}

const BRAND = 'cb-nabl'
const P = { A: 'cp-a', B: 'cp-b', C: 'cp-c', D: 'cp-d', E: 'cp-e', F: 'cp-f' }

const FRIDAY_POST = `Friday, twenty to five. The call went well, and you said you would send the proposal on Monday.

On Monday something else is on fire. By Wednesday the buyer has spoken to someone else.

Follow-ups rarely slip because a seller forgets. They slip in the gap between the call and the CRM: the notes are in a notebook, the next step is in your head, and nothing reminds you.

Three small fixes:
1. Write the next step before you leave the call, with a date.
2. Let the CRM draft the follow-up from your notes, for you to check and send.
3. Read every open next step on Friday morning, not Monday.

That gap is the part we build software for.`

export function contentFixtures() {
  const item = (o) => ({
    brand_id: BRAND, angle: null, audience: null, notes: null, source_urls: [], campaign_id: null, objective: null,
    origin: 'person', why: null, hook_options: [], brief: null, research: null, critique: null, auto_revisions: 0,
    critiqued: false, failed_step: null, failure: null, suggested_for: null, scheduled_for: null, published_url: null,
    published_at: null, created_by: 'u-team', created_at: at(-6), updated_at: at(-1), state_changed_at: at(-1), ...o,
  })
  const version = (o) => ({
    brand_id: BRAND, title: null, hashtags: [], first_comment: null, structure: null, author: 'agent:adapt', author_id: null,
    is_current: true, issues: [], checked_at: at(-1, 10), fingerprint: null, review: null, created_at: at(-1, 10), ...o,
  })

  return {
    content_brand: [{ id: BRAND, slug: 'nabl', name: 'n.abl', profile: {}, created_at: at(-30), updated_at: at(-30) }],
    content_pillar: [
      ['A', 'Education', 0.25, 'Teach one useful thing about AI, automation or data in a sales team, so the reader can act on it.'],
      ['B', 'Problem identification', 0.2, 'Name a cost the reader recognises in their own week: the admin, the follow-ups, the report.'],
      ['C', 'Solutions and demonstrations', 0.2, 'Show the thing working: a demo, a walk-through, a before and after labelled as illustrative.'],
      ['D', 'Thought leadership', 0.15, 'A considered view on how AI should be built into a small business, with the reasoning shown.'],
      ['E', 'Brand and authority', 0.1, 'Why n.abl can be trusted with the work, from approved claims only.'],
      ['F', 'Commercial', 0.1, 'Ask for the conversation: the free discovery call and what happens on it.'],
    ].map(([code, name, share, purpose]) => ({ id: P[code], brand_id: BRAND, code, name, purpose, topics: [], target_share: share, active: true })),

    content_item: [
      item({
        id: 'ci-7', code: 'c0007', title: 'Why follow-ups slip on a Friday', format: 'post', platforms: ['linkedin', 'linkedin_page'],
        pillar_id: P.B, objective: 'engagement', state: 'awaiting_approval', angle: 'The follow-up is lost between the call and the CRM, not in the seller\'s head.',
        audience: 'Sales leads at B2B start-ups', state_changed_at: at(0, 8),
        brief: {
          key_message: 'Follow-ups slip in the gap between the call and the CRM.', audience: 'Sales leads at B2B start-ups',
          problem: 'Promised follow-ups go out late or not at all.', methodology: { id: 'pas', why: 'The reader knows the problem; agitating it lands the fix.' },
          hook: 'Friday, twenty to five.', hook_type: 'scene', outline: ['The Friday promise', 'Why it slips', 'Three small fixes'],
          think: 'It is the gap, not me', feel: 'recognised', do: 'fix the Friday habit',
          cta: { type: 'none', text: '' }, visual: { type: 'photo', description: 'A desk at the end of a Friday: a notebook open beside a closed laptop.', on_image_text: '' },
          success: 'Comments naming where their own follow-ups slip.',
        },
        research: { summary: 'No sources were given, so the piece rests on the brand memory and makes no factual claims.', facts: [], risks: [], questions: [] },
      }),
      item({
        id: 'ci-6', code: 'c0006', title: 'What an agentic CRM does on a Monday morning', format: 'script', platforms: ['tiktok', 'youtube'],
        pillar_id: P.C, objective: 'consideration', state: 'awaiting_approval', state_changed_at: at(-1, 15),
        brief: { key_message: 'The CRM brings each seller the next deal to work on.', audience: 'Founders who still sell', problem: 'Monday starts with a spreadsheet.',
          methodology: { id: 'demo', why: 'Showing beats telling.' }, hook: 'This is what my CRM did before I opened it.', hook_type: 'demonstration',
          cta: { type: 'soft', text: 'See how it works on nabl.agency.' }, visual: { type: 'screen_recording', description: 'The CRM\'s Monday list, filmed over the shoulder.' }, seconds: 45 },
      }),
      item({
        id: 'ci-8', code: 'c0008', title: 'Five questions to ask before you buy a CRM', format: 'carousel', platforms: ['instagram', 'linkedin'],
        pillar_id: P.A, objective: 'education', state: 'awaiting_approval', state_changed_at: at(0, 7),
      }),
      item({ id: 'ci-5', code: 'c0005', title: 'Five places a sales week leaks time', format: 'carousel', platforms: ['instagram', 'linkedin'], pillar_id: P.A, objective: 'education', state: 'draft', state_changed_at: at(0, 7) }),
      item({
        id: 'ci-4', code: 'c0004', title: 'Ask the comments: where does your week go?', format: 'post', platforms: ['linkedin'], pillar_id: P.F, objective: 'engagement',
        state: 'idea', origin: 'agent', why: 'Commercial is the pillar furthest behind its share this month.',
        hook_options: ['Where did this week go?', 'Name the one task you would hand over tomorrow.'], suggested_for: nextCadenceDay(1),
      }),
      item({ id: 'ci-3', code: 'c0003', title: 'Close deals, not tabs', format: 'post', platforms: ['linkedin'], pillar_id: P.D, state: 'scheduled', scheduled_for: at(2, 8), state_changed_at: at(-1) }),
      item({ id: 'ci-2', code: 'c0002', title: 'The spreadsheet that runs the pipeline', format: 'post', platforms: ['linkedin'], pillar_id: P.B, state: 'published', published_url: 'https://www.linkedin.com/feed/update/urn:li:activity:0000000000000000001/', published_at: at(-3, 8), state_changed_at: at(-3, 8) }),
      item({ id: 'ci-1', code: 'c0001', title: 'What the CRM vendors will not tell you', format: 'article', platforms: ['linkedin'], pillar_id: P.D, state: 'failed', failed_step: 'research', failure: 'The source could not be read: it is not a web page (a PDF or a file cannot be read yet).', source_urls: ['https://example.com/report.pdf'], state_changed_at: at(-2) }),
    ],

    content_version: [
      version({ id: 'cv-7m', item_id: 'ci-7', platform: 'master', author: 'agent:draft', text: FRIDAY_POST }),
      version({ id: 'cv-7a', item_id: 'ci-7', platform: 'linkedin', text: FRIDAY_POST, hashtags: ['#sales', '#crm'],
        review: { scores: { hook: 4, clarity: 5, voice: 4, usefulness: 4 }, must_fix: [], suggestions: ['A shorter second paragraph would keep the pace.'] } }),
      version({ id: 'cv-7b', item_id: 'ci-7', platform: 'linkedin_page', text: FRIDAY_POST.replace('That gap is the part we build software for.', 'That gap is the part n.abl builds software for.'), hashtags: ['#sales'] }),
      version({
        id: 'cv-6m', item_id: 'ci-6', platform: 'master', author: 'agent:draft',
        text: 'This is what my CRM did before I opened it.\n\nIt read last week\'s calls, found the three deals that went quiet, and drafted a follow-up for each. It cuts admin by 30%.\n\nI check them, change a word, and send.\n\nSee how it works on nabl.agency.',
        structure: { sections: [
          { part: 'Hook', seconds: 3, say: 'This is what my CRM did before I opened it.', on_screen: 'Monday, 8.02am' },
          { part: 'Show', seconds: 25, say: 'It read last week\'s calls, found the deals that went quiet, and drafted a follow-up for each.', b_roll: 'The CRM list, scrolled slowly' },
          { part: 'Close', seconds: 8, say: 'I check them, change a word, and send.' },
        ] },
        issues: [
          { code: 'unsupported_figure', severity: 'block', at: '30%', message: '"30%" is not in an approved claim or a recorded source. Use an approved figure, add a source, or take it out.' },
          { code: 'hook', severity: 'note', at: 'This is what my CRM', message: 'The first line is longer than the 40 characters TikTok shows before "more".' },
        ],
      }),
      version({ id: 'cv-6t', item_id: 'ci-6', platform: 'tiktok', text: 'This is what my CRM did before I opened it. See how it works on nabl.agency.', hashtags: ['#sales'] }),
      version({ id: 'cv-6y', item_id: 'ci-6', platform: 'youtube', title: 'What an agentic CRM does on a Monday', text: 'This is what my CRM did before I opened it.', hashtags: ['#shorts'] }),
      version({
        id: 'cv-8m', item_id: 'ci-8', platform: 'master', author: 'agent:draft', text: 'Five questions to ask before you buy a CRM.',
        structure: { slides: [
          { heading: 'Five questions before you buy a CRM', body: 'Ask them in the demo, not after the contract.' },
          { heading: 'Who types the data in?', body: 'If the answer is your sellers, after every call, it will be empty by March.' },
          { heading: 'What happens after a call?', body: 'The follow-up should be drafted before you are back at your desk.' },
          { heading: 'Can it tell you what to work on next?', body: 'A list of every deal is not a plan for Monday.' },
          { heading: 'Who owns your data?', body: 'You should be able to take all of it with you.' },
        ] },
      }),
      version({ id: 'cv-8i', item_id: 'ci-8', platform: 'instagram', text: 'Five questions to ask before you buy a CRM. Save it for your next demo.', hashtags: ['#crm', '#sales'] }),
      version({ id: 'cv-8l', item_id: 'ci-8', platform: 'linkedin', text: 'Five questions to ask before you buy a CRM. The second one decides whether it is still used by March.' }),
      version({ id: 'cv-3a', item_id: 'ci-3', platform: 'linkedin', text: 'Close deals, not tabs.\n\nA seller with eleven tabs open is a seller not talking to a buyer.', review: null }),
      version({ id: 'cv-2a', item_id: 'ci-2', platform: 'linkedin', text: 'Every sales team has one: the spreadsheet that really runs the pipeline.' }),
    ],

    content_source: [
      { id: 'cs-1', item_id: 'ci-1', brand_id: BRAND, url: 'https://example.com/report.pdf', title: null, publisher: 'example.com', excerpt: '', facts: [], error: 'it is not a web page (a PDF or a file cannot be read yet)', retrieved_at: at(-2) },
    ],
    content_task: [
      { id: 'ct-5', item_id: 'ci-5', kind: 'draft', status: 'queued', note: null, requested_by: null, attempts: 0, run_after: at(0, 7), claimed_at: null, finished_at: null, error: null, created_at: at(0, 7) },
    ],
    content_approval: [
      { id: 'ca-3', item_id: 'ci-3', decision: 'approved', note: null, version_ids: ['cv-3a'], decided_by: 'u-team', decided_at: at(-1, 11) },
    ],
    content_audit: [
      { id: 1, item_id: 'ci-7', brand_id: BRAND, actor: 'person:u-team', action: 'move', from_state: 'idea', to_state: 'research', detail: 'developed by a person', at: at(-1, 9) },
      { id: 2, item_id: 'ci-7', brand_id: BRAND, actor: 'agent:check', action: 'move', from_state: 'quality_check', to_state: 'awaiting_approval', detail: 'every version passed the checks', at: at(0, 8) },
    ],
    content_agent_run: [
      { id: 1, brand_id: BRAND, item_id: 'ci-7', task_id: null, agent: 'draft', provider: 'gemini', model: 'model-flash', outcome: 'ok', error: null, tokens_in: 4210, tokens_out: 690, cost_usd: 0, list_cost_usd: 0.0031, latency_ms: 6400, context_keys: [], created_at: at(-1, 9) },
      { id: 2, brand_id: BRAND, item_id: 'ci-7', task_id: null, agent: 'adapt', provider: 'gemini', model: 'model-flash', outcome: 'ok', error: null, tokens_in: 3020, tokens_out: 810, cost_usd: 0, list_cost_usd: 0.0028, latency_ms: 5100, context_keys: [], created_at: at(-1, 10) },
    ],
    content_model_usage: [
      { usage_day: at(-1).slice(0, 10), provider: 'gemini', model: 'model-flash', key_secret: 'GEMINI_API_KEY', used: 6, observed_rpd: null, exhausted: false, minute_limited: 0, resting_until: null, tokens_in: 21400, tokens_out: 4300, cost_usd: 0, list_cost_usd: 0.0187 },
    ],
    content_setting: [
      { key: 'outreach_reserve', value: 0.4 }, { key: 'paid_monthly_cap_usd', value: 0 },
      { key: 'platforms', value: ['linkedin', 'linkedin_page', 'instagram', 'tiktok', 'youtube'] },
      { key: 'formats', value: ['post', 'script', 'carousel', 'thread', 'article'] }, { key: 'cadence', value: { days: [2, 3, 4] } }, { key: 'tick_limit', value: 2 },
    ],
    content_brand_fact: [
      { id: 'cf-1', brand_id: BRAND, key: 'pos.headline', kind: 'positioning', title: 'Close deals, not tabs', body: 'AI for B2B start-up sales teams.', tags: [], evidence: null, attribution: [], source: 'site', status: 'approved', seeded: true, edited_at: null },
      { id: 'cf-2', brand_id: BRAND, key: 'tone.british', kind: 'tone', title: 'British English, plainly', body: 'Short sentences. Say what the software does.', tags: [], evidence: null, attribution: [], source: 'guidelines', status: 'approved', seeded: true, edited_at: null },
      { id: 'cf-3', brand_id: BRAND, key: 'term.leverage', kind: 'term_avoid', title: 'Leverage, utilise', body: 'Use "use".', tags: ['block', 'leverage', 'utilise'], evidence: null, attribution: [], source: 'guidelines', status: 'approved', seeded: true, edited_at: null },
      { id: 'cf-4', brand_id: BRAND, key: 'cta.discovery', kind: 'cta', title: 'Book a free discovery call', body: 'Thirty minutes, no pitch and no price.', tags: ['direct'], evidence: null, attribution: [], source: 'site', status: 'approved', seeded: true, edited_at: null },
      { id: 'cf-5', brand_id: BRAND, key: 'no.cold_calls', kind: 'not_offered', title: 'Automated sales calls', body: 'AI that cold-calls people.', tags: ['cold calls'], evidence: null, attribution: [], source: 'site', status: 'approved', seeded: true, edited_at: null },
    ],
  }
}

/* What a column default or trigger fills in on insert. */
let codeSeq = 8
export function contentInsertDefaults(table, row) {
  if (table === 'content_item') {
    return { code: `c${String(codeSeq++).padStart(4, '0')}`, state: 'idea', origin: 'person', hook_options: [], auto_revisions: 0,
      platforms: ['linkedin'], source_urls: [], state_changed_at: new Date().toISOString(), ...row }
  }
  if (table === 'content_brand_fact') return { tags: [], attribution: [], status: 'approved', seeded: false, edited_at: null, ...row }
  return row
}

/* PostgREST shapes a raised exception like this; supabase-js surfaces code and message. */
const refuse = (message, code = '23514') => ({ status: 400, body: { code, message, details: null, hint: null } })
const ok = (body) => ({ status: 200, body })
let seq = 1000

function move(db, item, to, detail, log) {
  if (!canMove(item.state, to)) return `A piece cannot go from ${item.state} to ${to}.`
  db.content_audit.push({ id: seq++, item_id: item.id, brand_id: item.brand_id, actor: 'person:u-team', action: 'move', from_state: item.state, to_state: to, detail, at: new Date().toISOString() })
  log?.push(`CONTENT ${item.code} ${item.state} -> ${to}`)
  item.state = to
  item.state_changed_at = new Date().toISOString()
  return null
}
const queue = (db, item, kind, note = null) => {
  db.content_task = db.content_task.filter((t) => !(t.item_id === item.id && t.status === 'queued'))
  db.content_task.push({ id: `ct-${seq++}`, item_id: item.id, kind, status: 'queued', note, requested_by: 'u-team', attempts: 0, run_after: new Date().toISOString(), claimed_at: null, finished_at: null, error: null, created_at: new Date().toISOString() })
}
const decide = (db, item, decision, note = null, version_ids = []) => db.content_approval.push({ id: `ca-${seq++}`, item_id: item.id, decision, note, version_ids, decided_by: 'u-team', decided_at: new Date().toISOString() })

/** One of the content_ functions, as /rest/v1/rpc/<name> would answer it. */
export function contentRpc(db, name, body, { signedIn = true, log } = {}) {
  if (!signedIn) return refuse('Sign in first.', '42501')
  const item = db.content_item.find((i) => i.id === body.p_item)
  const moved = (to, detail) => { const why = move(db, item, to, detail, log); return why ? refuse(why) : ok(item) }

  if (name === 'content_edit_version') {
    const old = db.content_version.find((v) => v.id === body.p_version)
    if (!old || !old.is_current) return refuse('That version has been replaced: reload and edit the current one.')
    const it = db.content_item.find((i) => i.id === old.item_id)
    if (!['awaiting_approval', 'approved', 'scheduled'].includes(it.state)) return refuse(`It can be edited once it is waiting for you (it is ${it.state}).`)
    if (!String(body.p_text || '').trim()) return refuse('The text is empty.')
    old.is_current = false
    const fresh = { ...old, id: `cv-${seq++}`, text: body.p_text, author: 'person', author_id: 'u-team', is_current: true, issues: null, checked_at: null, review: null, created_at: new Date().toISOString() }
    db.content_version.push(fresh)
    if (it.state === 'scheduled') { it.scheduled_for = null; move(db, it, 'approved', 'edited after scheduling', log) }
    move(db, it, 'quality_check', 'edited by a person', log)
    queue(db, it, 'check', 'edited by a person')
    return ok(fresh)
  }

  if (!item) return refuse('No such piece.', 'P0002')
  switch (name) {
    case 'content_develop': { const r = moved('research', 'developed by a person'); if (r.status === 200) queue(db, item, 'research'); return r }
    case 'content_approve': {
      if (item.state !== 'awaiting_approval') return refuse(`Only a piece waiting for approval can be approved (this one is ${item.state}).`)
      const current = db.content_version.filter((v) => v.item_id === item.id && v.is_current)
      const out = current.filter((v) => v.platform !== 'master' || ['script', 'carousel'].includes(item.format))
      if (out.some((v) => !v.checked_at || (v.issues || []).some((i) => i.severity === 'block'))) {
        log?.push(`GATE refused approval of ${item.code}`)
        return refuse('It cannot be approved while a version is unchecked or has a blocking finding. Edit it, or ask for changes.')
      }
      if (!current.some((v) => v.platform !== 'master')) return refuse('There is nothing to approve yet.')
      decide(db, item, 'approved', body.p_note ?? null, current.map((v) => v.id))
      return moved('approved', body.p_note || 'approved')
    }
    case 'content_request_changes': {
      if (String(body.p_note || '').trim().length < 3) return refuse('Say what to change.')
      const r = moved('draft', 'changes requested')
      if (r.status === 200) { decide(db, item, 'changes_requested', body.p_note); queue(db, item, 'revise', body.p_note) }
      return r
    }
    case 'content_reject': decide(db, item, 'rejected', body.p_note ?? null); return moved('rejected', 'rejected')
    case 'content_schedule': {
      if (!body.p_at || Date.parse(body.p_at) < Date.now()) return refuse('Pick a time in the future.')
      if (item.state === 'scheduled') { item.scheduled_for = body.p_at; return ok(item) }
      const r = moved('scheduled', 'scheduled')
      if (r.status === 200) item.scheduled_for = body.p_at
      return r
    }
    case 'content_unschedule': { const r = moved('approved', 'unscheduled'); if (r.status === 200) item.scheduled_for = null; return r }
    case 'content_mark_published': {
      if (!/^https:\/\/\S{3,}$/.test(String(body.p_url || ''))) return refuse('Give the link to the published post.')
      const r = moved('published', `published at ${body.p_url}`)
      if (r.status === 200) Object.assign(item, { published_url: body.p_url, published_at: new Date().toISOString() })
      return r
    }
    case 'content_archive': return moved('archived', 'archived')
    case 'content_restore': return moved('idea', 'brought back as an idea')
    case 'content_retry': {
      if (item.state !== 'failed') return refuse('Only a stopped piece can be tried again.')
      const step = item.failed_step || 'research'
      const r = moved(step, 'tried again')
      if (r.status === 200) queue(db, item, step === 'generation' ? 'adapt' : step)
      return r
    }
    default: return refuse(`Could not find the function public.${name}`, 'PGRST202')
  }
}

/** The content-engine edge function: run, ideas and status. */
export function contentEngine(db, body, log) {
  log?.push(`FN content-engine ${body.action}`)
  if (body.action === 'run' || body.action === 'tick') return { status: 202, body: { started: true } }
  if (body.action === 'ideas') {
    const pillar = db.content_pillar.find((p) => p.code === body.pillar) || db.content_pillar.find((p) => p.code === 'F')
    const created = Array.from({ length: Math.min(3, Number(body.count) || 3) }, (_, k) => {
      const row = contentInsertDefaults('content_item', {
        id: `ci-new-${seq++}`, brand_id: BRAND, title: [`A question a client asked this week, answered`, `The first hour of a seller's Monday`, `What a follow-up draft should never say`][k],
        format: 'post', platforms: ['linkedin'], pillar_id: pillar.id, origin: 'agent', why: `${pillar.name} is furthest behind its share.`,
        hook_options: [], suggested_for: nextCadenceDay(2 + k), created_at: new Date().toISOString(),
      })
      db.content_item.unshift(row)
      return { id: row.id, title: row.title }
    })
    return { status: 200, body: { created, dropped: 1 } }
  }
  if (body.action === 'status') {
    return { status: 200, body: {
      models: [
        { role: 'draft', provider: 'gemini', model: 'model-flash', key_secret: 'GEMINI_API_KEY', priority: 1, billed: false, active: true, key_set: true, key_note: null, budget: { left: 7 } },
        { role: 'draft', provider: 'groq', model: 'model-open', key_secret: 'GROQ_API_KEY', priority: 2, billed: false, active: true, key_set: false, key_note: 'GROQ_API_KEY is not set', budget: { left: 0, reason: 'not in the content registry' } },
        { role: 'draft', provider: 'anthropic', model: 'model-paid', key_secret: 'ANTHROPIC_API_KEY', priority: 3, billed: true, active: false, key_set: false, key_note: null, budget: null },
      ],
      providers: { gemini: true, groq: false, anthropic: false },
    } }
  }
  return { status: 400, body: { error: 'Unknown action.' } }
}
