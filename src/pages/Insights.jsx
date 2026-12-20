import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Nav from '../components/layout/Nav.jsx'
import Footer from '../components/layout/Footer.jsx'
import DiscoveryModal, { CALL_MINUTES } from '../components/DiscoveryModal.jsx'
import { Reveal } from '../components/ui/index.jsx'
import LitGround from '../components/LitGround.jsx'
import { useSmoothScroll } from '../components/SmoothScroll.jsx'
import { track } from '../lib/analytics.js'
import { latestArticles, articleBySlug, servedArticle, servedList, servedUsed, countRead } from '../lib/articles.js'
import { articleBlocks, articleDate, readingMinutes, standfirstOf } from '../../supabase/functions/content-engine/article.mjs'
import '../styles/insights.css'

/* ============================================================
   /insights and /insights/<slug>: OUR ARTICLES

   Long reading, set the way the legal pages are: the title in Thin, the
   standfirst in cream 300, the body in cream 200 at a 68-character
   measure. The words come from the content engine, and the page draws
   only what an article may hold (article.mjs): paragraphs, subheadings,
   lists and quotations, every one as text. Nothing in an article can
   become a link or markup here.

   The Worker serves these pages with the article already in them, so a
   reader, a search engine and a shared link's card all get the words
   without this script; this then draws the same article over it.
   ============================================================ */

export const INTRO = 'Notes from building AI into small sales teams: what works, what to leave alone, and how to tell the difference.'

export default function Insights() {
  const { slug } = useParams()
  useSmoothScroll()
  return (
    <div className="lit">
      <LitGround story="quiet" />
      <Nav home={false} />
      {slug ? <ArticlePage key={slug} slug={slug} /> : <ArticleList />}
      <Footer />
    </div>
  )
}

function ArticleList() {
  const [rows, setRows] = useState(() => servedList())
  const [error, setError] = useState('')
  useEffect(() => { document.title = 'Articles — n.abl' }, [])
  useEffect(() => {
    if (rows) { servedUsed(); return }
    let live = true
    latestArticles(50).then((r) => { if (live) setRows(r) }, () => { if (live) setError('The articles could not be loaded just now. Try again in a minute.') })
    return () => { live = false }
    // read once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <main className="shell insights">
      <header className="insights__head">
        <Reveal><span className="eyebrow">Insights</span></Reveal>
        <Reveal delay={0.05}><h1 className="insights__title">Articles<span className="dot" /></h1></Reveal>
        <Reveal delay={0.1}><p className="insights__intro">{INTRO}</p></Reveal>
      </header>
      {error && <p className="insights__note" role="status">{error}</p>}
      {!error && !rows && <p className="insights__note" role="status">Loading the articles…</p>}
      {rows && !rows.length && <p className="insights__note">The first article is on its way.</p>}
      {rows && rows.length > 0 && (
        <ol className="insights__list">
          {rows.map((a) => (
            <li key={a.slug}>
              <Link to={`/insights/${a.slug}`} className="insights__item">
                <span className="insights__date">{articleDate(a.published_at)}</span>
                <span className="insights__name">{a.title}</span>
                {a.standfirst && <span className="insights__sf">{a.standfirst}</span>}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </main>
  )
}

function ArticlePage({ slug }) {
  const [state, setState] = useState(() => {
    const s = servedArticle(slug)
    if (s?.article) return { status: 'ready', article: s.article, served: true }
    if (s?.missing) return { status: 'missing', served: true }
    return { status: 'loading', served: false }
  })
  const [more, setMore] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const counted = useRef(false)

  useEffect(() => {
    let live = true
    if (state.served) servedUsed()
    else {
      articleBySlug(slug).then(
        (a) => { if (live) setState(a ? { status: 'ready', article: a, served: false } : { status: 'missing', served: false }) },
        () => { if (live) setState({ status: 'error', served: false }) },
      )
    }
    latestArticles(4).then((r) => { if (live) setMore(r.filter((a) => a.slug !== slug).slice(0, 3)) }, () => {})
    return () => { live = false }
    // one article per mount: the route remounts this for another slug
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* A page the Worker served was counted there; one opened from inside
     the site is counted here, once. */
  useEffect(() => {
    if (state.status !== 'ready' || state.served || counted.current) return
    counted.current = true
    countRead(slug)
  }, [state, slug])

  const a = state.article
  useEffect(() => {
    document.title = a ? `${a.title} — n.abl` : state.status === 'missing' ? 'Article not found — n.abl' : 'Articles — n.abl'
  }, [a, state.status])

  if (state.status === 'missing' || state.status === 'error') {
    return (
      <main className="shell insight">
        <header className="insight__head">
          <Link className="eyebrow insight__back" to="/insights">Insights</Link>
          <h1 className="insight__title">{state.status === 'missing' ? 'This article is not here' : 'This article could not be loaded'}<span className="dot" /></h1>
          <p className="insight__standfirst">
            {state.status === 'missing' ? 'It may have been taken down, or the address may be wrong.' : 'Try again in a minute.'}{' '}
            <Link to="/insights">See all the articles</Link>.
          </p>
        </header>
      </main>
    )
  }
  if (state.status === 'loading') return <main className="shell insight"><p className="insights__note" role="status">Loading the article…</p></main>

  const minutes = readingMinutes(a.body)
  const lede = standfirstOf(a.standfirst, a.body)
  return (
    <main className="shell insight">
      <article className="insight__article">
        <header className="insight__head">
          <Link className="eyebrow insight__back" to="/insights">Insights</Link>
          <h1 className="insight__title">{a.title}</h1>
          {lede && <p className="insight__standfirst">{lede}</p>}
          <p className="insight__meta">
            <span>By {a.byline}</span><span aria-hidden="true"> · </span>
            <time dateTime={a.published_at}>{articleDate(a.published_at)}</time><span aria-hidden="true"> · </span>
            <span>{minutes} min read</span>
          </p>
        </header>
        <div className="insight__body"><Blocks body={a.body} title={a.title} /></div>
      </article>

      <aside className="insight__cta" aria-label="Talk to us">
        <p>If this sounds like your team, a discovery call is free and takes {CALL_MINUTES} minutes.</p>
        <button className="btn btn--primary" onClick={() => { track('form_open'); setModalOpen(true) }}>
          <span className="ring" aria-hidden="true"><i /></span><span className="lbl">Book a free discovery call</span>
        </button>
      </aside>

      {more.length > 0 && (
        <nav className="insight__more" aria-label="More articles">
          <span className="insight__more-k">More articles</span>
          <ol className="insights__list">
            {more.map((m) => (
              <li key={m.slug}>
                <Link to={`/insights/${m.slug}`} className="insights__item">
                  <span className="insights__date">{articleDate(m.published_at)}</span>
                  <span className="insights__name">{m.title}</span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <DiscoveryModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </main>
  )
}

/* Every block as text: React escapes it, and there is no other way in. */
function Blocks({ body, title }) {
  return articleBlocks(body, title).map((b, i) => {
    if (b.type === 'ul') return <ul key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
    if (b.type === 'ol') return <ol key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ol>
    if (b.type === 'quote') return <blockquote key={i}><p>{b.text}</p></blockquote>
    if (b.type === 'h2') return <h2 key={i}>{b.text}</h2>
    if (b.type === 'h3') return <h3 key={i}>{b.text}</h3>
    return <p key={i}>{b.text}</p>
  })
}
