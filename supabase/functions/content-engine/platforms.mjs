/* What each network accepts, from the networks' own documentation as read on
   16 December 2026 (business/19-content/services-and-apis.md). `max` is a hard
   limit: past it the post is refused, so the check blocks. `visible` is how
   much shows before "see more": advice, so the check only notes it.

   Durations are for recording scripts: the longest video each takes as a
   short (YouTube Shorts and Instagram Reels at three minutes). */

export const PLATFORMS = {
  linkedin: {
    label: 'LinkedIn (Alex)', max: 3000, visible: 210, hashtags: { max: 30, advise: 3 },
    links: 'note', video_max_s: 900,
  },
  linkedin_page: {
    label: 'LinkedIn (n.abl page)', max: 3000, visible: 210, hashtags: { max: 30, advise: 3 },
    links: 'note', video_max_s: 900,
  },
  instagram: {
    label: 'Instagram', max: 2200, visible: 125, hashtags: { max: 30, advise: 5 },
    links: 'warn', needs_media: true, video_max_s: 180, carousel_max: 20,
  },
  facebook: {
    label: 'Facebook page', max: 63206, visible: 480, hashtags: { max: 30, advise: 3 },
    links: 'ok', video_max_s: 90,
  },
  threads: {
    label: 'Threads', max: 500, visible: 500, hashtags: { max: null, advise: 1 },
    links: 'ok', video_max_s: 300, carousel_max: 20,
  },
  x: {
    label: 'X', max: 280, visible: 280, hashtags: { max: null, advise: 2 },
    links: 'ok', thread: true, video_max_s: 140,
  },
  tiktok: {
    label: 'TikTok', max: 2200, visible: 150, hashtags: { max: null, advise: 5 },
    links: 'warn', needs_video: true, video_max_s: 600,
  },
  youtube: {
    label: 'YouTube Shorts', max: 5000, visible: 100, title_max: 100, hashtags: { max: 15, advise: 3 },
    links: 'ok', needs_video: true, video_max_s: 180,
  },
  /* Bluesky counts graphemes; without emojis that is the code points
     charCount counts. Its API is open and free (an app password, which
     can be revoked, never the account's own password). */
  bluesky: {
    label: 'Bluesky', max: 300, visible: 300, hashtags: { max: null, advise: 2 },
    links: 'ok', thread: true, video_max_s: 180,
  },
}

export const PLATFORM_IDS = Object.keys(PLATFORMS)

/* Spoken words a second, for timing a script read at a natural pace. */
export const WORDS_PER_SECOND = 2.5

/* Characters as the networks count them: by code point, so an emoji or an
   accented letter is one. */
export const charCount = (s) => [...String(s ?? '')].length

export const hashtagsIn = (s) => String(s ?? '').match(/(^|\s)#[\p{L}\p{N}_]+/gu)?.map((t) => t.trim()) ?? []

export const linksIn = (s) => String(s ?? '').match(/\bhttps?:\/\/[^\s)]+|\bwww\.[^\s)]+/gi) ?? []

/* The words a person would say, leaving out stage directions in brackets. */
export function spokenSeconds(script) {
  const spoken = String(script ?? '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
  const words = spoken.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
  return Math.round(words / WORDS_PER_SECOND)
}

/* An X thread is written as parts separated by a line holding only "---";
   each part must fit on its own. */
export const threadParts = (text) => String(text ?? '').split(/\n\s*---\s*\n/).map((p) => p.trim()).filter(Boolean)
