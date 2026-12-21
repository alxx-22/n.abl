/* One way to ask a model, whichever company runs it.

   A role (strategy, research, messaging, quality) has a chain of models in
   public.content_model, tried in order. A model is skipped when its key is
   not set, its allowance for the day is spent, or it is resting after its
   provider could not serve it; the next one is tried on a quota refusal, an
   outage, a timeout or an answer that does not fit the shape asked for.
   Every attempt, skipped ones included, comes back in `runs` for the log.

   Gemini calls count against the same daily ledger as outreach
   (public.outreach_model_usage): Google's free allowance is per project, and
   two systems spending one allowance must see each other's spending. The
   budget for content keeps a share of each model's day for outreach (the
   setting content.outreach_reserve).

   Keys come only from secrets whose names match the provider (KEY_RULE), and
   never appear in a prompt, a log line or an error message. */

export const PROVIDER_IDS = ['gemini', 'anthropic', 'openai', 'xai', 'openai_compatible']

export const KEY_RULE = {
  gemini: /^GEMINI_[A-Z0-9_]*$/,
  anthropic: /^ANTHROPIC_[A-Z0-9_]*$/,
  openai: /^OPENAI_[A-Z0-9_]*$/,
  xai: /^XAI_[A-Z0-9_]*$/,
  openai_compatible: /^LOCAL_LLM_[A-Z0-9_]*$/,
}

/* A second Google project is a second free allowance. Google's terms forbid
   working around per-project limits, so the content engine stays on one
   project however many keys the outreach system holds. */
export const REFUSED_KEYS = new Set(['GEMINI_DISCOVERY_API_KEY'])

/* The content engine's own Google project (business/KEYS.md). Until its key
   is set, the engine borrows outreach's GEMINI_API_KEY and leaves outreach
   its reserve. Once it is set, the engine uses that project alone: Gemini
   rows on any other key are left out, so one job never pools two projects'
   free allowances. Google has restricted projects for doing that ("quota
   circumvention"), and a restriction would stop outreach as well. */
export const OWN_KEY = 'GEMINI_CONTENT_API_KEY'

/** Whether a model row is used, given which key names are set (has). Not
    used: a Gemini row on another key once the engine's own key is set, or
    a row on the engine's own key before it is. */
export function inUse(spec, has) {
  if (spec?.provider !== 'gemini') return true
  return has(OWN_KEY) ? spec.key_secret === OWN_KEY : spec.key_secret !== OWN_KEY
}

/** Why a row is left out, in the words the Settings page shows. */
export const notInUseReason = (spec, has) => (has(OWN_KEY)
  ? `not used: the engine has its own key (${OWN_KEY}) and uses one Google project`
  : `${OWN_KEY} is not set: until it is, the engine shares outreach's key`)

export const DEFAULT_BASE = {
  gemini: 'https://generativelanguage.googleapis.com',
  anthropic: 'https://api.anthropic.com',
  openai: 'https://api.openai.com',
  xai: 'https://api.x.ai',
  openai_compatible: '',
}

/** Whether a 429 is today's allowance spent or just a busy minute. The same
    test as the lead prospector's, which learnt it from Google's own bodies. */
export function quotaScope(status, body) {
  if (status !== 429) return 'none'
  let hay = typeof body === 'string' ? body : ''
  if (body && typeof body === 'object') { try { hay = JSON.stringify(body) } catch { hay = '' } }
  if (/per[-_ ]?day|daily|requests_per_day|PerDayPerProject/i.test(hay)) return 'day'
  return 'minute'
}

/** JSON from a model's text: fenced or not, with stray words either side. */
export function parseJson(raw) {
  const s = String(raw ?? '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '').trim()
  try { return JSON.parse(s) } catch {
    const a = s.indexOf('{'), b = s.lastIndexOf('}')
    if (a !== -1 && b > a) return JSON.parse(s.slice(a, b + 1))
    throw new Error('not JSON')
  }
}

/* Gemma 4 thinks at length unless told not to; the Gemini models need nothing
   (probed for the lead prospector on 28 September). */
const thinkingFor = (model) => (/^gemma-4/.test(String(model ?? '')) ? { thinkingConfig: { thinkingLevel: 'minimal' } } : {})

/** The HTTP request for one provider. `req` is { system, user, schema,
    temperature, maxTokens }. */
export function buildRequest(spec, req, key, base) {
  const temperature = spec.temperature ?? req.temperature ?? 0.7
  const maxTokens = spec.max_tokens ?? req.maxTokens ?? 4096
  switch (spec.provider) {
    case 'gemini':
      return {
        url: `${base}/v1beta/models/${encodeURIComponent(spec.model)}:generateContent`,
        init: {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: req.system }] },
            contents: [{ role: 'user', parts: [{ text: req.user }] }],
            generationConfig: { temperature, maxOutputTokens: maxTokens, responseMimeType: 'application/json', ...thinkingFor(spec.model) },
          }),
        },
      }
    case 'anthropic':
      /* A forced tool call is how the Messages API returns JSON that fits a
         schema. */
      return {
        url: `${base}/v1/messages`,
        init: {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({
            model: spec.model, max_tokens: maxTokens, temperature, system: req.system,
            messages: [{ role: 'user', content: req.user }],
            tools: [{ name: 'answer', description: 'Give the answer in this shape.', input_schema: req.schema ?? { type: 'object' } }],
            tool_choice: { type: 'tool', name: 'answer' },
          }),
        },
      }
    default: {
      /* OpenAI, xAI and anything OpenAI-compatible (Ollama, llama.cpp). */
      const body = {
        model: spec.model,
        messages: [{ role: 'system', content: req.system }, { role: 'user', content: req.user }],
        response_format: req.schema && spec.provider !== 'openai_compatible'
          ? { type: 'json_schema', json_schema: { name: 'answer', schema: req.schema, strict: false } }
          : { type: 'json_object' },
      }
      if (spec.temperature != null) body.temperature = spec.temperature
      if (spec.provider === 'openai') body.max_completion_tokens = maxTokens
      else body.max_tokens = maxTokens
      const headers = { 'content-type': 'application/json' }
      if (key && key !== 'none') headers.authorization = `Bearer ${key}`
      return { url: `${base.replace(/\/+$/, '')}/v1/chat/completions`, init: { method: 'POST', headers, body: JSON.stringify(body) } }
    }
  }
}

/** The text and token counts from a provider's answer. */
export function readAnswer(provider, data) {
  if (provider === 'gemini') {
    const cand = data?.candidates?.[0]
    const text = (cand?.content?.parts ?? []).filter((p) => p?.thought !== true).map((p) => p?.text ?? '').join('')
    const u = data?.usageMetadata ?? {}
    return { text, usage: { input: u.promptTokenCount ?? 0, output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) }, finish: cand?.finishReason ?? null }
  }
  if (provider === 'anthropic') {
    const tool = (data?.content ?? []).find((b) => b.type === 'tool_use')
    const text = tool ? JSON.stringify(tool.input) : (data?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('')
    return { text, usage: { input: data?.usage?.input_tokens ?? 0, output: data?.usage?.output_tokens ?? 0 }, finish: data?.stop_reason ?? null }
  }
  const choice = data?.choices?.[0]
  return { text: choice?.message?.content ?? '', usage: { input: data?.usage?.prompt_tokens ?? 0, output: data?.usage?.completion_tokens ?? 0 }, finish: choice?.finish_reason ?? null }
}

/** What a call cost at list price, and what was actually billed (nothing on
    a free tier). Prices are US dollars per million tokens, from the registry. */
export function costOf(spec, usage) {
  const list = ((usage.input ?? 0) * Number(spec.price_in ?? 0) + (usage.output ?? 0) * Number(spec.price_out ?? 0)) / 1e6
  return { list: round6(list), billed: spec.billed ? round6(list) : 0 }
}
const round6 = (n) => Math.round(n * 1e6) / 1e6

export class ChainError extends Error {
  constructor(message, { runs = [], busy = false } = {}) {
    super(message)
    this.runs = runs
    /* Every model failed for a reason that passes on its own (a quota, an
       outage, a timeout, the clock): the task is retried later, uncounted. */
    this.busy = busy
  }
}

/** Ask a role's chain. `deps` supplies the world: fetch, now, sleep, keyFor,
    budget, record, rest, base URLs and the pacing clock. */
export async function callChain({ chain, request, deps, deadline }) {
  const runs = []
  let last = ''
  let passing = true
  let outOfTime = false
  const active = chain.filter((s) => s.active !== false)
  if (!active.length) throw new ChainError('No models are registered for this job.', { runs })
  for (const spec of active) {
    const base = { provider: spec.provider, model: spec.model, key_secret: spec.key_secret }
    const skip = (reason, passes = false) => {
      runs.push({ ...base, outcome: 'skipped', error: reason, latency_ms: 0 })
      last = `${spec.model}: ${reason}`
      if (!passes) passing = false
    }
    const key = deps.keyFor(spec)
    if (!key.key) { skip(key.reason); continue }
    const budget = await deps.budget(spec)
    if (budget?.resting_until) { skip(`resting until ${String(budget.resting_until).slice(11, 16)}`, true); continue }
    if (!(budget?.left > 0)) { skip(budget?.reason ?? 'no allowance left today', true); continue }

    const paced = `${spec.provider}:${spec.key_secret}:${spec.model}`
    const wait = (deps.lastCall.get(paced) ?? 0) + (spec.gap_ms ?? 4000) - deps.now()
    const left = deadline - deps.now() - Math.max(wait, 0)
    if (left < 8000) { last = `out of time${last ? `; ${last}` : ''}`; outOfTime = true; break }
    if (wait > 0) await deps.sleep(wait)
    deps.lastCall.set(paced, deps.now())

    const limit = Math.min(request.timeoutMs ?? 60_000, left - 2000)
    const { url, init } = buildRequest(spec, request, key.key, deps.base[spec.provider] || DEFAULT_BASE[spec.provider])
    const t0 = deps.now()
    let res
    try {
      res = await deps.fetch(url, { ...init, signal: AbortSignal.timeout(limit) })
    } catch (err) {
      const silent = err?.name === 'TimeoutError' && limit === (request.timeoutMs ?? 60_000)
      if (silent) await deps.rest(spec)
      runs.push({ ...base, outcome: 'timeout', error: err?.name === 'TimeoutError' ? 'no answer in time' : 'network error', latency_ms: deps.now() - t0 })
      last = `${spec.model}: ${err?.name === 'TimeoutError' ? 'timed out' : 'network error'}`
      continue
    }
    const latency = deps.now() - t0
    if (res.status >= 500) {
      await deps.rest(spec)
      runs.push({ ...base, outcome: 'unavailable', error: `HTTP ${res.status}`, latency_ms: latency })
      last = `${spec.model}: HTTP ${res.status}`
      continue
    }
    if (res.status === 429) {
      const scope = quotaScope(429, await res.text().catch(() => ''))
      await deps.record(spec, { rate_limited: scope === 'day', minute_limited: scope === 'minute', usage: { input: 0, output: 0 }, cost: { list: 0, billed: 0 } })
      runs.push({ ...base, outcome: 'quota', error: scope === 'day' ? 'daily allowance reached' : 'too many requests this minute', latency_ms: latency })
      last = `${spec.model}: ${scope === 'day' ? 'daily allowance reached' : 'busy this minute'}`
      continue
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      await deps.record(spec, { usage: { input: 0, output: 0 }, cost: { list: 0, billed: 0 } })
      const why = res.status === 401 || res.status === 403 || /api key not valid/i.test(body) ? 'the key was refused' : res.status === 404 ? 'model not available' : `HTTP ${res.status}`
      runs.push({ ...base, outcome: 'error', error: why, latency_ms: latency })
      last = `${spec.model}: ${why}`
      passing = false
      continue
    }
    const data = await res.json().catch(() => null)
    const { text, usage, finish } = readAnswer(spec.provider, data)
    const cost = costOf(spec, usage)
    await deps.record(spec, { usage, cost })
    const run = { ...base, latency_ms: latency, tokens_in: usage.input, tokens_out: usage.output, cost_usd: cost.billed, list_cost_usd: cost.list }
    let json
    try { json = parseJson(text) } catch {
      runs.push({ ...run, outcome: 'bad_answer', error: finish === 'MAX_TOKENS' || finish === 'length' || finish === 'max_tokens' ? 'answer cut off' : 'not JSON' })
      last = `${spec.model}: answer was not JSON`
      passing = false
      continue
    }
    const checked = request.validate ? request.validate(json) : { ok: true, value: json }
    if (!checked.ok) {
      runs.push({ ...run, outcome: 'bad_answer', error: checked.error })
      last = `${spec.model}: ${checked.error}`
      passing = false
      continue
    }
    runs.push({ ...run, outcome: 'ok' })
    return { value: checked.value, spec, usage, cost, runs }
  }
  throw new ChainError(last ? `No model could do this: ${last}.` : 'No model could do this.', { runs, busy: outOfTime || (passing && runs.length > 0) })
}
