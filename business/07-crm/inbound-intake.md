# Inbound: the site form, hello@ and bookings in the CRM

```
Status:       built and tested; NOT live
Owner:        Alex
Evidence:     supabase/migrations/202612191200_inbound_intake.sql,
              supabase/functions/inbound-intake/, worker/email.mjs,
              src/components/crm/Inbox.jsx. Tests: npm run test:inbound
              (the sorting rules, the function, the Worker's mail handler,
              the inbox view) and the schema checks in a real Postgres
Needs first:  202612152000_team_only.sql (the inbound tables use is_team())
Last revised: 2026-12-20
```

Everything that arrives for the team lands in one place, the CRM's
**Inbox**, already sorted, so nobody spends time on job seekers, sales
pitches and spam. Nothing in it sends marketing.

## The three ways in

| Way in | How it reaches the CRM | What checks it |
|---|---|---|
| The enquiry form on nabl.agency | The form posts to `inbound-intake/form` **and** to Web3Forms, as before. Either one arriving is a success, so nothing is lost while the function is off. | The request must come from the site's own address |
| Mail to hello@nabl.agency | IONOS keeps the mailbox exactly as it is and forwards a copy to an address on a subdomain whose mail Cloudflare receives (Email Routing). Email Routing hands it to the site's Worker (`worker/email.mjs`), which cuts it down to what the inbox needs and posts it to `inbound-intake/email`. | `INTAKE_SECRET`, shared by the Worker and the function. No mailbox password is stored anywhere |
| A Cal.com booking | A webhook to `inbound-intake/booking` | `BOOKING_SECRET`, checked against Cal.com's `x-cal-signature-256` signature |

The Worker never rejects or bounces a message. The original is always safe
in the IONOS mailbox; if handing on the copy fails, the copy is dropped and
the failure logged, so a fault on our side can never bounce mail back to
whoever wrote in.

## Sorting (the auto-qualification)

Each message gets a **kind**, a **tier** and the **reasons in words**
(`supabase/functions/inbound-intake/qualify.mjs`). It uses fixed rules, not a
model: it runs on every message, so it has to be free and instant, and rules
can be read and argued with.

| Tier | Means |
|---|---|
| Hot | A real enquiry that fits what n.abl sells and has a reason to move now |
| Warm | A real enquiry, worth a reply today |
| Cold | Real, but thin: little fit or little to go on |
| Not a lead | Job seekers, sales pitches, auto-replies, bounces, "please stop" |
| Spam | Spam |

Then, in the database (`inbound_ingest`):

- **Matching:** a message is matched to a lead by the contact's email, or by
  the website's domain when the sender uses a company address (free mail
  such as Gmail never matches by domain).
- **New leads:** a real enquiry or booking from someone the CRM doesn't know
  becomes a lead, with the reasons as its first note. Its compliance state
  is the safe default, so nothing marketing can go to it until a person
  decides.
- **"Please stop"** is honoured at once, below the interface: the address
  goes on the suppression list whoever reads the message later.
- **What it never does:** move an existing lead's stage or write its
  activity history. The CRM saves a lead's whole row from what a tab holds,
  so a change made here would be undone by the next save in a tab opened
  earlier. The Inbox offers the move as one click instead.
- **Tidying:** spam is deleted after 30 days, and messages that weren't
  leads after 180 days once someone has dealt with them (a nightly job).
  Enquiries stay with their lead.

## The confirmation (email, with WhatsApp as the person's choice)

A form entry gets **one plain email** saying the message arrived and who
will answer, with two ways to move faster: a link to book a time
(`BOOKING_URL`) and a WhatsApp link (`WHATSAPP_NUMBER`) that opens a chat
the person starts themselves.

- At most one a day to an address, and never to an address that bounced or
  complained.
- No marketing, no tracking pixel, no promise of how soon the reply comes.
- Sent through Resend (free plan: 3,000 a month, 100 a day). Off until
  `MAIL_API_KEY` is set, and the Inbox says so. Another provider is one
  function in `confirm.mjs`.

**Why WhatsApp is only a link:** sending WhatsApp messages ourselves means
the WhatsApp Business Platform, where a message the business starts must be
an approved template and is charged for. A promotional message we start
there also counts as electronic mail under PECR, which needs the person's
consent. A chat the person opens is free and plainly their choice, so that
is the only WhatsApp in it.

## The Inbox in the CRM

- **Needs you** first: hot and warm enquiries nobody has dealt with.
- Each message shows its tier and reasons, the lead it matched (or **Make it
  a lead**), a one-click stage move, and a reply drafted to copy into your
  own mail. Nothing in the Inbox sends.
- Reports counts what came in by way and tier, and which enquiries came from
  our own posts (through the `/go/` links, see the content README).

## Going live (each step needs Alex)

1. Apply `202612152000_team_only.sql`, then `202612191200_inbound_intake.sql`,
   to alxx-22's Project (`rrkcoqopcqtowbyismcq`).
2. Deploy the `inbound-intake` function with JWT verification off: the
   Worker and Cal.com have no Supabase session, so each route checks its own
   secret.
3. Function secrets: `INTAKE_SECRET` (make up 32+ random characters),
   `BOOKING_SECRET` (the one you set in Cal.com), and for confirmations
   `MAIL_API_KEY`, `MAIL_FROM`, `BOOKING_URL`, `WHATSAPP_NUMBER`.
4. The Worker: `wrangler secret put INTAKE_SECRET` with the same value (or
   add it in Cloudflare's dashboard). The Worker's code deploys when the
   branch is merged into `main`.
5. Cloudflare: turn on Email Routing for a subdomain (for example
   `in.nabl.agency`) and send one address on it to the Worker. IONOS: forward
   a copy of hello@ to that address, keeping the original.
6. Resend: add the sending domain and its DKIM records, so confirmations
   aren't marked as spam.
7. Cal.com: add a webhook for booking created, pointing at
   `.../functions/v1/inbound-intake/booking`, with the same secret.
8. Try it: send the form, send a mail to hello@, book a time. All three
   should be in the Inbox within a minute, sorted.
