/* ============================================================
   THE GUARDS

   Everything in this file is pure: values in, values out, no network,
   no Deno, no database. That is not tidiness. scripts/check-outreach-guards.mjs
   imports THIS FILE, unmodified, as the thing it tests - so the tests
   cannot pass while the deployed guards differ, and there is no
   extraction step to break when the code moves.

   WHAT IS DATA AND WHAT IS CODE

   The vocabulary is data. Which terms exist, what they mean, how they
   rank, which of them demand evidence - all rows in
   public.outreach_vocabulary, all editable without a deploy.

   The rules are here, and they name no term. "A term marked
   needs_evidence may not be used without a quote that is literally on
   the page" is a rule. "observed requires evidence" is a rule with a
   word baked into it, and the word changes.

   That separation is the whole design. A guard that the thing it
   guards can edit is not a guard, so the registry can say anything it
   likes about what the words mean and cannot say that an unsourced
   claim is allowed.
   ============================================================ */

/* The one deliberately static thing in the system.

   public.outreach_setting can tune every number the run uses. This is
   the range each is allowed to be tuned WITHIN. A setting should make
   the system faster, slower, more or less talkative; it should not be
   able to switch off a check by being set to zero, and max_words set
   to 10000 would do exactly that. Editable dials, fixed stops. */
export const ENVELOPE = {
  batch_size: [1, 25],
  max_page_chars: [1000, 40000],
  fetch_timeout_ms: [2000, 30000],
  model_timeout_ms: [5000, 60000],
  max_rounds: [1, 4],
  max_revisions: [0, 3],
  min_words: [4, 20],
  max_words: [20, 60],
  max_angles: [1, 8],
  prior_min_sample: [3, 500],
  letter_min_words: [50, 140],
  letter_max_words: [150, 400],
  /* The short cold email (PLAN-2026-12 B6). Defaults are the low end, so
     an unset row means a 35-to-90-word body: the target the playbook
     sets, not a loophole. */
  email_min_words: [35, 60],
  email_max_words: [90, 120],
}

export const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase()

export function clampSettings(raw) {
  const out = {}
  for (const [key, [lo, hi]] of Object.entries(ENVELOPE)) {
    const n = Number(raw?.[key])
    out[key] = Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : lo
  }
  /* Not a number, so not clamped - only defaulted. Sending an empty
     user agent would be worse manners than sending a wrong one. */
  const ua = typeof raw?.user_agent === 'string' ? raw.user_agent.trim() : ''
  out.user_agent = ua || 'n.abl-research/1.0 (+https://nabl.agency)'
  if (out.min_words >= out.max_words) out.max_words = out.min_words + 10
  if (out.letter_min_words >= out.letter_max_words) out.letter_max_words = out.letter_min_words + 60
  if (out.email_min_words >= out.email_max_words) out.email_max_words = out.email_min_words + 40
  return out
}

/* ---------- the registry, wrapped ---------- */

export function makeVocab(vocabulary) {
  const byDim = new Map()
  for (const [dim, terms] of Object.entries(vocabulary ?? {})) {
    const list = (Array.isArray(terms) ? terms : [])
      .filter((t) => t && typeof t.term === 'string')
      .map((t) => ({
        term: t.term,
        rank: Number(t.rank) || 0,
        meaning: String(t.meaning ?? ''),
        needs_evidence: t.needs_evidence === true,
        is_default: t.is_default === true,
        requires_dimension: t.requires_dimension || null,
        requires_min_rank: t.requires_min_rank == null ? null : Number(t.requires_min_rank),
      }))
      .sort((a, b) => a.rank - b.rank || a.term.localeCompare(b.term))
    byDim.set(dim, list)
  }

  const terms = (dim) => byDim.get(dim) ?? []
  const get = (dim, term) => terms(dim).find((t) => t.term === term) ?? null

  return {
    dimensions: () => [...byDim.keys()],
    terms,
    get,
    has: (dim, term) => get(dim, term) !== null,
    rank: (dim, term) => get(dim, term)?.rank ?? null,
    needsEvidence: (dim, term) => get(dim, term)?.needs_evidence === true,

    /* The honest fallback when the model said something unusable.
       Marked in the registry rather than derived, because the safe
       answer is not the same shape in every dimension: the weakest fit
       is "ruled out", which is a claim about the business and not a
       shrug, whereas the weakest confidence genuinely is one. */
    fallback(dim) {
      const list = terms(dim)
      if (!list.length) return null
      return (list.find((t) => t.is_default) ?? list[0]).term
    },

    /* The strongest thing sayable without producing a quote. This is
       what a failed evidence check demotes to, and the reason no guard
       below has to know the word "possible". */
    strongestUngated(dim) {
      const open = terms(dim).filter((t) => !t.needs_evidence)
      return open.length ? open[open.length - 1].term : null
    },

    /* Rendered into the prompts, so the prompts do not repeat the
       vocabulary and adding a category is one INSERT. */
    describe(dim, heading) {
      const list = terms(dim)
      if (!list.length) return ''
      const lines = [`${heading}:`]
      for (const t of list) {
        lines.push(`  ${t.term}${t.needs_evidence ? ' [requires a verbatim quote]' : ''} — ${t.meaning}`)
      }
      return lines.join('\n')
    },
  }
}

/* The prompt block, built by walking the dimensions the registry says
   exist. This was a hardcoded array in index.ts, which meant adding a
   vocabulary still needed a deploy - the exact thing the registries
   were built to end. */
export function registryBlock(vocab, dimensions) {
  return (Array.isArray(dimensions) ? dimensions : [])
    .map((d) => vocab.describe(d.dimension, d.heading))
    .filter(Boolean)
    .join('\n\n')
}

/* WHICH 429 THIS IS.

   A 429 from Gemini is either "you have used this minute's requests"
   or "you have used today's". They are the same status code and they
   mean completely different things: the first is a pause, the second
   is the end of the day for that model.

   The pipeline used to treat every 429 as the second, so the first
   time a burst pushed it over the per-minute limit it wrote the
   model off until midnight - which is exactly what happened the first
   time the schedule was sped up to re-run the list.

   Google says which in the error's QuotaFailure details, so read them.
   When the body says nothing recognisable, assume the minute: a wrong
   "minute" costs a few refused calls that the registry's own daily
   ceiling still bounds, and a wrong "day" costs the day. */
export function quotaScope(status, body) {
  if (status !== 429) return 'none'
  let hay = typeof body === 'string' ? body : ''
  if (body && typeof body === 'object') {
    try { hay = JSON.stringify(body) } catch { hay = '' }
  }
  if (/per[-_ ]?day|daily|requests_per_day|PerDayPerProject/i.test(hay)) return 'day'
  return 'minute'
}

export function coerce(vocab, dim, value, fallback) {
  if (typeof value === 'string' && vocab.has(dim, value)) return value
  if (fallback && vocab.has(dim, fallback)) return fallback
  return vocab.fallback(dim)
}

/* ---------- the two rules that matter ---------- */
/*
   1. A term that demands evidence, used without a quote that is
      literally on the business's own page, is DEMOTED - not dropped.
      A claim that said "the page shows this" and cannot show where is
      not worthless; it is an inference that overstated itself, and
      recording it as an inference keeps the analysis and loses only
      the overstatement.

   2. A fit that demands evidence cannot stand on a confidence that
      does not. This is the expensive one. Without it a sector prior
      saying "care homes usually have rota problems" becomes "this care
      home definitely has rota problems", we write to them about a
      problem we invented, and we are wrong in the first sentence a
      stranger ever reads from us. That does not come back.
*/
export function applyEvidenceRules(vocab, { fit, confidence, evidence }, pageText, notes, label) {
  let f = fit, c = confidence, e = evidence

  if (vocab.needsEvidence('confidence', c)) {
    if (!e || !pageText || !norm(pageText).includes(norm(e))) {
      const down = vocab.strongestUngated('confidence')
      notes.push(`${label}: "${c}" claimed without a quote that is on the page — down to "${down}"`)
      c = down
      e = null
    }
  }

  if (vocab.needsEvidence('fit', f) && !vocab.needsEvidence('confidence', c)) {
    const down = vocab.strongestUngated('fit')
    notes.push(`${label}: "${f}" needs observed evidence and has none — down to "${down}"`)
    f = down
  }

  return { fit: f, confidence: c, evidence: e }
}

/* A term can require another dimension to have reached a rank. Today
   that is training credits requiring somebody technical to train: a
   training day booked for people who will not attend is money burned,
   and in a small town it is a refund and a lost reputation. Written
   generically because the next such rule should be a row, not a
   release. */
export function applyRequirement(vocab, dim, term, assessed, notes) {
  const spec = vocab.get(dim, term)
  if (!spec?.requires_dimension) return term

  const have = vocab.rank(spec.requires_dimension, assessed?.[spec.requires_dimension])
  if (have != null && have >= spec.requires_min_rank) return term

  const allowed = vocab.terms(dim).filter((t) => {
    if (!t.requires_dimension) return true
    const r = vocab.rank(t.requires_dimension, assessed?.[t.requires_dimension])
    return r != null && r >= t.requires_min_rank
  })
  const down = allowed.length ? allowed[allowed.length - 1].term : vocab.fallback(dim)
  notes.push(
    `${dim} "${term}" needs ${spec.requires_dimension} at rank ${spec.requires_min_rank} ` +
    `and this business is "${assessed?.[spec.requires_dimension] ?? 'unassessed'}" — changed to "${down}"`,
  )
  return down
}

/* ---------- verdicts ---------- */

export function validateServices(vocab, raw, pageText) {
  const notes = []
  const out = []
  const seen = new Set()

  for (const r of Array.isArray(raw) ? raw : []) {
    const c = String(r?.category ?? '')
    if (!vocab.has('category', c)) { notes.push(`unknown category "${c}"`); continue }
    if (seen.has(c)) { notes.push(`duplicate category ${c}`); continue }
    seen.add(c)

    const { fit, confidence, evidence } = applyEvidenceRules(vocab, {
      fit: coerce(vocab, 'fit', r?.fit),
      confidence: coerce(vocab, 'confidence', r?.confidence),
      evidence: typeof r?.evidence === 'string' && r.evidence.trim() ? r.evidence.trim() : null,
    }, pageText, notes, c)

    /* Which of n.abl's capabilities the work would be - the axis the
       team is organised along. NOT coerced to a default: "could not
       tell" is an honest answer, and a defaulted one sends the lead to
       the wrong specialist, who will not look at it twice. */
    const capability = vocab.has('capability', r?.capability) ? r.capability : null

    const rationale = String(r?.rationale ?? '').trim()
    const confirm = String(r?.confirm_question ?? '').trim()
    const disq = String(r?.disqualifier ?? '').trim()
    /* The two fields that make this a hypothesis instead of a score.
       Every disqualifying signal in service-categories.md is learned in
       a conversation and invisible from a homepage, so a verdict with
       no question and no walk-away is a guess with a number attached. */
    if (!rationale || !confirm || !disq) {
      notes.push(`${c}: missing rationale, question or disqualifier — dropped`)
      continue
    }

    out.push({ category: c, capability, fit, confidence, rationale, evidence, confirm_question: confirm, disqualifier: disq })
  }
  return { services: out, notes }
}

/* ---------- the cases the scout argues ---------- */
/*
   Verified here, once, before the editor ever sees them. The editor is
   deliberately blind to the page, so it cannot check a quote itself;
   this is what makes that blindness safe rather than negligent.
*/
export function validateAngles(vocab, raw, { pageText, facts, max }) {
  const notes = []
  const out = []
  const seen = new Set()
  const factKeys = new Set((facts ?? []).map((f) => f.key))

  for (const a of Array.isArray(raw) ? raw : []) {
    const key = String(a?.key ?? '').trim().slice(0, 60)
    if (!key) { notes.push('angle with no key — dropped'); continue }
    if (seen.has(key)) { notes.push(`duplicate angle "${key}"`); continue }

    const claim = String(a?.claim ?? '').trim()
    const why = String(a?.why ?? '').trim()
    const risk = String(a?.risk ?? '').trim()
    /* An angle whose risk the scout could not name is one it has not
       thought about, and the editor cannot weigh what it is not told. */
    if (!claim || !why || !risk) {
      notes.push(`angle "${key}": missing claim, reason or risk — dropped`)
      continue
    }

    const basis = a?.basis === 'register' ? 'register' : 'page'
    let quote = null, factKey = null

    if (basis === 'page') {
      quote = typeof a?.quote === 'string' ? a.quote.trim() : ''
      if (!quote || !pageText || !norm(pageText).includes(norm(quote))) {
        notes.push(`angle "${key}": quote is not on the page — dropped`)
        continue
      }
    } else {
      factKey = String(a?.fact_key ?? '').trim()
      if (!factKeys.has(factKey)) {
        notes.push(`angle "${key}": cites register fact "${factKey}" which was not supplied — dropped`)
        continue
      }
    }

    const category = vocab.has('category', a?.category) ? a.category : null
    seen.add(key)
    out.push({ key, claim, why, risk, basis, quote, fact_key: factKey, category })
    if (out.length >= max) break
  }
  return { angles: out, notes }
}

/* ---------- what the editor came back with ---------- */

export function validatePromotion(raw, angles, refused) {
  const promote = typeof raw?.promote === 'string' ? raw.promote.trim() : ''
  const because = String(raw?.because ?? '').trim()
  const brief = String(raw?.brief ?? '').trim()

  if (!promote) return { ok: false, because: because || 'the editor promoted nothing' }

  const angle = angles.find((a) => a.key === promote)
  /* Promoting something that was never argued means the editor invented
     an angle, which is the one thing its blindness to the page makes
     dangerous. Refused rather than repaired. */
  if (!angle) return { ok: false, because: `editor promoted "${promote}", which is not one of the cases argued` }
  if (refused?.includes(promote)) {
    return { ok: false, because: `editor re-promoted "${promote}" after the writer handed it back` }
  }
  return { ok: true, angle, because, brief }
}

/* ---------- the clause a stranger reads ---------- */

export function validateClause(raw, { angle, facts, settings }) {
  if (typeof raw?.refuse === 'string' && raw.refuse.trim()) {
    return { ok: false, refused: true, why: raw.refuse.trim().slice(0, 300) }
  }
  const obs = String(raw?.observation ?? '').trim()
  if (!obs) return { ok: false, refused: false, why: 'the writer returned nothing' }

  const words = obs.split(/\s+/).length
  if (words < settings.min_words) return { ok: false, refused: false, why: 'clause too short to be specific' }
  if (words > settings.max_words) return { ok: false, refused: false, why: 'clause too long to be one thing' }
  if (/^[A-Z]/.test(obs)) return { ok: false, refused: false, why: 'not a lower-case clause' }
  if (/\.\s*$/.test(obs)) return { ok: false, refused: false, why: 'ends as a sentence, not a clause' }
  /* A name moves the record into a lawful basis this programme has not
     been assessed for. See first-contact-letter.md §1. */
  if (/\b(mr|mrs|ms|miss|dr)\b\.?\s+[A-Z]/i.test(obs)) {
    return { ok: false, refused: false, why: 'names a person' }
  }
  /* sales-language.md §6. The hedges are the ones that matter: a clause
     that says "typically" has told the reader it was inferred, and an
     inference dressed as an observation is the thing the whole pipeline
     exists to keep out of a stranger's inbox. */
  const tell = bannedIn(obs)
  if (tell) return { ok: false, refused: false, why: `clause ${tell}` }

  /* Every digit in the clause has to have come from somewhere. This is
     what stops "trading since 2003" appearing for a business whose
     incorporation year nobody supplied - the most plausible-sounding
     falsehood this stage can produce, and the hardest to spot in a
     draft because it reads like research. */
  const material = [angle?.quote ?? '', ...(facts ?? []).map((f) => f.fact)].join(' ')
  const invented = (obs.match(/\d+/g) ?? []).filter((n) => !material.includes(n))
  if (invented.length) {
    return { ok: false, refused: false, why: `uses a number nobody supplied: ${invented.join(', ')}` }
  }

  const basis = angle?.basis === 'register' ? 'register' : 'page'
  const evidence = basis === 'page'
    ? angle.quote
    : (facts ?? []).find((f) => f.key === angle?.fact_key)?.evidence

  /* The database will refuse an observation with no evidence anyway.
     Catching it here means the lead is retried rather than the run
     dying on a constraint. */
  if (!evidence) return { ok: false, refused: false, why: 'the promoted angle carries no evidence' }

  return { ok: true, observation: obs, basis, evidence }
}

/* ---------- how a business is named to its face ---------- */
/*
   The register shouts. "ACCOUNTING SOLUTIONS (AS) LTD" is how Companies
   House files a name, not how anybody writes it, and a letter that
   opens with block capitals and a legal suffix has told the reader it
   came out of a database before they have read a word of it.

   This is a display heuristic and it will get some names wrong - MOT
   and DPR are both three capital letters and only one of them is an
   acronym. So it is a DEFAULT, not an answer: sales_leads.trading_name
   overrides it and a person can fix it in the CRM. A name is the one
   thing that must not be wrong, and a guess with no way to correct it
   is worse than no guess.
*/
const LEGAL_SUFFIX = /\s*(?:,)?\s*\b(?:ltd|limited|plc|llp|llc|c\.?i\.?c|cio|company\s+limited|&\s*co|and\s+co)\b\.?\s*$/i
const SMALL_WORD = new Set(['and', 'of', 'the', 'for', 'at', 'in', 'on', 'to', 'a'])

export function tradingName(registered, override) {
  const given = String(override ?? '').trim()
  if (given) return given

  let n = String(registered ?? '').trim()
  if (!n) return ''

  /* "(UK)", "(NOTTINGHAM)", "(AS)" - a disambiguator for the register's
     benefit, never part of how they introduce themselves. */
  n = n.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
  /* Twice: "SOMETHING COMPANY LIMITED" leaves "SOMETHING COMPANY". */
  n = n.replace(LEGAL_SUFFIX, '').replace(LEGAL_SUFFIX, '').trim()
  if (!n) return String(registered ?? '').trim()

  const words = n.split(/\s+/)
  return words.map((w, i) => {
    if (w === '&') return '&'
    /* Kept as written when it cannot be a word: no vowel, or a digit in
       it. DPR and 3D survive; EGG and MOT are title-cased, and that is
       what trading_name is for. */
    const upper = w === w.toUpperCase()
    if (upper && w.length <= 4 && (!/[AEIOU]/.test(w) || /\d/.test(w))) return w
    const lower = w.toLowerCase()
    if (i > 0 && SMALL_WORD.has(lower)) return lower
    return lower.replace(/^[a-z]/, (c) => c.toUpperCase())
             .replace(/-([a-z])/g, (_, c) => '-' + c.toUpperCase())
  }).join(' ')
}

/* ---------- the constructions that give the sender away ---------- */
/*
   sales-language.md 6. Each of these is here because it appeared in a
   real draft or because it is a recognised automation tell, and each is
   checked rather than merely asked for: a prompt rule is a request and
   a guard is a rule.

   The hedges are the important ones. "Typically", "usually", "often" -
   every one of them is a word that admits the claim was not observed,
   which is precisely the difference between a hook and a guess.
*/
export const BANNED = [
  [/\b(?:i\s+(?:came\s+across|noticed|saw|spotted)|having\s+(?:looked|seen))\b/i,
   'narrates the research, and "I noticed" is the recognised automation opener'],
  [/\b(?:companies\s+house|the\s+register|your\s+listing|public\s+records?)\b/i,
   'says where we found them, which belongs in the footer and nowhere else'],
  [/\b(?:typically|usually|often|generally|commonly|in\s+most\s+cases)\b/i,
   'hedges, which admits the claim was not observed'],
  [/\b(?:many|most|other)\s+(?:businesses|companies|firms|practices)\b/i,
   'compares them to businesses in general, which is a status claim rather than an observation'],
  [/\b(?:simply|just)\s+(?:need|want|have\s+to)\b/i,
   'minimises their work'],
  [/\bhope\s+(?:this|you'?re?)\b|\bkeep\s+this\s+brief\b|\breach(?:ing)?\s+out\b/i,
   'filler that signals a template'],
  [/\blet\s+me\s+know\s+if\s+you\b/i,
   'not an ask - it puts the work on them'],
  [/^\s*re\s*:/i, 'implies a thread that never happened'],
]

export function bannedIn(text) {
  const t = String(text ?? '')
  for (const [re, why] of BANNED) if (re.test(t)) return why
  return null
}

/* ---------- the strategist's brief ---------- */
/*
   Between choosing a true thing and writing it there is a step that was
   missing, and its absence is what produced sentences like "you mention
   a diary system, which typically relies on someone updating it": a
   quote, a paraphrase, and nothing that follows from either.

   The strategist's whole output is the middle of
   observation -> implication -> recognition. It must name what actually
   goes wrong and the moment they would recognise, or it has not done
   the job and the writer is better off without it.
*/
export function validateHook(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, why: 'the strategist did not answer usably' }

  const tension = String(raw.tension ?? '').trim()
  const recognition = String(raw.recognition ?? '').trim()
  const avoid = String(raw.must_not_imply ?? '').trim()
  const brief = String(raw.brief ?? '').trim()

  if (!tension) return { ok: false, why: 'no tension named - the brief is a description' }
  if (!recognition) return { ok: false, why: 'nothing the reader would recognise' }

  /* A brief carrying a hedge teaches the writer to hedge. It is cheaper
     to refuse it here than to read it back out of the sentence. */
  const bad = bannedIn(`${tension} ${recognition} ${brief}`)
  if (bad) return { ok: false, why: `the brief ${bad}` }

  return { ok: true, tension, recognition, must_not_imply: avoid || null, brief: brief || tension }
}

/* ---------- the letter ---------- */
/*
   The body is written, not merged. What is fixed is the chrome - the
   header, and the footer that carries the Article 14 disclosure, the
   postal address and the opt-out - because those are required and
   identical by law rather than by laziness. Everything a person reads
   as a message is drafted for that business and checked here.

   These checks are the compliance ones plus sales-language.md 6. They
   are deliberately shape checks, not taste: taste is the editor's job
   and it has a model for it.
*/
export const BUSINESS_SLOT = '{business}'

export function validateLetter(raw, { clause, settings }) {
  const body = String(raw?.body ?? '').trim()
  if (!body) return { ok: false, why: 'the letter writer returned nothing' }

  /* The model is never told what the business is called - no company
     name leaves this building, and that predates this stage. So it
     writes {business} where a name belongs and we fill it in.

     It is OPTIONAL, and that was learned the expensive way: the first
     version REQUIRED the slot, and threw away a letter that opened
     "your site promises rental payments will go out the same day they
     arrive" because it addressed them as "you" throughout. That is
     better writing than a name-drop, and a guard that refuses better
     writing is a bad guard.

     What is still refused is any OTHER merge field, which is a
     template leaking through. */
  const otherSlot = body.match(/\{(?!business\})[^}]{0,40}\}/)
  if (otherSlot) return { ok: false, why: `left a merge field behind: ${otherSlot[0]}` }

  const paras = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  if (paras.length < 3) return { ok: false, why: 'fewer than three paragraphs - that is a note, not a letter' }
  if (paras.length > 6) return { ok: false, why: 'more than six paragraphs - nobody reads that from a stranger' }

  const words = body.split(/\s+/).length
  const lo = settings?.letter_min_words ?? 70
  const hi = settings?.letter_max_words ?? 260
  if (words < lo) return { ok: false, why: `too short to say anything (${words} words)` }
  if (words > hi) return { ok: false, why: `too long for a first contact (${words} words)` }

  const bad = bannedIn(body)
  if (bad) return { ok: false, why: `the letter ${bad}` }

  /* The register's own shouting, reaching the reader. */
  /* A capitalised word followed by a suffix is a registered name being
     read out. Matched that way round so that "a limited amount of" is
     not a violation. */
  const suffixed = body.match(/[A-Z][\w'&.]*(?:\s+[A-Z][\w'&.]*)*\s+(?:Ltd|Limited|PLC|LLP|plc|llp)\b/)
  if (suffixed) {
    return { ok: false, why: `uses the legal suffix in "${suffixed[0]}", which nobody calls their own business` }
  }
  /* One long shout, or three short ones in a row. Deliberately not
     "any run of capitals": HMRC, VAT, CQC and MOT are how people
     actually write, and a guard that refuses "HMRC VAT deadlines"
     would be refusing good letters to protect against a bad one. */
  const shouted = body.match(/\b[A-Z]{6,}\b|\b[A-Z]{3,}(?:\s+[A-Z]{3,}){2,}\b/)
  if (shouted) return { ok: false, why: `shouts "${shouted[0].trim()}" in capitals` }

  /* A name moves the record into a lawful basis this programme has not
     been assessed for. Same rule as the clause. */
  if (/\b(mr|mrs|ms|miss|dr)\b\.?\s+[A-Z]/i.test(body)) {
    return { ok: false, why: 'names a person' }
  }

  /* Every digit has to have come from somewhere, and in a letter the
     only somewhere is the clause itself. A first contact that quotes a
     saving nobody measured is the fastest way to be wrong in writing. */
  const material = String(clause ?? '')
  const invented = (body.match(/\d+/g) ?? []).filter((n) => !material.includes(n))
  if (invented.length) {
    return { ok: false, why: `uses a number nobody supplied: ${invented.join(', ')}` }
  }

  /* The observation is the necessity limb of LIA-2026-08-v1 3. A letter
     that dropped it is a letter we are not assessed to send. */
  if (clause && !norm(body).includes(norm(clause).slice(0, 40))) {
    return { ok: false, why: 'the observation the letter was built on is not in it' }
  }

  return { ok: true, body, paragraphs: paras }
}

/* ---------- the short email: AI tells (PLAN-2026-12) ---------- */
/*
   The first real sends are short plain-text emails to one named person
   at a company, written to business/18-sales-conversation/playbook.md.
   The complaint that started this was simple: the old drafts read like
   a machine wrote them. These are the marks that give that away, as
   rules a draft can fail rather than advice a model can ignore.

   Separate from BANNED above on purpose. BANNED guards the register
   letter, which may not hedge at all because it may only state what
   was observed. A cold email is allowed an honest guess ("when we see
   that, the founder is usually still building the lists"), so the
   hedge rule does not carry over. Everything else that reads as a
   template does.

   Each entry is [pattern, what it reads as]. Exported so the content
   drafter (Session A) and the CLI lint the same way.
*/
export const AI_TELLS = [
  [/—|\s–\s|\s--\s/, 'an em dash, the commonest mark of machine-written text'],
  [/!/, 'an exclamation mark'],
  [/\p{Extended_Pictographic}/u, 'an emoji'],
  [/\*\*[^*]+\*\*|__[^_]+__/, 'bold markup in a plain-text email'],
  [/\bi\s+hope\b|\bhope\s+(?:this|you(?:'re|\s+are)?)\b/i, '"I hope", the stock opener'],
  [/\b(?:came|stumbled)\s+across\b/i, '"came across", which narrates the research'],
  [/\bi\s+(?:noticed|was\s+impressed)\b|\bcaught\s+my\s+eye\b/i, '"I noticed", the recognised automation opener'],
  [/\breach(?:ing|ed)?\s+out\b/i, '"reaching out"'],
  [/\bquick\s+question\b/i, '"quick question"'],
  [/\b(?:just\s+)?(?:following|checking)\s+(?:up|in)\b|\bbump(?:ing)?\s+(?:this|it)\b/i, '"just following up", which adds nothing'],
  [/\btouch(?:ing)?\s+base\b|\bcircle\s+back\b/i, 'corporate filler ("touch base", "circle back")'],
  [/\bi\s+wanted\s+to\b|\bi'?d\s+love\s+to\b|\bexcited\s+to\b/i, 'eager filler ("I wanted to", "I\'d love to")'],
  [/\bleverag(?:e|es|ed|ing)\b/i, '"leverage"'],
  [/\bstreamlin(?:e|es|ed|ing)\b/i, '"streamline"'],
  [/\bseamless(?:ly)?\b/i, '"seamless"'],
  [/\bgame[\s-]?chang(?:er|ing)\b/i, '"game-changer"'],
  [/\bunlock(?:s|ed|ing)?\b/i, '"unlock"'],
  [/\belevat(?:e|es|ed|ing)\b/i, '"elevate"'],
  [/\bempower(?:s|ed|ing)?\b/i, '"empower"'],
  [/\brobust\b/i, '"robust"'],
  [/\bcutting[\s-]edge\b/i, '"cutting-edge"'],
  [/\brevolutioni[sz](?:e|es|ed|ing)\b/i, '"revolutionise"'],
  [/\bsupercharg(?:e|es|ed|ing)\b/i, '"supercharge"'],
  [/\bdelv(?:e|es|ing)\b/i, '"delve"'],
  [/\blandscape\b/i, '"landscape"'],
  [/\bin\s+today'?s\b|\bfast[\s-]paced\b/i, '"in today\'s fast-paced…"'],
  [/\bsynerg(?:y|ies)\b|\btransformative\b|\bharness(?:es|ing)?\b/i, 'brochure words ("synergy", "transformative", "harness")'],
  [/\bnot\s+(?:just|only|merely)\b[^.?\n]{1,80}?\bbut\b/i, 'the "not just X but Y" construction'],
  [/\bit'?s\s+not\s+(?:about\s+)?[^.,;\n]{1,40}[,;]\s*it'?s\b/i, 'the "it\'s not X, it\'s Y" construction'],
]

/* Three adjectives in a row ("faster, smarter and simpler") is the other
   rhythm people now read as generated. Without a parser the honest test
   is the suffix: all three must look like adjectives, so a list of
   nouns ("research, calls and CRM updates") passes. */
const ADJ = /(?:ive|ful|less|able|ible|ous|ic|ent|ant|ary|er|est|ly)$/i
function adjectiveTriad(text) {
  const re = /\b([a-z]+),\s+([a-z]+),?\s+(?:and|or)\s+([a-z]+)\b/gi
  for (const m of String(text ?? '').matchAll(re)) {
    if ([m[1], m[2], m[3]].every((w) => w.length > 3 && ADJ.test(w))) return m[0]
  }
  return null
}

/* Every tell found, not just the first: the CLI shows a person the whole
   list so one edit fixes the draft, and the writer stage records them. */
export function aiTells(text) {
  const t = String(text ?? '')
  const found = []
  for (const [re, why] of AI_TELLS) if (re.test(t)) found.push(why)
  const triad = adjectiveTriad(t)
  if (triad) found.push(`a run of three adjectives ("${triad}")`)
  if ((t.match(/\?/g) ?? []).length > 1) found.push('more than one question')
  return found
}

/* ---------- the short email: shape ---------- */
/*
   The rules from the playbook that a machine can hold a draft to. Taste
   stays with Alex, who approves every send; this is what makes the draft
   worth his time to read.

   The footer (who we are, the company number, the opt-out line) is added
   by the template and is not part of the body checked here, so its
   words do not count and its link is allowed.

   step: 1 is the first email, 2 the new-angle follow-up, 3 close the loop.
   Steps 1 and 2 must ask exactly one question, because the question is
   the call to action. Step 3 may ask none: "reply 'later'" is an ask.
*/
export const EMAIL_SLOTS = ['{first_name}', '{company}']

/* The founder's published proof, worded as the site words it (About.jsx).
   A number from here may appear in any email without per-lead evidence,
   because it is about us, not them. Anything else must be in the
   evidence. HPE is named only as where the figures come from. */
export const PROOF_FACTS = [
  '$11.8m new revenue driven by an agentic AI CRM (HPE)',
  '+60% portfolio revenue growth year on year from AI-managed sales incentives and coaching (HPE)',
  '560 hours saved, combined, across a sales team of 90 people, by reporting automation and an AI assistant Alex built (HPE)',
  'two years building AI solutions for enterprise sales teams',
].join('; ')

/* Words that describe where a trigger was seen rather than what it is.
   The body need not repeat them; it must repeat the thing itself. */
const TRIGGER_FILLER = new Set(['this', 'that', 'their', 'they', 'with', 'from', 'have', 'week', 'month',
  'page', 'posted', 'post', 'careers', 'board', 'site', 'website', 'listed', 'filing', 'announced', 'recently'])

export function lintEmail(raw, { trigger = null, evidence = '', step = 1, settings, company = null } = {}) {
  const problems = []
  const subject = String(raw?.subject ?? '').trim()
  const body = String(raw?.body ?? '').trim()
  if (!body) return ['the email is empty']

  const s = clampSettings(settings ?? {})

  /* Subject: short, lower case, looks like it came from a colleague. */
  if (step === 1) {
    if (!subject) problems.push('no subject line')
    else {
      const sw = subject.split(/\s+/).length
      if (sw > 5) problems.push(`subject is ${sw} words; keep it to 2 to 4`)
      if (/[A-Z]/.test(subject.replace(/\{[^}]*\}/g, ''))) problems.push('subject has capitals; write it in lower case')
      if (/^\s*(?:re|fwd?)\s*:/i.test(subject)) problems.push('subject fakes a thread ("re:")')
    }
  }

  const words = body.replace(/\{[^}]*\}/g, 'x').split(/\s+/).filter(Boolean).length
  if (words < s.email_min_words) problems.push(`too short to say anything (${words} words)`)
  if (words > s.email_max_words) problems.push(`too long for a cold email (${words} words; aim for 40 to 80)`)

  for (const why of aiTells(`${subject}\n${body}`)) problems.push(why)

  const questions = (body.match(/\?/g) ?? []).length
  if (step !== 3 && questions === 0) problems.push('asks nothing, so there is no easy way to reply')

  if (/https?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:com|co\.uk|io|ai|agency|net|org)\b/i.test(body)) {
    problems.push('has a link; the first emails go out with none')
  }

  const slot = body.match(/\{[^}]{0,40}\}/g)?.find((m) => !EMAIL_SLOTS.includes(m))
  if (slot) problems.push(`left a merge field behind: ${slot}`)

  const placeholder = body.match(/\[[^\]\n]{3,}\]/)
  if (placeholder) problems.push(`a placeholder is still in it: ${placeholder[0].slice(0, 50)}`)

  if (/^\s*dear\b/i.test(body)) problems.push('"Dear…" is a letter, not an email to a founder')
  if (/\b(?:kind|warm|best)\s+regards\b|\byours\s+(?:sincerely|faithfully)\b/i.test(body)) {
    problems.push('signs off inside the body; the template signs it "Alex"')
  }

  const suffixed = body.match(/[A-Z][\w'&.]*(?:\s+[A-Z][\w'&.]*)*\s+(?:Ltd|Limited|PLC|LLP)\b/)
  if (suffixed) problems.push(`uses the legal suffix in "${suffixed[0]}", which nobody calls their own company`)

  /* A number the reader can check must have come from the evidence.
     "20 minutes" is an offer, not a claim, so lengths of time pass. */
  const material = `${evidence ?? ''} ${trigger ?? ''} ${PROOF_FACTS}`
  const claims = body.replace(/\b\d{1,3}\s*(?:-|to)?\s*\d{0,3}\s*(?:min(?:ute)?s?|hours?|days?|weeks?)\b/gi, '')
  const known = new Set(material.match(/\d+(?:[.,]\d+)?/g) ?? [])
  const invented = (claims.match(/\d+(?:[.,]\d+)?/g) ?? []).filter((n) => !known.has(n))
  if (invented.length) problems.push(`uses a number nobody supplied: ${invented.join(', ')}`)

  /* A time put on THEIR work is a claim, in digits or in words: "your
     consultants spend twenty minutes on prep" is invented unless the
     evidence says so. An offer ("worth 20 minutes?") is a question and
     passes; so does a length of time the evidence gives. */
  const NUMWORD = '(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|ninety|a few|several|half an?|half the|a couple of|\\d{1,3}(?:\\s*(?:-|to)\\s*\\d{1,3})?)'
  const DURATION = new RegExp(`\\b${NUMWORD}\\s+(?:minutes?|mins?|hours?|hrs?|days?|afternoons?|mornings?|weeks?)\\b`, 'gi')
  const told = norm(material)
  for (const sentence of body.split(/(?<=[.!?])\s+|\n+/)) {
    if (sentence.trim().endsWith('?')) continue
    for (const m of sentence.match(DURATION) ?? []) {
      if (/^(?:a|an|one)\s+(?:minute|day|week)s?$/i.test(m.trim()) && !/\b(?:spend|spends|spent|takes?|took|lose|loses|lost|eats?|go(?:es)? on|went on|burns?)\b/i.test(sentence)) continue
      if (!told.includes(norm(m))) problems.push(`puts a time on their work that nobody measured: "${m.trim()}"`)
    }
  }

  /* Their output weighed against their size ("a lot for a team of 8",
     "a lot to carry with just two directors"). On 9 December every email
     to a small firm opened this way, because the prompts' examples did:
     side by side they read as one template. */
  const SIZE_LOAD = /\b(?:a lot|too much|plenty|a big (?:promise|ask|job)|quite a (?:lot|load))\b[^.?!\n]*?\b(?:team of|for (?:just |only )?(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b|(?:just|only) (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b|directors?\b|people\b)/i
  const load = body.match(SIZE_LOAD)
  if (load) problems.push(`weighs their output against their size ("${load[0].trim()}"): it reads as the template every small-firm email used`)

  /* Sizing up their work for them ("is a lot to coordinate", "a long
     chain to manage"), with or without a headcount. The emails that had
     no trigger all reached for it, after reading their services back. */
  const SIZE_UP = /\b(?:is|are|that's|that is|it's|it is)\s+(?:quite\s+)?(?:a lot|a long chain|a big (?:promise|job|ask)|plenty|a heavy load)\s+(?:to|for)\b[^.?!\n]*/i
  const sized = !load && body.match(SIZE_UP)
  if (sized) problems.push(`sizes up their work for them ("${sized[0].trim()}"): say what happens in it instead`)

  /* A list of three jobs or tools ("account research, CRM logging and
     message drafts", "Sage, Xero and QuickBooks"). The prompt bans it;
     on 10 December the line on what Alex does slid into one anyway,
     and the critic read it as an AI SDR tool every time. */
  /* An item never starts with a joining word: "for HPE's sales teams,
     and the research and CRM updates" is two clauses, not three things. */
  const ITEM = "(?!(?:and|or|but|so|then|because|which|who|while)\\b)[\\w'’-]+(?: [\\w'’-]+){0,2}"
  const LIST3 = new RegExp(`(?<![\\w'’-])${ITEM}, ${ITEM},? (?:and|or) [\\w'’-]+`, 'i')
  /* "Who writes up the calls for it, the consultants or you?" is an
     either/or question, the way people talk: a question ending "or you"
     (them, yourself) is let through. "Do you quote, scope or invoice
     it?" is still a list. */
  const list3 = body.split(/(?<=[.?!])\s+|\n+/)
    .map((sentence) => { const m = sentence.match(LIST3); return m && !(/\?\s*$/.test(sentence) && /,? or (?:you|yourself|yourselves|them|him|her|me|us)$/i.test(m[0])) ? m : null })
    .find(Boolean)
  if (list3) problems.push(`lists three things ("${list3[0].trim().slice(0, 80)}"): pick the one that matters to them`)

  /* A general claim about their trade as the opener ("Remedial quotes
     usually stall between the survey and the price"). On 9 December
     three emails in a row opened this way, copying a prompt example. */
  const opener = body.replace(/^\s*hi\s+\{?first_name\}?\s*,?\s*/i, '').split(/(?<=[.?!])\s+|\n+/).find((x) => x.trim()) ?? ''
  const STOCK_GUESS = /\b(?:usually|often|typically|always|tends? to|seems? to)\b[^.?!\n]*?\b(?:stall(?:s|ed)?|get(?:s)? (?:stuck|sticky|held up|messy)|slow(?:s)? down|pile(?:s)? up|bottlenecks?)\b/i
  /* By the afternoon the openers had moved on to "Selling to networks
     like Velocity usually involves...", "the visit is usually the easy
     part": the same claim about their trade, with no stall in it. Any
     generalisation in the first line is that opener. */
  const GENERAL = /\b(?:usually|typically|tends? to|generally|normally|more often than not|in most (?:cases|firms|companies))\b/i
  const stock = opener.match(STOCK_GUESS) ?? opener.match(GENERAL)
  if (stock) problems.push(`opens on a general claim about their trade ("${opener.trim().slice(0, 90)}"): every AI email opens that way now; open on a detail of theirs`)
  /* "Wanderlust produces bespoke destination microsites..." The prompt
     has always said never to open on their name or their website; on 12
     December the model still did. A name in the opener reads as a mail
     merge, and "Your website" as a scrape. */
  const firstWord = String(company ?? '').trim().split(/\s+/)[0]
  if (firstWord && firstWord.length >= 3 && new RegExp(`^\\W*${firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(opener.trim())) {
    problems.push(`opens on their company name ("${opener.trim().slice(0, 60)}"): open on the detail itself`)
  } else if (/^\W*(?:your|on your)\s+(?:web\s*site|site|homepage)\b/i.test(opener.trim())) {
    problems.push(`opens on their website ("${opener.trim().slice(0, 60)}"): open on the detail itself`)
  }

  /* Alex described in vendor words ("the kind of job I build agents
     for", "I set up automation that", "our platform"). On 10 December
     Alex read that line as the most AI part of every email: a sentence
     about him says what he'd do in plain words, or that he spent two
     years building AI tools for sales teams. */
  const SELF = /(?:^|[^\w'’])(?:i|i'm|i’m|i've|i’ve|i'd|i’d|i'll|i’ll|we|we're|we’re|we've|we’ve|our|my)\b/i
  const VENDOR = /\b(?:agents?|agentic|solutions?|platforms?|automat\w*|ai[- ]powered|workflows?|end[- ]to[- ]end)\b/i
  for (const sentence of body.split(/(?<=[.?!:;])\s+|\n+/)) {
    const v = SELF.test(sentence) && sentence.match(VENDOR)
    if (v) { problems.push(`talks about Alex in vendor words ("${v[0]}"): say what he'd do in plain words`); break }
  }
  /* "...and now I do the same for smaller firms: getting those proposals
     written up." The job hung off the line about him after a colon was
     the shape of nearly every email on 11 December: say the job in a
     sentence of its own. A colon before HPE ("Bit of background: two
     years at HPE") is fine. */
  const hung = body.match(/\bHPE\b[^.?!\n]*:\s*\S[^.?!\n]*/)
  if (hung) problems.push(`hangs the job off the line about Alex after a colon ("${hung[0].slice(0, 80)}"): say the job in a sentence of its own`)

  /* The trigger is why this person and why now. Paraphrase is fine, so
     the test is that most of its content words made it into the body. */
  if (trigger && step === 1) {
    const content = norm(trigger).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !TRIGGER_FILLER.has(w))
    const have = norm(body)
    const hit = content.filter((w) => have.includes(w)).length
    if (content.length && hit < Math.min(2, content.length)) problems.push('the trigger (why them, why now) is not in it')
  }

  return problems
}

export function validateEmail(raw, opts = {}) {
  const problems = lintEmail(raw, opts)
  return problems.length ? { ok: false, why: problems[0], problems } : { ok: true, problems: [] }
}

/* ---------- register facts, from rows ---------- */

export function buildFacts(rules, lead) {
  const out = []
  const years = lead?.trading_years ?? null
  const industry = lead?.industry ?? null
  const hasSite = Boolean(lead?.website)

  for (const r of Array.isArray(rules) ? rules : []) {
    if (r?.min_trading_years != null && (years == null || years < r.min_trading_years)) continue
    if (r?.max_trading_years != null && (years == null || years > r.max_trading_years)) continue
    if (r?.requires_website === true && !hasSite) continue
    if (r?.requires_website === false && hasSite) continue
    if (r?.requires_industry === true && !industry) continue
    if (r?.requires_industry === false && industry) continue

    const fill = (s) => String(s ?? '')
      .split('{years}').join(String(years ?? ''))
      .split('{industry}').join(String(industry ?? ''))

    out.push({
      key: r.key,
      fact: fill(r.fact_template),
      angle: String(r.angle ?? ''),
      evidence: fill(r.evidence_template),
    })
  }
  return out
}

/* ---------- what the page source gives away ---------- */
/*
   Matched here rather than asked of a model, because a script tag is a
   fact and a model's opinion about one is not. A pattern that will not
   compile is skipped and reported: one bad row in a table anybody can
   edit must not take the run down.
*/
export function detectSignals(signals, html) {
  const found = []
  const keys = []
  const notes = []
  for (const s of Array.isArray(signals) ? signals : []) {
    try {
      if (new RegExp(s.pattern, s.flags || 'i').test(html)) {
        found.push(s.description)
        /* The key as well as the prose. The description is what the
           scout reads; the key is what the score is computed from, and
           a score has to be able to show what matched. */
        if (s.key) keys.push(s.key)
      }
    } catch {
      notes.push(`page signal "${s?.key}" has a pattern that will not compile — skipped`)
    }
  }
  return { found, keys, notes }
}

/* ---------- the editor reading the draft ---------- */
/*
   The reviewer's ONLY moves are accept and revise. It may not reject.

   That asymmetry is deliberate. By the time a clause reaches review it
   has already passed every guard: its quote is on the page, its digits
   came from the material, it names nobody, it is the right shape. A
   reviewer that could veto that would be re-litigating checks that
   already ran, and the over-strict editor that refused the first four
   leads of the day is what happens when a judging agent is handed a
   veto and no floor.

   So an objection it cannot turn into a better sentence becomes a note
   on the record instead - visible in the argument log, in front of a
   person at the gate, which is where "this reads badly to me" belongs.
*/
export function validateReview(raw) {
  if (!raw || typeof raw !== 'object') {
    /* A reviewer that answered nothing usable must not cost us a draft
       that already passed. Silence is acceptance. */
    return { accept: true, note: 'the reviewer did not answer usably, so the draft stands' }
  }
  const verdict = String(raw.verdict ?? '').trim().toLowerCase()
  const change = String(raw.change ?? '').trim()
  const note = String(raw.because ?? raw.note ?? '').trim()

  if (verdict !== 'revise') return { accept: true, note }
  if (!change) {
    return { accept: true, note: note || 'asked for a revision without saying what to change' }
  }
  return { accept: false, change, note }
}

/* Which of the two sentences ships.

   The revision only wins if it passed every guard. A revision that
   broke one is not a reason to lose the draft we already had - the
   loop exists to improve output, and a version of it that can reduce
   output is worse than not having it. */
export function chooseDraft(original, revised) {
  if (revised && revised.ok) return { clause: revised, revised: true }
  return {
    clause: original,
    revised: false,
    why: revised ? (revised.why || 'the revision did not pass') : 'no revision was produced',
  }
}

/* Substituted after the checks, never before, so that a model which
   tried to write a name of its own could not hide behind the one we
   were going to put there anyway. */
export function fillLetter(body, name) {
  return String(body ?? '').split(BUSINESS_SLOT).join(String(name ?? '').trim() || 'your business')
}

/* ---------- the negotiation ---------- */
/*
   The loop the three agents argue in, with the model calls injected.

   It lives here rather than in index.ts for one reason: index.ts needs
   Deno and cannot be run on a machine that only has Node, so anything
   inside it is verified by deploying and hoping. The handoff between
   the editor and the writer is the part of this system with the most
   ways to go subtly wrong - promoting a refused angle, looping forever,
   losing the reason a lead failed - and it is much too important to be
   tested by watching the live queue.

   So the agents are callbacks, the loop is pure, and scripts/check-outreach-guards.mjs
   drives it with fakes.
*/
export async function negotiate({
  angles, summary, maxRounds, maxRevisions,
  callEditor, callStrategist, callWriter, callReview, onRound,
}) {
  const refusals = []
  let why = 'no round produced a clause'

  /* WHAT GOES ON THE RECORD

     `said` is the model's reply exactly as it came back - not a summary of
     it, not the fields we kept. The argument log is for a person reading
     what the agents actually said to each other, and a paraphrase written
     by this file would be one more voice in the room pretending to be
     theirs.

     `reason` is only ever this file's own verdict: a guard that refused
     something, a fallback that kicked in. It is null whenever the move is
     simply the agent speaking, because then the words are already in
     `said` and repeating them is the summary we are trying not to write.

     `to` is who the message goes to next, so the log reads as a
     conversation rather than a list. */
  const said = (x) => (x && typeof x.raw === 'string' ? x.raw : null)
  const afterEditor = callStrategist ? 'strategist' : 'writer'
  const afterWriter = callReview ? 'editor' : 'letter'

  for (let round = 1; round <= maxRounds; round++) {
    const e = await callEditor({ angles, summary, refusals, round })
    if (!e.ok) {
      await onRound?.({ round, agent: 'editor', to: 'scout', model: e.model, decision: 'promoted_nothing',
        said: said(e), reason: e.because })
      return { ok: false, why: e.because || 'the editor promoted nothing', rounds: round, refusals }
    }
    await onRound?.({
      round, agent: 'editor', to: afterEditor, model: e.model, decision: 'promoted',
      angle_key: e.angle.key, said: said(e),
      reason: said(e) ? null : [e.because, e.brief && `brief: ${e.brief}`].filter(Boolean).join(' — '),
    })

    /* The step between choosing a true thing and phrasing it. Without
       it the writer decides what the observation means in the same
       breath as deciding how it sounds, and what comes out is a
       paraphrase with a hedge on it - sales-language.md §1.

       A strategist that fails does NOT cost the lead. The clause guards
       still hold, the editor's brief is still a brief, and losing a
       business because a fourth model had a bad minute would be a worse
       trade than one flatter sentence. */
    let hook = null
    if (callStrategist) {
      const raw = await callStrategist({ angle: e.angle, brief: e.brief ?? '', round })
      const v = validateHook(raw && raw.parsed)
      if (v.ok) {
        hook = v
        await onRound?.({
          round, agent: 'strategist', to: 'writer', model: raw && raw.model, decision: 'framed',
          angle_key: e.angle.key, said: said(raw),
          reason: said(raw) ? null : `${v.tension} — they would recognise: ${v.recognition}`,
        })
      } else {
        await onRound?.({
          round, agent: 'strategist', to: 'writer', model: raw && raw.model, decision: 'no_hook',
          angle_key: e.angle.key, said: said(raw), reason: v.why,
        })
      }
    }

    const w = await callWriter({ angle: e.angle, brief: e.brief ?? '', hook, round })
    if (w.ok) {
      await onRound?.({ round, agent: 'writer', to: afterWriter, model: w.model, decision: 'wrote',
        angle_key: e.angle.key, said: said(w), reason: said(w) ? null : w.observation })

      /* ---- refinement: the editor now reads the SENTENCE ---- */
      let clause = w
      let revisions = 0
      while (callReview && revisions < (maxRevisions || 0)) {
        const rv = await callReview({ angle: e.angle, brief: e.brief ?? '', draft: clause, round })
        const verdict = validateReview(rv && rv.parsed)

        if (verdict.accept) {
          await onRound?.({
            round, agent: 'editor', to: 'letter', model: rv && rv.model, decision: 'accepted',
            angle_key: e.angle.key, said: said(rv),
            reason: said(rv) && rv.parsed ? null : (verdict.note || 'the sentence does the job'),
          })
          break
        }

        await onRound?.({
          round, agent: 'editor', to: 'writer', model: rv && rv.model, decision: 'asked_for_a_change',
          angle_key: e.angle.key, said: said(rv), reason: said(rv) ? null : verdict.change,
        })

        const rw = await callWriter({
          angle: e.angle, brief: e.brief ?? '', hook, round,
          revise: { previous: clause.observation, change: verdict.change },
        })
        const picked = chooseDraft(clause, rw)
        revisions++

        if (picked.revised) {
          clause = picked.clause
          await onRound?.({
            round, agent: 'writer', to: 'editor', model: rw.model, decision: 'revised',
            angle_key: e.angle.key, said: said(rw), reason: said(rw) ? null : rw.observation,
          })
        } else {
          /* The objection stands on the record even though the sentence
             did not change. A person reads it at the gate. */
          await onRound?.({
            round, agent: 'writer', to: 'editor', model: rw && rw.model, decision: 'revision_failed',
            angle_key: e.angle.key, said: said(rw),
            reason: `${picked.why} — keeping the earlier draft, which the editor wanted changed: ${verdict.change}`,
          })
          break
        }
      }

      return { ok: true, clause, angle: e.angle, hook, rounds: round, revisions, refusals }
    }

    /* A refusal is the writer speaking, so its words are the record. A
       rejection is a guard overruling the writer, so the guard's reason
       is. */
    await onRound?.({
      round, agent: 'writer', to: 'editor', model: w.model,
      decision: w.refused ? 'refused' : 'rejected', angle_key: e.angle.key,
      said: said(w), reason: w.refused && said(w) ? null : w.why,
    })
    why = w.why ?? 'the writer produced nothing usable'

    /* Only a REASONED refusal sends the editor back for another case.
       A clause that broke a shape rule is the writer's mistake and not
       the angle's; re-promoting the same angle would be the right move
       and is not worth a second model call to hear the same brief, so
       it stops here and the lead is retried on a later tick. */
    if (!w.refused) return { ok: false, why, rounds: round, refusals }
    refusals.push({ key: e.angle.key, why })
  }

  return { ok: false, why, rounds: maxRounds, refusals }
}
