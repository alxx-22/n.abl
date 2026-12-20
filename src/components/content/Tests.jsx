import { useEffect, useMemo, useState } from 'react'
import { teamClient } from '../../lib/supabase.js'
import { Loading, Empty } from '../ui/index.jsx'
/* The engine's own arithmetic, so the page and the planner cannot disagree
   about what is winning. */
import { compare, gather, fitsAny, VERDICTS, WEIGHTS, PER_CELL, SETTLE_DAYS } from '../../../supabase/functions/content-engine/experiments.mjs'
import { STYLE_BY_ID } from '../../../supabase/functions/content-engine/styles.mjs'
import { PLATFORMS, PLATFORM_IDS } from '../../../supabase/functions/content-engine/platforms.mjs'
import { METHOD_BY_ID } from '../../../supabase/functions/content-engine/methods.mjs'
import { READABLE } from '../../../supabase/functions/content-engine/publish.mjs'

/* ============================================================
   TESTS

   Testing wide: every style on every platform it fits, a few posts
   each, then the numbers say which to keep. This page shows the grid,
   plans the next pieces (the engine picks the cells; the strategist
   writes ideas for them; a person still picks which to develop), and
   takes the numbers a network does not hand over by itself.
   ============================================================ */

const LENSES = [
  { id: 'style', label: 'Style' },
  { id: 'format', label: 'Format' },
  { id: 'hook', label: 'Opening' },
  { id: 'method', label: 'Method' },
]
const FORMAT_LABEL = { post: 'Post', script: 'Video', carousel: 'Carousel', thread: 'Thread', article: 'Article' }
const NUMBER_FIELDS = [
  ['impressions', 'Seen by'], ['reactions', 'Reactions'], ['comments', 'Comments'],
  ['shares', 'Shares'], ['saves', 'Saves'], ['clicks', 'Clicks'],
]
const DAY = 86_400_000
const num = (n) => Number(n || 0).toLocaleString('en-GB')
const dateShort = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '')
const chunks = (xs, n = 100) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))
/* Whose numbers the engine reads by itself (the database's content_readable). */
const readByEngine = (p) => p.route === 'buffer' || (p.route === 'direct' && READABLE.direct.includes(p.platform))

function labelOf(lens, key) {
  if (lens === 'style') return STYLE_BY_ID[key]?.label ?? key
  if (lens === 'format') return FORMAT_LABEL[key] ?? key
  if (lens === 'method') return METHOD_BY_ID[key]?.name ?? key
  return String(key).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
}

/* One brand's test: Alex's pieces are measured against Alex's, n.abl's
   against n.abl's. */
async function loadTests(brandId) {
  const sb = teamClient()
  const since = new Date(Date.now() - 180 * DAY).toISOString()
  const [styles, items, posts, stats] = await Promise.all([
    sb.from('content_style').select('id, label, summary, formats, sort, active').order('sort'),
    sb.from('content_item').select('id, code, title, style, format, platforms, state, created_at, brief').eq('brand_id', brandId).gte('created_at', since).order('created_at', { ascending: false }).limit(500),
    sb.from('content_post').select('id, item_id, platform, route, status, url, published_at, metrics_at, link_slug').eq('brand_id', brandId).gte('created_at', since).limit(1000),
    sb.from('content_link_stats').select('slug, item_id, platform, clicks, last_click_at'),
  ])
  const failed = [styles, items, posts, stats].find((r) => r.error)
  if (failed) throw failed.error
  const mine = new Set((items.data || []).map((i) => i.id))
  stats.data = (stats.data || []).filter((s) => mine.has(s.item_id))
  const published = (posts.data || []).filter((p) => p.status === 'published')
  const numbers = []
  for (const ids of chunks(published.map((p) => p.id))) {
    const r = await sb.from('content_post_numbers').select('*').in('post_id', ids)
    if (r.error) throw r.error
    numbers.push(...(r.data || []))
  }
  // The inbox may not be switched on yet: the test runs without it.
  const asks = await sb.from('inbound_message').select('tier, meta, received_at').eq('channel', 'form').gte('received_at', since)
    .not('meta->utm->>utm_campaign', 'is', null).limit(1000)
  return {
    styles: styles.data || [], items: items.data || [], posts: posts.data || [], numbers,
    stats: stats.data || [], messages: asks.error ? [] : asks.data || [], inbox: !asks.error,
  }
}

function NumbersForm({ post, item, last, busy, onSave }) {
  const [v, setV] = useState({})
  const filled = Object.entries(v).filter(([, x]) => String(x).trim() !== '')
  const bad = filled.find(([, x]) => !/^\d{1,9}$/.test(String(x).trim()))
  return (
    <form className="ct-numbers" onSubmit={async (e) => {
      e.preventDefault()
      if (await onSave(post, Object.fromEntries(filled.map(([k, x]) => [k, Number(x)])))) setV({})
    }}>
      <div className="ct-numbers__head">
        <b>{item?.title ?? 'A piece'}</b>
        <span className="ct-dim">{PLATFORMS[post.platform]?.label ?? post.platform} · published {dateShort(post.published_at)}
          {last ? ` · last typed in ${dateShort(last.captured_at)}` : ' · no numbers yet'}</span>
        {post.url && <a className="crm-link" href={post.url} target="_blank" rel="noreferrer noopener">Open the post</a>}
      </div>
      <div className="ct-numbers__fields">
        {NUMBER_FIELDS.map(([k, label]) => (
          <label key={k} className="ct-field"><span>{label}</span>
            <input className="input" inputMode="numeric" pattern="[0-9]*" value={v[k] ?? ''} placeholder={last?.[k] != null ? String(last[k]) : ''}
              onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value }))} aria-label={`${label} for ${PLATFORMS[post.platform]?.label ?? post.platform}`} /></label>
        ))}
      </div>
      {bad && <p className="lg-note lg-note--caution">Numbers are whole numbers, 0 or more.</p>}
      <div className="ct-row">
        <button type="submit" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || !filled.length || Boolean(bad)}>Save the numbers</button>
        <span className="ct-dim">Type what the post shows now; leave out what it does not show.</span>
      </div>
    </form>
  )
}

export default function Tests({ data, busy, tick, onPlan, onSaveSetting, onToggleStyle, onSaveNumbers, onPick }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [lens, setLens] = useState('style')
  const [count, setCount] = useState(4)
  const exp = data.settings.experiment ?? {}
  const [cfg, setCfg] = useState(null)
  const shownCfg = cfg ?? {
    per_cell: Number(exp.per_cell) || PER_CELL, scripts: Number(exp.scripts ?? 1),
    platforms: Array.isArray(exp.platforms) ? exp.platforms.filter((p) => PLATFORM_IDS.includes(p)) : PLATFORM_IDS,
  }

  useEffect(() => {
    let alive = true
    loadTests(data.brand.id).then((x) => { if (alive) { setD(x); setError('') } })
      .catch((err) => { if (alive) setError(String(err?.message || 'Could not read the test.')) })
    return () => { alive = false }
  }, [tick, data.brand.id])

  const now = Date.now()
  const g = useMemo(() => (d ? gather(d) : null), [d])
  // Judged by the saved setting, which is the one the planner fills cells to.
  const perCell = Math.max(1, Math.min(10, Number(exp.per_cell) || PER_CELL))
  const results = useMemo(() => (g ? compare({ ...g, lens, now: Date.now(), perCell }) : null), [g, lens, perCell])
  const platforms = shownCfg.platforms
  const activeStyles = useMemo(() => (d?.styles || []).filter((s) => s.active), [d])
  const rows = useMemo(() => {
    if (!results) return []
    if (lens === 'style') return (d?.styles || []).map((s) => s.id)
    return Object.keys(results.overall).sort((a, b) => labelOf(lens, a).localeCompare(labelOf(lens, b)))
  }, [results, lens, d])

  if (error) return <Empty>{/does not exist|could not find/i.test(error) ? 'The test needs the content distribution migration, which has not been applied to this project yet.' : error}</Empty>
  if (!d) return <Loading label="Reading the test" />

  const itemById = g.items
  const published = d.posts.filter((p) => p.status === 'published')
  const settled = published.filter((p) => g.metrics[p.id] && now - Date.parse(p.published_at) >= SETTLE_DAYS * DAY)
  const clicks = Object.values(g.clicks).reduce((s, n) => s + n, 0)
  const enquiries = Object.values(g.enquiries).reduce((s, n) => s + n, 0)
  /* Numbers to type in, from posts in the last thirty days:
       - one the engine cannot read (posted by hand, or LinkedIn, which
         gives apps no numbers), once it is old enough to judge, unless
         numbers were typed in since then;
       - one the engine should read but has not for two days (its reads
         are failing), so the test does not wait on it.
     By the snapshots themselves, so a read that got nothing does not
     hide a post. Oldest first. */
  const lastAt = (p) => (g.metrics[p.id]?.captured_at ? Date.parse(g.metrics[p.id].captured_at) : null)
  const due = published
    .filter((p) => now - Date.parse(p.published_at) <= 30 * DAY)
    .filter((p) => {
      const at = Date.parse(p.published_at)
      const last = lastAt(p)
      if (readByEngine(p)) return now - at >= 2 * DAY && (!last || now - last > 2 * DAY)
      const settles = at + SETTLE_DAYS * DAY
      return now >= settles && (!last || last < settles)
    })
    .sort((a, b) => (lastAt(a) ?? Date.parse(a.published_at)) - (lastAt(b) ?? Date.parse(b.published_at)))
    .slice(0, 12)
  const changed = cfg && JSON.stringify(cfg) !== JSON.stringify({ per_cell: Number(exp.per_cell) || PER_CELL, scripts: Number(exp.scripts ?? 1), platforms: exp.platforms })

  const cellText = (c, platform) => {
    if (!c) return null
    const v = VERDICTS[c.verdict]
    const idx = c.shrunk != null && c.verdict !== 'too_early' ? ` · ${c.shrunk.toFixed(2)}×` : ''
    // An article on our site is judged by its reads, so they are shown.
    const site = platform === 'website'
    const reads = site ? ` · ${Number(c.reads || 0).toLocaleString('en-GB')} read${c.reads === 1 ? '' : 's'}` : ''
    return <><b>{v.label}</b><span>{c.posts} {site ? 'article' : 'post'}{c.posts === 1 ? '' : 's'}{reads}{idx}</span></>
  }

  return (
    <div className="ct-tests">
      <section className="ol-panel" aria-label="The test">
        <div className="ol-panel__head"><h3>Testing wide</h3><span className="ol-reach">every style, on every platform it fits</span></div>
        <p className="ct-dim ct-measure">
          Each style gets {shownCfg.per_cell} posts on each platform before it is judged. A post counts once it is {SETTLE_DAYS} days old, against that
          platform&rsquo;s own average (a like on LinkedIn and a like on Threads are not the same thing). Engagement is weighted:
          {' '}{Object.entries(WEIGHTS).map(([k, w]) => `${k} ×${w}`).join(', ')}. Two average posts are added to every cell first, so one lucky post cannot crown a style.
        </p>
        <div className="ct-counts">
          {[['posts out', published.length], ['old enough to judge', settled.length], ['clicks on our links', clicks], [d.inbox ? 'enquiries from posts' : 'enquiries (inbox off)', enquiries]].map(([label, n]) => (
            <div key={label}><b>{num(n)}</b><span>{label}</span></div>
          ))}
        </div>
        <div className="lg-form ct-form">
          <div className="ct-grid3">
            <label><span>Posts per style and platform before a verdict</span>
              <select className="input" value={shownCfg.per_cell} onChange={(e) => setCfg({ ...shownCfg, per_cell: Number(e.target.value) })}>
                {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
            <label><span>Videos you will record per plan</span>
              <select className="input" value={shownCfg.scripts} onChange={(e) => setCfg({ ...shownCfg, scripts: Number(e.target.value) })}>
                {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
            <label><span>Plan this many pieces</span>
              <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>{[2, 4, 6, 8].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          </div>
          <fieldset className="lg-picks ct-picks">
            <legend>Platforms in the test</legend>
            {PLATFORM_IDS.map((p) => (
              <label key={p}><input type="checkbox" checked={platforms.includes(p)}
                onChange={(e) => setCfg({ ...shownCfg, platforms: e.target.checked ? PLATFORM_IDS.filter((x) => x === p || platforms.includes(x)) : platforms.filter((x) => x !== p) })} />
                <span>{PLATFORMS[p].label}</span></label>
            ))}
          </fieldset>
          <div className="ct-row">
            {changed && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || !platforms.length}
              onClick={async () => { if (await onSaveSetting('experiment', { per_cell: shownCfg.per_cell, scripts: shownCfg.scripts, platforms })) setCfg(null) }}>Save the test&rsquo;s settings</button>}
            <button type="button" className="btn btn--accent btn--sm" disabled={Boolean(busy) || changed || !activeStyles.length} onClick={() => onPlan(count)}>Plan the next {count}</button>
            <span className="ct-dim">{changed ? 'Save the settings first.' : 'The planner picks the styles and platforms; the strategist writes an idea for each. They arrive in the Ideas lane, and nothing is made until you pick one.'}</span>
          </div>
        </div>
      </section>

      <section className="ol-panel" aria-label="How each style is doing">
        <div className="ol-panel__head"><h3>What is working</h3>
          <div className="ol-filters" role="group" aria-label="Compare by">
            {LENSES.map((l) => (
              <button key={l.id} type="button" className={`crm-view ${lens === l.id ? 'crm-view--on' : ''}`} aria-pressed={lens === l.id} onClick={() => setLens(l.id)}>{l.label}</button>
            ))}
          </div>
        </div>
        {!published.length && <p className="crm-hint ws-hint">Nothing from the test has been published yet. Plan the first pieces above; once posts are out and a few days old, each cell gets a verdict.</p>}
        {rows.length > 0 && (
          <div className="ct-grid-wrap">
            <table className="ct-grid">
              <caption className="sr-only">How each {LENSES.find((l) => l.id === lens).label.toLowerCase()} is doing on each platform, against that platform&rsquo;s average</caption>
              <thead>
                <tr>
                  <th scope="col">{LENSES.find((l) => l.id === lens).label}</th>
                  {platforms.map((p) => <th scope="col" key={p}>{PLATFORMS[p].label}</th>)}
                  <th scope="col">Across them</th>
                  {lens === 'style' && <th scope="col">In the test</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((key) => {
                  const style = lens === 'style' ? d.styles.find((s) => s.id === key) : null
                  const overall = results.overall[key]
                  return (
                    <tr key={key} className={style && !style.active ? 'is-off' : ''}>
                      <th scope="row"><span title={style?.summary ?? undefined}>{labelOf(lens, key)}</span></th>
                      {platforms.map((p) => {
                        const c = results.platforms[p]?.cells?.[key]
                        if (lens === 'style' && !fitsAny(key, p)) return <td key={p} className="ct-cell ct-cell--na"><span>does not fit</span></td>
                        if (!c) return <td key={p} className="ct-cell ct-cell--untried"><b>{VERDICTS.untried.label}</b></td>
                        return <td key={p} className={`ct-cell ct-cell--${c.verdict}`} title={VERDICTS[c.verdict].help}>{cellText(c, p)}</td>
                      })}
                      <td className={`ct-cell ct-cell--${overall?.verdict ?? 'untried'}`} title={overall ? VERDICTS[overall.verdict].help : VERDICTS.untried.help}>
                        {overall ? cellText(overall) : <b>{VERDICTS.untried.label}</b>}
                      </td>
                      {style && (
                        <td><label className="ct-check"><input type="checkbox" checked={style.active} disabled={Boolean(busy)}
                          onChange={(e) => onToggleStyle(style.id, e.target.checked)} aria-label={`Keep ${style.label} in the test`} /><span>{style.active ? 'yes' : 'no'}</span></label></td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <dl className="ct-legend">
          {Object.entries(VERDICTS).map(([id, v]) => <div key={id} className={`ct-cell--${id}`}><dt>{v.label}</dt><dd>{v.help}</dd></div>)}
        </dl>
        {Object.values(results.platforms).some((p) => p.posts && !p.comparable) && (
          <p className="ct-dim">A platform where only one kind of piece has been judged cannot say which is better yet, so it is left out of the &ldquo;across them&rdquo; column.</p>
        )}
      </section>

      <section className="ol-panel" aria-label="Numbers to type in">
        <div className="ol-panel__head"><h3>Numbers to type in</h3><span className="ol-reach">from posts whose numbers do not come in by themselves</span></div>
        {due.length === 0
          ? <p className="crm-hint ws-hint">Nothing to type in. Posts you publish by hand, and every LinkedIn post (LinkedIn gives apps no numbers), appear here once they are {SETTLE_DAYS} days old.</p>
          : (
            <div className="ct-stack">
              {due.map((p) => (
                <NumbersForm key={p.id} post={p} item={itemById[p.item_id]} last={g.metrics[p.id]} busy={busy} onSave={onSaveNumbers} />
              ))}
            </div>
          )}
        <p className="ct-dim">Only numbers the post itself shows. Nothing here is estimated, and an empty field stays empty.</p>
      </section>

      {published.length > 0 && (
        <section className="ol-panel" aria-label="Recent posts in the test">
          <div className="ol-panel__head"><h3>Recent posts</h3><span className="ol-reach">open one to see its versions and numbers</span></div>
          <ul className="ct-postlist">
            {published.slice().sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, 15).map((p) => {
              const it = itemById[p.item_id]
              const m = g.metrics[p.id]
              return (
                <li key={p.id}>
                  <button type="button" className="ct-postlist__row" onClick={() => it && onPick(it)}>
                    <b>{it?.title ?? 'A piece'}</b>
                    <span className="ct-dim">{PLATFORMS[p.platform]?.label} · {it?.style ? STYLE_BY_ID[it.style]?.label : 'no style'} · {dateShort(p.published_at)}
                      {m ? ` · seen by ${num(m.impressions)}, ${num(m.reactions)} reactions, ${num(m.comments)} comments` : ' · no numbers yet'}
                      {g.clicks[p.id] ? ` · ${num(g.clicks[p.id])} clicks` : ''}{g.enquiries[p.id] ? ` · ${g.enquiries[p.id]} enquiries` : ''}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
