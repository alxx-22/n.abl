# LinkedIn messaging assessment — LMA-2026-12 (draft)

```
Reference:    LMA-2026-12
Status:       DRAFT — not yet relied on; needs the owner's sign-off (section 8)
Drafted:      2026-12-20
Covers:       Connection notes and messages written in the CRM and sent by
              hand, by a named member of the team, from their own LinkedIn
              account, to a person who has told us they are happy to hear
              from us there
Does not cover: any software that reads LinkedIn or sends on it (scraping,
              automated invitations or messages, browser add-ons that do
              either), a second account, cold messages to people who have
              not said yes, LinkedIn adverts or posts
Review:       by 2027-03-20, or sooner if the ICO publishes a position on
              professional networking sites, or LinkedIn's terms change
```

> **Once signed it is immutable.** If it changes, write a new version.
>
> **It has not been reviewed by a solicitor.** Nothing here is legal advice.

---

## 1. Why this exists

In December 2026 the owner asked for two things on LinkedIn: a new account to
scrape prospects from, and their personal account connected for "the actual
messaging part".

Neither is built as asked:

- **Scraping, with a new account or any other way.** LinkedIn's User Agreement
  (section 8.2) forbids using bots or other unauthorised automated methods to
  access the service, add or download contacts, or send messages, and LinkedIn's
  help pages say it does not allow third-party software or browser extensions
  that scrape or automate activity. Members must use their real name
  (section 8.1) and must not create a false identity (section 8.2). The content
  brief for this project says not to get round a platform's rules. LinkedIn
  restricts accounts that break these terms, and has taken scrapers to court.
- **Connecting the personal account so software sends from it.** The same
  section forbids automated messaging, so there is nothing that may be
  connected to send for them.

What is built instead is assisted messaging. The CRM drafts, the database
decides, and a person sends by hand. This document is the basis the database's
LinkedIn rules point to.

## 2. The law that applies

**PECR regulation 22 (electronic mail).** The ICO counts a direct message on a
social network as electronic mail. Unsolicited electronic mail marketing to an
individual subscriber needs their consent. The exemption for corporate
subscribers is what lets us email a company's staff at work without consent
(`lia-2026-08-v2.md`).

**Why that exemption does not reach LinkedIn.** The ICO's business-to-business
guidance says that someone on a professional networking site is there in a
personal, albeit professional, capacity, using it to promote themselves and
further their career rather than purely for their employer. So messaging them
there is not B2B marketing. A person's LinkedIn account is their own, whoever
they work for. A marketing message to them there needs their consent.

**This is the cautious reading.** The ICO has published nothing that deals with
LinkedIn by name, and some commentators argue that a message to someone in their
work role on LinkedIn is reached as a business contact. This assessment does not
rely on that argument. Relying on it would need advice and a new version of this
document.

**Solicited messages.** A message someone asked us to send is not unsolicited, so
regulation 22 does not apply to it at all. Recording their yes covers that case
and the consent case alike.

**PECR regulation 23.** Every marketing message must say who it is from and give
a valid way to opt out. On LinkedIn the sender's name is on the message, the text
says it is from n.abl, and the way to stop is a reply. The drafts end with that
line.

**UK GDPR.** A profile is a named person, so "no personal data" is never the
basis for a LinkedIn message. What we keep (section 3) is personal data, covered
by the privacy notice. For messaging, consent is the basis: where PECR requires
consent, the ICO expects consent to be the UK GDPR basis for the same messages.

## 3. What we hold, and where it came from

| What | Where | Where it came from |
|---|---|---|
| Their name and role | `sales_contacts` | Already held for the lead |
| Their profile address (`linkedin.com/in/…`) | `marketing_consent.identifier`, `marketing_sends.recipient` | Copied by a person from LinkedIn, after looking them up by hand |
| When and how they said yes, and who heard it | `marketing_consent` (`given_at`, `evidence`, `recorded_by`) | Written by the person who heard it |
| That a connection note or message was sent, and by whom | `marketing_sends` (subject only; the text is not stored), and one line in the lead's history | Recorded by the CRM when the person presses "Record, copy and open" |
| That they asked us to stop | `marketing_suppression`, and the lead closed on every channel | Recorded with "They asked not to be contacted" |

Nothing is read from LinkedIn by software. The "Find them on LinkedIn" button
opens LinkedIn's own people search in a new tab for a person to look through.

## 4. When someone has said yes

Examples of a yes worth recording:

- they asked us to send details on LinkedIn (on a call, at an event, in an email
  or a form message);
- they replied to an email and said they would rather talk on LinkedIn;
- they messaged us first on LinkedIn and asked about our work.

Not a yes: accepting a connection request; liking or commenting on a post;
following our page; a mutual connection saying they would be interested.

## 5. Controls, and where each is enforced

| Control | Where | Enforced or guidance |
|---|---|---|
| A message goes only to a profile with a recorded yes | `marketing_send_allowed`, linkedin branch | Enforced: the insert into `marketing_sends` is refused |
| A yes names a member's profile, says how it was given, is not dated in the future, and carries the name of the person signed in | `marketing_consent_linkedin_guard` trigger | Enforced |
| Never on "no personal data" | `marketing_send_allowed`, linkedin branch | Enforced |
| A stop suppresses the profile and closes the lead on every channel; only a yes given after it reopens the profile | `apply_opt_out`; the gate compares the two dates | Enforced |
| A profile matches however its address was copied | `linkedin_profile()`, mirrored by `src/lib/linkedin.js`; the compliance harness compares the two | Enforced |
| Each message says who it is from and how to stop | The drafts in `src/lib/linkedin.js` | Guidance: the person can edit the text, and `opt_out_included` records their assertion |
| Nothing is sent or read by software | The CRM only drafts, records, copies and opens a tab. The browser walkthrough checks that the CRM page makes no request to LinkedIn | Enforced in the CRM's code; the person's own conduct is theirs |
| Volume | No monthly ceiling: each message needs a yes from that person. LinkedIn's own limits apply on top | Not needed |

All of the enforced database rules are in
`supabase/migrations/202612201000_linkedin_channel.sql`. They are proved by
`scripts/check-compliance-schema.mjs` (section LINKEDIN), and each was checked by
`scripts/mutate-compliance-checks.mjs` to fail when its rule is removed.

## 6. Connection notes

LinkedIn limits a note to about 200 characters on a free account and 300 on
Premium. (LinkedIn does not publish one figure; most sources agreed on these in
December 2026.) Free accounts may also send only a few personalised notes a
month. The CRM counts characters and warns past 200; it does not block, because
the sender knows which account they have.

## 7. What would invalidate this assessment

- The ICO publishes guidance that treats professional networking sites
  differently. That could loosen this, or tighten it.
- LinkedIn changes its terms on messaging or automation.
- Anyone messages a person without a recorded yes, or uses software to send or
  read on LinkedIn.
- The CRM starts storing message text, or reading anything from LinkedIn.

## 8. Record of reliance

```
Relied on from:   (not yet)
Signed off by:    (owner)
Date:
```
