/* The life of a piece of content, as data.

   The database holds the same rules (content_transition() in
   202612161200_content_engine.sql) and the schema check compares the two,
   so the engine and the database cannot disagree about what may follow what.

   A state with a step is worked by the engine; a state without one waits for
   a person. Nothing reaches `approved` except through content_approve(), and
   nothing is published that was not approved. */

export const STATES = [
  'idea', 'research', 'brief', 'draft', 'generation', 'quality_check',
  'awaiting_approval', 'approved', 'scheduled', 'published', 'analytics',
  'archived', 'failed', 'rejected',
]

/* Plain words for the Content view. */
export const STATE_LABEL = {
  idea: 'Idea',
  research: 'Researching',
  brief: 'Writing the brief',
  draft: 'Drafting',
  generation: 'Platform versions',
  quality_check: 'Checking',
  awaiting_approval: 'Waiting for you',
  approved: 'Approved',
  scheduled: 'Scheduled',
  published: 'Published',
  analytics: 'Measuring',
  archived: 'Archived',
  failed: 'Stopped',
  rejected: 'Rejected',
}

/* The step the engine runs on entering a state. `draft` may also be worked
   by `revise` (a person asked for changes) and `quality_check` by `critique`
   and `revise`: the task row names its own kind, this is only the default. */
export const STEP_FOR = {
  research: 'research',
  brief: 'brief',
  draft: 'draft',
  generation: 'adapt',
  quality_check: 'check',
}

export const TASK_KINDS = ['research', 'brief', 'draft', 'adapt', 'check', 'critique', 'revise']

/* What may follow what. `failed` can go back to any working state: "Try
   again" resumes at the step that stopped. A piece whose posts all failed
   goes back on the schedule instead, its approved words unchanged. */
export const MOVES = {
  idea: ['research', 'rejected', 'archived'],
  research: ['brief', 'failed', 'archived'],
  brief: ['draft', 'failed', 'archived'],
  draft: ['generation', 'quality_check', 'failed', 'archived'],
  generation: ['quality_check', 'failed', 'archived'],
  quality_check: ['awaiting_approval', 'failed', 'archived'],
  awaiting_approval: ['approved', 'draft', 'quality_check', 'rejected', 'archived'],
  approved: ['scheduled', 'published', 'quality_check', 'archived'],
  scheduled: ['approved', 'published', 'failed', 'archived'],
  published: ['analytics', 'archived'],
  analytics: ['archived'],
  failed: ['research', 'brief', 'draft', 'generation', 'quality_check', 'scheduled', 'archived'],
  rejected: ['idea', 'archived'],
  archived: ['idea'],
}

export const canMove = (from, to) => (MOVES[from] ?? []).includes(to)

/* Grouped for the board: what a person sees at a glance. */
export const LANES = [
  { id: 'ideas', label: 'Ideas', states: ['idea'] },
  { id: 'working', label: 'Being made', states: ['research', 'brief', 'draft', 'generation', 'quality_check'] },
  { id: 'review', label: 'Waiting for you', states: ['awaiting_approval', 'failed'] },
  { id: 'ready', label: 'Approved', states: ['approved', 'scheduled'] },
  { id: 'out', label: 'Published', states: ['published', 'analytics'] },
]

/* Automatic revisions an item may have before a person must step in: one
   for what the checks blocked, one for what the critique asked for. */
export const MAX_AUTO_REVISIONS = 2

export const FORMATS = ['post', 'script', 'carousel', 'thread', 'article']
export const OBJECTIVES = ['awareness', 'education', 'engagement', 'trust', 'consideration', 'conversion']
