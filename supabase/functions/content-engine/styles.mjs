/* ============================================================
   Styles: the kinds of piece the engine tests against each other.

   A style is what a piece does for the reader (teaches a task, busts a
   myth, tells a story), apart from its format (post, carousel, script)
   and its platform. Testing wide means every style gets a fair run on
   every platform it can go to, so the numbers can say which to keep.

   The database seeds content_style from this list
   (202612191300_content_distribution.sql) and the schema check compares
   the two. `guide` goes into the brief and the draft, so a piece is
   written in its style rather than labelled with it afterwards.

   No style asks for an invented number, a client's name or a promise:
   the brand rules (agents.mjs systemFor) still hold for every one.
   ============================================================ */

export const STYLES = [
  {
    id: 'how_to', label: 'How-to', formats: ['post', 'carousel', 'script', 'thread', 'article'],
    summary: 'The steps to do one specific job, in order.',
    guide: 'Teach one job step by step, in the order it is done, in the tools the reader already has. End on what they will have once it is done.',
  },
  {
    id: 'myth', label: 'Myth and fact', formats: ['post', 'carousel', 'script', 'thread', 'article'],
    summary: 'A common belief, then what is actually true.',
    guide: 'Open with a belief the reader probably holds, said fairly. Then what is actually true, why, and what to do differently. Never mock the belief.',
  },
  {
    id: 'mistake', label: 'Common mistake', formats: ['post', 'carousel', 'script', 'thread', 'article'],
    summary: 'One mistake small firms make, its cost, and the fix.',
    guide: 'Name one mistake small businesses make, show what it costs them in time or errors (described, not invented figures), and give the fix.',
  },
  {
    id: 'teardown', label: 'Teardown', formats: ['post', 'carousel', 'script', 'article'],
    summary: 'A familiar thing taken apart to show what slows it down.',
    guide: 'Take a familiar thing apart (a spreadsheet, a month-end routine, a shared inbox) and point at each part that slows it down, then at what would replace it.',
  },
  {
    id: 'before_after', label: 'Before and after', formats: ['post', 'carousel', 'script', 'article'],
    summary: 'The same job the old way and the new way.',
    guide: 'Show the same job done the old way and the new way, side by side, as scenes. Describe the difference; never invent a figure for it.',
  },
  {
    id: 'checklist', label: 'Checklist', formats: ['post', 'carousel', 'thread', 'article'],
    summary: 'Five to seven checks to save and use.',
    guide: 'A list of five to seven checks the reader can run on their own business this week, one line each, worth saving.',
  },
  {
    id: 'tip', label: 'One quick tip', formats: ['post', 'script', 'thread'],
    summary: 'One small trick in a tool people already use.',
    guide: 'One small trick in a tool the reader already uses (Excel, Outlook, Teams, their CRM) that works today, with exactly where to click.',
  },
  {
    id: 'opinion', label: 'Strong opinion', formats: ['post', 'script', 'thread', 'article'],
    summary: 'A clear stand on something the industry gets wrong.',
    guide: 'Take one clear stand on something the industry gets wrong, argue it in plain words with the reason, and say what you would do instead. Firm, never rude.',
  },
  {
    id: 'story', label: 'Story', formats: ['post', 'script', 'article'],
    summary: 'Something that happened, told as a scene, with the lesson.',
    guide: 'Tell something that happened as a scene (a place, a moment, what was said), to Alex or to a business like the reader\'s, never naming a client. The lesson comes last, in one line.',
  },
  {
    id: 'behind_scenes', label: 'Behind the scenes', formats: ['post', 'script', 'carousel', 'article'],
    summary: 'What n.abl is building or learning, honestly.',
    guide: 'Show what n.abl is building or learning this week, honestly, including what did not work and what changed because of it.',
  },
  {
    id: 'question', label: 'Question to the audience', formats: ['post', 'thread'],
    summary: 'One specific question, with our own answer to start it off.',
    guide: 'Ask the audience one specific question they will have a view on, and give our own answer first so replying is easy. No poll bait.',
  },
  {
    id: 'explainer', label: 'Plain-English explainer', formats: ['post', 'carousel', 'script', 'article'],
    summary: 'What a term or tool is, and when a small firm needs it.',
    guide: 'Explain one term or tool (Power Automate, an API, a CRM) in plain English: what it is, what it is for, and when a small business does and does not need it.',
  },
  {
    id: 'faq', label: 'A question we get', formats: ['post', 'script', 'carousel', 'article'],
    summary: 'One question prospects ask, answered straight.',
    guide: 'Answer one question prospects ask, straight, including when the honest answer is that they do not need us.',
  },
  {
    id: 'demo', label: 'Show it working', formats: ['script'],
    summary: 'A short screen recording of a thing working.',
    guide: 'A short screen-recorded walkthrough Alex narrates: the problem in one line, the clicks, the result on screen. Every on-screen step named.',
  },
  {
    id: 'relatable', label: 'Relatable moment', formats: ['post', 'script'],
    summary: 'A light, recognisable moment from office life.',
    guide: 'A light, recognisable moment from office life (the Monday report, the spreadsheet three people edit at once). Warm, never a joke at anyone\'s expense, with a small useful point.',
  },
]

export const STYLE_IDS = STYLES.map((s) => s.id)
export const STYLE_BY_ID = Object.fromEntries(STYLES.map((s) => [s.id, s]))

/* The formats each platform takes today. A post is text only; Instagram,
   TikTok and YouTube need an image or a video, so they take carousels
   (rendered slides) or scripts (a video Alex records).

   An article goes on our own site in full, and each network that takes
   it gets a teaser: the strongest point and a link to the rest (on
   Instagram, "link in bio", since its captions cannot carry one; with a
   cover image, so it goes by hand for now). TikTok and YouTube take only
   video, so they get no teaser until a script is made from the article. */
export const FORMAT_FITS = {
  linkedin: ['post', 'carousel', 'script', 'article'],
  linkedin_page: ['post', 'carousel', 'script', 'article'],
  facebook: ['post', 'carousel', 'script', 'article'],
  threads: ['post', 'thread', 'carousel', 'article'],
  x: ['post', 'thread', 'script', 'article'],
  bluesky: ['post', 'thread', 'article'],
  instagram: ['carousel', 'script', 'article'],
  tiktok: ['script'],
  youtube: ['script'],
  website: ['article'],
}

/** May a piece in this style and format go to this platform? */
export const fits = (styleId, format, platform) =>
  Boolean(STYLE_BY_ID[styleId]?.formats.includes(format) && FORMAT_FITS[platform]?.includes(format))
