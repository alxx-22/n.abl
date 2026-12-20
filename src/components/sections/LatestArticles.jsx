import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '../ui/index.jsx'
import { latestArticles } from '../../lib/articles.js'
import { articleDate } from '../../../supabase/functions/content-engine/article.mjs'

/* ============================================================
   THE LATEST ARTICLES, ON THE HOME PAGE

   The three newest articles (pages/Insights.jsx), read once the page has
   loaded. Articles are published after the site is built, so they are
   not in the prerendered page; until there is one, this section is not
   there at all, rather than an empty heading. It sits low on the page,
   before the contact band, so arriving late moves nothing a visitor is
   reading.
   ============================================================ */
export default function LatestArticles() {
  const [rows, setRows] = useState([])
  useEffect(() => {
    let live = true
    latestArticles(3).then((r) => { if (live) setRows(r) }, () => {})
    return () => { live = false }
  }, [])
  if (!rows.length) return null
  return (
    <section id="insights" className="section latest">
      <div className="shell">
        <Reveal><span className="eyebrow">Insights</span></Reveal>
        <Reveal delay={0.06}>
          <h2 className="section__title">Latest articles<span className="dot" /></h2>
        </Reveal>
        <ol className="latest__list">
          {rows.map((a, i) => (
            <Reveal key={a.slug} as="li" delay={0.08 + i * 0.06}>
              <Link to={`/insights/${a.slug}`} className="latest__item">
                <span className="latest__date">{articleDate(a.published_at)}</span>
                <span className="latest__name">{a.title}</span>
                {a.standfirst && <span className="latest__sf">{a.standfirst}</span>}
                <span className="latest__go">Read the article</span>
              </Link>
            </Reveal>
          ))}
        </ol>
        <Reveal delay={0.2}><Link to="/insights" className="latest__all">All articles</Link></Reveal>
      </div>
    </section>
  )
}
