# Keys and secrets: where each one goes

Names only. A value never goes in the repo or in a chat: paste each one
straight into the place named, under the exact name.

**The three places**

- **Supabase:** alxx-22's Project (`rrkcoqopcqtowbyismcq`), Edge Functions,
  Secrets.
- **Cloudflare:** Workers & Pages, the `n-abl` Worker, Settings, Variables
  and Secrets, Add, type **Secret**.
- **Demo server:** the Oracle server's `/opt/nabl/secrets.env`. Run
  `sudo nano /opt/nabl/secrets.env`, add `NAME=value` on a line of its own,
  then run `sudo nabl deploy`.

## The new Gemini keys: one Google project each

Gemini's free allowance is per Google Cloud project, so each job below gets
its own project and its own allowance. A busy job can't starve another.

| Name | Where | What it runs | Why it gets its own |
|---|---|---|---|
| `GEMINI_CONTENT_API_KEY` | Supabase | The content engine: ideas, research, briefs, drafts, articles, each platform's version, checks | The heaviest user: about six calls a piece, long articles, and it plans and drafts on a schedule. Until it's set, the engine shares outreach's key and leaves outreach a reserve |
| `CRM_AI_API_KEY` | Supabase | The CRM's summaries: the Home brief and each lead's | Already wired. A Gemini key (`AIza…`) works as it is |
| `GEMINI_SITE_API_KEY` | Cloudflare | The website's chat assistant | Anyone can use it, so it must never spend outreach's allowance. Until it's set, the assistant uses `GEMINI_API_KEY` on the Worker if there is one, then Groq |
| `GEMINI_API_KEY_SCOUT` | Demo server | Reading prospects' websites to build their demos | Big inputs: up to 15,000 characters of a page a call |
| `GEMINI_API_KEY_CALLS` | Demo server | Live receptionist calls and voice previews | Live audio uses the most tokens a minute, and a call can't wait for a busy key |

There's an optional sixth: `GEMINI_API_KEY_TEXT` on the demo server, for
call summaries and menu and FAQ drafts. Each demo server key falls back to
the server's `GEMINI_API_KEY`, so add them in any order.

These two stay as they are:

- **`GEMINI_API_KEY`** (Supabase): outreach letters and the model list.
- **`GEMINI_DISCOVERY_API_KEY`** (Supabase): finding leads.

**Making one**

1. Go to aistudio.google.com, then Get API key, then Create API key in a
   new project.
2. Name the project after its job: `nabl-content`, `nabl-crm-ai`,
   `nabl-site`, `nabl-demo-scout`, `nabl-demo-calls`.
3. Paste the key into the place in the table.

## Stacking: what works and what doesn't

- **Several models in one project works.** Each model has its own daily
  allowance. The engine works down a list: the strongest model first, then
  lighter ones as each runs out. The Content tab's Models and cost page
  shows the list.
- **Several projects pooled for one job doesn't.** The allowance is per
  project, and Google's APIs terms say you "will not attempt to circumvent"
  its limits. One developer's project was restricted for "quota
  circumvention" after running several projects as one. A restriction
  would stop outreach too. So each key above serves one job, and no job
  reads two keys. The content engine refuses `GEMINI_DISCOVERY_API_KEY` for
  this reason.

## Google's terms for the keys the public sees

Google's Gemini API terms (effective 23 March 2026) say: "You may use only
Paid Services when making API Clients available to users in the European
Economic Area, Switzerland, or the United Kingdom."

- **Content engine and CRM summaries:** these are for the team, so the free
  tier fits.
- **The rest:** the website assistant and the demo server's keys face
  visitors and prospects in the UK, so the terms want billing on those
  projects. Turning billing on is your call.

`business/19-content/README.md`, section 2, point 3, has the detail.

## Every other secret the go-live needs

All of these go in Supabase, except where it says so.

| Names | For |
|---|---|
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | Connect for your LinkedIn profile |
| `LINKEDIN_PAGE_CLIENT_ID`, `LINKEDIN_PAGE_CLIENT_SECRET` | Connect for n.abl's LinkedIn page: a second, new app with only the Community Management API |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` | Instagram, both brands |
| `META_APP_ID`, `META_APP_SECRET` | The Facebook page |
| `THREADS_APP_ID`, `THREADS_APP_SECRET` | Threads |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | TikTok, both brands |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | YouTube |
| `BUFFER_API_KEY` | X, through Buffer |
| `MAIL_API_KEY` (a Resend key, `re_…`), `MAIL_FROM`, `MAIL_REPLY_TO` | The form's confirmation email |
| `INTAKE_SECRET` | Mail to hello@ handed on by the Worker. The same value goes on the Cloudflare Worker too |
| `BOOKING_SECRET`, `BOOKING_URL` | Cal.com bookings, and the booking link in the confirmation |
| `WHATSAPP_NUMBER` | The click-to-chat link in the confirmation (digits only, such as 447700900123) |

These are optional: `META_GRAPH_VERSION`, `META_LOGIN_CONFIG_ID`,
`CRM_AI_PROVIDER` and `CRM_AI_MODEL`.

`business/19-content/CONNECT-APPS-PROMPT.md` makes the network apps with you
in Claude in Chrome. The register address for every app is:

    https://rrkcoqopcqtowbyismcq.supabase.co/functions/v1/content-connect/callback

## Sources

- Gemini API terms: https://ai.google.dev/gemini-api/terms
- A project restricted for quota circumvention: https://discuss.ai.google.dev/t/gemini-api-project-restricted-for-quota-circumvention-appeal-pending/175958
- Several projects and fallback keys in one app: https://discuss.ai.google.dev/t/subject-question-about-multiple-projects-and-fallback-keys-in-a-gemini-powered-app/203894
- Several accounts' free keys for one project: https://discuss.ai.google.dev/t/is-it-allowed-to-use-friends-free-tier-api-keys-for-a-shared-project/190686
- Multi-account free-tier failover: https://discuss.ai.google.dev/t/clarification-on-tos-section-2d-multi-account-free-tier-api-key-failover-vs-byok/205827
