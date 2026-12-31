# Song picker and film maker

```
Status:   planned, nothing built. 31 December 2026
Asked by: Alex: "long term we need some sort of suggested audio system like instagram or
          TikTok in the crm. Would also be good to install some way to generate this level
          of content in the crm"
Lives in: the Content tab in /crm (README.md). The song picker comes first; the film maker is
          phases 2 and 3 of the plan there
```

## 1. Song picker

You open a finished film in the Content tab. It suggests songs, plays each one under the film, and tells you where to slide it.

**Where the songs come from.** Both apps have an official way to read what's trending:

| | Instagram | TikTok |
|---|---|---|
| What it gives | Trending music and original sounds, or a search | Up to 100 trending tracks, by country (UK), genre and the last 1, 7, 30 or 90 days, with 30 days of rankings |
| Genre we want | Search by words | It has "Brazilian funk style", which is the DREAM FUNK sound |
| Hearing it | A preview link that lasts about a day and a half | A preview link that doesn't expire, and the clip that is trending |
| Adding it for you | Yes, when the CRM posts the reel, with a volume for the song and one for the effects | Yes, when the CRM posts the video |
| The catch | Only songs cleared for outside tools, so some won't be there. **No way to choose where the song starts** | Only TikTok's cleared commercial library, so most chart songs won't be there |
| What we need | A business or creator account, a Facebook page joined to it, a Meta app | A TikTok developer app, approved for posting and for reading the trending list |

A song that isn't in either list (DREAM FUNK may not be) can still be suggested from Deezer's public charts and playlists, with a 30-second preview. That one you add by hand.

**How it chooses.** Alex's taste first, the chart second (`reels/check-yourself.md`). Each song gets a speed, a key and the moment its beat drops, all measured from the preview. Each film already knows its own beats. The picker ranks songs on how well those line up, how close they are to songs Alex has said yes to, and whether they are rising. Every yes and no is kept.

**What you see.** Five songs. Play one and the film plays with it. Then either "Add this to the reel", or the instructions: search for this title, slide it so the drop is at 3.0 seconds, sliders level.

**On beat.** Instagram won't let a tool choose where a song starts. So for a film that must land on the drop, add the song by hand, or have the film retimed to the start of the song.

Steps: (a) Deezer and the matching, with no accounts needed; (b) TikTok's list once the app is approved; (c) Instagram's list once the accounts are joined; (d) adding the song for you, together with posting (phase 4).

## 2. Film maker

Three levels. Each is useful without the next.

1. **Change a film we have.** Pick Start anywhere, AI that or Update available. Change the words, the names, what's on the screens, the colours of the light, the length. See stills in a minute, then press Render. The films are already code with one timing file and one sound kit, so this is mostly a form over them.
2. **Build a film from scenes.** The scenes we've made become blocks: the customer board, the messages, the week, the follow-ups, the title, the logo. Say what the film is about. The engine picks the blocks, writes the words and times them, and shows the stills for a yes before it renders.
3. **Make a new film.** An agent writes new scenes the way these were made, working from the notes in `reels/` and stopping for Alex twice: at the idea and at the stills.

**The honest limit.** Levels 1 and 2 give reliable, on-brand films quickly. The jump in quality in these reels came from Alex's notes, not from the first draft, so level 3 needs those notes in the loop. Every note given in the CRM goes into `check-yourself.md`, which the agent has to read first.

**What it runs on.** Rendering needs a real computer with a browser and FFmpeg: a 20-second film takes 12 to 15 minutes on the four-core machine these were made on. Supabase can't do that. The Oracle server might, but the reception demo is on it, so test one render there before deciding. Finished films need more room than Supabase's free gigabyte.

## 3. Order

1. **Put the Content tab live.** It's in the CRM but has nothing behind it: its database and function have waited for a yes since 16 December (README.md, section 8). The live database has changed since, so check the two against each other first.
2. Song picker, step (a).
3. Film maker, level 1.
4. Posting from the CRM, which is when songs can be added for you.
5. Film maker, levels 2 and 3.

## Sources

Read on 31 December 2026. [Instagram Audio API](https://developers.facebook.com/docs/instagram-platform/content-publishing/audio-api/) (updated 16 June 2026) · [TikTok: get popular tracks](https://developers.tiktok.com/doc/content-posting-api-reference-get-popular-tracks) and [add music to a post](https://developers.tiktok.com/doc/content-posting-api-add-music) (updated 16 December 2026) · [Deezer's questions for developers](https://support.deezer.com/hc/en-gb/articles/360011538897-Deezer-FAQs-For-Developers), read from a search summary: check its terms before using previews in the CRM.
