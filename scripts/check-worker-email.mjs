#!/usr/bin/env node
/* ============================================================
   The Worker's email handler (worker/email.mjs), in Node.

   Real messages, written out as they arrive, are parsed by the same
   postal-mime the Worker bundles and handed to a stand-in for the
   inbound-intake function. Checks what is sent on, that Web3Forms'
   copy names the person rather than Web3Forms, and that nothing ever
   throws: a throw would make Cloudflare reject the message, and the
   rejection would bounce back through IONOS to whoever wrote in.

   Usage: node scripts/check-worker-email.mjs
   ============================================================ */

import { handleEmail, intakePayload, textFromHtml } from '../worker/email.mjs'

let pass = 0, fail = 0
const ok = (n) => { pass++; console.log(`  ✓ ${n}`) }
const bad = (n, d = '') => { fail++; console.log(`  ✗ ${n}${d ? ` — ${d}` : ''}`) }
const expect = (n, cond, d) => (cond ? ok(n) : bad(n, d))

const stream = (s) => new Response(s).body
const ENV = { INTAKE_URL: 'https://fn.test/functions/v1/inbound-intake/email', INTAKE_SECRET: 'intake-secret-for-tests-0123456789' }
function intake(status = 200) {
  const seen = []
  return { seen, fetch: async (url, init) => { seen.push({ url, init, body: JSON.parse(init.body) }); return new Response('{"ok":true}', { status }) } }
}
const crlf = (s) => s.replace(/\r?\n/g, '\r\n')

const PLAIN = crlf(`From: "Jo Harlow" <Jo@HarlowPlumbing.co.uk>
To: hello@in.nabl.agency
Subject: Quotes and invoices
Message-ID: <CAF123@mail.harlowplumbing.co.uk>
Date: Thu, 18 Dec 2026 10:01:00 +0000
Content-Type: text/plain; charset=utf-8

We re-key every quote into Xero. Could we book a call?
`)

const HTML_ONLY = crlf(`From: Priya <priya@greenleafdental.co.uk>
To: hello@in.nabl.agency
Subject: Reports
Message-ID: <h1@greenleaf>
Content-Type: text/html; charset=utf-8

<html><head><style>p{color:red}</style></head><body><p>Our reports take <b>a day</b>.</p><p>Can you help?</p><script>alert(1)</script></body></html>
`)

const WEB3FORMS = crlf(`From: Web3Forms <notify@web3forms.com>
Reply-To: "Jo Harlow" <jo@harlowplumbing.co.uk>
To: hello@nabl.agency
Subject: New Submission from nabl.agency
Message-ID: <w3f-1@web3forms.com>
Content-Type: text/plain; charset=utf-8

Name: Jo Harlow
Email: jo@harlowplumbing.co.uk
`)

const AUTO = crlf(`From: owner@bakery.co.uk
To: hello@in.nabl.agency
Subject: Re: Spreadsheets
Message-ID: <ooo1@bakery>
In-Reply-To: <ours-1@nabl.agency>
References: <ours-1@nabl.agency>
Auto-Submitted: auto-replied
Precedence: auto_reply
Content-Type: text/plain

Away until Monday.
`)

const MULTI = crlf(`From: Sam <sam@acme.co.uk>
To: hello@in.nabl.agency
Subject: Spreadsheet attached
Message-ID: <m1@acme>
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="b1"

--b1
Content-Type: text/plain; charset=utf-8

See attached.
--b1
Content-Type: application/vnd.ms-excel; name="jobs.xls"
Content-Disposition: attachment; filename="jobs.xls"
Content-Transfer-Encoding: base64

AAECAwQ=
--b1--
`)

console.log('\nWhat is handed on')
{
  const t = intake()
  const r = await handleEmail({ from: 'jo@harlowplumbing.co.uk', to: 'hello@in.nabl.agency', raw: stream(PLAIN) }, ENV, { fetch: t.fetch })
  const p = t.seen[0]?.body
  expect('a plain message is posted to the intake address with the secret', r.forwarded && t.seen[0].url === ENV.INTAKE_URL
    && t.seen[0].init.headers['x-intake-secret'] === ENV.INTAKE_SECRET)
  expect('with its id, sender (lower case), name, subject and words', p.message_id === '<CAF123@mail.harlowplumbing.co.uk>' && p.from_email === 'jo@harlowplumbing.co.uk'
    && p.from_name === 'Jo Harlow' && p.subject === 'Quotes and invoices' && /re-key every quote/.test(p.text))
  expect('and its date', typeof p.date === 'string' && p.date.startsWith('2026-12-18T10:01'))
  expect('and nothing it does not need: no raw headers, no addresses but the two', !('raw' in p) && !JSON.stringify(p).includes('Content-Type'))
}
{
  const t = intake()
  await handleEmail({ from: 'priya@greenleafdental.co.uk', to: 'hello@in.nabl.agency', raw: stream(HTML_ONLY) }, ENV, { fetch: t.fetch })
  const text = t.seen[0]?.body.text ?? ''
  expect('an HTML-only message arrives as its words, without the script or the styles', /Our reports take a day/.test(text) && /Can you help\?/.test(text)
    && !/alert|color:red|<b>/.test(text), JSON.stringify(text))
}
{
  const t = intake()
  await handleEmail({ from: 'bounce@web3forms.com', to: 'hello@nabl.agency', raw: stream(WEB3FORMS) }, ENV, { fetch: t.fetch })
  const p = t.seen[0]?.body
  expect('Web3Forms\' copy names the person who filled the form in, and is marked as a copy', p.from_email === 'jo@harlowplumbing.co.uk' && p.sent_by === 'web3forms')
}
{
  const t = intake()
  await handleEmail({ from: 'owner@bakery.co.uk', to: 'hello@in.nabl.agency', raw: stream(AUTO) }, ENV, { fetch: t.fetch })
  const h = t.seen[0]?.body.headers ?? {}
  expect('the headers that mark an auto-reply or a reply go with it', h.auto_submitted === 'auto-replied' && h.precedence === 'auto_reply' && h.in_reply_to === '<ours-1@nabl.agency>')
}
{
  const t = intake()
  await handleEmail({ from: 'sam@acme.co.uk', to: 'hello@in.nabl.agency', raw: stream(MULTI) }, ENV, { fetch: t.fetch })
  const p = t.seen[0]?.body
  expect('attachments are counted, never sent on', p.attachments === 1 && !JSON.stringify(p).includes('AAECAwQ'))
}

console.log('\nIt never throws')
{
  const r = await handleEmail({ from: 'a@b.co', to: 'x', raw: stream(PLAIN) }, { INTAKE_URL: ENV.INTAKE_URL }, { fetch: intake().fetch })
  expect('without the secret it drops the copy quietly', r.forwarded === false && r.reason === 'not set up')
  const down = await handleEmail({ from: 'a@b.co', to: 'x', raw: stream(PLAIN) }, ENV, { fetch: intake(500).fetch })
  expect('when the intake fails it logs and returns', down.forwarded === false && /500/.test(down.reason))
  const gone = await handleEmail({ from: 'a@b.co', to: 'x', raw: stream(PLAIN) }, ENV, { fetch: async () => { throw new Error('network') } })
  expect('when the network fails too', gone.forwarded === false)
  const junk = await handleEmail({ from: 'a@b.co', to: 'x', raw: stream('\u0000\u0001 not an email at all') }, ENV, { fetch: intake().fetch })
  expect('and on something that is not an email', typeof junk.forwarded === 'boolean')
  const store = await handleEmail({ from: 'a@b.co', to: 'x', raw: stream(PLAIN) }, { ...ENV, INTAKE_SECRET: { get: async () => ENV.INTAKE_SECRET } }, { fetch: intake().fetch })
  expect('a Secrets Store binding works as well as a plain secret', store.forwarded === true)
}

console.log('\nSmall parts')
expect('HTML entities and breaks become text', textFromHtml('a&amp;b<br>c&nbsp;d') === 'a&b\nc d')
expect('a message with no From still yields a payload', intakePayload({ headers: [], attachments: [] }, { from: 'env@x.co' }).from_email === 'env@x.co')

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
