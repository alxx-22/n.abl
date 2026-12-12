/* ============================================================
   THE LEAD WRITER

   Takes a company the arguing agents have scored (lead-prospector) and
   decides, as a sales manager would, whether Alex should write to it,
   about what, and then writes and critiques the email. Woken by pg_cron
   every five minutes; each wake advances as many stages as fit in the
   platform's 150 seconds, and the stage is saved after each, so a
   timeout costs one stage, never a lead.

     enrich   code only: Companies House officers (who we write to, and
              any new director) and filing history (new shares), and
              the open roles on the company's own jobs board, read
              through that board's public API.
     qualify  lead_qualify: fit, intent, access; P1/P2/P3/DQ; up to
              three hooks, each citing the evidence pack by id.
     write    lead_email: the first email around the best hook.
     critic   lead_critic: marked 1 to 5 on six things, with edits.
     revise   lead_email again, with the critique and the linter's list.
     critic2  lead_critic again, on the revision.

   Nothing is sent. The person's name never reaches a model: it writes
   {first_name}, filled in for Alex in the CRM. Every draft is held to
   lintEmail, the playbook's rules in code.
   ============================================================ */

import {
  jobBoards, boardApi, parseBoard, salesRoles, careerRoles, pickRecipient, newDirectors, allotments,
  evidencePack, packText, ruleScore, validateQualify, validateCritique, shortName, afterCritique, hookIndex, settlePriority, usedLines, serviceLines, proofLine,
  SHAPES, pickShape, repeatsRecent,
} from './writer.mjs'
import { lintEmail, quotaScope } from '../outreach-writer/guards.mjs'
import { liveAsk, isLiveModel, jsonFromSpeech, liveTrouble } from './live.mjs'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const GEMINI_BASE = Deno.env.get('GEMINI_BASE_URL') ?? 'https://generativelanguage.googleapis.com'
const CH_KEY = (Deno.env.get('COMPANIES_HOUSE_API_KEY') ?? '').trim()
const CH_BASE = 'https://api.company-information.service.gov.uk'
const KEYS = new Set(['GEMINI_API_KEY', 'GEMINI_DISCOVERY_API_KEY'])
const WALL_MS = 135_000
const REST_S = 600
const CALL_MS = 60_000
/* A Live model that hits its tokens-per-minute ceiling, or sits silent
   past the call limit, is rested for two minutes rather than ten: it has
   no daily cap, so the next wake can try it again. */
const LIVE_REST_S = 120
/* A Live model answers in speech and narrates as it thinks ("I'll take a
   close look at your draft now"), which costs time and can run past the
   call limit before the JSON comes. */
const LIVE_SAY_ONLY = 'HOW TO ANSWER: a program, not a person, reads what you say. Say only the JSON object, starting with { and ending with }. No greeting, no commentary, no description of what you are doing, nothing before or after it.'

async function rpc(fn: string, args: Record<string, unknown>) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` },
    body: JSON.stringify(args),
  })
  if (!res.ok) throw new Error(`${fn}: ${res.status} ${(await res.text()).slice(0, 300)}`)
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

class Busy extends Error {}

/* ---------- models ---------- */

const lastCallAt = new Map<string, number>()
/* What the models before the one that answered said, for the wake's
   report: a fallback that works hides why the first choice did not. */
let tried: string[] = []
const textOf = (content: any) => (content?.parts ?? []).filter((p: any) => p?.thought !== true)
  .map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('')
const parseJson = (raw: string) => JSON.parse(String(raw ?? '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '').trim())

/** Walk the role's chain until a model answers with JSON. Budget, pacing,
    rests and quota are the prospector's, so the two share one ledger. */
async function ask(cfg: any, role: string, user: string, deadline: number) {
  const chain = cfg.models[role] ?? []
  const prompt = cfg.prompts[role]
  if (!chain.length) throw new Error(`no models for "${role}" in public.outreach_model`)
  if (!prompt) throw new Error(`public.prospect_prompt has no "${role}" row`)
  const roleLevel = cfg.settings?.writer_thinking?.[role] ?? null
  /* Every model's reason, not only the last one's, so a stalled wake
     says which model failed how. */
  const trail: string[] = []
  const note = (why: string) => { if (trail.length < 12) trail.push(why) }
  tried = trail
  let passing = true
  for (const spec of chain) {
    if (!KEYS.has(spec.key_secret)) { note(`${spec.model}: ${spec.key_secret} is not a key this function uses`); passing = false; continue }
    const key = (Deno.env.get(spec.key_secret) ?? '').trim()
    if (!key) { note(`${spec.model}: ${spec.key_secret} is not set`); passing = false; continue }
    const budget = await rpc('prospect_model_budget', { p_model: spec.model, p_key_secret: spec.key_secret })
    if (budget?.resting_until) { note(`${spec.model}: resting`); continue }
    if (!budget?.left || budget.left <= 0) { note(`${spec.model}: no budget left today`); continue }
    const paced = `${spec.key_secret}:${spec.model}`
    const wait = (lastCallAt.get(paced) ?? 0) + (spec.gap_ms ?? 6000) - Date.now()
    const left = deadline - Date.now() - Math.max(wait, 0)
    if (left < 30_000) throw new Busy(`out of time in this wake${trail.length ? `; ${trail.join('; ')}` : ''}`)
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))

    /* Thinking is asked for where the model takes it; a model that
       refuses the setting is asked once more without it. A model's own
       row may set its level ("none" for a model that takes none), else
       the role's setting applies. */
    const level = spec.thinking === 'none' ? null : (spec.thinking ?? roleLevel)
    for (const thinking of level ? [level, null] : [null]) {
      lastCallAt.set(paced, Date.now())
      if (isLiveModel(spec.model)) {
        const r = await askLive(spec, key, prompt, user, thinking, deadline)
        if (r.ok) return { parsed: r.parsed, model: spec.model as string, thinking }
        note(r.last)
        if (r.fatal) throw new Error(r.last)
        if (r.retryWithout && thinking) continue
        if (r.gone) passing = false
        break
      }
      const body = {
        systemInstruction: { parts: [{ text: prompt.body }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: spec.temperature ?? Number(prompt.temperature ?? 0.4), topP: 0.95, responseMimeType: 'application/json',
          ...(thinking ? { thinkingConfig: { thinkingLevel: thinking } } : {}),
        },
      }
      /* 60 s each: on the first night 3.8 Flash sat silent for the full
         90 s it was given and left no time for the next model. Silent for
         the whole minute, it rests, and the next wake starts lower down. */
      const limit = Math.min(CALL_MS, deadline - Date.now() - 3000)
      let res: Response
      try {
        res = await fetch(`${GEMINI_BASE}/v1beta/models/${spec.model}:generateContent`, {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify(body), signal: AbortSignal.timeout(limit),
        })
      } catch (err) {
        note(`${spec.model}: ${(err as Error).name === 'TimeoutError' ? 'timed out' : (err as Error).message}`)
        if ((err as Error).name === 'TimeoutError' && limit >= CALL_MS) {
          await rpc('outreach_model_rest', { p_model: spec.model, p_key_secret: spec.key_secret, p_seconds: REST_S }).catch(() => null)
        }
        break
      }
      if (res.status >= 500) {
        await rpc('outreach_model_rest', { p_model: spec.model, p_key_secret: spec.key_secret, p_seconds: REST_S }).catch(() => null)
        note(`${spec.model}: HTTP ${res.status}`)
        break
      }
      const b429 = res.status === 429 ? await res.text() : ''
      const scope = quotaScope(res.status, b429)
      await rpc('outreach_record_call', { p_model: spec.model, p_rate_limited: scope === 'day', p_minute_limited: scope === 'minute', p_key_secret: spec.key_secret })
      if (res.status === 429) { note(`${spec.model}: ${scope === 'day' ? 'daily quota reached' : 'too many requests this minute'}`); break }
      if (res.status === 404) { note(`${spec.model}: not available`); passing = false; break }
      if (res.status === 400) {
        const b = await res.text()
        if (/API key not valid/i.test(b)) throw new Error(`${spec.key_secret} is set but not valid`)
        if (thinking) { note(`${spec.model}: refused thinking "${thinking}"`); continue }
        note(`${spec.model}: bad request ${b.slice(0, 120)}`); passing = false; break
      }
      if (!res.ok) { note(`${spec.model}: HTTP ${res.status} ${(await res.text()).slice(0, 120)}`); passing = false; break }
      const data = await res.json().catch(() => null)
      const text = textOf(data?.candidates?.[0]?.content)
      try {
        return { parsed: parseJson(text), model: spec.model as string, thinking }
      } catch {
        note(`${spec.model}: answered with something that is not JSON`)
        passing = false
        break
      }
    }
  }
  if (passing) throw new Busy(`models busy: ${trail.join('; ')}`)
  throw new Error(trail.join('; ') || `no model answered for ${role}`)
}

/** One question to a Live model. The Live models answer only in speech,
    so the answer is the transcript of what the model says, which holds
    the JSON exactly, sometimes after a line of filler. They have no daily
    cap, only tokens per minute; each call is still entered in the ledger
    so the CRM's model view shows them working. */
async function askLive(spec: any, key: string, prompt: any, user: string, thinking: string | null, deadline: number) {
  const limit = Math.min(CALL_MS, deadline - Date.now() - 3000)
  const rest = () => rpc('outreach_model_rest', { p_model: spec.model, p_key_secret: spec.key_secret, p_seconds: LIVE_REST_S }).catch(() => null)
  const record = (minute: boolean) => rpc('outreach_record_call', { p_model: spec.model, p_rate_limited: false, p_minute_limited: minute, p_key_secret: spec.key_secret }).catch(() => null)
  let r: any
  try {
    r = await liveAsk({
      WebSocketImpl: WebSocket, key, model: spec.model, system: `${prompt.body}\n\n${LIVE_SAY_ONLY}`, user,
      temperature: spec.temperature ?? Number(prompt.temperature ?? 0.4), thinking, modality: 'AUDIO', timeoutMs: limit,
      answered: (t: string) => { try { jsonFromSpeech(t); return true } catch { return false } },
    })
  } catch (err) {
    /* Out of time, but what it said already holds the whole answer. */
    try {
      if ((err as any)?.partial) { const parsed = jsonFromSpeech((err as any).partial); await record(false); return { ok: true, parsed } }
    } catch { /* not whole */ }
    const why = liveTrouble(err)
    const msg = String((err as Error).message ?? err).slice(0, 160)
    if (why === 'key') return { ok: false, fatal: true, last: `${spec.key_secret} was refused by the Live API: ${msg}` }
    if (why === 'thinking') return { ok: false, retryWithout: true, last: `${spec.model}: refused thinking "${thinking}"` }
    if (why === 'gone') return { ok: false, gone: true, last: `${spec.model}: not available` }
    if (why === 'quota') { await record(true); await rest(); return { ok: false, last: `${spec.model}: too many tokens this minute` } }
    if (why === 'timeout' && limit >= CALL_MS) await rest()
    const said = String((err as any)?.partial ?? '').replace(/\s+/g, ' ').trim()
    const tail = ((err as any)?.trace ?? []).filter(Boolean).slice(-2).join(' / ')
    return { ok: false, last: why === 'timeout' ? `${spec.model}: timed out (${thinking ?? 'no'} thinking${said ? `, had said "${said.slice(0, 60)}${said.length > 60 ? '…' : ''}"` : ', silent'}${tail ? `, last: ${tail}` : ''})` : msg }
  }
  await record(false)
  try {
    /* The turn is over, so a lost closing brace may be put back. */
    return { ok: true, parsed: jsonFromSpeech(r.spoken || r.text, { close: true }) }
  } catch {
    const said = String(r.spoken || r.text || '').replace(/\s+/g, ' ').trim()
    return { ok: false, last: `${spec.model}: answered with something that is not JSON ("${said.slice(0, 70)}…${said.slice(-50)}")` }
  }
}

async function probeLive(input: any) {
  const key = (Deno.env.get('GEMINI_API_KEY') ?? '').trim()
  if (!key) return { error: 'GEMINI_API_KEY is not set' }
  const tries = Array.isArray(input?.tries) ? input.tries.slice(0, 8) : [
    { model: 'gemini-4-live', modality: 'TEXT' },
    { model: 'gemini-4-live', modality: 'TEXT', thinking: 'high' },
    { model: 'gemini-4-live', modality: 'AUDIO' },
    { model: 'gemini-3.8-live-extended-thinking', modality: 'TEXT', thinking: 'high' },
    { model: 'gemini-3.8-live', modality: 'TEXT' },
  ]
  const system = String(input?.system ?? 'Answer with JSON only, no prose.')
  const user = String(input?.user ?? 'Return {"ok": true, "word": "one English word for a quiet morning"}')
  const out = await Promise.all(tries.map(async (t: any) => {
    try {
      const r: any = await liveAsk({ WebSocketImpl: WebSocket, key, model: t.model, system, user, thinking: t.thinking ?? null,
        modality: t.modality ?? 'TEXT', timeoutMs: Number(t.timeout_ms ?? 45_000) })
      return { ...t, ok: true, ms: r.ms, text: r.text.slice(0, 1500), spoken: r.spoken.slice(0, 2500), usage: r.usage, trace: r.trace }
    } catch (e) {
      return { ...t, ok: false, error: String((e as Error).message).slice(0, 300), trace: (e as any).trace ?? [], partial: String((e as any).partial ?? '').slice(0, 1500) }
    }
  }))
  return { probe: 'live', out }
}

/* ---------- fetching ---------- */

async function chGet(path: string) {
  if (!CH_KEY) return null
  const res = await fetch(`${CH_BASE}${path}`, {
    headers: { authorization: `Basic ${btoa(`${CH_KEY}:`)}` }, signal: AbortSignal.timeout(12_000),
  })
  if (res.status === 404) return null
  if (res.status === 429) throw new Busy('Companies House asked us to slow down')
  if (!res.ok) throw new Error(`Companies House ${path.split('?')[0]}: HTTP ${res.status}`)
  return res.json()
}

async function page(url: string, ua: string, ms = 10_000) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': ua, accept: 'text/html,application/xhtml+xml,application/json,application/xml' },
      redirect: 'follow', signal: AbortSignal.timeout(ms) })
    if (!res.ok) return null
    return (await res.text()).slice(0, 600_000)
  } catch { return null }
}

/* The careers page is wherever their own home page links to with a
   careers-shaped word, on their own host. */
function careersLink(html: string, base: string) {
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]{0,120}?)<\/a>/gi)) {
    const words = m[2].replace(/<[^>]+>/g, ' ')
    if (!/\b(careers?|jobs|vacancies|join (?:us|our team|the team)|work (?:for|with) us|we'?re hiring)\b/i.test(`${words} ${m[1]}`)) continue
    try {
      const u = new URL(m[1], base)
      if (/(?:greenhouse|lever|ashbyhq|workable|smartrecruiters|recruitee|personio|teamtailor)\./i.test(u.host)) return u.href
      if (u.host.replace(/^www\./, '') === new URL(base).host.replace(/^www\./, '')) return u.href
    } catch { /* not a link */ }
  }
  return null
}

async function enrich(cand: any, settings: any) {
  const ua = String(settings.user_agent ?? 'n.abl-research/1.0 (+https://nabl.agency)')
  const out: any = { officers: [], filings: [], boards: [], jobs: [], notes: [] }
  if (CH_KEY && cand.company_number) {
    const off = await chGet(`/company/${encodeURIComponent(cand.company_number)}/officers?items_per_page=50`)
    out.officers = (off?.items ?? []).map((o: any) => ({ name: o.name, officer_role: o.officer_role, appointed_on: o.appointed_on,
      resigned_on: o.resigned_on ?? null, occupation: o.occupation ?? null, country_of_residence: o.country_of_residence ?? null }))
    const fh = await chGet(`/company/${encodeURIComponent(cand.company_number)}/filing-history?category=capital&items_per_page=25`)
    out.filings = (fh?.items ?? []).map((f: any) => ({ type: f.type, date: f.date, description_values: f.description_values ?? null }))
  } else out.notes.push('Companies House was not read (no key or no company number)')

  if (cand.website) {
    const home = await page(cand.website, ua)
    let html = home ?? ''
    const link = home ? careersLink(home, cand.website) : null
    let careers: string | null = null
    if (link && link !== cand.website) {
      careers = await page(link, ua)
      if (careers) html += `\n${careers}`
      out.careers_page = link
    }
    if (link && /(?:greenhouse|lever|ashbyhq|workable|smartrecruiters|recruitee|personio|teamtailor)\./i.test(link)) html += `\n<a href="${link}">`
    out.boards = jobBoards(html)
    for (const b of out.boards) {
      const api = boardApi(b)
      if (!api) { out.notes.push(`${b.provider} board found; its roles cannot be read without a key`); continue }
      const body = await page(api, ua, 10_000)
      const jobs = body ? parseBoard(b.provider, body) : []
      out.jobs.push(...jobs.map((j: any) => ({ ...j, board: b.provider })))
      if (!body) out.notes.push(`${b.provider} board found; its API did not answer`)
    }
    /* No board to read: the roles their own careers page names. */
    if (!out.jobs.length && careers) out.jobs.push(...careerRoles(careers))
  } else out.notes.push('no website, so no jobs board was looked for')
  return out
}

/* ---------- the register lines the prospector already read ---------- */

function registerFacts(state: any) {
  const lines: any[] = state?.register ?? []
  const text = (k: string) => lines.find((l) => l.key === k)?.text ?? null
  const emp = text('r_employees')
  const n = emp ? Number((emp.match(/(\d[\d,]*)/) ?? [])[1]?.replace(/,/g, '')) : NaN
  return { employees: Number.isFinite(n) ? n : null, accounts: text('r_accounts') }
}

/** The last few emails written for other companies. */
async function recentEmails(id: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/lead_draft?select=subject,body&body=not.is.null&id=neq.${encodeURIComponent(id)}&order=updated_at.desc&limit=8`, {
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` }, signal: AbortSignal.timeout(8_000),
  }).catch(() => null)
  if (!res?.ok) return []
  return (await res.json().catch(() => [])) as { subject: string, body: string }[]
}

/* ---------- one stage ---------- */

async function advance(cfg: any, d: any, deadline: number) {
  const cand = d.candidate
  const state = cand.state ?? {}
  const settings = cfg.settings ?? {}
  const today = new Date()
  const save = (patch: Record<string, unknown>) => rpc('lead_writer_save', { p_id: d.id, p_patch: patch })

  if (d.stage === 'enrich') {
    const e = await enrich(cand, settings)
    /* Their own board first, then adverts the job-signals function matched to them. */
    const roles = salesRoles([...e.jobs, ...(cand.job_ads ?? [])], { today })
    const recipient = pickRecipient(e.officers)
    const newDirs = newDirectors(e.officers, { today })
    const shares = allotments(e.filings, { today })
    const { employees, accounts } = registerFacts(state)
    const pack = evidencePack({ state, roles, boards: e.boards, newDirs, shares, recipient, employees, accounts })
    const rule = ruleScore({ employees, accounts, roles, newDirs, shares, recipient, agentScore: cand.lead_score,
      cautions: (state.cautions ?? []).map((c: any) => c?.signal ?? String(c)) })
    await save({ stage: 'qualify', enrich: { boards: e.boards, roles, jobs_seen: e.jobs.length, new_directors: newDirs, shares,
      careers_page: e.careers_page ?? null, notes: e.notes, employees, accounts }, pack, rule, recipient })
    return `enriched (${roles.length} selling roles, ${shares.length} allotments, ${newDirs.length} new directors)`
  }

  const pack = d.pack ?? []
  const company = shortName(cand.company_name)
  const header = [
    `TODAY: ${today.toISOString().slice(0, 10)}. Count every age from this date; a year that is not this one is not "this year".`,
    `COMPANY: ${company} (registered ${cand.incorporated_on ?? 'date unknown'}; SIC ${(cand.sic_codes ?? []).join(', ') || 'unknown'}; found by the "${cand.target ?? 'unknown'}" search)`,
    serviceLines(cand.services ?? [], cand.lead_score),
    '', 'EVIDENCE:', packText(pack),
  ].join('\n')

  if (d.stage === 'qualify') {
    const { parsed, model, thinking } = await ask(cfg, 'lead_qualify', header, deadline)
    const q: any = validateQualify(parsed, pack)
    const settled = settlePriority(q.priority, d.rule)
    if (settled.note) { q.qualifier_priority = q.priority; q.priority_note = settled.note; q.priority = settled.priority }
    const write = q.priority === 'P1' || q.priority === 'P2'
    await save({ stage: write ? 'write' : 'done', status: write ? 'working' : 'not_written', priority: q.priority, qualify: q,
      models: { qualify: `${model}${thinking ? ` (thinking ${thinking})` : ''}` }, ...(write ? {} : { release: true }) })
    return `qualified ${q.priority}`
  }

  const q = d.qualify ?? {}
  const drafts: any[] = Array.isArray(d.drafts) ? d.drafts : []
  /* A hook the critic dropped is not tried again; the next one is. */
  const hook = (q.hooks ?? [])[hookIndex(drafts)] ?? (q.hooks ?? [])[0]
  const shape = pickShape(d.id)
  const recipientLine = d.recipient
    ? `A director${d.recipient.occupation ? ` whose occupation is ${d.recipient.occupation}` : ''}, one of ${d.recipient.directors}. Write {first_name}.`
    : 'A director. Write {first_name}.'
  const brief = [
    header, '',
    `WRITE TO: ${recipientLine}`,
    `SIZE: ${d.enrich?.employees != null ? `they file ${d.enrich.employees} staff (directors included)` : 'their headcount is not filed'}${d.recipient?.directors ? ` and have ${d.recipient.directors} serving director(s)` : ''}.`,
    `THE HOOK (${hook?.id ?? 'h1'}): ${hook?.observation ?? ''} [evidence: ${(hook?.evidence ?? []).join(', ')}]`,
    `WHAT IT PROBABLY CAUSES: ${hook?.problem ?? ''}`,
    `OTHER HOOKS, if the first will not carry: ${(q.hooks ?? []).slice(1).map((h: any) => `${h.id}: ${h.observation}`).join(' | ') || 'none'}`,
    `PRODUCT THAT FITS: ${q.product ?? ''}. THE ANGLE: ${q.angle ?? ''}`,
    `WHY NOW: ${q.why_now || 'no fresh trigger: let the hook carry it'}`,
    `WHAT WOULD MAKE IT LAND BADLY: ${q.risk ?? ''}`,
    `USE THIS COMPANY NAME: ${company}`,
    proofLine(d.enrich?.employees ?? null),
    `THE SHAPE FOR THIS EMAIL: ${SHAPES[shape]}`,
  ].join('\n')
  const evidenceText = pack.map((e: any) => `${e.text} ${e.quote ?? ''}`).join(' ')
  const lint = (draft: any) => lintEmail(draft, { trigger: draft?.trigger ?? hook?.observation ?? null, evidence: evidenceText, step: 1, settings: {}, company })

  if (d.stage === 'write' || d.stage === 'revise') {
    const prev = drafts[drafts.length - 1]
    /* What Alex's other recent emails already say, so this one does not
       open, ask or title itself the same way. */
    const others = await recentEmails(d.id)
    const used = usedLines(others)
    const avoid = others.length ? ['', 'ALEX\'S OTHER RECENT EMAILS ALREADY USE THESE. Do not reuse them or their shape:',
      `subjects: ${used.subjects.map((x) => `"${x}"`).join(', ') || 'none'}`,
      `openers: ${used.openers.map((x) => `"${x}"`).join(' / ') || 'none'}`,
      `questions: ${used.questions.map((x) => `"${x}"`).join(' / ') || 'none'}`].join('\n') : ''
    const user = d.stage === 'write' ? brief + avoid : [brief + avoid, '',
      'YOUR LAST DRAFT:', `subject: ${prev?.subject ?? ''}`, prev?.body ?? '', '',
      `THE SALES MANAGER: verdict ${prev?.critique?.verdict ?? ''}; first read: ${prev?.critique?.first_read ?? ''}; spam risk: ${prev?.critique?.spam_risk ?? ''}`,
      `EDITS: ${(prev?.critique?.edits ?? []).map((x: string) => `- ${x}`).join('\n') || 'none'}`,
      `THE LINTER: ${(prev?.lint ?? []).join('; ') || 'nothing'}`].join('\n')
    const { parsed, model, thinking } = await ask(cfg, 'lead_email', user, deadline)
    const draft = { v: drafts.length + 1, subject: String(parsed?.subject ?? '').trim(), body: String(parsed?.body ?? '').trim(),
      hook_used: parsed?.hook_used ?? hook?.id ?? null, trigger: String(parsed?.trigger ?? '').trim(), evidence: parsed?.evidence ?? [],
      model: `${model}${thinking ? ` (thinking ${thinking})` : ''}`, shape }
    const problems = [...lint(draft), ...repeatsRecent(draft.body, others)]
    const next = [...drafts, { ...draft, lint: problems }]
    const rounds = Number(settings.writer_critic_rounds ?? 2)
    const stage = d.stage === 'write' ? 'critic' : rounds >= 2 ? 'critic2' : 'done'
    await save({ stage, drafts: next, subject: draft.subject, body: draft.body, models: { [d.stage]: draft.model },
      ...(stage === 'done' ? { status: problems.length ? 'needs_edit' : 'ready', release: true } : {}) })
    return `${d.stage === 'write' ? 'wrote' : 'revised'} (${problems.length} lint problem(s))`
  }

  if (d.stage === 'critic' || d.stage === 'critic2') {
    const cur = drafts[drafts.length - 1]
    const user = [header, '', `THE HOOK IT WAS MEANT TO USE: ${hook?.observation ?? ''}`, '',
      'THE DRAFT:', `subject: ${cur?.subject ?? ''}`, cur?.body ?? '', '',
      `THE LINTER FOUND: ${(cur?.lint ?? []).join('; ') || 'nothing'}`].join('\n')
    const { parsed, model, thinking } = await ask(cfg, 'lead_critic', user, deadline)
    const c = validateCritique(parsed)
    const next = drafts.map((x: any, i: number) => (i === drafts.length - 1 ? { ...x, critique: c } : x))
    const clean = !(cur?.lint ?? []).length
    /* The critique is saved on the draft first, so a drop counts towards the next hook. */
    const { stage, status } = afterCritique({ stage: d.stage, verdict: c.verdict, clean, hooks: q.hooks ?? [], drafts: next })
    await save({ stage, drafts: next, critic_total: c.total, models: { [d.stage]: `${model}${thinking ? ` (thinking ${thinking})` : ''}` },
      ...(stage === 'done' ? { status, release: true } : {}) })
    return `critique ${c.total}/30, ${c.verdict}${stage === 'write' ? ', writing again on the next hook' : ''}`
  }

  await save({ stage: 'done', release: true })
  return 'nothing to do'
}

/* ---------- the wake ---------- */

Deno.serve(async (req) => {
  let allowed = false
  try {
    allowed = await rpc('outreach_verify_cron_secret', { p_secret: req.headers.get('x-outreach-secret') ?? '' }) === true
  } catch { allowed = false }
  if (!allowed) return reply({ error: 'forbidden' }, 403)

  /* A one-off check of the Live models, run by hand: which of them
     answer a text question, and how. Nothing is saved. */
  const input = await req.json().catch(() => ({}))
  if (input?.probe === 'live') return reply(await probeLive(input))

  const started = Date.now()
  const deadline = started + WALL_MS
  const done: unknown[] = []
  try {
    const cfg = await rpc('lead_writer_config', {})
    if (cfg?.settings?.writer_enabled === false) return reply({ idle: true, why: 'writer_enabled is false' })
    while (Date.now() < deadline - 25_000) {
      const d = await rpc('lead_writer_next', {})
      if (!d) break
      /* One lead at a time, all its stages, while there is time. */
      let cur = d
      let failed = false
      while (cur && cur.stage !== 'done' && Date.now() < deadline - 25_000) {
        try {
          tried = []
          const what = await advance(cfg, cur, deadline)
          done.push({ company: cur.candidate?.company_name, stage: cur.stage, what, ...(tried.length ? { tried: tried.slice(0, 6) } : {}) })
        } catch (err) {
          const busy = err instanceof Busy
          const why = String((err as Error).message).slice(0, 400)
          done.push({ company: cur.candidate?.company_name, stage: cur.stage, error: why.slice(0, 200) })
          if (busy) {
            /* Nobody's fault: back in the queue, uncounted, and this wake ends. */
            await rpc('lead_writer_save', { p_id: cur.id, p_patch: { release: true, error: why } })
            /* The enrich step needs no model: read the companies waiting
               for it, so their evidence and rule score are ready when
               the allowance comes back. */
            while (Date.now() < deadline - 25_000) {
              const e = await rpc('lead_writer_next', { p_stage: 'enrich' })
              if (!e) break
              try {
                done.push({ company: e.candidate?.company_name, stage: 'enrich', what: await advance(cfg, e, deadline) })
                await rpc('lead_writer_save', { p_id: e.id, p_patch: { release: true } })
              } catch (err2) {
                const why2 = String((err2 as Error).message).slice(0, 400)
                done.push({ company: e.candidate?.company_name, stage: 'enrich', error: why2.slice(0, 200) })
                const out = (e.attempts ?? 0) + 1 >= Number(cfg.settings?.max_attempts ?? 3)
                await rpc('lead_writer_save', { p_id: e.id, p_patch: { attempt: 1, error: why2, ...(out ? { stage: 'done', status: 'failed', release: true } : {}) } })
              }
            }
            return reply({ done, stopped: 'busy', ms: Date.now() - started })
          }
          /* Its own fault: counted, and left claimed, so the claim's ten
             minutes are its wait before the next try. After max_attempts
             it is set aside as failed, with the last error, for a person. */
          const out = (cur.attempts ?? 0) + 1 >= Number(cfg.settings?.max_attempts ?? 3)
          await rpc('lead_writer_save', { p_id: cur.id, p_patch: { attempt: 1, error: why, ...(out ? { stage: 'done', status: 'failed', release: true } : {}) } })
          failed = true
          break
        }
        cur = await rpc('lead_writer_row', { p_id: cur.id })
      }
      if (!failed && cur && cur.stage !== 'done') {
        await rpc('lead_writer_save', { p_id: cur.id, p_patch: { release: true } })
        break
      }
    }
    return reply({ done, ms: Date.now() - started })
  } catch (err) {
    return reply({ done, error: String((err as Error).message).slice(0, 400) }, 500)
  }
})
