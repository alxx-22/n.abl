/* ============================================================
   Stand-in content engine for the UI walkthrough (e2e-ui.mjs).

   The Content tab reads the content_ tables and acts through the
   content_ functions and the content-engine edge function. This file
   gives mock-supabase.mjs the rows, the functions and the edge function
   it needs, so the tab is driven by the real supabase-js client.

   The functions refuse on the same conditions as the database, with the
   same sentences, using the lifecycle's own move table. It is NOT a
   second implementation of the database: check-content-schema.mjs proves
   the real one in Postgres. What matters here is that a test of "the gate
   stops an approval" cannot pass while the stand-in lets it through.

   The pieces are made up for the test; the words avoid every figure the
   checks would refuse, except in the one piece written to be refused.
   ============================================================ */

import { canMove } from '../supabase/functions/content-engine/lifecycle.mjs'
import { STYLES, STYLE_BY_ID } from '../supabase/functions/content-engine/styles.mjs'
import { needsMedia } from '../supabase/functions/content-engine/publish.mjs'
import { handle as connectHandle } from '../supabase/functions/content-connect/handler.mjs'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

const DAY = 86_400_000
const at = (days, hour = 9) => { const d = new Date(Date.now() + days * DAY); d.setHours(hour, 0, 0, 0); return d.toISOString() }
/* The next weekday on or after `from` days ahead that is in the cadence (ISO weekdays). */
function nextCadenceDay(from, days = [2, 3, 4]) {
  for (let i = from; i < from + 14; i++) {
    const d = new Date(Date.now() + i * DAY)
    if (days.includes(((d.getDay() + 6) % 7) + 1)) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  return null
}

const BRAND = 'cb-nabl'
const P = { A: 'cp-a', B: 'cp-b', C: 'cp-c', D: 'cp-d', E: 'cp-e', F: 'cp-f' }
/* Alex's own brand (brand-memory-alex.json): on camera, in the first
   person, building on n.abl's memory. Its accounts have real UUIDs, as
   content-connect refuses any other kind of account id. */
export const ALEX = 'cb-alex'
const ALEX_MEMORY = JSON.parse(readFileSync(new URL('../business/19-content/brand-memory-alex.json', import.meta.url), 'utf8'))
export const ALEX_INSTAGRAM = '7d2f6a40-3c1e-4b8a-9f61-2a5c0e4d8b17'

const FRIDAY_POST = `Friday, twenty to five. The call went well, and you said you would send the proposal on Monday.

On Monday something else is on fire. By Wednesday the buyer has spoken to someone else.

Follow-ups rarely slip because a seller forgets. They slip in the gap between the call and the CRM: the notes are in a notebook, the next step is in your head, and nothing reminds you.

Three small fixes:
1. Write the next step before you leave the call, with a date.
2. Let the CRM draft the follow-up from your notes, for you to check and send.
3. Read every open next step on Friday morning, not Monday.

That gap is the part we build software for.`

export function contentFixtures() {
  const item = (o) => ({
    brand_id: BRAND, angle: null, audience: null, notes: null, source_urls: [], campaign_id: null, objective: null,
    origin: 'person', why: null, hook_options: [], brief: null, research: null, critique: null, auto_revisions: 0,
    critiqued: false, failed_step: null, failure: null, suggested_for: null, scheduled_for: null, published_url: null,
    published_at: null, style: null, posts_made_at: null, created_by: 'u-team', created_at: at(-6), updated_at: at(-1), state_changed_at: at(-1), ...o,
  })
  const account = (o) => ({
    brand_id: BRAND, handle: null, external_id: null, token_secret: null, token_set_at: null, token_expires_at: null,
    last_error: null, last_ok_at: null, active: true, auth_kind: null, connected_by: null, connect_note: null, connect_note_at: null, created_at: at(-40), updated_at: at(-1), ...o,
  })
  const post = (o) => ({
    brand_id: BRAND, account_id: null, external_id: null, url: null, link_slug: null, attempts: 0, run_after: at(-1), claimed_at: null,
    error: null, published_at: null, metrics_at: null, created_by: null, created_at: o.published_at ?? at(-1), updated_at: at(-1), ...o,
  })
  let metricSeq = 1
  const metric = (o) => ({
    id: metricSeq++, impressions: null, reach: null, reactions: null, comments: null, shares: null, saves: null, clicks: null,
    video_views: null, watch_seconds: null, followers: null, profile_visits: null, entered_by: o.source === 'by_hand' ? 'u-team' : null, ...o,
  })
  const version = (o) => ({
    brand_id: BRAND, title: null, hashtags: [], first_comment: null, structure: null, author: 'agent:adapt', author_id: null,
    is_current: true, issues: [], checked_at: at(-1, 10), fingerprint: null, review: null, created_at: at(-1, 10), ...o,
  })

  return {
    content_brand: [
      { id: BRAND, slug: 'nabl', name: 'n.abl', profile: { camera: 'faceless', person: 'we' }, created_at: at(-30), updated_at: at(-30) },
      { id: ALEX, slug: 'alex', name: ALEX_MEMORY.brand.name, profile: { ...ALEX_MEMORY.brand.profile }, created_at: at(-1), updated_at: at(-1) },
    ],
    content_pillar: [...[
      ['A', 'Education', 0.25, 'Teach one useful thing about AI, automation or data in a sales team, so the reader can act on it.'],
      ['B', 'Problem identification', 0.2, 'Name a cost the reader recognises in their own week: the admin, the follow-ups, the report.'],
      ['C', 'Solutions and demonstrations', 0.2, 'Show the thing working: a demo, a walk-through, a before and after labelled as illustrative.'],
      ['D', 'Thought leadership', 0.15, 'A considered view on how AI should be built into a small business, with the reasoning shown.'],
      ['E', 'Brand and authority', 0.1, 'Why n.abl can be trusted with the work, from approved claims only.'],
      ['F', 'Commercial', 0.1, 'Ask for the conversation: the free discovery call and what happens on it.'],
    ].map(([code, name, share, purpose]) => ({ id: P[code], brand_id: BRAND, code, name, purpose, topics: [], target_share: share, active: true })),
    ...ALEX_MEMORY.pillars.map((x) => ({ id: `cp-alex-${x.code.toLowerCase()}`, brand_id: ALEX, code: x.code, name: x.name, purpose: x.purpose, topics: x.topics ?? [], target_share: x.target_share, active: true }))],

    content_item: [
      item({
        id: 'ci-7', style: 'story', code: 'c0007', title: 'Why follow-ups slip on a Friday', format: 'post', platforms: ['linkedin', 'linkedin_page'],
        pillar_id: P.B, objective: 'engagement', state: 'awaiting_approval', angle: 'The follow-up is lost between the call and the CRM, not in the seller\'s head.',
        audience: 'Sales leads at B2B start-ups', state_changed_at: at(0, 8),
        brief: {
          key_message: 'Follow-ups slip in the gap between the call and the CRM.', audience: 'Sales leads at B2B start-ups',
          problem: 'Promised follow-ups go out late or not at all.', methodology: { id: 'pas', why: 'The reader knows the problem; agitating it lands the fix.' },
          hook: 'Friday, twenty to five.', hook_type: 'scene', outline: ['The Friday promise', 'Why it slips', 'Three small fixes'],
          think: 'It is the gap, not me', feel: 'recognised', do: 'fix the Friday habit',
          cta: { type: 'none', text: '' }, visual: { type: 'photo', description: 'A desk at the end of a Friday: a notebook open beside a closed laptop.', on_image_text: '' },
          success: 'Comments naming where their own follow-ups slip.',
        },
        research: { summary: 'No sources were given, so the piece rests on the brand memory and makes no factual claims.', facts: [], risks: [], questions: [] },
      }),
      item({
        id: 'ci-6', style: 'demo', code: 'c0006', title: 'What an agentic CRM does on a Monday morning', format: 'script', platforms: ['tiktok', 'youtube'],
        pillar_id: P.C, objective: 'consideration', state: 'awaiting_approval', state_changed_at: at(-1, 15),
        brief: { key_message: 'The CRM brings each seller the next deal to work on.', audience: 'Founders who still sell', problem: 'Monday starts with a spreadsheet.',
          methodology: { id: 'demo', why: 'Showing beats telling.' }, hook: 'This is what my CRM did before I opened it.', hook_type: 'demonstration',
          cta: { type: 'soft', text: 'See how it works on nabl.agency.' }, visual: { type: 'screen_recording', description: 'The CRM\'s Monday list, filmed over the shoulder.' }, seconds: 45 },
      }),
      item({
        id: 'ci-8', style: 'checklist', code: 'c0008', title: 'Five questions to ask before you buy a CRM', format: 'carousel', platforms: ['instagram', 'linkedin'],
        pillar_id: P.A, objective: 'education', state: 'awaiting_approval', state_changed_at: at(0, 7),
      }),
      item({ id: 'ci-5', style: 'mistake', code: 'c0005', title: 'Five places a sales week leaks time', format: 'carousel', platforms: ['instagram', 'linkedin'], pillar_id: P.A, objective: 'education', state: 'draft', state_changed_at: at(0, 7) }),
      item({
        id: 'ci-4', style: 'question', code: 'c0004', title: 'Ask the comments: where does your week go?', format: 'post', platforms: ['linkedin'], pillar_id: P.F, objective: 'engagement',
        state: 'idea', origin: 'agent', why: 'Commercial is the pillar furthest behind its share this month.',
        hook_options: ['Where did this week go?', 'Name the one task you would hand over tomorrow.'], suggested_for: nextCadenceDay(1),
      }),
      item({ id: 'ci-3', style: 'opinion', code: 'c0003', title: 'Close deals, not tabs', format: 'post', platforms: ['linkedin'], pillar_id: P.D, state: 'scheduled', scheduled_for: at(2, 8), state_changed_at: at(-1) }),
      item({ id: 'ci-2', style: 'teardown', code: 'c0002', title: 'The spreadsheet that runs the pipeline', format: 'post', platforms: ['linkedin'], pillar_id: P.B, state: 'published', published_url: 'https://www.linkedin.com/feed/update/urn:li:activity:0000000000000000001/', published_at: at(-4, 8), state_changed_at: at(-4, 8), posts_made_at: at(-4, 8) }),
      item({ id: 'ci-1', style: 'explainer', code: 'c0001', title: 'What the CRM vendors will not tell you', format: 'article', platforms: ['linkedin'], pillar_id: P.D, state: 'failed', failed_step: 'research', failure: 'The source could not be read: it is not a web page (a PDF or a file cannot be read yet).', source_urls: ['https://example.com/report.pdf'], state_changed_at: at(-2) }),
      /* From the test (distribution): three out and measured, one whose posts did not go out. */
      item({ id: 'ci-11', style: 'myth', code: 'c0011', title: 'Myth: a CRM needs a data team', format: 'thread', platforms: ['threads', 'bluesky', 'x'], pillar_id: P.A,
        state: 'analytics', created_at: at(-10), published_at: at(-7, 9), state_changed_at: at(-6, 6), posts_made_at: at(-7, 9), origin: 'agent' }),
      item({ id: 'ci-10', style: 'story', code: 'c0010', title: 'The follow-up nobody sends', format: 'post', platforms: ['linkedin', 'x'], pillar_id: P.B,
        state: 'analytics', created_at: at(-12), published_at: at(-9, 9), state_changed_at: at(-5, 18), posts_made_at: at(-9, 9), origin: 'agent' }),
      item({ id: 'ci-9', style: 'checklist', code: 'c0009', title: 'Three signs your CRM has become a filing cabinet', format: 'post', platforms: ['linkedin', 'threads', 'bluesky'], pillar_id: P.A,
        state: 'analytics', created_at: at(-15), published_at: at(-12, 9), state_changed_at: at(-8, 17), posts_made_at: at(-12, 9), origin: 'agent' }),
      item({ id: 'ci-12', style: 'tip', code: 'c0012', title: 'One field to delete from your CRM today', format: 'post', platforms: ['bluesky', 'linkedin'], pillar_id: P.A,
        state: 'failed', failed_step: 'scheduled', failure: 'no post got out: Bluesky refused the app password: it has been revoked or has expired.',
        scheduled_for: at(-1, 8), posts_made_at: at(-1, 8), created_at: at(-4), state_changed_at: at(-1, 9) }),
      /* Alex's own, in the first person: a slideshow idea and a script waiting for approval. */
      item({ id: 'ci-a1', brand_id: ALEX, style: 'story', code: 'c0013', title: 'My Monday, in five screenshots', format: 'carousel', platforms: ['instagram', 'tiktok'],
        pillar_id: 'cp-alex-d', state: 'idea', origin: 'agent', why: 'A day in the work is furthest behind its share.', suggested_for: nextCadenceDay(2),
        hook_options: ['This is what my Monday looks like now.'] }),
      item({ id: 'ci-a2', brand_id: ALEX, style: 'opinion', code: 'c0014', title: 'Why I stopped writing follow-ups by hand', format: 'script', platforms: ['tiktok', 'instagram'],
        pillar_id: 'cp-alex-c', objective: 'engagement', state: 'awaiting_approval', state_changed_at: at(0, 8),
        brief: { key_message: 'The follow-up is drafted before I am back at my desk.', audience: 'Founders who still sell', problem: 'Follow-ups wait for an evening that never comes.',
          methodology: { id: 'story', why: 'My own week is the proof.' }, hook: 'I stopped writing follow-ups by hand.', hook_type: 'confession',
          cta: { type: 'soft', text: 'Ask me how it works.' }, visual: { type: 'talking_head', description: 'Me at the desk, phone camera, one take.' }, seconds: 40 } }),
    ],

    content_version: [
      version({ id: 'cv-7m', item_id: 'ci-7', platform: 'master', author: 'agent:draft', text: FRIDAY_POST }),
      version({ id: 'cv-7a', item_id: 'ci-7', platform: 'linkedin', text: FRIDAY_POST, hashtags: ['#sales', '#crm'],
        review: { scores: { hook: 4, clarity: 5, voice: 4, usefulness: 4 }, must_fix: [], suggestions: ['A shorter second paragraph would keep the pace.'] } }),
      version({ id: 'cv-7b', item_id: 'ci-7', platform: 'linkedin_page', text: FRIDAY_POST.replace('That gap is the part we build software for.', 'That gap is the part n.abl builds software for.'), hashtags: ['#sales'] }),
      version({
        id: 'cv-6m', item_id: 'ci-6', platform: 'master', author: 'agent:draft',
        text: 'This is what my CRM did before I opened it.\n\nIt read last week\'s calls, found the three deals that went quiet, and drafted a follow-up for each. It cuts admin by 30%.\n\nI check them, change a word, and send.\n\nSee how it works on nabl.agency.',
        structure: { sections: [
          { part: 'Hook', seconds: 3, say: 'This is what my CRM did before I opened it.', on_screen: 'Monday, 8.02am' },
          { part: 'Show', seconds: 25, say: 'It read last week\'s calls, found the deals that went quiet, and drafted a follow-up for each.', b_roll: 'The CRM list, scrolled slowly' },
          { part: 'Close', seconds: 8, say: 'I check them, change a word, and send.' },
        ] },
        issues: [
          { code: 'unsupported_figure', severity: 'block', at: '30%', message: '"30%" is not in an approved claim or a recorded source. Use an approved figure, add a source, or take it out.' },
          { code: 'hook', severity: 'note', at: 'This is what my CRM', message: 'The first line is longer than the 40 characters TikTok shows before "more".' },
        ],
      }),
      version({ id: 'cv-6t', item_id: 'ci-6', platform: 'tiktok', text: 'This is what my CRM did before I opened it. See how it works on nabl.agency.', hashtags: ['#sales'] }),
      version({ id: 'cv-6y', item_id: 'ci-6', platform: 'youtube', title: 'What an agentic CRM does on a Monday', text: 'This is what my CRM did before I opened it.', hashtags: ['#shorts'] }),
      version({
        id: 'cv-8m', item_id: 'ci-8', platform: 'master', author: 'agent:draft', text: 'Five questions to ask before you buy a CRM.',
        structure: { slides: [
          { heading: 'Five questions before you buy a CRM', body: 'Ask them in the demo, not after the contract.' },
          { heading: 'Who types the data in?', body: 'If the answer is your sellers, after every call, it will be empty by March.' },
          { heading: 'What happens after a call?', body: 'The follow-up should be drafted before you are back at your desk.' },
          { heading: 'Can it tell you what to work on next?', body: 'A list of every deal is not a plan for Monday.' },
          { heading: 'Who owns your data?', body: 'You should be able to take all of it with you.' },
        ] },
      }),
      version({ id: 'cv-8i', item_id: 'ci-8', platform: 'instagram', text: 'Five questions to ask before you buy a CRM. Save it for your next demo.', hashtags: ['#crm', '#sales'] }),
      version({ id: 'cv-8l', item_id: 'ci-8', platform: 'linkedin', text: 'Five questions to ask before you buy a CRM. The second one decides whether it is still used by March.' }),
      version({ id: 'cv-3a', item_id: 'ci-3', platform: 'linkedin', text: 'Close deals, not tabs.\n\nA seller with eleven tabs open is a seller not talking to a buyer.', review: null }),
      version({ id: 'cv-2a', item_id: 'ci-2', platform: 'linkedin', text: 'Every sales team has one: the spreadsheet that really runs the pipeline.' }),
      version({ id: 'cv-12b', item_id: 'ci-12', platform: 'bluesky', text: 'One field to delete from your CRM today: "Lead source (other)". Nobody reads it, and everybody types in it.' }),
      version({ id: 'cv-12l', item_id: 'ci-12', platform: 'linkedin', text: 'One field to delete from your CRM today.\n\n"Lead source (other)". Nobody reads it, and every seller types something different in it.' }),
      version({ id: 'cv-10l', item_id: 'ci-10', platform: 'linkedin', text: 'The follow-up nobody sends is the one after "let me think about it".' }),
      version({ id: 'cv-10x', item_id: 'ci-10', platform: 'x', text: 'The follow-up nobody sends is the one after "let me think about it".' }),
      version({ id: 'cv-a2m', item_id: 'ci-a2', brand_id: ALEX, platform: 'master', author: 'agent:draft',
        text: 'I stopped writing follow-ups by hand.\n\nNot because I stopped caring about them: because they kept waiting for an evening that never came.\n\nNow the CRM drafts each one from my notes before I am back at my desk. I read it, change a word, and send it.\n\nAsk me how it works.',
        structure: { sections: [
          { part: 'Hook', seconds: 3, say: 'I stopped writing follow-ups by hand.', on_screen: 'No more Friday follow-ups' },
          { part: 'Story', seconds: 25, say: 'They kept waiting for an evening that never came. Now the CRM drafts each one from my notes before I am back at my desk.', b_roll: 'The draft on screen, then me reading it' },
          { part: 'Close', seconds: 8, say: 'I read it, change a word, and send it. Ask me how it works.' },
        ] } }),
      version({ id: 'cv-a2t', item_id: 'ci-a2', brand_id: ALEX, platform: 'tiktok', text: 'I stopped writing follow-ups by hand. Ask me how it works.', hashtags: ['#founder'] }),
      version({ id: 'cv-a2i', item_id: 'ci-a2', brand_id: ALEX, platform: 'instagram', text: 'I stopped writing follow-ups by hand, and nothing broke.', hashtags: ['#founder', '#sales'] }),
    ],

    /* ---- distribution: the styles in the test, where pieces are posted, the posts, their numbers and links ---- */
    content_style: STYLES.map((x, k) => ({ id: x.id, label: x.label, summary: x.summary, guide: x.guide, formats: x.formats, sort: k + 1, active: true })),
    content_account: [
      account({ id: 'cac-li', platform: 'linkedin', label: 'Alex on LinkedIn', route: 'direct', status: 'connected', auth_kind: 'pasted', token_set_at: at(-20), token_expires_at: at(40), last_ok_at: at(-4, 8) }),
      account({ id: 'cac-th', platform: 'threads', label: 'n.abl on Threads', handle: '@nabl', route: 'direct', external_id: '17841400000000001', status: 'connected', auth_kind: 'pasted', token_set_at: at(-30), token_expires_at: at(30), last_ok_at: at(-7, 9) }),
      account({ id: 'cac-bs', platform: 'bluesky', label: 'n.abl on Bluesky', handle: 'nabl.bsky.social', route: 'direct', external_id: 'nabl.bsky.social', status: 'expired', auth_kind: 'pasted', token_set_at: at(-40),
        last_error: 'Bluesky refused the app password: it has been revoked or has expired. Hand over a new one.', last_ok_at: at(-7, 9) }),
      account({ id: 'cac-x', platform: 'x', label: 'n.abl on X', handle: '@nabl', route: 'buffer', external_id: '64f0c0ffee00000000000a01', status: 'connected', last_ok_at: at(-7, 9) }),
      /* Alex's own Instagram, connected with Instagram's sign-in (its record is in the stand-in's vault). */
      account({ id: ALEX_INSTAGRAM, brand_id: ALEX, platform: 'instagram', label: 'Alex on Instagram', handle: '@alex.test.account', route: 'direct', external_id: '17841400000000777',
        status: 'connected', auth_kind: 'oauth', connected_by: 'u1', token_secret: `vault-${ALEX_INSTAGRAM}`, token_set_at: at(-12), token_expires_at: at(48) }),
    ],
    /* The sign-ins under way (content_oauth_begin): only content-connect reads them. */
    content_oauth_state: [],
    content_post: [
      post({ id: 'cpo-2l', item_id: 'ci-2', platform: 'linkedin', account_id: 'cac-li', route: 'direct', status: 'published', external_id: 'urn:li:share:7000000000000000002',
        url: 'https://www.linkedin.com/feed/update/urn:li:activity:0000000000000000001/', link_slug: 'k3m9qa2b', published_at: at(-4, 8) }),
      post({ id: 'cpo-9l', item_id: 'ci-9', platform: 'linkedin', account_id: 'cac-li', route: 'direct', status: 'published', external_id: 'urn:li:share:7000000000000000009',
        url: 'https://www.linkedin.com/feed/update/urn:li:share:7000000000000000009/', link_slug: 'q7w2e9r4', published_at: at(-12, 9), metrics_at: at(-8, 17) }),
      post({ id: 'cpo-9t', item_id: 'ci-9', platform: 'threads', account_id: 'cac-th', route: 'direct', status: 'published', external_id: '18000000000000009',
        url: 'https://www.threads.net/@nabl/post/C9000000009', link_slug: 't5y8u1i3', published_at: at(-12, 9), metrics_at: at(-1, 6) }),
      post({ id: 'cpo-9b', item_id: 'ci-9', platform: 'bluesky', account_id: 'cac-bs', route: 'direct', status: 'published', external_id: 'at://did:plc:nabl0000000000000000/app.bsky.feed.post/3k9a',
        url: 'https://bsky.app/profile/nabl.bsky.social/post/3k9a', link_slug: 'b2n4m6k8', published_at: at(-12, 9), metrics_at: at(-6, 6) }),
      post({ id: 'cpo-10l', item_id: 'ci-10', platform: 'linkedin', account_id: 'cac-li', route: 'direct', status: 'published', external_id: 'urn:li:share:7000000000000000010',
        url: 'https://www.linkedin.com/feed/update/urn:li:share:7000000000000000010/', link_slug: 'f3g5h7j9', published_at: at(-9, 9), metrics_at: at(-5, 18) }),
      post({ id: 'cpo-10x', item_id: 'ci-10', platform: 'x', account_id: 'cac-x', route: 'buffer', status: 'published', external_id: 'buffer:65a1b2c3d4e5f60718293a4b',
        url: 'https://x.com/nabl/status/1800000000000000010', link_slug: 'x1c3v5b7', published_at: at(-9, 9), metrics_at: at(-1, 6) }),
      post({ id: 'cpo-11t', item_id: 'ci-11', platform: 'threads', account_id: 'cac-th', route: 'direct', status: 'published', external_id: '18000000000000011',
        url: 'https://www.threads.net/@nabl/post/C9000000011', link_slug: 'p9o7i5u3', published_at: at(-7, 9), metrics_at: at(-1, 6) }),
      post({ id: 'cpo-11b', item_id: 'ci-11', platform: 'bluesky', account_id: 'cac-bs', route: 'direct', status: 'published', external_id: 'at://did:plc:nabl0000000000000000/app.bsky.feed.post/3k9b',
        url: 'https://bsky.app/profile/nabl.bsky.social/post/3k9b', link_slug: 'l2k4j6h8', published_at: at(-7, 9), metrics_at: at(-1, 6) }),
      post({ id: 'cpo-11x', item_id: 'ci-11', platform: 'x', account_id: 'cac-x', route: 'buffer', status: 'published', external_id: 'buffer:65a1b2c3d4e5f60718293a4c',
        url: 'https://x.com/nabl/status/1800000000000000011', link_slug: 'z8x6c4v2', published_at: at(-7, 9), metrics_at: at(-1, 6) }),
      post({ id: 'cpo-12b', item_id: 'ci-12', platform: 'bluesky', account_id: 'cac-bs', route: 'direct', status: 'failed', attempts: 1,
        error: 'Bluesky refused the app password: it has been revoked or has expired. Hand over a new one.', created_at: at(-1, 8) }),
      post({ id: 'cpo-12l', item_id: 'ci-12', platform: 'linkedin', account_id: 'cac-li', route: 'direct', status: 'failed', attempts: 3,
        error: 'LinkedIn was not answering. Tried three times.', created_at: at(-1, 8) }),
    ],
    /* Snapshots: the newest per post is what counts (the content_post_numbers view, below). */
    content_metric: [
      metric({ post_id: 'cpo-9l', captured_at: at(-8, 17), source: 'by_hand', impressions: 1840, reactions: 41, comments: 9, shares: 3, clicks: 12 }),
      metric({ post_id: 'cpo-9t', captured_at: at(-1, 6), source: 'network', impressions: 620, reactions: 18, comments: 4, shares: 1 }),
      metric({ post_id: 'cpo-9b', captured_at: at(-6, 6), source: 'network', reactions: 14, comments: 2, shares: 3 }),
      metric({ post_id: 'cpo-10l', captured_at: at(-5, 18), source: 'by_hand', impressions: 2310, reactions: 64, comments: 15, shares: 6, clicks: 21 }),
      metric({ post_id: 'cpo-10x', captured_at: at(-1, 6), source: 'buffer', impressions: 410, reactions: 7, comments: 1, shares: 2, clicks: 3 }),
      metric({ post_id: 'cpo-11t', captured_at: at(-1, 6), source: 'network', impressions: 540, reactions: 9, comments: 2, shares: 0 }),
      metric({ post_id: 'cpo-11b', captured_at: at(-1, 6), source: 'network', reactions: 22, comments: 5, shares: 4 }),
      metric({ post_id: 'cpo-11x', captured_at: at(-1, 6), source: 'buffer', impressions: 380, reactions: 4, comments: 0, shares: 1, clicks: 2 }),
    ],
    content_link: [
      ['k3m9qa2b', 'ci-2', 'linkedin'], ['q7w2e9r4', 'ci-9', 'linkedin'], ['t5y8u1i3', 'ci-9', 'threads'], ['b2n4m6k8', 'ci-9', 'bluesky'],
      ['f3g5h7j9', 'ci-10', 'linkedin'], ['x1c3v5b7', 'ci-10', 'x'], ['p9o7i5u3', 'ci-11', 'threads'], ['l2k4j6h8', 'ci-11', 'bluesky'], ['z8x6c4v2', 'ci-11', 'x'],
    ].map(([slug, item_id, platform]) => ({ slug, item_id, brand_id: BRAND, platform, target: 'https://nabl.agency/', created_at: at(-12) })),
    content_link_click: [
      ...Array.from({ length: 9 }, (_, k) => ({ id: 1 + k, slug: 'f3g5h7j9', at: at(-8 + (k % 3), 10 + k), referrer: 'www.linkedin.com', country: 'GB', bot: false })),
      ...Array.from({ length: 3 }, (_, k) => ({ id: 20 + k, slug: 'q7w2e9r4', at: at(-11, 12 + k), referrer: 'www.linkedin.com', country: 'GB', bot: false })),
      { id: 30, slug: 'p9o7i5u3', at: at(-6, 13), referrer: 'l.threads.net', country: 'IE', bot: false },
      // A link checker: counted as a bot, so not a click.
      { id: 31, slug: 'f3g5h7j9', at: at(-9, 9), referrer: null, country: 'US', bot: true },
    ],

    content_source: [
      { id: 'cs-1', item_id: 'ci-1', brand_id: BRAND, url: 'https://example.com/report.pdf', title: null, publisher: 'example.com', excerpt: '', facts: [], error: 'it is not a web page (a PDF or a file cannot be read yet)', retrieved_at: at(-2) },
    ],
    content_task: [
      { id: 'ct-5', item_id: 'ci-5', kind: 'draft', status: 'queued', note: null, requested_by: null, attempts: 0, run_after: at(0, 7), claimed_at: null, finished_at: null, error: null, created_at: at(0, 7) },
    ],
    content_approval: [
      { id: 'ca-3', item_id: 'ci-3', decision: 'approved', note: null, version_ids: ['cv-3a'], decided_by: 'u-team', decided_at: at(-1, 11) },
    ],
    content_audit: [
      { id: 1, item_id: 'ci-7', brand_id: BRAND, actor: 'person:u-team', action: 'move', from_state: 'idea', to_state: 'research', detail: 'developed by a person', at: at(-1, 9) },
      { id: 2, item_id: 'ci-7', brand_id: BRAND, actor: 'agent:check', action: 'move', from_state: 'quality_check', to_state: 'awaiting_approval', detail: 'every version passed the checks', at: at(0, 8) },
    ],
    content_agent_run: [
      { id: 1, brand_id: BRAND, item_id: 'ci-7', task_id: null, agent: 'draft', provider: 'gemini', model: 'model-flash', outcome: 'ok', error: null, tokens_in: 4210, tokens_out: 690, cost_usd: 0, list_cost_usd: 0.0031, latency_ms: 6400, context_keys: [], created_at: at(-1, 9) },
      { id: 2, brand_id: BRAND, item_id: 'ci-7', task_id: null, agent: 'adapt', provider: 'gemini', model: 'model-flash', outcome: 'ok', error: null, tokens_in: 3020, tokens_out: 810, cost_usd: 0, list_cost_usd: 0.0028, latency_ms: 5100, context_keys: [], created_at: at(-1, 10) },
    ],
    content_model_usage: [
      { usage_day: at(-1).slice(0, 10), provider: 'gemini', model: 'model-flash', key_secret: 'GEMINI_API_KEY', used: 6, observed_rpd: null, exhausted: false, minute_limited: 0, resting_until: null, tokens_in: 21400, tokens_out: 4300, cost_usd: 0, list_cost_usd: 0.0187 },
    ],
    content_setting: [
      { key: 'outreach_reserve', value: 0.4 }, { key: 'paid_monthly_cap_usd', value: 0 },
      { key: 'platforms', value: ['linkedin', 'linkedin_page', 'instagram', 'facebook', 'threads', 'x', 'tiktok', 'youtube', 'bluesky'] },
      { key: 'experiment', value: { per_cell: 3, scripts: 1, platforms: ['linkedin', 'linkedin_page', 'facebook', 'threads', 'x', 'bluesky', 'instagram', 'tiktok', 'youtube'] } },
      { key: 'link_target', value: 'https://nabl.agency/' },
      { key: 'formats', value: ['post', 'script', 'carousel', 'thread', 'article'] }, { key: 'cadence', value: { days: [2, 3, 4] } }, { key: 'tick_limit', value: 2 },
    ],
    content_brand_fact: [
      { id: 'cf-1', brand_id: BRAND, key: 'pos.headline', kind: 'positioning', title: 'Close deals, not tabs', body: 'AI for B2B start-up sales teams.', tags: [], evidence: null, attribution: [], source: 'site', status: 'approved', seeded: true, edited_at: null },
      { id: 'cf-2', brand_id: BRAND, key: 'tone.british', kind: 'tone', title: 'British English, plainly', body: 'Short sentences. Say what the software does.', tags: [], evidence: null, attribution: [], source: 'guidelines', status: 'approved', seeded: true, edited_at: null },
      { id: 'cf-3', brand_id: BRAND, key: 'term.leverage', kind: 'term_avoid', title: 'Leverage, utilise', body: 'Use "use".', tags: ['block', 'leverage', 'utilise'], evidence: null, attribution: [], source: 'guidelines', status: 'approved', seeded: true, edited_at: null },
      { id: 'cf-4', brand_id: BRAND, key: 'cta.discovery', kind: 'cta', title: 'Book a free discovery call', body: 'Thirty minutes, no pitch and no price.', tags: ['direct'], evidence: null, attribution: [], source: 'site', status: 'approved', seeded: true, edited_at: null },
      { id: 'cf-5', brand_id: BRAND, key: 'no.cold_calls', kind: 'not_offered', title: 'Automated sales calls', body: 'AI that cold-calls people.', tags: ['cold calls'], evidence: null, attribution: [], source: 'site', status: 'approved', seeded: true, edited_at: null },
    ],
  }
}

/* What a column default or trigger fills in on insert. */
// Past every code in the fixtures, so a new piece never shares one.
let codeSeq = 100
export function contentInsertDefaults(table, row) {
  if (table === 'content_item') {
    return { code: `c${String(codeSeq++).padStart(4, '0')}`, state: 'idea', origin: 'person', hook_options: [], auto_revisions: 0,
      platforms: ['linkedin'], source_urls: [], state_changed_at: new Date().toISOString(), style: null, posts_made_at: null, ...row }
  }
  if (table === 'content_brand_fact') return { tags: [], attribution: [], status: 'approved', seeded: false, edited_at: null, ...row }
  if (table === 'content_account') {
    // A uuid, as the database gives: content-connect refuses any other id.
    const fresh = { id: randomUUID(), handle: null, external_id: null, token_secret: null, token_set_at: null, token_expires_at: null, last_error: null, last_ok_at: null,
      active: true, route: 'by_hand', auth_kind: null, connected_by: null, connect_note: null, connect_note_at: null, updated_at: new Date().toISOString(), ...row }
    return { ...fresh, status: accountStatus(fresh, null) }
  }
  return row
}

/* content_account_touch: the status follows the route. By hand is never
   connected; Buffer is connected once it has a channel; a direct account
   is connected only by a token handed over through content_account_set_token. */
function accountStatus(next, before) {
  if (next.route === 'by_hand') return 'not_connected'
  if (next.route === 'buffer') {
    if (!next.external_id) return 'not_connected'
    if (!before || next.route !== before.route || next.external_id !== before.external_id) return 'connected'
    return next.status
  }
  if (!before) return 'not_connected'
  if (next.route !== before.route) return next.token_set_at ? 'connected' : 'not_connected'
  return next.status
}

/* The columns the team may write on content_account (the migration's
   column grants): status and the token's fields are the token functions'. */
const ACCOUNT_COLUMNS = { insert: ['brand_id', 'platform', 'label', 'handle', 'route', 'external_id', 'active'], update: ['label', 'handle', 'route', 'external_id', 'active'] }
const denied = (table) => ({ status: 401, body: { code: '42501', message: `permission denied for table ${table}`, details: null, hint: null } })

/** A refusal for a write the grants do not allow, or null. */
export function contentWriteRefusal(table, kind, rows) {
  if (table === 'content_oauth_state') return denied(table)
  if (table !== 'content_account') return null
  return rows.some((r) => Object.keys(r).some((k) => !ACCOUNT_COLUMNS[kind].includes(k))) ? denied(table) : null
}

/** An UPDATE, with what its trigger does to the row, as the database would. */
export function contentUpdate(table, row, patch) {
  const before = { ...row }
  Object.assign(row, patch)
  if (table === 'content_account') {
    row.updated_at = new Date().toISOString()
    row.status = accountStatus(row, before)
  }
  return row
}

/** The views: the newest snapshot per post, and clicks per link (bots left out). */
export function contentView(db, table) {
  if (table === 'content_post_numbers' && db.content_metric) {
    const newest = {}
    for (const m of db.content_metric) if (!newest[m.post_id] || m.captured_at > newest[m.post_id].captured_at) newest[m.post_id] = m
    return Object.values(newest)
  }
  if (table === 'content_link_stats' && db.content_link) {
    return db.content_link.map((l) => {
      const real = db.content_link_click.filter((c) => c.slug === l.slug && !c.bot)
      return { slug: l.slug, item_id: l.item_id, platform: l.platform, clicks: real.length, last_click_at: real.map((c) => c.at).sort().at(-1) ?? null }
    })
  }
  return null
}

/* Before the distribution migration content_item has no style column, and
   PostgREST refuses a select that names it, which is how the Content tab
   tells the migration is missing. */
export function contentReadRefusal(db, table, url) {
  // The sign-ins under way are content-connect's alone (no grant to the team).
  if (table === 'content_oauth_state') return denied(table)
  // Before the connect migration content_account has no auth_kind column.
  if (table === 'content_account' && db.content_account && !db.content_oauth_state) {
    const cols = new URL(url).searchParams.get('select') || ''
    if (/\bauth_kind\b|connected_by|connect_note/.test(cols)) return { status: 400, body: { code: '42703', message: 'column content_account.auth_kind does not exist', details: null, hint: null } }
  }
  if (table !== 'content_item' || db.content_style) return null
  const cols = new URL(url).searchParams.get('select') || ''
  if (!/\bstyle\b|posts_made_at/.test(cols)) return null
  return { status: 400, body: { code: '42703', message: 'column content_item.style does not exist', details: null, hint: null } }
}

/** The database as it is with the engine's migrations but not the distribution one. */
export function withoutDistribution(db) {
  const later = new Set(['ci-9', 'ci-10', 'ci-11', 'ci-12'])
  for (const t of ['content_style', 'content_account', 'content_post', 'content_metric', 'content_link', 'content_link_click', 'content_oauth_state']) delete db[t]
  // Alex's brand came after the distribution migration too.
  db.content_brand = db.content_brand.filter((b) => b.id !== ALEX)
  db.content_pillar = db.content_pillar.filter((x) => x.brand_id !== ALEX)
  db.content_item = db.content_item.filter((i) => i.brand_id !== ALEX)
  db.content_item = db.content_item.filter((i) => !later.has(i.id)).map(({ style, posts_made_at, ...i }) => i)
  db.content_version = db.content_version.filter((v) => !later.has(v.item_id))
  db.content_setting = db.content_setting.filter((x) => !['experiment', 'link_target'].includes(x.key))
    .map((x) => (x.key === 'platforms' ? { ...x, value: ['linkedin', 'linkedin_page', 'instagram', 'tiktok', 'youtube'] } : x))
  return db
}

/** The database as it is with distribution but not the connect migration: no Connect buttons. */
export function withoutConnect(db) {
  delete db.content_oauth_state
  db.content_account = db.content_account.filter((a) => a.brand_id !== ALEX).map(({ auth_kind, connected_by, connect_note, connect_note_at, ...a }) => a)
  db.content_brand = db.content_brand.filter((b) => b.id !== ALEX)
  db.content_pillar = db.content_pillar.filter((x) => x.brand_id !== ALEX)
  db.content_item = db.content_item.filter((i) => i.brand_id !== ALEX)
  return db
}

/* The stand-in's Vault: a token handed over goes here, never into a table
   the page can read, so a test can check both. An account the fixtures
   connected with a sign-in starts with its record there. */
const VAULTS = new WeakMap()
export const vaultOf = (db) => {
  if (!VAULTS.has(db)) {
    VAULTS.set(db, Object.fromEntries((db.content_account ?? []).filter((a) => a.auth_kind === 'oauth' && a.token_secret)
      .map((a) => [a.id, JSON.stringify({ v: 1, provider: a.platform, access_token: `fixture-${a.id}`, expires_at: a.token_expires_at })])))
  }
  return VAULTS.get(db)
}

/* PostgREST shapes a raised exception like this; supabase-js surfaces code and message. */
const refuse = (message, code = '23514') => ({ status: 400, body: { code, message, details: null, hint: null } })
const ok = (body) => ({ status: 200, body })
let seq = 1000

function move(db, item, to, detail, log) {
  if (!canMove(item.state, to)) return `A piece cannot go from ${item.state} to ${to}.`
  db.content_audit.push({ id: seq++, item_id: item.id, brand_id: item.brand_id, actor: 'person:u-team', action: 'move', from_state: item.state, to_state: to, detail, at: new Date().toISOString() })
  log?.push(`CONTENT ${item.code} ${item.state} -> ${to}`)
  if (item.state === 'scheduled' && ['approved', 'archived'].includes(to) && db.content_post) {
    db.content_post = db.content_post.filter((p) => !(p.item_id === item.id && ['queued', 'by_hand', 'failed'].includes(p.status)))
    item.posts_made_at = null
  }
  item.failed_step = to === 'failed' ? item.state : null
  item.state = to
  item.state_changed_at = new Date().toISOString()
  return null
}
const queue = (db, item, kind, note = null) => {
  db.content_task = db.content_task.filter((t) => !(t.item_id === item.id && t.status === 'queued'))
  db.content_task.push({ id: `ct-${seq++}`, item_id: item.id, kind, status: 'queued', note, requested_by: 'u-team', attempts: 0, run_after: new Date().toISOString(), claimed_at: null, finished_at: null, error: null, created_at: new Date().toISOString() })
}
const METRIC_KEYS = ['impressions', 'reach', 'reactions', 'comments', 'shares', 'saves', 'clicks', 'video_views', 'watch_seconds', 'followers', 'profile_visits']
/* An account the engine can send through: Buffer with a channel, or direct with a token that still works. */
const sendingAccount = (db, post) => db.content_account.find((a) => a.brand_id === post.brand_id && a.platform === post.platform && a.active
  && ((a.route === 'buffer' && a.external_id) || (a.route === 'direct' && ['connected', 'failing'].includes(a.status)))) ?? null
const requeue = (post, account, now) => Object.assign(post, {
  account_id: account?.id ?? null, route: account?.route ?? 'by_hand', status: account ? 'queued' : 'by_hand',
  external_id: null, claimed_at: null, attempts: 0, run_after: now, error: null, updated_at: now,
})
/* content_link_for: one link per piece and platform, to our own site. */
function linkFor(db, item, platform) {
  const had = db.content_link.find((l) => l.item_id === item.id && l.platform === platform)
  if (had) return had.slug
  const slug = Array.from({ length: 8 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('')
  const target = db.content_setting.find((x) => x.key === 'link_target')?.value || 'https://nabl.agency/'
  db.content_link.push({ slug, item_id: item.id, brand_id: item.brand_id, platform, target, created_at: new Date().toISOString() })
  return slug
}
const decide = (db, item, decision, note = null, version_ids = []) => db.content_approval.push({ id: `ca-${seq++}`, item_id: item.id, decision, note, version_ids, decided_by: 'u-team', decided_at: new Date().toISOString() })

/** One of the content_ functions, as /rest/v1/rpc/<name> would answer it. */
export function contentRpc(db, name, body, { signedIn = true, log } = {}) {
  if (!signedIn) return refuse('Sign in first.', '42501')
  const item = db.content_item.find((i) => i.id === body.p_item)
  const moved = (to, detail) => { const why = move(db, item, to, detail, log); return why ? refuse(why) : ok(item) }

  if (name === 'content_edit_version') {
    const old = db.content_version.find((v) => v.id === body.p_version)
    if (!old || !old.is_current) return refuse('That version has been replaced: reload and edit the current one.')
    const it = db.content_item.find((i) => i.id === old.item_id)
    if (!['awaiting_approval', 'approved', 'scheduled'].includes(it.state)) return refuse(`It can be edited once it is waiting for you (it is ${it.state}).`)
    if (!String(body.p_text || '').trim()) return refuse('The text is empty.')
    old.is_current = false
    const fresh = { ...old, id: `cv-${seq++}`, text: body.p_text, author: 'person', author_id: 'u-team', is_current: true, issues: null, checked_at: null, review: null, created_at: new Date().toISOString() }
    db.content_version.push(fresh)
    if (it.state === 'scheduled') { it.scheduled_for = null; move(db, it, 'approved', 'edited after scheduling', log) }
    move(db, it, 'quality_check', 'edited by a person', log)
    queue(db, it, 'check', 'edited by a person')
    return ok(fresh)
  }

  const now = new Date().toISOString()

  if (name === 'content_link_for') {
    if (!item || !item.platforms.includes(body.p_platform)) return refuse('No such piece for that platform.', 'P0002')
    return ok(linkFor(db, item, body.p_platform))
  }

  if (name === 'content_post_retry') {
    const post = db.content_post.find((p) => p.id === body.p_post)
    if (!post) return refuse('No such post.', 'P0002')
    if (!['failed', 'by_hand'].includes(post.status)) return refuse('Only a failed post, or one left to a person, is sent again.')
    const it = db.content_item.find((i) => i.id === post.item_id)
    if (!['scheduled', 'published', 'analytics'].includes(it.state)) return refuse('Schedule the piece again instead.')
    if (needsMedia(post.platform, it.format)) return refuse('This one needs its slides or video as files, which are not made yet: post it yourself.')
    const account = sendingAccount(db, post)
    if (post.status === 'by_hand' && !account) return refuse('Connect an account for this platform first, or post it yourself.')
    requeue(post, account, now)
    log?.push(`CONTENT post ${it.code} ${post.platform} -> ${post.status}`)
    return ok(post)
  }

  if (name === 'content_record_metrics') {
    const n = body.p_numbers
    if (!n || typeof n !== 'object' || Array.isArray(n)) return refuse('Numbers come as an object.')
    let given = 0
    for (const [k, v] of Object.entries(n)) {
      if (!METRIC_KEYS.includes(k)) return refuse(`Not a number we keep: ${k}.`)
      if (v === null) continue
      if (typeof v !== 'number' || v < 0 || v > 1e9 || !Number.isInteger(v)) return refuse(`${k} must be a whole number, 0 or more.`)
      given++
    }
    if (!given) return refuse('Give at least one number.')
    const post = db.content_post.find((p) => p.id === body.p_post)
    if (!post || post.status !== 'published') return refuse('Only a published post has numbers.')
    // A number left out keeps its last value: the counts only grow, and the
    // newest snapshot is the one that counts.
    const last = contentView(db, 'content_post_numbers').find((m) => m.post_id === post.id)
    const row = { id: seq++, post_id: post.id, captured_at: now, source: 'by_hand', entered_by: 'u-team',
      ...Object.fromEntries(METRIC_KEYS.map((k) => [k, n[k] ?? last?.[k] ?? null])) }
    db.content_metric.push(row)
    post.metrics_at = now
    const it = db.content_item.find((i) => i.id === post.item_id)
    if (it.state === 'published') move(db, it, 'analytics', 'numbers recorded', log)
    log?.push(`CONTENT numbers ${it.code} ${post.platform}`)
    return ok(row.id)
  }

  if (name === 'content_account_set_token' || name === 'content_account_forget_token') {
    const account = db.content_account.find((a) => a.id === body.p_account)
    if (!account) return refuse('No such account.', 'P0002')
    if (name === 'content_account_forget_token') {
      if (vaultOf(db)[account.id]) vaultOf(db)[account.id] = 'forgotten'
      Object.assign(account, { status: 'not_connected', token_set_at: null, token_expires_at: null, last_error: null, updated_at: now,
        ...('auth_kind' in account ? { auth_kind: null, connected_by: null, connect_note: null, connect_note_at: null } : {}) })
      // A sign-in under way for it is dropped too.
      if (db.content_oauth_state) db.content_oauth_state = db.content_oauth_state.filter((x) => x.account_id !== account.id)
      log?.push(`VAULT forgot ${account.platform}`)
      return ok(account)
    }
    if (account.route !== 'direct') return refuse('Only an account posted to directly needs a token here.')
    const token = String(body.p_token ?? '')
    // A record that starts with "{" is the shape content-connect keeps: never pasted.
    if (token.trim().length < 8 || token.length > 4000 || /\s/.test(token.trim()) || token.trim().startsWith('{')) return refuse('That does not look like a token.')
    if (body.p_expires_at && Date.parse(body.p_expires_at) <= Date.now()) return refuse('That token has already expired.')
    vaultOf(db)[account.id] = token.trim()
    Object.assign(account, { token_secret: account.token_secret ?? `vault-${account.id}`, token_set_at: now, token_expires_at: body.p_expires_at ?? null,
      status: 'connected', last_error: null, updated_at: now, ...('auth_kind' in account ? { auth_kind: 'pasted', connected_by: null, connect_note: null, connect_note_at: null } : {}) })
    log?.push(`VAULT saved ${account.platform}`)
    return ok(account)
  }

  if (!item) return refuse('No such piece.', 'P0002')
  switch (name) {
    case 'content_develop': { const r = moved('research', 'developed by a person'); if (r.status === 200) queue(db, item, 'research'); return r }
    case 'content_approve': {
      if (item.state !== 'awaiting_approval') return refuse(`Only a piece waiting for approval can be approved (this one is ${item.state}).`)
      const current = db.content_version.filter((v) => v.item_id === item.id && v.is_current)
      const out = current.filter((v) => v.platform !== 'master' || ['script', 'carousel'].includes(item.format))
      if (out.some((v) => !v.checked_at || (v.issues || []).some((i) => i.severity === 'block'))) {
        log?.push(`GATE refused approval of ${item.code}`)
        return refuse('It cannot be approved while a version is unchecked or has a blocking finding. Edit it, or ask for changes.')
      }
      if (!current.some((v) => v.platform !== 'master')) return refuse('There is nothing to approve yet.')
      decide(db, item, 'approved', body.p_note ?? null, current.map((v) => v.id))
      return moved('approved', body.p_note || 'approved')
    }
    case 'content_request_changes': {
      if (String(body.p_note || '').trim().length < 3) return refuse('Say what to change.')
      const r = moved('draft', 'changes requested')
      if (r.status === 200) { decide(db, item, 'changes_requested', body.p_note); queue(db, item, 'revise', body.p_note) }
      return r
    }
    case 'content_reject': decide(db, item, 'rejected', body.p_note ?? null); return moved('rejected', 'rejected')
    case 'content_schedule': {
      if (!body.p_at || Date.parse(body.p_at) < Date.now()) return refuse('Pick a time in the future.')
      if (item.state === 'scheduled') { item.scheduled_for = body.p_at; return ok(item) }
      const r = moved('scheduled', 'scheduled')
      if (r.status === 200) item.scheduled_for = body.p_at
      return r
    }
    case 'content_unschedule': { const r = moved('approved', 'unscheduled'); if (r.status === 200) item.scheduled_for = null; return r }
    case 'content_mark_published': {
      if (!/^https:\/\/\S{3,}$/.test(String(body.p_url || ''))) return refuse('Give the link to the published post.')
      const r = moved('published', `published at ${body.p_url}`)
      if (r.status === 200) Object.assign(item, { published_url: body.p_url, published_at: new Date().toISOString() })
      return r
    }
    case 'content_record_post': {
      if (!/^https:\/\/\S{3,}$/.test(String(body.p_url || '')) || String(body.p_url).length > 2000) return refuse('Give the link to the published post.')
      if (!['approved', 'scheduled', 'published', 'analytics'].includes(item.state)) return refuse('Only an approved piece can be published.')
      if (!item.platforms.includes(body.p_platform)) return refuse(`This piece was not made for ${body.p_platform}.`)
      const slug = linkFor(db, item, body.p_platform)
      let post = db.content_post.find((p) => p.item_id === item.id && p.platform === body.p_platform)
      if (post) Object.assign(post, { status: 'published', url: body.p_url, published_at: now, error: null, updated_at: now })
      else {
        post = { id: `cpo-${seq++}`, item_id: item.id, brand_id: item.brand_id, platform: body.p_platform, account_id: null, route: 'by_hand', status: 'published',
          external_id: null, url: body.p_url, link_slug: slug, attempts: 0, run_after: now, claimed_at: null, error: null, published_at: now, metrics_at: null,
          created_by: 'u-team', created_at: now, updated_at: now }
        db.content_post.push(post)
      }
      if (['approved', 'scheduled'].includes(item.state)) {
        item.published_url ??= body.p_url
        item.published_at ??= now
        move(db, item, 'published', `posted by hand to ${body.p_platform}`, log)
      }
      return ok(post)
    }
    case 'content_archive': return moved('archived', 'archived')
    case 'content_restore': return moved('idea', 'brought back as an idea')
    case 'content_retry': {
      if (item.state !== 'failed') return refuse('Only a stopped piece can be tried again.')
      const step = item.failed_step || 'research'
      if (step === 'scheduled') {
        // A piece whose posts all failed goes back on the schedule; each failed
        // post goes again, by the engine if its account is connected, else to a person.
        const r = moved('scheduled', 'posting tried again')
        if (r.status !== 200) return r
        for (const post of db.content_post.filter((p) => p.item_id === item.id && p.status === 'failed')) requeue(post, sendingAccount(db, post), now)
        return r
      }
      const r = moved(step, 'tried again')
      if (r.status === 200) queue(db, item, step === 'generation' ? 'adapt' : step)
      return r
    }
    default: return refuse(`Could not find the function public.${name}`, 'PGRST202')
  }
}

/** The content-engine edge function: run, ideas and status. */
export function contentEngine(db, body, log) {
  log?.push(`FN content-engine ${body.action}`)
  if (body.brand) log?.push(`FN content-engine ${body.action} brand=${body.brand}`)
  if (body.action === 'run' || body.action === 'tick') return { status: 202, body: { started: true } }
  // As index.ts: no brand is n.abl; a slug that is not one is refused.
  const brand = ['ideas', 'plan_tests'].includes(body.action)
    ? db.content_brand.find((b) => b.slug === (body.brand ?? 'nabl')) ?? null : null
  if (['ideas', 'plan_tests'].includes(body.action) && !brand) {
    return { status: 400, body: { error: /^[a-z][a-z0-9-]{1,30}$/.test(String(body.brand)) ? `The brand memory for "${body.brand}" has not been loaded yet (run its content_brand migration).` : 'Which brand?' } }
  }
  const pillars = brand ? db.content_pillar.filter((x) => x.brand_id === brand.id) : []
  if (body.action === 'ideas') {
    const pillar = pillars.find((x) => x.code === body.pillar) || pillars.find((x) => x.code === 'F')
    const titles = brand.profile?.camera === 'face'
      ? ['What I changed in my CRM this week', 'The call I nearly did not make', 'One thing I would tell a new seller']
      : [`A question a client asked this week, answered`, `The first hour of a seller's Monday`, `What a follow-up draft should never say`]
    const created = Array.from({ length: Math.min(3, Number(body.count) || 3) }, (_, k) => {
      const row = contentInsertDefaults('content_item', {
        id: `ci-new-${seq++}`, brand_id: brand.id, title: titles[k],
        format: 'post', platforms: ['linkedin'], pillar_id: pillar.id, origin: 'agent', why: `${pillar.name} is furthest behind its share.`,
        hook_options: [], suggested_for: nextCadenceDay(2 + k), created_at: new Date().toISOString(),
      })
      db.content_item.unshift(row)
      return { id: row.id, title: row.title }
    })
    return { status: 200, body: { created, dropped: 1 } }
  }
  if (body.action === 'plan_tests') {
    // The planner's cells: styles still in the test, on platforms they fit, untried first.
    const tried = new Set(db.content_item.filter((i) => i.style).map((i) => i.style))
    const styles = db.content_style.filter((x) => x.active && !tried.has(x.id))
    const n = Math.min(styles.length, Number(body.count) || 4)
    const created = styles.slice(0, n).map((x, k) => {
      const format = x.formats.includes('post') ? 'post' : x.formats[0]
      const row = contentInsertDefaults('content_item', {
        id: `ci-plan-${seq++}`, brand_id: brand.id, title: `${STYLE_BY_ID[x.id].label}: ${['the report nobody reads', 'the Monday inbox', 'the CRM field nobody fills in', 'the hand-off after a call'][k % 4]}`,
        format, platforms: format === 'script' ? ['tiktok', 'youtube'] : ['linkedin', 'threads', 'bluesky'], style: x.id, pillar_id: (pillars.find((p) => p.code === 'A') ?? pillars[0])?.id ?? null, origin: 'agent',
        why: `${STYLE_BY_ID[x.id].label} is untried: the test needs its first posts.`, suggested_for: nextCadenceDay(2 + k), created_at: new Date().toISOString(),
      })
      db.content_item.unshift(row)
      return { id: row.id, title: row.title, style: x.id }
    })
    return { status: 200, body: { created, slots: created.map((c) => ({ style: c.style, phase: 'explore' })), phase: 'explore', dropped: 0 } }
  }
  if (body.action === 'status') {
    return { status: 200, body: {
      posting: { buffer_key: false },
      models: [
        { role: 'draft', provider: 'gemini', model: 'model-flash', key_secret: 'GEMINI_API_KEY', priority: 1, billed: false, active: true, key_set: true, key_note: null, budget: { left: 7 } },
        { role: 'draft', provider: 'groq', model: 'model-open', key_secret: 'GROQ_API_KEY', priority: 2, billed: false, active: true, key_set: false, key_note: 'GROQ_API_KEY is not set', budget: { left: 0, reason: 'not in the content registry' } },
        { role: 'draft', provider: 'anthropic', model: 'model-paid', key_secret: 'ANTHROPIC_API_KEY', priority: 3, billed: true, active: false, key_set: false, key_note: null, budget: null },
      ],
      providers: { gemini: true, groq: false, anthropic: false },
    } }
  }
  return { status: 400, body: { error: 'Unknown action.' } }
}

/* ---------- content-connect ----------
   The real routes (supabase/functions/content-connect/handler.mjs) over
   this stand-in's tables, with a pretend network behind them where the
   real function talks to LinkedIn. So the walkthrough presses Connect,
   is sent to a pretend sign-in page, and comes back through the real
   callback: the state, the swap for a token and the redirect are the
   function's own code. The SQL the functions stand in for is proved by
   check-content-schema.mjs. */

/* The function's secrets as set for the walkthrough. TikTok and Google
   are left unset, so the page shows what a network not set up looks like. */
export const CONNECT_ENV = {
  LINKEDIN_CLIENT_ID: '86testlinkedin0', LINKEDIN_CLIENT_SECRET: 'test-linkedin-client-secret-not-real',
  INSTAGRAM_APP_ID: '1000000000000001', INSTAGRAM_APP_SECRET: 'test-instagram-app-secret-not-real',
  META_APP_ID: '1000000000000002', META_APP_SECRET: 'test-meta-app-secret-not-real',
  THREADS_APP_ID: '1000000000000003', THREADS_APP_SECRET: 'test-threads-app-secret-not-real',
}
export const PRETEND_LINKEDIN = { sub: 'aLeXtEsT01', name: 'Alex Test' }

/* LinkedIn's token and userinfo answers, as the real function would get them. */
function pretendNetwork(log) {
  return async (url, init = {}) => {
    const u = new URL(url)
    log?.push(`NET ${init.method ?? 'GET'} ${u.host}${u.pathname}`)
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
    if (u.host === 'www.linkedin.com' && u.pathname === '/oauth/v2/accessToken') {
      const form = new URLSearchParams(String(init.body ?? ''))
      if (form.get('client_secret') !== CONNECT_ENV.LINKEDIN_CLIENT_SECRET) return json(401, { error: 'invalid_client', error_description: 'Client authentication failed' })
      if (form.get('code') !== 'pretend-code') return json(400, { error: 'invalid_grant', error_description: 'The authorization code is invalid or has expired.' })
      return json(200, { access_token: `AQV${randomBytes(30).toString('base64url')}`, expires_in: 5_184_000, scope: 'openid,profile,w_member_social' })
    }
    if (u.host === 'api.linkedin.com' && u.pathname === '/v2/userinfo') return json(200, PRETEND_LINKEDIN)
    return json(404, { error: 'not_found' })
  }
}

/* The service role's functions (content_connect migration), as index.ts calls them. */
function connectDb(db, log) {
  const acct = (id) => db.content_account.find((a) => a.id === id) ?? null
  return {
    account: async (id) => acct(id),
    async begin({ accountId, personId, provider, stateHash, returnTo }) {
      const now = Date.now()
      db.content_oauth_state = db.content_oauth_state.filter((x) => Date.parse(x.expires_at) > now)
      const a = acct(accountId)
      if (!a || !a.active) throw new Error('content_oauth_begin: No such account.')
      if (a.platform !== provider) throw new Error('content_oauth_begin: That sign-in is not for this account.')
      if (db.content_oauth_state.filter((x) => x.person_id === personId).length >= 10) throw new Error('content_oauth_begin: Too many sign-ins under way.')
      db.content_oauth_state.push({ state_hash: stateHash, account_id: accountId, provider, person_id: personId, return_to: returnTo,
        created_at: new Date(now).toISOString(), expires_at: new Date(now + 15 * 60_000).toISOString() })
      log?.push(`OAUTH begin ${provider}`)
    },
    async take(stateHash) {
      const k = db.content_oauth_state.findIndex((x) => x.state_hash === stateHash)
      if (k < 0) return null
      const [x] = db.content_oauth_state.splice(k, 1)
      const a = acct(x.account_id)
      if (Date.parse(x.expires_at) <= Date.now() || !a?.active) return null
      return { account_id: x.account_id, provider: x.provider, person_id: x.person_id, return_to: x.return_to, platform: a.platform, brand_id: a.brand_id, external_id: a.external_id, label: a.label }
    },
    async store({ accountId, personId, secret, expiresAt, externalId, handle }) {
      const a = acct(accountId)
      if (!a?.active) throw new Error('content_account_connect: No such account.')
      if (!secret || !secret.startsWith('{') || secret.length > 8000) throw new Error('content_account_connect: That is not a connection record.')
      if (!externalId?.trim() || externalId.length > 200) throw new Error('content_account_connect: The network did not say whose account it is.')
      const now = new Date().toISOString()
      vaultOf(db)[accountId] = secret
      Object.assign(a, { route: 'direct', token_secret: a.token_secret ?? `vault-${accountId}`, token_set_at: now, token_expires_at: expiresAt,
        external_id: externalId.trim(), handle: (handle ?? '').trim().slice(0, 120) || a.handle, status: 'connected', last_error: null,
        auth_kind: 'oauth', connected_by: personId, connect_note: null, connect_note_at: null, updated_at: now })
      db.content_audit.push({ id: seq++, item_id: null, brand_id: a.brand_id, actor: `person:${personId}`, action: 'account_token', from_state: null, to_state: null, detail: `${a.label}: connected with its own sign-in`, at: now })
      log?.push(`VAULT saved ${a.platform} (sign-in)`)
    },
    // content_account_connect_failed: why, on the account; nothing else changes.
    async failed({ accountId, personId, note }) {
      const a = acct(accountId)
      if (!a) return
      const now = new Date().toISOString()
      Object.assign(a, { connect_note: (String(note ?? '').trim() || 'The sign-in did not finish.').slice(0, 500), connect_note_at: now, updated_at: now })
      db.content_audit.push({ id: seq++, item_id: null, brand_id: a.brand_id, actor: `person:${personId}`, action: 'account_token', from_state: null, to_state: null, detail: `${a.label}: Connect did not connect`, at: now })
      log?.push(`OAUTH failed ${a.platform}`)
    },
    toRefresh: async () => [],
    token: async (id) => vaultOf(db)[id] ?? null,
    refreshed: async () => {},
    result: async () => {},
    verifyCron: async () => false,
  }
}

/**
 * One request to the content-connect function: { method, url, headers, body }.
 * Returns { status, json }, { status, location } (the callback's redirect),
 * or { status: 404, text } when the function is not deployed (no connect migration).
 */
export async function contentConnect(db, { method, url, headers = {}, body = {} }, log) {
  if (!db.content_oauth_state) return { status: 404, text: 'Function not found' }
  const u = new URL(url)
  log?.push(`FN content-connect ${method === 'GET' ? u.pathname.split('/').pop() : body?.action ?? '?'}`)
  return connectHandle({ method, path: u.pathname, query: u.searchParams, header: (n) => headers[n.toLowerCase()] ?? null, body }, {
    env: CONNECT_ENV,
    db: connectDb(db, log),
    redirectUri: `${u.origin}/functions/v1/content-connect/callback`,
    now: () => Date.now(),
    fetch: pretendNetwork(log),
    signal: (ms) => AbortSignal.timeout(ms),
    random: (n) => randomBytes(n).toString('base64url'),
    sha256: async (text) => createHash('sha256').update(text).digest('hex'),
    // A team member's session in this stand-in carries mock-access-token.
    who: async (auth) => (String(auth).includes('mock-access-token') ? { kind: 'person', id: 'u1' } : String(auth).startsWith('Bearer ') ? { kind: 'outsider' } : null),
  })
}
