/* The public assistant's pipeline, tested without a network or a key.

   worker/index.ts is bundled to a temporary file and its fetch is pointed at
   scripted responses, so each case says exactly what Gemini and Groq "reply"
   and checks what the Worker does with it: the reader picks sections, the
   writer sees only those, a spent model gives way to the next, an invented
   figure never reaches the visitor, and the key never appears in a URL.

   Usage: npm run test:assistant
*/
import { buildSync } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const root = join(fileURLToPath(import.meta.url), '..', '..')
const out = join(mkdtempSync(join(tmpdir(), 'nabl-assistant-')), 'worker.mjs')
buildSync({ entryPoints: [join(root, 'worker', 'index.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning' })
const { default: worker } = await import(pathToFileURL(out).href)
console.error = () => {}   // the Worker logs upstream failures; the cases below cause them on purpose
let calls = []
let script = []   // queue of fake responses: {match, status, body}
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body)
  const call = { url: String(url), body, aborted: false }
  calls.push(call)
  init.signal?.addEventListener('abort', () => { call.aborted = true })
  const i = script.findIndex((s) => String(url).includes(s.match))
  if (i < 0) return new Response('{"error":"unmatched"}', { status: 500 })
  const s = script.splice(i, 1)[0]
  /* a model that takes the request and never answers. Node does not wait
     on AbortSignal.timeout's timer, so an interval keeps it alive until the
     Worker gives up. */
  if (s.delay) await new Promise((r, reject) => {
    const t = setTimeout(r, s.delay)
    init.signal?.addEventListener('abort', () => { clearTimeout(t); reject(init.signal.reason) })
  })
  if (s.hang) return new Promise((_, reject) => {
    const alive = setInterval(() => {}, 1_000)
    init.signal?.addEventListener('abort', () => { clearInterval(alive); reject(init.signal.reason) })
  })
  return new Response(typeof s.body === 'string' ? s.body : JSON.stringify(s.body), { status: s.status ?? 200 })
}
const gem = (obj) => ({ candidates: [{ content: { parts: [{ text: 'thinking...', thought: true }, { text: JSON.stringify(obj) }] } }] })
const req = (message, history = []) => new Request('https://nabl.agency/api/chat/public', { method: 'POST', headers: { origin: 'https://nabl.agency', 'content-type': 'application/json', 'cf-connecting-ip': String(Math.random()) }, body: JSON.stringify({ message, history }) })
const env = (g, q) => ({ GEMINI_API_KEY: g, GROQ_API_KEY: q ? { get: async () => q } : undefined, ASSETS: { fetch: async () => new Response('asset') } })
const realNow = Date.now
let skew = 0
Date.now = () => realNow() + skew
let pass = 0, fail = 0
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  ' + info}`) }
const ask = async (setup, message, e, history) => {
  calls = []; script = setup
  const t0 = realNow()
  const res = await worker.fetch(req(message, history), e)
  return { out: await res.json(), ms: realNow() - t0, timing: res.headers.get('server-timing') ?? '' }
}
const run = async (name, setup, message, e, expect, history) => {
  skew += 3_600_000
  const { out, ms, timing } = await ask(setup, message, e, history)
  await expect(out, calls, name, { ms, timing })
}

// 1. happy path: reader picks sections, writer answers from only those
await run('reader then writer', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: ['what-we-build', 'who-we-work-with'] }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'The agentic CRM fits: its agents log every call and email to the deal, so your reps stop typing.', intent: 'answer' }) },
], 'Our reps hate updating HubSpot', env('k'), (out, c) => {
  check('reply comes from the writer', /agentic CRM/.test(out.reply), JSON.stringify(out))
  check('two calls: reader, then writer', c.length === 2 && c[0].url.includes('flash-lite') && c[1].url.includes('3.5-flash:'), c.map(x=>x.url).join(' | '))
  const sys = c[1].body.systemInstruction.parts[0].text
  check('writer gets the picked sections', sys.includes('## What we build') && sys.includes('## Who we work with'))
  check('writer gets the core sections', sys.includes('## What n.abl is') && sys.includes('## Getting in touch'))
  check('writer does not get unpicked sections', !sys.includes('## How pricing works') && !sys.includes('## Who builds it'))
  check('writer has thinking on', c[1].body.generationConfig.thinkingConfig?.thinkingLevel === 'low')
  check('reader is small (no thinking, few tokens)', !c[0].body.generationConfig.thinkingConfig && c[0].body.generationConfig.maxOutputTokens <= 200)
  check('reader prompt is much smaller than the writer prompt', JSON.stringify(c[0].body).length < JSON.stringify(c[1].body).length / 2, `${JSON.stringify(c[0].body).length} vs ${JSON.stringify(c[1].body).length}`)
})

// 2. writer model out of allowance: falls to the next Flash
await run('writer cascades on 429', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: ['how-pricing-works'] }) },
  { match: 'gemini-3.5-flash:', status: 429, body: '{"error":"quota"}' },
  { match: 'gemini-3.5-flash-lite', body: gem({ reply: 'Prices are set on the discovery call.', intent: 'book_call', enquiry: 'price' }) },
], 'How much?', env('k'), (out, c) => {
  check('Flash-Lite answers after a 429', /discovery call/.test(out.reply) && c.at(-1).url.includes('3.5-flash-lite'), JSON.stringify(out))
  check('intent passes through', out.intent === 'book_call')
})

// 3. the check: an invented price is caught, rewritten once
await run('invented figure is caught', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: ['how-pricing-works'] }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'It usually costs about £2,500 to set up.', intent: 'answer' }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'There is no price list; prices are set on the discovery call.', intent: 'book_call' }) },
], 'How much does it cost?', env('k'), (out, c) => {
  check('the invented £2,500 never reaches the visitor', !/2,500/.test(out.reply), out.reply)
  check('the writer was told which figure was wrong', c[2] && c[2].body.systemInstruction.parts[0].text.includes('2,500'))
})

// 4. still invented after the retry: safe reply
await run('safe reply after two bad drafts', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'About 6 weeks.', intent: 'answer' }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'Roughly 6 weeks.', intent: 'answer' }) },
], 'How long does a build take?', env('k'), (out) => {
  check('falls back to offering the call', out.intent === 'book_call' && !/6 weeks/.test(out.reply), JSON.stringify(out))
})

// 5. a number the visitor said is fine to repeat
await run('visitor numbers allowed', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: ['who-we-work-with'] }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'A 6-person SaaS team is exactly who we build for.', intent: 'answer' }) },
], 'We are a 6 person SaaS startup', env('k'), (out, c) => {
  check('repeating the visitor\'s own number is not flagged', /6-person/.test(out.reply) && c.length === 2, JSON.stringify(out))
})

// 6. the reader fails: sections picked by words, answer still comes
await run('reader fails', [
  { match: 'gemini-3.5-flash-lite', status: 500, body: '{}' },
  { match: 'gemini-3.1-flash-lite', status: 500, body: '{}' },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'No, we do not do general IT support.', intent: 'answer' }) },
], 'Do you do IT support and helpdesk?', env('k'), (out, c) => {
  const sys = c.at(-1).body.systemInstruction.parts[0].text
  check('answer still comes', /IT support/.test(out.reply))
  check('word match picked "What we do not do"', sys.includes('## What we do not do'))
})

// 7. a model that rejects the thinking setting is retried without it
await run('thinking setting rejected', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.5-flash:', status: 400, body: '{"error":"thinkingLevel not supported"}' },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'Yes.', intent: 'answer' }) },
], 'Hello?', env('k'), (out, c) => {
  check('retried the same model without thinking', out.reply === 'Yes.' && !c.at(-1).body.generationConfig.thinkingConfig, JSON.stringify(out))
})

// 8. every Gemini model down: Groq answers
await run('Gemini down, Groq answers', [
  ...['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash:', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'].map((m) => ({ match: m, status: 429, body: '{}' })),
  { match: 'groq.com', body: { choices: [{ message: { content: JSON.stringify({ reply: 'From Groq.', intent: 'answer' }) } }] } },
], 'Anything', env('k', 'groqkey'), (out) => {
  check('Groq answers when Gemini cannot', out.reply === 'From Groq.', JSON.stringify(out))
})

// 9. no Gemini key at all: Groq only, as today
await run('no Gemini key', [
  { match: 'groq.com', body: { choices: [{ message: { content: JSON.stringify({ reply: 'Groq only.', intent: 'answer' }) } }] } },
], 'Hi', env(undefined, 'groqkey'), (out, c) => {
  check('no Gemini call is made without a key', c.length === 1 && c[0].url.includes('groq'), c.map(x => x.url).join(' | '))
})

// 10. everything down: the sorry line, no error leaked
await run('everything down', [
  ...Array(8).fill(0).map(() => ({ match: 'generativelanguage', status: 503, body: '{"secret":"x"}' })),
  { match: 'groq.com', status: 503, body: '{"secret":"x"}' },
], 'Hi', env('k', 'groqkey'), (out) => {
  check('visitor gets the sorry line, nothing leaked', /can't answer right now/.test(out.reply) && !JSON.stringify(out).includes('secret'), JSON.stringify(out))
})

// 11. the key goes in a header, never the URL
await run('key in header', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'Ok.', intent: 'answer' }) },
], 'Hi', env('SECRETKEY'), (out, c) => {
  check('the API key is never in a URL', c.every((x) => !x.url.includes('SECRETKEY')))
})
// 12. a writer that takes the request and never answers (3.6-3.8 Flash on the
//     free tier did exactly this, and 3.5 Flash sometimes does): the next
//     model starts alongside it after the hedge and answers, and the next
//     visitor does not wait for the stalled one at all
await run('a hanging writer is cut off', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.5-flash:', hang: true },
  { match: 'gemini-3.5-flash-lite', body: gem({ reply: 'From Flash-Lite.', intent: 'answer' }) },
], 'Hello?', env('k'), async (out, c, _, { ms, timing }) => {
  check('the next model answers after the hang', out.reply === 'From Flash-Lite.', JSON.stringify(out))
  check('the stall costs the hedge, not a full timeout (under 5s)', ms < 5_000, `${ms}ms`)
  check('the stalled call was cancelled, not left running', c.length === 3 && c[1].aborted && !c[2].aborted, JSON.stringify(c.map((x) => [x.url.split('/').pop(), x.aborted])))
  check('the stages are timed in a Server-Timing header', /read;dur=\d+/.test(timing) && /write;dur=\d+/.test(timing) && /total;dur=\d+/.test(timing), timing)
  const next = await ask([
    { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
    { match: 'gemini-3.5-flash-lite', body: gem({ reply: 'Straight away.', intent: 'answer' }) },
  ], 'And now?', env('k'))
  check('the rested model is skipped for the next visitor', next.out.reply === 'Straight away.' && !calls.some((x) => x.url.includes('3.5-flash:')), JSON.stringify(next.out))
  check('so the next answer is quick (under 1s)', next.ms < 1_000, `${next.ms}ms`)
})

// 14. a slow first model that still answers first wins: the hedge does not
//     throw away a good answer that was nearly there
await run('a slow answer still wins', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.5-flash:', delay: 4_500, body: gem({ reply: 'From Flash, a little slow.', intent: 'answer' }) },
  { match: 'gemini-3.5-flash-lite', delay: 2_000, body: gem({ reply: 'From Flash-Lite.', intent: 'answer' }) },
], 'Hello?', env('k'), (out, c, _, { ms }) => {
  check('the first model to answer wins', out.reply === 'From Flash, a little slow.', JSON.stringify(out))
  check('the hedge started the second model alongside, then cancelled it', c.length === 3 && c[2].url.includes('3.5-flash-lite') && c[2].aborted, JSON.stringify(c.map((x) => [x.url.split('/').pop(), x.aborted])))
  check('no wait beyond the slow answer (under 5.5s)', ms < 5_500, `${ms}ms`)
})

// 15. house style holds even when the model breaks it: no em dashes reach the visitor
await run('em dashes are taken out', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'Three levels\u2014Essentials, Growth and Partner \u2014 all monthly.', intent: 'answer' }) },
], 'What retainers are there?', env('k'), (out) => {
  check('no em dash in the reply', !out.reply.includes('\u2014') && out.reply === 'Three levels, Essentials, Growth and Partner, all monthly.', out.reply)
})

// 16. talk of "the reference" is caught like an invented figure, and rewritten once
await run('mention of the reference is rewritten', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'We do not state figures that are not written in our reference.', intent: 'answer' }) },
  { match: 'gemini-3.5-flash:', body: gem({ reply: 'No one can promise a revenue figure, and we will not.', intent: 'answer' }) },
], 'Can you guarantee a 30% increase?', env('k'), (out, c) => {
  check('the visitor never hears about "the reference"', !/reference/i.test(out.reply) && /promise/.test(out.reply), out.reply)
  check('the writer was told why', c[2] && c[2].body.systemInstruction.parts[0].text.includes('mentioned the reference'))
})

// 13. every Gemini model hangs: the whole attempt is capped, then Groq answers
await run('the Gemini attempt is capped', [
  ...Array(6).fill(0).map(() => ({ match: 'generativelanguage', hang: true })),
  { match: 'groq.com', body: { choices: [{ message: { content: JSON.stringify({ reply: 'From Groq, in time.', intent: 'answer' }) } }] } },
], 'Anything', env('k', 'groqkey'), (out, c, _, { ms, timing }) => {
  check('Groq answers once Gemini runs out of time', out.reply === 'From Groq, in time.', JSON.stringify(out))
  check('the visitor waits no more than the budget (under 11s)', ms < 11_000, `${ms}ms`)
  check('the fallback is timed too', /fallback;dur=\d+/.test(timing), timing)
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
