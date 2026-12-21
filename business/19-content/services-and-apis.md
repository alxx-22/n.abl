# Services and APIs for the content engine

Researched on 16 December 2026 (publishing updated on 20 December) from the providers' own pages where they could
be read; a figure marked *unconfirmed* came from a third-party page or from
Google's pages disagreeing with each other. Allowances change: the engine
learns the real ones (a refusal sets the day's ceiling) rather than trusting
these numbers.

## Models

| Service | Function | Free allowance | API | Limitations | Privacy | Alternative |
|---|---|---|---|---|---|---|
| Google Gemini API (AI Studio) | Strategy, research (from the pages a person gives it; Google Search grounding is not used, README D8), writing, checks | Free tier per **project**, per model, reset at midnight Pacific; current figures only in AI Studio (Google's docs no longer publish them) | Yes, `generateContent`, JSON output with a schema | Apps used by people in the UK, EEA or Switzerland must use **paid services only**. Limits are per project; the APIs terms forbid trying to circumvent documented limits | For UK users the paid data terms apply to the free tier too: prompts are not used to improve Google's products | Paid tier on the same key |
| Gemini image models ("Nano Banana") | Backgrounds, illustrations | **None**: Google's pricing page lists image output as not available on the free tier | Yes | About $0.03 to $0.04 an image (*unconfirmed*: sources differ) | As above | xAI, OpenAI; programmatic rendering for anything with text |
| Anthropic Claude API | Long-form writing, critique, strategy | None (a Claude subscription does not include API use) | Yes, Messages API, separate billing | Pay per token: from $0.10 in / $0.50 out per million tokens for the smallest current model (prompts up to 100K) to $4 / $20 for the largest; batch half price; cache reads much cheaper | API data is not used for training by default | Gemini |
| OpenAI API | Writing, image generation | None | Yes | Pay per token; the cheapest current text model is listed at $0.10 in / $0.50 out; image models are priced per image token | API data not used for training by default | Gemini, Claude |
| xAI API (Grok) | Writing, images (from $0.02 an image) | None found | Yes, OpenAI-compatible | Paid; image prices differ between xAI's own pages | Check xAI's terms before use | Gemini, OpenAI |
| Open-weight models (Ollama, llama.cpp) | Classification, cheap rewrites | Free, on our own machine | OpenAI-compatible endpoint | Needs a machine that stays on; the Oracle Arm server can run small models slowly | Nothing leaves our machine | Gemini Flash-Lite |

The engine's adapters: Gemini, Anthropic, OpenAI, xAI, and any
OpenAI-compatible endpoint (Ollama). Only Gemini has a key today.

## Publishing

| Network | Official API | What it allows | Approval needed | Limits |
|---|---|---|---|---|
| LinkedIn, Alex's profile | Posts API with `w_member_social` | Post text, images, video, documents as the member | Self-serve ("Share on LinkedIn") | Post analytics for members (`r_member_postAnalytics`) are offered to approved tools, not to every developer |
| LinkedIn, company page | Community Management API (`w_organization_social`, `r_organization_social`, `rw_organization_admin`) | Post and read as the page | Yes: a new app with no other product, tied to a verified page; development tier first (500 calls a day for the app, 100 per member, no batch reads, for twelve months) | Standard tier is a second application |
| Instagram (professional account) | Instagram API with Instagram Login, content publishing | Images, carousels, reels | Meta app review for other people's accounts; our own account works in development | 50 published posts in a rolling 24 hours (one Meta page says 100); a carousel counts as one; 400 containers a day |
| Facebook page | Pages API | Posts, photos, video | Meta app review for page permissions | |
| Threads | Threads API | Text, images, video, carousels up to 20 items | Meta app review | 250 posts in 24 hours; a carousel counts as one |
| TikTok | Content Posting API | Direct post or upload as a draft | **An audit**: until then every post is private (self only), at most 5 users a day, and the accounts must be private | Daily creator cap set at audit |
| YouTube Shorts | Data API `videos.insert` | Upload | **An audit** for any project created after July 2020: until then uploads are private | 10,000 units a day; an upload costs 100 units (older pages say 1,600) |
| X | X API, pay per use since 2026 | Post | None, but no free tier: credits bought up front (about $0.015 a post, $0.20 with a link, *unconfirmed*) | |
| Buffer | Public GraphQL API (May 2026) | Create, schedule and draft posts on the channels connected in Buffer (LinkedIn profile and page, Instagram, Facebook, Threads, TikTok, YouTube, X…) | None: a personal key from Buffer's settings, on **every plan including Free** | Free plan: 3 channels; media by public URL that must stay reachable until it posts; key reaches every Buffer organisation its owner is in; analytics are for personal use |
| Bluesky | AT Protocol, `com.atproto.repo.createRecord` | Text posts with clickable links, as the account | None: an app password from Bluesky's settings (never the account password) | Per-account rate limits; a post's numbers are public, so the engine reads them without a token |

**As built (phase 4, 20 December; the LinkedIn page 21 December):** direct
posting for Alex's LinkedIn profile, n.abl's LinkedIn page (its own app,
once LinkedIn approves it), the Facebook page, Threads and Bluesky; Buffer
for X (one personal key, so no X API credits); Instagram, TikTok and YouTube, and every carousel or video, by
hand until phases 2 and 3 make the files. Numbers are read back from
Bluesky, Threads, Facebook and Buffer. LinkedIn doesn't give apps like ours
a member's post numbers, so those are typed in on the Tests page.

## Inbox, confirmations, bookings and LinkedIn messages

Researched on 19 and 20 December 2026. Details in
`business/07-crm/inbound-intake.md` and
`business/07-crm/linkedin-messaging-assessment-2026-12.md`.

| Need | Chosen | Cost | Why |
|---|---|---|---|
| Mail to hello@ in the CRM | IONOS forwards a copy to a Cloudflare Email Routing address; the site's Worker hands it to `inbound-intake` | Free | The mailbox stays exactly as it is, and no mailbox password is stored anywhere (reading it over IMAP would need one on a server) |
| The form's confirmation | Resend | Free plan: 3,000 a month, 100 a day | One API call, signed with our own domain (DKIM). Sending through IONOS would need the mailbox password on the server |
| Bookings | Cal.com, by signed webhook | Free plan | The booking lands in the Inbox as a hot lead, checked by signature |
| WhatsApp | A wa.me link in the confirmation that the person opens | Free | A chat they start is their choice. Messages we start would mean the WhatsApp Business Platform (approved templates, charged per message) and, for anything promotional, the person's consent under PECR |
| Sorting what arrives | Fixed rules in `qualify.mjs` | Free | Runs on every message, so it must be instant and free; rules can be read and argued with |
| LinkedIn messages to people | Drafted in the CRM, recorded through the send gate, sent by hand | Free | LinkedIn's User Agreement forbids automating a member's account and scraping. The ICO counts these messages as electronic mail, so each person's own OK comes first |

## Design and video tools

| Tool | Use | Cost and licence |
|---|---|---|
| Programmatic rendering (SVG and the browser's canvas, or Playwright) | Slides, graphics, infographics with exact text | Free; already used by `scripts/build-og.mjs` |
| Canva Connect API | Editable designs from brand templates (autofill) | Needs a Canva Pro, Teams or Enterprise user (Canva's newer pages; older pages say Enterprise only) |
| Adobe Express | Editing by hand | No useful free API for this |
| Remotion | Video from React | Free only for a company of three or fewer people (version 4); version 5 counts founders and contractors |
| Motion Canvas | Animated explainers from code | MIT, free |
| FFmpeg | Cutting, captions, reframing, audio clean-up, exports | Free (LGPL/GPL builds) |
| whisper.cpp / faster-whisper | Transcripts with word timings | Free (MIT), runs on the Oracle Arm server |
| PySceneDetect | Shot boundaries | Free (BSD) |

## Libraries and Claude Code skills

- **Libraries already in the project that the engine reuses:** the Supabase
  client and Edge Functions, outreach's model registry and ledger, Playwright
  (rendering, and the browser tests), and the site's design tokens. Phase 1
  adds no new package.
- **Claude Code skills** help a person working in Claude Code; the engine does
  not run them. The agents run in the `content-engine` function, so nothing in
  the product depends on a skill. Of the skills available to this workspace,
  the brand-voice ones (writing guidelines from documents, checking a draft
  against them) and the design and data-visualisation ones could help when
  editing the brand memory or building phase 2's templates and phase 5's
  dashboards by hand.
- **No third-party skill repository or downloaded instruction was installed or
  run.** The brief asks for them to be treated as untrusted; any one proposed
  later is read in full before it is used.

### Signing in with each network (OAuth), as built (20 December)

The Connect buttons (`supabase/functions/content-connect/`) use each
network's own sign-in, from the official pages listed under Sources.

| Network | Sign-in page | Token | Scopes asked for |
|---|---|---|---|
| LinkedIn | `linkedin.com/oauth/v2/authorization` | 60 days; no refresh token for self-serve apps (refresh tokens are for approved partners) | `openid profile w_member_social` (space-separated); the member id comes from `/v2/userinfo` (`sub`) |
| Instagram (Instagram Login) | `instagram.com/oauth/authorize` | The sign-in's token lasts an hour and is swapped at once for a 60-day one; refreshed once it is a day old | `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights` (comma-separated) |
| Facebook page | `facebook.com/v27.0/dialog/oauth` | Code, then a long-lived user token, then the page's token from `/me/accounts`, which does not expire | `pages_show_list`, `pages_manage_posts`, `pages_read_engagement`; or a Facebook Login for Business configuration (`config_id`) |
| Threads | `threads.com/oauth/authorize` | Swapped for a 60-day token, refreshed with `th_refresh_token` | `threads_basic`, `threads_content_publish`, `threads_manage_insights` |
| TikTok | `tiktok.com/v2/auth/authorize/` (`client_key`) | 24 hours; the refresh token lasts a year and changes on each refresh; errors come back as 200 with an `error` | `user.info.basic`, `video.upload`, `video.publish`, `video.list` |
| YouTube | `accounts.google.com/o/oauth2/v2/auth`, offline, with consent | An hour, refreshed; in Testing a refresh token lasts 7 days (`refresh_token_expires_in`) | `youtube.upload`, `youtube.readonly` |

- **Graph version:** Meta apps can only call Graph versions current when
  the app was made, or later, so the default is `v27.0`
  (`META_GRAPH_VERSION` changes it).
- **Threads host:** Threads moved to `graph.threads.com`.
- **One Meta name differs:** the Pages getting-started page lists a
  permission `pages_manage_read_engagement`. The permissions reference has
  `pages_read_engagement`, which is what the button asks for.
- **No sign-in button:** Bluesky (app passwords) and X (paid API, so
  Buffer).
- **The LinkedIn page's sign-in (21 December):** the person signs in as
  themselves; `GET /rest/organizationAcls?q=roleAssignee&state=APPROVED`
  says which pages they hold a role on. Only `ADMINISTRATOR` and
  `CONTENT_ADMINISTRATOR` post the page's own updates. The Posts API page
  writes the second as `CONTENT_ADMIN`, so both spellings count. The page's
  name comes from `GET /rest/organizations/{id}`, which only a super admin
  may read; without it the page still connects. Tokens last 60 days. The
  refresh-token page offers them to approved Marketing Developer Platform
  partners and says nothing of this product, so the code refreshes only if
  one is handed over. Marketing version `202601` is sunset on 15 January
  2027; the engine asks for the month two months back, which LinkedIn
  still serves.

## Sources

- LinkedIn organisation roles: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/organizations/organization-access-control-by-role
- LinkedIn organisation lookup: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/organizations/organization-lookup-api
- LinkedIn Posts API: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api
- LinkedIn access tiers and each product's permissions: https://learn.microsoft.com/en-us/linkedin/marketing/increasing-access
- LinkedIn Community Management FAQ (a new app for the product): https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview
- LinkedIn refresh tokens: https://learn.microsoft.com/en-us/linkedin/shared/authentication/programmatic-refresh-tokens

- Gemini API terms (effective 23 March 2026): https://ai.google.dev/gemini-api/terms
- Gemini rate limits: https://ai.google.dev/gemini-api/docs/rate-limits
- Gemini pricing: https://ai.google.dev/pricing
- Google APIs Terms of Service: https://developers.google.com/terms
- Claude pricing: https://platform.claude.com/docs/en/about-claude/pricing
- OpenAI pricing: https://developers.openai.com/api/docs/pricing
- xAI pricing: https://docs.x.ai/developers/pricing
- LinkedIn Posts API: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api
- LinkedIn access tiers: https://learn.microsoft.com/en-us/linkedin/marketing/increasing-access
- Instagram content publishing: https://developers.facebook.com/docs/instagram-platform/content-publishing/
- Threads posts: https://developers.facebook.com/docs/threads/posts/
- TikTok direct post: https://developers.tiktok.com/doc/content-posting-api-reference-direct-post
- TikTok content sharing guidelines: https://developers.tiktok.com/doc/content-sharing-guidelines
- YouTube videos.insert: https://developers.google.com/youtube/v3/docs/videos/insert
- YouTube audits: https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits
- X API pricing: https://docs.x.com/x-api/getting-started/pricing
- Buffer API: https://developers.buffer.com/ and https://buffer.com/resources/buffer-api-is-here/
- Bluesky posts: https://docs.bsky.app/docs/advanced-guides/posts
- Facebook page posts: https://developers.facebook.com/docs/pages-api/posts
- LinkedIn sign-in (authorization code flow): https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow
- LinkedIn OpenID Connect sign-in: https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2
- Share on LinkedIn: https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin
- LinkedIn refresh tokens: https://learn.microsoft.com/en-us/linkedin/shared/authentication/programmatic-refresh-tokens
- Instagram business login: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login
- Instagram token refresh: https://developers.facebook.com/docs/instagram-platform/reference/refresh_access_token
- Facebook Login, manual flow: https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow
- Long-lived Facebook tokens: https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived
- Pages API getting started: https://developers.facebook.com/docs/pages-api/getting-started
- Facebook permissions reference: https://developers.facebook.com/docs/permissions
- Threads tokens: https://developers.facebook.com/docs/threads/get-started/get-access-tokens-and-permissions and https://developers.facebook.com/docs/threads/get-started/long-lived-tokens
- TikTok Login Kit for the web: https://developers.tiktok.com/doc/login-kit-web
- TikTok token management: https://developers.tiktok.com/doc/oauth-user-access-token-management
- TikTok Content Posting API: https://developers.tiktok.com/doc/content-posting-api-get-started
- Google OAuth for web servers: https://developers.google.com/identity/protocols/oauth2/web-server
- Google refresh token expiry: https://developers.google.com/identity/protocols/oauth2#expiration
- YouTube sign-in: https://developers.google.com/youtube/v3/guides/auth/server-side-web-apps
- Cloudflare Email Workers: https://developers.cloudflare.com/email-routing/email-workers/
- Resend pricing: https://resend.com/pricing
- WhatsApp Business Platform pricing: https://developers.facebook.com/docs/whatsapp/pricing
- Canva autofill: https://www.canva.dev/docs/connect/api-reference/autofills
- Remotion licence: https://www.remotion.dev/docs/license/faq
