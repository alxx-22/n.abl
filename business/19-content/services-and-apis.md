# Services and APIs for the content engine

Researched on 16 December 2026 from the providers' own pages where they could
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
| LinkedIn, company page | Community Management API | Post and read as the page | Yes: a separate app with only this product, a verified organisation and page; development tier first (500 calls a day for the app) | Standard tier is a second application |
| Instagram (professional account) | Instagram API with Instagram Login, content publishing | Images, carousels, reels | Meta app review for other people's accounts; our own account works in development | 50 published posts in a rolling 24 hours (one Meta page says 100); a carousel counts as one; 400 containers a day |
| Songs on Instagram and TikTok | Instagram Audio API; TikTok's popular tracks | Read trending songs and attach one when posting | A Facebook page and Meta app; a TikTok app approved for `discovery.cml.read` | Details and catches in [`song-picker-and-film-maker.md`](song-picker-and-film-maker.md) |
| Facebook page | Pages API | Posts, photos, video | Meta app review for page permissions | |
| Threads | Threads API | Text, images, video, carousels up to 20 items | Meta app review | 250 posts in 24 hours; a carousel counts as one |
| TikTok | Content Posting API | Direct post or upload as a draft | **An audit**: until then every post is private (self only), at most 5 users a day, and the accounts must be private | Daily creator cap set at audit |
| YouTube Shorts | Data API `videos.insert` | Upload | **An audit** for any project created after July 2020: until then uploads are private | 10,000 units a day; an upload costs 100 units (older pages say 1,600) |
| X | X API, pay per use since 2026 | Post | None, but no free tier: credits bought up front (about $0.015 a post, $0.20 with a link, *unconfirmed*) | |
| Buffer | Public GraphQL API (May 2026) | Create, schedule and draft posts on the channels connected in Buffer (LinkedIn profile and page, Instagram, Facebook, Threads, TikTok, YouTube, X…) | None: a personal key from Buffer's settings, on **every plan including Free** | Free plan: 3 channels; media by public URL that must stay reachable until it posts; key reaches every Buffer organisation its owner is in; analytics are for personal use |

**Recommendation for phase 4:** Buffer's API for Alex's LinkedIn, Instagram
and one more channel on the free plan; direct APIs where Buffer cannot (a
LinkedIn company page needs LinkedIn's approval either way). TikTok and
YouTube stay "upload as draft" until their audits are passed. X only if it
earns its cost.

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

## Sources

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
- Canva autofill: https://www.canva.dev/docs/connect/api-reference/autofills
- Remotion licence: https://www.remotion.dev/docs/license/faq
