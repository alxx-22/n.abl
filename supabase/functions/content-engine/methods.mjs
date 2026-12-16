/* The methodology library: how a piece is argued, chosen for the piece rather
   than used out of habit.

   Code shortlists the methods that suit the objective and the format and were
   not used in the last few pieces; the strategy agent picks one from the
   shortlist and says why. Each method says when it is the wrong choice,
   because most bad marketing is a good method used for the wrong job. */

export const METHODS = [
  {
    id: 'pas', name: 'Problem, agitate, solve',
    for: ['awareness', 'consideration'], formats: ['post', 'script', 'carousel', 'thread'],
    moves: ['Name the problem in the reader\'s words', 'Show what it costs this week, in hours or missed work, without exaggerating', 'The fix, and what it will not fix'],
    wrong: 'When the cost needs a number we cannot stand behind. Never inflate the pain.',
  },
  {
    id: 'bab', name: 'Before, after, bridge',
    for: ['awareness', 'consideration', 'trust'], formats: ['post', 'script', 'carousel'],
    moves: ['Before: the week as it is now', 'After: the same week with it fixed', 'Bridge: what was built to get there'],
    wrong: 'When the after is a promise. Describe what changes, not a result we have not measured.',
  },
  {
    id: 'aida', name: 'AIDA',
    for: ['awareness', 'conversion'], formats: ['post', 'script', 'carousel'],
    moves: ['Attention: a first line that earns the second', 'Interest: the problem as they see it', 'Desire: what is different when it is fixed', 'Action: one next step'],
    wrong: 'When there is no step worth asking for: it turns teaching into a pitch.',
  },
  {
    id: 'fab', name: 'Features, advantages, benefits',
    for: ['consideration'], formats: ['post', 'carousel'],
    moves: ['What it does (the feature)', 'Why that is better than the usual way (the advantage)', 'What it means for their day (the benefit)'],
    wrong: 'For a reader who has not yet felt the problem: features mean nothing to them.',
  },
  {
    id: 'jtbd', name: 'Jobs to be done',
    for: ['education', 'awareness', 'consideration'], formats: ['post', 'script', 'carousel', 'article'],
    moves: ['The job they are trying to get done', 'What gets in the way today', 'What doing the job well looks like', 'Where software or AI helps, and where it does not'],
    wrong: 'When the job is ours to sell rather than theirs to do.',
  },
  {
    id: 'storybrand', name: 'StoryBrand',
    for: ['awareness', 'trust'], formats: ['post', 'script', 'article'],
    moves: ['The reader is the one with the problem', 'n.abl is the guide: understanding first, then why to trust us (approved claims only)', 'A plan in three plain steps', 'The step to take', 'What success looks like, and what staying put costs'],
    wrong: 'When it casts n.abl as the hero, or needs proof we do not have.',
  },
  {
    id: 'spin', name: 'SPIN questions',
    for: ['engagement', 'consideration'], formats: ['post', 'thread', 'script'],
    moves: ['Situation: how the work happens now', 'Problem: where it breaks', 'Implication: what that leads to', 'Need-payoff: what fixing it would be worth to them'],
    wrong: 'When the questions are leading. Ask what we would genuinely want to know.',
  },
  {
    id: 'challenger', name: 'Challenger insight',
    for: ['trust', 'awareness'], formats: ['post', 'article', 'script'],
    moves: ['A situation they recognise', 'A reframe they have not considered', 'The reasoning, with sources', 'What it means for them', 'A better way, then ours'],
    wrong: 'Without real reasoning or sources: then it is just a hot take.',
  },
  {
    id: 'consultative', name: 'Consultative',
    for: ['education', 'trust'], formats: ['post', 'carousel', 'article', 'script'],
    moves: ['A question they should be asking', 'How to answer it for their own business', 'What good looks like', 'When to get help, and when not to'],
    wrong: 'When it hides a pitch: the advice must stand on its own.',
  },
  {
    id: 'value', name: 'Value-based',
    for: ['consideration', 'conversion'], formats: ['post', 'carousel'],
    moves: ['The cost of the problem today, as arithmetic', 'The cost after the fix', 'The difference', 'What it takes to get there'],
    wrong: 'Without figures we can stand behind: use the brand\'s worked example, labelled as illustrative, or another method.',
  },
  {
    id: 'objection', name: 'Objection handling',
    for: ['consideration', 'trust'], formats: ['post', 'script', 'carousel'],
    moves: ['State the objection fairly, in their words', 'Agree with what is true in it', 'The answer, with its limit', 'What to do next'],
    wrong: 'When it argues with a straw man nobody holds.',
  },
  {
    id: 'proof', name: 'Proof (approved claims only)',
    for: ['trust'], formats: ['post', 'script', 'carousel'], needs_claims: true,
    moves: ['The approved claim, with where it comes from', 'What was built', 'What that means for a small team', 'What we cannot promise'],
    wrong: 'Without an approved claim. Never invented clients, quotes or results.',
  },
  {
    id: 'loss', name: 'Loss aversion',
    for: ['awareness', 'conversion'], formats: ['post', 'script'],
    moves: ['What is quietly being lost now, concretely', 'Why nobody notices it', 'The smallest way to stop it'],
    wrong: 'When it tips into fear or needs an invented cost.',
  },
  {
    id: 'specificity', name: 'Specificity',
    for: ['education', 'trust', 'engagement'], formats: ['post', 'script', 'thread', 'carousel'],
    moves: ['One specific scene', 'One number we can stand behind, or none', 'One specific fix', 'One specific next step'],
    wrong: 'When the specifics would have to be made up.',
  },
  {
    id: 'story', name: 'Narrative',
    for: ['awareness', 'trust', 'engagement'], formats: ['post', 'script', 'article'],
    moves: ['A real moment from Alex\'s own work', 'The tension', 'The turn', 'What it taught', 'What it means for the reader'],
    wrong: 'With an invented story. Only real events, told as they happened.',
  },
]

export const METHOD_BY_ID = Object.fromEntries(METHODS.map((m) => [m.id, m]))

/* Which pillar usually serves which objective, when an idea does not say. */
export const PILLAR_OBJECTIVE = { A: 'education', B: 'awareness', C: 'consideration', D: 'trust', E: 'trust', F: 'conversion' }

/** Methods that fit, minus the ones used in the last few pieces, best first.
    A method needing approved claims is left out when there are none. */
export function shortlist({ objective, format, recent = [], hasClaims = true, n = 4 }) {
  const recentSet = new Set(recent.slice(0, 3))
  const fits = (m) => (!m.needs_claims || hasClaims) && m.formats.includes(format)
  const score = (m) => (m.for.includes(objective) ? 2 : 0) + (recentSet.has(m.id) ? -3 : 0)
  return METHODS.filter(fits)
    .map((m, i) => ({ m, s: score(m), i }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, n)
    .map(({ m }) => m)
}
