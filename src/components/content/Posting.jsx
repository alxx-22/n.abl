import { useEffect, useState } from 'react'
import { teamClient } from '../../lib/supabase.js'
import { Loading } from '../ui/index.jsx'
import { PLATFORMS } from '../../../supabase/functions/content-engine/platforms.mjs'
import { LINK_BASE, needsMedia } from '../../../supabase/functions/content-engine/publish.mjs'
import { ARTICLE_BASE } from '../../../supabase/functions/content-engine/article.mjs'

/* ============================================================
   POSTING: where one piece goes out, platform by platform.

   A platform with a connected account posts by itself when the piece is
   due (the engine's scheduled run). Every other platform is a person's
   to post: copy the version and its tracked link, post it, then record
   the link here, which publishes the piece. Numbers the network does not
   hand over are typed in here or on the Tests page.

   An article's own page is the exception: the engine puts it up on
   nabl.agency/insights itself, and a person can take it down or put it
   back here. Its teasers wait until it is up, so no link points nowhere.

   Nothing on this page posts anything itself.
   ============================================================ */

const STATUS = {
  queued: 'Waiting to go', sending: 'Sending', by_hand: 'Yours to post', published: 'Published', failed: 'Did not go out', removed: 'Removed',
}
const NUMBER_FIELDS = [['impressions', 'Seen by'], ['reactions', 'Reactions'], ['comments', 'Comments'], ['shares', 'Shares'], ['saves', 'Saves'], ['clicks', 'Clicks']]
const dateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
const num = (n) => Number(n || 0).toLocaleString('en-GB')

function howItGoes(account, item, platform, post) {
  if (item.format === 'article' && needsMedia(platform, item.format)) return `You post this one: ${PLATFORMS[platform]?.label ?? platform} needs a picture with it, which is not made yet. Copy its words, post them with a picture, put the tracked link in the bio, then record the link to the post below.`
  if (needsMedia(platform, item.format)) return 'You post this one: it needs its slides or video as files, which are not made yet. Copy its words and the tracked link, post it, then record the link to the post below.'
  if (post?.status === 'queued') {
    const later = Date.parse(post.run_after) > Date.now() + 60_000
    return `${later ? `Goes again at ${dateTime(post.run_after)}` : 'Goes out on the engine\u2019s next run, within five minutes'}${account ? `, as ${account.label}` : ''}.${post.error ? ` Last try: ${post.error}` : ''}`
  }
  /* Posts are made when a scheduled piece falls due, even one already out
     somewhere by hand. A piece published without being scheduled gets none. */
  const out = ['published', 'analytics'].includes(item.state)
  const coming = Boolean(item.scheduled_for) && !item.posts_made_at && (item.state === 'scheduled' || out)
  if (out && !coming) return 'Not posted here. If you post it here yourself, record the link below.'
  const when = coming ? ` at ${dateTime(item.scheduled_for)}` : ' once you schedule it'
  if (!account || account.route === 'by_hand') return 'You post this one: copy its version and the tracked link, post it, then record the link to the post below.'
  if (account.status === 'expired') return `The token for ${account.label} has expired: renew it under Accounts, or post this one yourself.`
  if (account.route === 'buffer') return `Goes out through Buffer (${account.label})${when}.`
  if (account.status === 'connected' || account.status === 'failing') return `Goes out as ${account.label}${when}.`
  return `${account.label} is not connected yet: connect it under Accounts, or post this one yourself.`
}

/* The article's own page on nabl.agency. Nothing to copy or record: the
   engine puts it up when the piece falls due, and reads are counted by
   the site, so no numbers are typed in. */
function ArticlePage({ item, post, article, numbers, busy, onAct }) {
  const status = post?.status
  const address = article ? `${ARTICLE_BASE}${article.slug}` : ''
  const shown = address.replace(/^https:\/\//, '')
  const down = Boolean(article?.withdrawn_at)
  const when = item.scheduled_for && item.state === 'scheduled' ? ` at ${dateTime(item.scheduled_for)}` : ' once you schedule it'
  return (
    <div className={`ct-post ${status ? `ct-post--${status}` : ''}`}>
      <div className="ct-post__head">
        <b>{PLATFORMS.website.label}</b>
        <span className={`ol-tag ct-ptag--${down ? 'removed' : status || 'none'}`}>{down ? 'Taken down' : status ? STATUS[status] : item.state === 'scheduled' ? `Due ${dateTime(item.scheduled_for)}` : 'Not up yet'}</span>
      </div>
      {status === 'failed'
        ? <p className="ct-dim">{post.error || 'The page could not be put up.'} Tried {post.attempts} time{post.attempts === 1 ? '' : 's'}.</p>
        : status !== 'published' && (
          <p className="ct-dim">{status === 'queued' || status === 'sending'
            ? 'Goes up on the engine\u2019s next run, within five minutes. The teasers follow it.'
            : `The whole article goes up on nabl.agency by itself${when}, with its own address. Each teaser goes out after it, with a tracked link to it.`}
            {address && <> Its address will be <code className="ct-link">{shown}</code>.</>}</p>
        )}
      {status === 'failed' && <div className="ct-row"><button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy)} onClick={() => onAct('retry_post', { post })}>Try again</button></div>}
      {status === 'published' && (
        <>
          <p className="ct-dim">
            {down
              ? <>Taken down {dateTime(article.withdrawn_at)}. Its address now says the article is not there, and its teasers&rsquo; links lead to that.</>
              : <>Up since {dateTime(post.published_at)} at <a className="crm-link" href={address || post.url} target="_blank" rel="noreferrer noopener">{shown || 'its page'}</a>.</>}
          </p>
          {numbers
            ? <p className="ct-numbers__now">Read {num(numbers.impressions)} time{Number(numbers.impressions) === 1 ? '' : 's'}
              <span className="ct-dim"> (counted by the site, {dateTime(numbers.captured_at)}; not counted for a browser that asks not to be tracked)</span></p>
            : <p className="ct-dim">No reads counted yet.</p>}
          {article && (
            <div className="ct-row">
              <button type="button" className={`btn btn--sm ${down ? 'btn--accent' : 'btn--ghost'}`} disabled={Boolean(busy)}
                onClick={() => onAct('withdraw', { down: !down })}>{down ? 'Put it back up' : 'Take it down'}</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function PlatformPost({ item, platform, post, account, link, numbers, version, waits, busy, onAct }) {
  const [url, setUrl] = useState('')
  const [open, setOpen] = useState(false)
  const [v, setV] = useState({})
  const [copied, setCopied] = useState('')
  const label = PLATFORMS[platform]?.label ?? platform
  const status = post?.status
  const tracked = link ? `${LINK_BASE}${link}` : ''
  const canRecord = ['approved', 'scheduled', 'published', 'analytics'].includes(item.state) && status !== 'published' && status !== 'sending'
  // An account that posts by itself, for words the engine can send today.
  const engineCan = account && account.route !== 'by_hand' && ['connected', 'failing'].includes(account.status) && !needsMedia(platform, item.format)
  const filled = Object.entries(v).filter(([, x]) => String(x).trim() !== '')
  const bad = filled.find(([, x]) => !/^\d{1,9}$/.test(String(x).trim()))
  const copy = async (what, text) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 1600) } catch { setCopied('') }
  }
  const versionText = version ? [version.text, (version.hashtags || []).map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ')].filter(Boolean).join('\n\n') : ''

  return (
    <div className={`ct-post ${status ? `ct-post--${status}` : ''}`}>
      <div className="ct-post__head">
        <b>{label}</b>
        <span className={`ol-tag ct-ptag--${status || 'none'}`}>{status ? STATUS[status] : item.state === 'scheduled' ? `Due ${dateTime(item.scheduled_for)}` : 'Not out yet'}</span>
      </div>
      {status !== 'published' && (
        <p className="ct-dim">{status === 'failed' ? `${post.error || 'The network refused it.'} Tried ${post.attempts} time${post.attempts === 1 ? '' : 's'}.`
          : status === 'sending' ? (post.route === 'buffer' && post.external_id ? 'Buffer has it: it counts as published once Buffer says it went out.' : 'Being sent now.')
          : status === 'by_hand' && post.error ? post.error
          : `${waits ? 'Waits for the article\u2019s page to go up, so its link never points nowhere. ' : ''}${howItGoes(account, item, platform, post)}`}</p>
      )}

      <div className="ct-row">
        {tracked
          ? <><code className="ct-link">{tracked.replace(/^https:\/\//, '')}</code>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy('link', tracked)}>{copied === 'link' ? 'Copied' : 'Copy the tracked link'}</button></>
          : canRecord && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onAct('link', { platform })}>Make a tracked link</button>}
        {versionText && status !== 'published' && <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy('text', versionText)}>{copied === 'text' ? 'Copied' : 'Copy the version'}</button>}
        {status === 'failed' && <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy)} onClick={() => onAct('retry_post', { post })}>Try again</button>}
        {status === 'by_hand' && engineCan && ['scheduled', 'published', 'analytics'].includes(item.state) && (
          <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)} onClick={() => onAct('retry_post', { post })}>Let {account.route === 'buffer' ? 'Buffer' : 'the engine'} send it</button>
        )}
      </div>
      {tracked && status !== 'published' && <p className="ct-dim">Put the tracked link in the post instead of nabl.agency: a click on it, and any enquiry after it, is traced back to this piece on {label}.</p>}

      {canRecord && (
        <div className="ct-row">
          <label className="ct-field ct-field--inline ct-grow"><span>Posted at</span>
            <input className="input" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" aria-label={`Link to the post on ${label}`} /></label>
          <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || !/^https:\/\/\S{3,}$/.test(url)}
            onClick={async () => { if (await onAct('record_post', { platform, url })) setUrl('') }}>Record it</button>
        </div>
      )}

      {status === 'published' && (
        <>
          <p className="ct-dim">
            Published {dateTime(post.published_at)}{post.route === 'by_hand' ? ' by hand' : post.route === 'buffer' ? ' through Buffer' : ''}
            {post.url && <> · <a className="crm-link" href={post.url} target="_blank" rel="noreferrer noopener">open the post</a></>}
          </p>
          {post.error && <p className="lg-note lg-note--caution">Note: {post.error}.</p>}
          {numbers
            ? <p className="ct-numbers__now">Seen by {num(numbers.impressions)} · {num(numbers.reactions)} reactions · {num(numbers.comments)} comments · {num(numbers.shares)} shares · {num(numbers.clicks)} clicks
              <span className="ct-dim"> ({{ by_hand: 'typed in', buffer: 'from Buffer', network: 'from the network' }[numbers.source] ?? 'recorded'} {dateTime(numbers.captured_at)})</span></p>
            : <p className="ct-dim">No numbers yet.</p>}
          <button type="button" className="btn btn--ghost btn--sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? 'Close' : 'Type in numbers'}</button>
          {open && (
            <form className="ct-numbers" onSubmit={async (e) => {
              e.preventDefault()
              if (await onAct('numbers', { post, numbers: Object.fromEntries(filled.map(([k, x]) => [k, Number(x)])) })) { setV({}); setOpen(false) }
            }}>
              <div className="ct-numbers__fields">
                {NUMBER_FIELDS.map(([k, l]) => (
                  <label key={k} className="ct-field"><span>{l}</span>
                    <input className="input" inputMode="numeric" pattern="[0-9]*" value={v[k] ?? ''} placeholder={numbers?.[k] != null ? String(numbers[k]) : ''}
                      onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value }))} aria-label={`${l} on ${label}`} /></label>
                ))}
              </div>
              {bad && <p className="lg-note lg-note--caution">Numbers are whole numbers, 0 or more.</p>}
              <button type="submit" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || !filled.length || Boolean(bad)}>Save the numbers</button>
            </form>
          )}
        </>
      )}
    </div>
  )
}

export default function Posting({ item, versions, tick, busy, run }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [again, setAgain] = useState(0)

  useEffect(() => {
    let alive = true
    const sb = teamClient()
    Promise.all([
      sb.from('content_post').select('*').eq('item_id', item.id),
      sb.from('content_link').select('slug, platform').eq('item_id', item.id),
      item.format === 'article' ? sb.from('content_article').select('slug, published_at, withdrawn_at').eq('item_id', item.id).maybeSingle() : Promise.resolve({ data: null }),
      // The piece's own brand's accounts: Alex's pieces go out on Alex's.
      (item.brand_id ? sb.from('content_account').select('id, platform, label, route, status, last_error, active').eq('active', true).eq('brand_id', item.brand_id)
        : sb.from('content_account').select('id, platform, label, route, status, last_error, active').eq('active', true)),
    ]).then(async ([posts, links, article, accounts]) => {
      const failed = [posts, links, article, accounts].find((r) => r.error)
      if (failed) throw failed.error
      const ids = (posts.data || []).filter((p) => p.status === 'published').map((p) => p.id)
      const numbers = ids.length ? await sb.from('content_post_numbers').select('*').in('post_id', ids) : { data: [] }
      if (numbers.error) throw numbers.error
      if (alive) {
        setD({ posts: posts.data || [], links: links.data || [], article: article.data || null, accounts: accounts.data || [], numbers: numbers.data || [] })
        setError('')
      }
    }).catch((err) => { if (alive) setError(String(err?.message || 'Could not read the posts.')) })
    return () => { alive = false }
  }, [item.id, tick, again])

  if (error) return <p className="lg-note lg-note--caution">{error}</p>
  if (!d) return <Loading label="Reading the posts" />

  const onAct = async (what, x) => {
    const sb = teamClient()
    let ok = false
    if (what === 'link') ok = await run('Making the link', () => sb.rpc('content_link_for', { p_item: item.id, p_platform: x.platform }), 'Tracked link made.')
    if (what === 'record_post') ok = await run('Recording', () => sb.rpc('content_record_post', { p_item: item.id, p_platform: x.platform, p_url: x.url }), `Recorded on ${PLATFORMS[x.platform]?.label ?? x.platform}.`)
    if (what === 'retry_post') ok = await run('Trying again', () => sb.rpc('content_post_retry', { p_post: x.post.id }), 'Queued again. It goes out on the next scheduled run, within five minutes.')
    if (what === 'numbers') ok = await run('Saving', () => sb.rpc('content_record_metrics', { p_post: x.post.id, p_numbers: x.numbers }), 'Numbers saved.')
    if (what === 'withdraw') ok = await run(x.down ? 'Taking it down' : 'Putting it back', () => sb.rpc('content_article_withdraw', { p_item: item.id, p_down: x.down }), x.down ? 'Taken down. Its address now says the article is not there.' : 'Back up on nabl.agency.')
    setAgain((n) => n + 1)
    return ok
  }

  const out = d.posts.filter((p) => p.status === 'published').length
  return (
    <div className="ct-stack">
      <p className="crm-hint ws-hint">
        {item.state === 'approved' && 'Approved. Schedule it first: when it falls due, each platform with a connected account posts by itself and the others wait for you here. A post recorded before it is scheduled publishes the piece, and then nothing posts by itself.'}
        {item.state === 'scheduled' && `Scheduled for ${dateTime(item.scheduled_for)}. Connected platforms post then; the others wait for you here.`}
        {['published', 'analytics'].includes(item.state) && `Out on ${out} of ${item.platforms.length} platform${item.platforms.length === 1 ? '' : 's'}.`}
        {item.state === 'failed' && 'None of its posts got out. The reason is under each platform.'}
      </p>
      {item.platforms.map((p) => (p === 'website'
        ? <ArticlePage key={p} item={item} post={d.posts.find((x) => x.platform === p)} article={d.article}
          numbers={d.numbers.find((n) => n.post_id === d.posts.find((x) => x.platform === p)?.id)} busy={busy} onAct={onAct} />
        : <PlatformPost key={p} item={item} platform={p}
          waits={item.format === 'article' && d.posts.some((x) => x.platform === 'website' && x.status !== 'published')}
          post={d.posts.find((x) => x.platform === p)}
          account={d.accounts.find((a) => a.platform === p)}
          link={d.links.find((l) => l.platform === p)?.slug}
          numbers={d.numbers.find((n) => n.post_id === d.posts.find((x) => x.platform === p)?.id)}
          version={(versions || []).find((v) => v.is_current && v.platform === p)}
          busy={busy} onAct={onAct} />
      ))}
    </div>
  )
}
