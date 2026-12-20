/* ============================================================
   The scheduled run's posting step.

     1. Send the posts that are due, one at a time, each to its network
        (publish.mjs), and tell the database how each went. An article's
        page on our own site is published by the database itself
        (content_publish_article), before any of its teasers go out.
     2. Ask Buffer about the posts it took.
     3. Read the numbers that are due, where the network gives them.

   Every post is settled in the database as soon as its network answers,
   so a run that stops part-way leaves at most one post 'sending'; the
   next run hands that one to a person (content_due_posts) rather than
   risk posting it twice.

   db holds the database calls (index.ts's store); deps holds fetch, the
   clock, sleep and the function's environment. Tested with fakes of both
   in scripts/check-content-publish.mjs.
   ============================================================ */

import { publish, readNumbers, confirmBuffer, LINK_BASE } from './publish.mjs'

/* Time each step needs left before it starts: a send can take two
   network round trips of up to 20 seconds each. */
const SEND_MS = 45_000
const ASK_MS = 25_000
const MAX_SENDS = 10

export async function runPosting({ deadline }, { db, deps }) {
  const left = () => deadline - deps.now()
  const out = { sent: [], confirmed: [], read: [] }

  // 1. One post claimed at a time, so none is claimed without time to send it.
  while (out.sent.length < MAX_SENDS && left() > SEND_MS) {
    const [post] = (await db.duePosts(1)) ?? []
    if (!post) break
    out.sent.push(await sendOne(post, { db, deps }))
  }

  // 2. Buffer's posts: asked again in five minutes if Buffer has not sent them yet.
  if (left() > ASK_MS) {
    for (const p of (await db.postsToConfirm(10)) ?? []) {
      if (left() < ASK_MS) break
      const r = await confirmBuffer({ post: p, deps })
      if (r.ok) {
        await db.postResult(p.post_id, true, p.external_id, r.url ?? null, null, false)
        out.confirmed.push({ post: p.post_id, platform: p.platform, outcome: 'published' })
      } else if (!r.waiting) {
        await db.postResult(p.post_id, false, null, null, r.error, false)
        out.confirmed.push({ post: p.post_id, platform: p.platform, outcome: 'failed', error: r.error })
      }
    }
  }

  // 3. Numbers: a read that gets nothing is tried again tomorrow.
  if (left() > ASK_MS) {
    for (const p of (await db.metricsDue(10)) ?? []) {
      if (left() < ASK_MS) break
      // Our own site's numbers are already in the database: the reads.
      if (p.platform === 'website') {
        await db.articleNumbers(p.post_id)
        out.read.push({ post: p.post_id, platform: p.platform })
        continue
      }
      const token = p.route === 'direct' && p.account_id ? tokenFrom(await db.accountToken(p.account_id)) : null
      const r = await readNumbers({ post: p, token, deps })
      if (r.ok) {
        await db.recordMetrics(p.post_id, r.numbers, p.route === 'buffer' ? 'buffer' : 'network')
        out.read.push({ post: p.post_id, platform: p.platform })
      } else {
        await db.metricsTried(p.post_id)
      }
    }
  }
  return out
}

/* A direct account's secret in Vault is the token itself (a Bluesky app
   password, or a token pasted on the Accounts page) or, for an account
   connected with the network's own sign-in (content-connect), a JSON record
   holding the access token beside its refresh token and expiry. Only the
   access token goes on to the network. */
export function tokenFrom(raw) {
  if (typeof raw !== 'string' || !raw) return null
  if (!raw.startsWith('{')) return raw
  try {
    const v = JSON.parse(raw)
    return typeof v?.access_token === 'string' && v.access_token ? v.access_token : null
  } catch {
    return null
  }
}

async function sendOne(post, { db, deps }) {
  if (post.platform === 'website') return publishArticle(post, { db })
  const token = post.route === 'direct' && post.account_id ? tokenFrom(await db.accountToken(post.account_id)) : null
  const link = post.link_slug ? `${LINK_BASE}${post.link_slug}` : null
  const r = await publish({ post: { ...post, link }, token, deps })
  const said = { post: post.post_id, platform: post.platform, route: post.route }

  if (r.byHand) {
    await db.postToPerson(post.post_id, r.error)
    return { ...said, outcome: 'to_person', error: r.error }
  }
  if (r.ok) {
    if (r.handed) await db.postHanded(post.post_id, r.id)
    else await db.postResult(post.post_id, true, r.id, r.url ?? null, r.note ?? null, false)
    if (post.account_id) await db.accountResult(post.account_id, true, null, false)
    return { ...said, outcome: r.handed ? 'with_buffer' : 'published', url: r.url ?? null }
  }
  await db.postResult(post.post_id, false, null, null, r.error, !!r.retry)
  // A network that is down says nothing about the account; a refusal does.
  if (post.account_id && !r.retry) await db.accountResult(post.account_id, false, r.error, !!r.expired)
  return { ...said, outcome: r.retry ? 'again_later' : 'failed', error: r.error }
}

/* The article's page on nabl.agency. The database writes the page from
   the approved version, settles the post and answers with its address;
   the teasers waiting on it can go out from the next run. A failure is
   the database's, not a network's, so it is tried again later. */
async function publishArticle(post, { db }) {
  const said = { post: post.post_id, platform: post.platform, route: post.route }
  try {
    const url = await db.publishArticle(post.post_id)
    return { ...said, outcome: 'published', url }
  } catch (err) {
    const error = `The article did not publish: ${String(err?.message ?? err).slice(0, 300)}`
    await db.postResult(post.post_id, false, null, null, error, true)
    return { ...said, outcome: 'again_later', error }
  }
}
