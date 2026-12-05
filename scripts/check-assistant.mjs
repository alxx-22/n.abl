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
  calls.push({ url: String(url), body })
  const i = script.findIndex((s) => String(url).includes(s.match))
  if (i < 0) return new Response('{"error":"unmatched"}', { status: 500 })
  const s = script.splice(i, 1)[0]
  return new Response(typeof s.body === 'string' ? s.body : JSON.stringify(s.body), { status: s.status ?? 200 })
}
const gem = (obj) => ({ candidates: [{ content: { parts: [{ text: 'thinking...', thought: true }, { text: JSON.stringify(obj) }] } }] })
const req = (message, history = []) => new Request('https://nabl.agency/api/chat/public', { method: 'POST', headers: { origin: 'https://nabl.agency', 'content-type': 'application/json', 'cf-connecting-ip': String(Math.random()) }, body: JSON.stringify({ message, history }) })
const env = (g, q) => ({ GEMINI_API_KEY: g, GROQ_API_KEY: q ? { get: async () => q } : undefined, ASSETS: { fetch: async () => new Response('asset') } })
let pass = 0, fail = 0
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  ' + info}`) }
const run = async (name, setup, message, e, expect, history) => {
  calls = []; script = setup
  const res = await worker.fetch(req(message, history), e)
  const out = await res.json()
  await expect(out, calls, name)
}

// 1. happy path: reader picks sections, writer answers from only those
await run('reader then writer', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: ['what-we-build', 'who-we-work-with'] }) },
  { match: 'gemini-3.8-flash', body: gem({ reply: 'The agentic CRM fits: its agents log every call and email to the deal, so your reps stop typing.', intent: 'answer' }) },
], 'Our reps hate updating HubSpot', env('k'), (out, c) => {
  check('reply comes from the writer', /agentic CRM/.test(out.reply), JSON.stringify(out))
  check('two calls: reader, then writer', c.length === 2 && c[0].url.includes('flash-lite') && c[1].url.includes('3.8-flash'), c.map(x=>x.url).join(' | '))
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
  { match: 'gemini-3.8-flash', status: 429, body: '{"error":"quota"}' },
  { match: 'gemini-3.7-flash', body: gem({ reply: 'Prices are set on the discovery call.', intent: 'book_call', enquiry: 'price' }) },
], 'How much?', env('k'), (out, c) => {
  check('next Flash answers after a 429', /discovery call/.test(out.reply) && c.some(x => x.url.includes('3.7-flash')), JSON.stringify(out))
  check('intent passes through', out.intent === 'book_call')
})

// 3. the check: an invented price is caught, rewritten once
await run('invented figure is caught', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: ['how-pricing-works'] }) },
  { match: 'gemini-3.8-flash', body: gem({ reply: 'It usually costs about £2,500 to set up.', intent: 'answer' }) },
  { match: 'gemini-3.8-flash', body: gem({ reply: 'There is no price list; prices are set on the discovery call.', intent: 'book_call' }) },
], 'How much does it cost?', env('k'), (out, c) => {
  check('the invented £2,500 never reaches the visitor', !/2,500/.test(out.reply), out.reply)
  check('the writer was told which figure was wrong', c[2] && c[2].body.systemInstruction.parts[0].text.includes('2,500'))
})

// 4. still invented after the retry: safe reply
await run('safe reply after two bad drafts', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.8-flash', body: gem({ reply: 'About 6 weeks.', intent: 'answer' }) },
  { match: 'gemini-3.8-flash', body: gem({ reply: 'Roughly 6 weeks.', intent: 'answer' }) },
], 'How long does a build take?', env('k'), (out) => {
  check('falls back to offering the call', out.intent === 'book_call' && !/6 weeks/.test(out.reply), JSON.stringify(out))
})

// 5. a number the visitor said is fine to repeat
await run('visitor numbers allowed', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: ['who-we-work-with'] }) },
  { match: 'gemini-3.8-flash', body: gem({ reply: 'A 6-person SaaS team is exactly who we build for.', intent: 'answer' }) },
], 'We are a 6 person SaaS startup', env('k'), (out, c) => {
  check('repeating the visitor\'s own number is not flagged', /6-person/.test(out.reply) && c.length === 2, JSON.stringify(out))
})

// 6. the reader fails: sections picked by words, answer still comes
await run('reader fails', [
  { match: 'gemini-3.5-flash-lite', status: 500, body: '{}' },
  { match: 'gemini-3.1-flash-lite', status: 500, body: '{}' },
  { match: 'gemini-3.8-flash', body: gem({ reply: 'No, we do not do general IT support.', intent: 'answer' }) },
], 'Do you do IT support and helpdesk?', env('k'), (out, c) => {
  const sys = c.at(-1).body.systemInstruction.parts[0].text
  check('answer still comes', /IT support/.test(out.reply))
  check('word match picked "What we do not do"', sys.includes('## What we do not do'))
})

// 7. a model that rejects the thinking setting is retried without it
await run('thinking setting rejected', [
  { match: 'gemini-3.5-flash-lite', body: gem({ sections: [] }) },
  { match: 'gemini-3.8-flash', status: 400, body: '{"error":"thinkingLevel not supported"}' },
  { match: 'gemini-3.8-flash', body: gem({ reply: 'Yes.', intent: 'answer' }) },
], 'Hello?', env('k'), (out, c) => {
  check('retried the same model without thinking', out.reply === 'Yes.' && !c.at(-1).body.generationConfig.thinkingConfig, JSON.stringify(out))
})

// 8. every Gemini model down: Groq answers
await run('Gemini down, Groq answers', [
  ...['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'].map((m) => ({ match: m, status: 429, body: '{}' })),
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
  { match: 'gemini-3.8-flash', body: gem({ reply: 'Ok.', intent: 'answer' }) },
], 'Hi', env('SECRETKEY'), (out, c) => {
  check('the API key is never in a URL', c.every((x) => !x.url.includes('SECRETKEY')))
})
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
