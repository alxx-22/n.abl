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

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const GEMINI_BASE = Deno.env.get('GEMINI_BASE_URL') ?? 'https://generativelanguage.googleapis.com'
const CH_KEY = (Deno.env.get('COMPANIES_HOUSE_API_KEY') ?? '').trim()
const CH_BASE = 'https://api.company-information.service.gov.uk'
const KEYS = new Set(['GEMINI_API_KEY', 'GEMINI_DISCOVERY_API_KEY'])
const WALL_MS = 135_000
const REST_S = 600
const CALL_MS = 60_000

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
  const level = cfg.settings?.writer_thinking?.[role] ?? null
  let last = ''
  let passing = true
  for (const spec of chain) {
    if (!KEYS.has(spec.key_secret)) { last = `${spec.model}: ${spec.key_secret} is not a key this function uses`; passing = false; continue }
    const key = (Deno.env.get(spec.key_secret) ?? '').trim()
    if (!key) { last = `${spec.model}: ${spec.key_secret} is not set`; passing = false; continue }
    const budget = await rpc('prospect_model_budget', { p_model: spec.model, p_key_secret: spec.key_secret })
    if (budget?.resting_until) { last = `${spec.model}: resting`; continue }
    if (!budget?.left || budget.left <= 0) { last = `${spec.model}: no budget left today`; continue }
    const paced = `${spec.key_secret}:${spec.model}`
    const wait = (lastCallAt.get(paced) ?? 0) + (spec.gap_ms ?? 6000) - Date.now()
    const left = deadline - Date.now() - Math.max(wait, 0)
    if (left < 30_000) throw new Busy(`out of time in this wake${last ? `; ${last}` : ''}`)
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))

    /* Thinking is asked for where the model takes it; a model that
       refuses the setting is asked once more without it. */
    for (const thinking of level ? [level, null] : [null]) {
      lastCallAt.set(paced, Date.now())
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
        last = `${spec.model}: ${(err as Error).name === 'TimeoutError' ? 'timed out' : (err as Error).message}`
        if ((err as Error).name === 'TimeoutError' && limit >= CALL_MS) {
          await rpc('outreach_model_rest', { p_model: spec.model, p_key_secret: spec.key_secret, p_seconds: REST_S }).catch(() => null)
        }
        break
      }
      if (res.status >= 500) {
        await rpc('outreach_model_rest', { p_model: spec.model, p_key_secret: spec.key_secret, p_seconds: REST_S }).catch(() => null)
        last = `${spec.model}: HTTP ${res.status}`
        break
      }
      const b429 = res.status === 429 ? await res.text() : ''
      const scope = quotaScope(res.status, b429)
      await rpc('outreach_record_call', { p_model: spec.model, p_rate_limited: scope === 'day', p_minute_limited: scope === 'minute', p_key_secret: spec.key_secret })
      if (res.status === 429) { last = `${spec.model}: ${scope === 'day' ? 'daily quota reached' : 'too many requests this minute'}`; break }
      if (res.status === 404) { last = `${spec.model}: not available`; passing = false; break }
      if (res.status === 400) {
        const b = await res.text()
        if (/API key not valid/i.test(b)) throw new Error(`${spec.key_secret} is set but not valid`)
        if (thinking) { last = `${spec.model}: refused thinking "${thinking}"`; continue }
        last = `${spec.model}: bad request ${b.slice(0, 120)}`; passing = false; break
      }
      if (!res.ok) { last = `${spec.model}: HTTP ${res.status} ${(await res.text()).slice(0, 120)}`; passing = false; break }
      const data = await res.json().catch(() => null)
      const text = textOf(data?.candidates?.[0]?.content)
      try {
        return { parsed: parseJson(text), model: spec.model as string, thinking }
      } catch {
        last = `${spec.model}: answered with something that is not JSON`
        passing = false
        break
      }
    }
  }
  if (passing) throw new Busy(`models busy: ${last}`)
  throw new Error(last || `no model answered for ${role}`)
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
  const lint = (draft: any) => lintEmail(draft, { trigger: draft?.trigger ?? hook?.observation ?? null, evidence: evidenceText, step: 1, settings: {} })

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
          const what = await advance(cfg, cur, deadline)
          done.push({ company: cur.candidate?.company_name, stage: cur.stage, what })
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
