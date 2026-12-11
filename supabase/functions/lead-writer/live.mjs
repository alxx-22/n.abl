/* ============================================================
   Gemini Live, for text.

   The Live models (gemini-4-live and the 3.8 Live pair before it) have
   no requests-per-day cap on the free tier, only tokens per minute, so
   a writer that can use them is not stopped at a dozen emails a day.
   They are reached only over a WebSocket (BidiGenerateContent), not the
   generateContent endpoint the other models use, and they take no
   responseMimeType: the prompt asks for JSON and the caller parses it.

   One question per socket: setup, wait for setupComplete, send one user
   turn, gather the answer's text parts (or, for a model that only
   speaks, the transcript of what it said) until turnComplete, close.

   Pure apart from the WebSocket class, which the caller passes in, so
   the exchange can be tested with a fake socket.
   ============================================================ */

export const LIVE_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent'

export const isLiveModel = (model) => /(?:^|-)live(?:-|$)/.test(String(model ?? ''))

export function liveSetup({ model, system, temperature = null, thinking = null, modality = 'TEXT' }) {
  return {
    setup: {
      model: String(model).startsWith('models/') ? model : `models/${model}`,
      generationConfig: {
        responseModalities: [modality],
        ...(temperature != null ? { temperature } : {}),
        ...(thinking ? { thinkingConfig: { thinkingLevel: String(thinking).toUpperCase() } } : {}),
      },
      systemInstruction: { parts: [{ text: String(system ?? '') }] },
      ...(modality === 'AUDIO' ? { outputAudioTranscription: {} } : {}),
    },
  }
}

export const liveTurn = (user) => ({ clientContent: { turns: [{ role: 'user', parts: [{ text: String(user ?? '') }] }], turnComplete: true } })

/** One server message in, what it adds to the answer out. */
export function readLive(msg) {
  const sc = msg?.serverContent ?? null
  const parts = sc?.modelTurn?.parts ?? []
  return {
    setupComplete: msg?.setupComplete != null,
    text: parts.filter((p) => p?.thought !== true && typeof p?.text === 'string').map((p) => p.text).join(''),
    spoken: typeof sc?.outputTranscription?.text === 'string' ? sc.outputTranscription.text : '',
    done: sc?.turnComplete === true,
    /* With thinking on, the newer Live models can end a turn on a spoken
       preamble ("Let me think through the angle") and keep going; the
       interaction is over only when its status reads idle. */
    status: sc?.interactionStatus ?? null,
    goAway: msg?.goAway != null,
    usage: msg?.usageMetadata ?? null,
  }
}

const decode = async (data) => {
  if (typeof data === 'string') return data
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data)
  if (typeof data?.text === 'function') return await data.text()
  if (ArrayBuffer.isView(data)) return new TextDecoder().decode(data)
  return String(data)
}

export class LiveError extends Error {
  constructor(message, { code = null, reason = '', timedOut = false, trace = [], partial = '' } = {}) {
    super(message); this.code = code; this.reason = reason; this.timedOut = timedOut; this.trace = trace; this.partial = partial
  }
}

/** Ask one question over Live. Resolves { text, spoken, usage, ms }. */
export function liveAsk({ WebSocketImpl, key, model, system, user, temperature = null, thinking = null, modality = 'TEXT', timeoutMs = 60_000, graceMs = 2500, url = LIVE_URL, answered = null }) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    let text = ''
    let spoken = ''
    let usage = null
    let settled = false
    let over = false
    let grace = null
    const trace = []
    const ws = new WebSocketImpl(`${url}?key=${encodeURIComponent(key)}`)
    try { ws.binaryType = 'arraybuffer' } catch { /* a socket without it sends strings */ }
    const finish = (err) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      clearTimeout(grace)
      try { ws.close(1000) } catch { /* already closed */ }
      if (err) reject(err)
      else resolve({ text, spoken, usage, ms: Date.now() - started, trace })
    }
    const timer = setTimeout(() => finish(new LiveError(`${model}: timed out`, { timedOut: true, trace, partial: spoken || text })), timeoutMs)
    ws.onopen = () => ws.send(JSON.stringify(liveSetup({ model, system, temperature, thinking, modality })))
    ws.onmessage = async (ev) => {
      let msg
      try { msg = JSON.parse(await decode(ev.data)) } catch { return }
      const r = readLive(msg)
      if (trace.length < 60) trace.push(Object.keys(msg?.serverContent ?? msg ?? {}).join('+') + (r.status ? `=${JSON.stringify(r.status)}` : ''))
      if (r.setupComplete) { ws.send(JSON.stringify(liveTurn(user))); return }
      text += r.text
      spoken += r.spoken
      if (r.usage) usage = r.usage
      /* A model that speaks sends the transcript of its words after it
         says the turn is complete, so the socket stays open until the
         transcript has been quiet for a moment. */
      if (r.done && (r.status == null || /idle/i.test(JSON.stringify(r.status)))) over = true
      /* The answer the caller wants is already whole: no need to wait for
         the model's sign-off, or for the filler it may say after. */
      if (typeof answered === 'function' && (r.text || r.spoken || r.done) && answered(spoken || text)) { finish(null); return }
      if (over) {
        if (modality !== 'AUDIO') { finish(null); return }
        clearTimeout(grace)
        grace = setTimeout(() => finish(null), graceMs)
      }
    }
    ws.onerror = () => { /* the close that follows carries the reason */ }
    ws.onclose = (ev) => {
      if (settled) return
      const reason = String(ev?.reason ?? '').slice(0, 200)
      finish(new LiveError(`${model}: closed ${ev?.code ?? ''} ${reason}`.trim(), { code: ev?.code ?? null, reason, trace, partial: spoken || text }))
    }
  })
}

/** The JSON in a spoken answer. With thinking on, a Live model may say a
    line or two of filler first ("Let me organise those details.") and
    wraps the JSON in a fence about half the time, so the answer is
    tried as a fenced block, then from the first brace to the last, then
    whole. Anything that still will not parse is not an answer: a
    transcript can mishear a bracket, and the caller moves on. */
/** A transcript can carry a real line break where the JSON had "\n":
    escape control characters inside string literals, leave the rest. */
export function escapeInStrings(s) {
  let out = ''
  let inStr = false
  let esc = false
  for (const ch of String(s)) {
    if (inStr) {
      if (esc) { out += ch; esc = false; continue }
      if (ch === '\\') { out += ch; esc = true; continue }
      if (ch === '"') { inStr = false; out += ch; continue }
      if (ch === '\n') { out += '\\n'; continue }
      if (ch === '\r') { continue }
      if (ch === '\t') { out += '\\t'; continue }
      out += ch
    } else {
      if (ch === '"') inStr = true
      out += ch
    }
  }
  return out
}

/** The transcript sometimes drops the closing brace, or hears it as a
    bracket. Close the object only when every string in it is closed (a
    cut-off sentence is never patched into an answer): drop stray ")"
    and trailing commas, then close what is still open. Null when it
    cannot be closed honestly. */
export function closeJson(s) {
  const text = String(s ?? '')
  const a = text.indexOf('{')
  if (a < 0) return null
  const stack = []
  let inStr = false
  let esc = false
  let out = ''
  for (const ch of text.slice(a)) {
    if (inStr) {
      out += ch
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === '"') inStr = false
      continue
    }
    if (ch === '"') { inStr = true; out += ch; continue }
    if (ch === '{' || ch === '[') { stack.push(ch === '{' ? '}' : ']'); out += ch; continue }
    if (ch === '}' || ch === ']') {
      if (stack.at(-1) !== ch) return null
      stack.pop()
      out += ch
      if (!stack.length) return null // already whole: nothing to close
      continue
    }
    if (ch === ')') continue
    out += ch
  }
  if (inStr || !stack.length) return null
  return out.replace(/[\s,]+$/, '') + stack.reverse().join('')
}

export function jsonFromSpeech(raw, { close = false } = {}) {
  const s = String(raw ?? '')
  const tries = []
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced) tries.push(fenced[1])
  const a = s.indexOf('{')
  const b = s.lastIndexOf('}')
  if (a >= 0 && b > a) tries.push(s.slice(a, b + 1))
  tries.push(s)
  if (close) { const c = closeJson(s); if (c) tries.push(c) }
  for (const t of tries) {
    for (const form of [String(t).trim(), escapeInStrings(String(t).trim())]) {
      try {
        const v = JSON.parse(form)
        if (v && typeof v === 'object') return v
      } catch { /* next try */ }
    }
  }
  throw new SyntaxError('no JSON in the answer')
}

/** Why a Live exchange failed, in the terms the caller acts on:
    - thinking: the model refused the thinking setting (ask again without)
    - quota:    tokens per minute used up (rest briefly, next model)
    - timeout:  no finished answer in time (rest briefly, next model)
    - gone:     the model is not served to this key (skip it)
    - key:      the key itself was refused (stop: nothing will work)
    - other:    anything else (next model) */
export function liveTrouble(err) {
  /* Read the server's code and reason, never the model's name: one of
     them is called "...-extended-thinking". */
  const msg = err?.reason != null || err?.code != null
    ? `${err?.code ?? ''} ${err?.reason ?? ''}`
    : String(err?.message ?? err ?? '').replace(/^[\w.-]+:\s*/, '')
  if (err?.timedOut) return 'timeout'
  if (/api key not valid|api_key_invalid|permission[_ ]denied|unauthenticated/i.test(msg)) return 'key'
  if (/quota|exhaust|rate.?limit|too many requests|\b429\b/i.test(msg)) return 'quota'
  if (/thinking/i.test(msg)) return 'thinking'
  if (/not found|is not supported for|unsupported model|no such model|\b404\b/i.test(msg)) return 'gone'
  return 'other'
}
