// The help centre: articles for customers and the team. Ones from the
// website's FAQs and policies say so. Ticket categories with no article are
// shown as gaps, and the AI drafts the missing article from those tickets.

import { useMemo, useState } from 'react';
import type { Article } from '../../../src/shared/types.ts';
import { articleFromTickets, useAi } from '../ai.ts';
import { dayLabel } from '../format.ts';
import { tick } from '../prefs.ts';
import { setQuery, useRoute } from '../router.ts';
import { byId, newId, store, useSnap } from '../store.ts';
import { Badge, Button, Card, Confirm, Drawer, Empty, Field, Icon, PageHead, SearchInput, Segmented, SourceChip, Stat } from '../ui/kit.tsx';

export function Knowledge() {
  const snap = useSnap();
  const ai = useAi();
  const route = useRoute();
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState<Article | null>(null);
  const articles = snap.data.articles;
  const categories = useMemo(() => [...new Set([...snap.config.service.categories, ...articles.map((a) => a.category)])].filter(Boolean), [snap.version]);
  const gaps = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of snap.data.tickets) if (t.category) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
    return [...counts].filter(([c, n]) => n >= 2 && !articles.some((a) => a.category === c && a.status === 'published')).sort((a, b) => b[1] - a[1]);
  }, [snap.version]);
  const shown = articles.filter((a) => (!cat || a.category === cat) && (!q || `${a.title} ${a.body}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (a.status === b.status ? b.views - a.views : a.status === 'draft' ? -1 : 1));
  const published = articles.filter((a) => a.status === 'published');
  const views = articles.reduce((s, a) => s + a.views, 0);
  const helpful = published.length ? Math.round(published.reduce((s, a) => s + a.helpful, 0) / published.length) : 0;
  const openId = route.query.get('open');
  const open = openId ? byId(articles, openId) : undefined;
  const write = async (category: string) => {
    setBusy(category);
    const out = await articleFromTickets(category);
    setBusy(null);
    setDraft({ id: newId('a'), title: out.title, body: out.body, category, status: 'draft', source: out.by === 'ai' ? 'guessed' : 'example', url: null, views: 0, helpful: 0, updated: snap.today });
  };
  const blank = () => setDraft({ id: newId('a'), title: '', body: '', category: cat ?? categories[0] ?? 'General', status: 'draft', source: 'edited', url: null, views: 0, helpful: 0, updated: snap.today });
  return (
    <div className="page-inner">
      <PageHead title="Knowledge base" lede="Answers for customers and the team. Service triage suggests the right article on each ticket, and the AI drafts the ones your tickets show are missing." actions={<Button kind="primary" icon="plus" onClick={blank}>New article</Button>} />
      <div className="grid g-4">
        <Card><Stat label="Published" value={published.length} icon="knowledge" hint={`${articles.length - published.length} drafts`} /></Card>
        <Card><Stat label="Views" value={views.toLocaleString('en-GB')} icon="eye" /></Card>
        <Card><Stat label="Found it helpful" value={`${helpful}%`} icon="smile" hint="Average over published articles" /></Card>
        <Card><Stat label="Gaps" value={gaps.length} icon="alert" hint="Ticket topics with no article" /></Card>
      </div>
      {gaps.length > 0 && (
        <section className="ai-card mt-16">
          <div className="row" style={{ marginBottom: 8 }}><span className="ai-mark"><Icon name="spark" size={13} />Missing answers</span><span className="small muted">Customers keep asking about these and there is no article yet.</span></div>
          <div className="col" style={{ gap: 2 }}>
            {gaps.map(([c, n]) => (
              <div key={c} className="list-item">
                <span className="grow"><b className="small">{c}</b><span className="xsmall faint"> · {n} tickets</span></span>
                <Button small kind="ai" icon="wand" busy={busy === c} onClick={() => void write(c)}>{ai === 'on' ? 'Write it from the tickets' : 'Start a draft'}</Button>
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="grid mt-16" style={{ gridTemplateColumns: '220px minmax(0, 1fr)', alignItems: 'start' }}>
        <Card flush className="hide-sm">
          <nav className="col" style={{ padding: 8, gap: 1 }}>
            <button className={`nav-item${cat === null ? ' on' : ''}`} onClick={() => setCat(null)}><Icon name="layers" size={15} /><span className="grow">All articles</span><span className="xsmall faint">{articles.length}</span></button>
            {categories.map((c) => <button key={c} className={`nav-item${cat === c ? ' on' : ''}`} onClick={() => setCat(c)}><Icon name="tag" size={15} /><span className="grow ellipsis">{c}</span><span className="xsmall faint">{articles.filter((a) => a.category === c).length}</span></button>)}
          </nav>
        </Card>
        <div className="col" style={{ gap: 10 }}>
          <SearchInput value={q} onChange={setQ} placeholder="Search articles" />
          {shown.map((a) => (
            <Card key={a.id}>
              <button className="row" style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', gap: 12, width: '100%' }} onClick={() => setQuery({ open: a.id })}>
                <span className="icon-box" style={{ width: 34, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', color: 'var(--accent-ink)', flex: 'none' }}><Icon name="knowledge" size={16} /></span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="row" style={{ gap: 8 }}><b className="ellipsis">{a.title}</b>{a.status === 'draft' && <Badge tone="warn">Draft</Badge>}<SourceChip source={a.source} /></span>
                  <span className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginTop: 4 }}>{a.body}</span>
                  <span className="xsmall faint" style={{ display: 'block', marginTop: 6 }}>{a.category} · {a.views.toLocaleString('en-GB')} views{a.status === 'published' ? ` · ${a.helpful}% found it helpful` : ''} · updated {dayLabel(a.updated, snap.today)}</span>
                </span>
              </button>
            </Card>
          ))}
          {!shown.length && <Card><Empty icon="knowledge" title="No articles here">{q ? 'Nothing matches that search.' : 'Write one, or let the AI draft one from the tickets.'}</Empty></Card>}
        </div>
      </div>
      {(open || draft) && <ArticleDrawer key={(open ?? draft)!.id} initial={(open ?? draft)!} fresh={!open} categories={categories} onClose={() => { setDraft(null); setQuery({ open: null }); }} />}
    </div>
  );
}

function ArticleDrawer({ initial, fresh, categories, onClose }: { initial: Article; fresh: boolean; categories: string[]; onClose: () => void }) {
  const snap = useSnap();
  const [a, setA] = useState<Article>(initial);
  const [confirm, setConfirm] = useState(false);
  const set = (patch: Partial<Article>) => setA((x) => ({ ...x, ...patch }));
  const save = (status = a.status) => {
    const changed = a.title !== initial.title || a.body !== initial.body;
    store().put('articles', { ...a, status, updated: snap.today, source: changed && a.source === 'website' ? 'edited' : a.source }, status === 'published' ? 'Article published' : 'Draft saved');
    tick('article');
    onClose();
  };
  const tickets = snap.data.tickets.filter((t) => t.category === a.category).slice(0, 6);
  return (
    <Drawer wide title={fresh ? 'New article' : a.title} sub={a.url ? <a href={a.url} target="_blank" rel="noreferrer">From your website <Icon name="external" size={11} /></a> : a.category} onClose={onClose}
      footer={<>
        {!fresh && <Button kind="danger" icon="trash" onClick={() => setConfirm(true)}>Delete</Button>}
        <span className="spacer" />
        <Button onClick={() => save('draft')} disabled={!a.title.trim()}>Save draft</Button>
        <Button kind="primary" icon="check" onClick={() => save('published')} disabled={!a.title.trim() || !a.body.trim()}>Publish</Button>
      </>}>
      <div className="col" style={{ gap: 12 }}>
        {a.source === 'guessed' && <p className="small"><Badge tone="accent">AI draft</Badge> Written from recent tickets. Check it against how you really work before you publish it.</p>}
        <Field label="Title"><input className="input" value={a.title} onChange={(e) => set({ title: e.target.value })} autoFocus={fresh} /></Field>
        <div className="grid g-2" style={{ gap: 10 }}>
          <Field label="Category"><select className="select" value={a.category} onChange={(e) => set({ category: e.target.value })}>{[...new Set([a.category, ...categories])].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Status"><Segmented label="Status" value={a.status} onChange={(v) => set({ status: v })} options={[{ id: 'draft', label: 'Draft' }, { id: 'published', label: 'Published' }]} /></Field>
        </div>
        <Field label="Article"><textarea className="textarea" rows={14} value={a.body} onChange={(e) => set({ body: e.target.value })} /></Field>
        {!fresh && <p className="xsmall faint">{a.views.toLocaleString('en-GB')} views · {a.helpful}% found it helpful</p>}
        {tickets.length > 0 && (
          <div>
            <b className="small">Tickets on this topic</b>
            {tickets.map((t) => <a key={t.id} className="list-item click" href={`#/tickets/${t.id}`} style={{ color: 'inherit' }}><span className="xsmall faint num">#{t.number}</span><span className="grow ellipsis small">{t.subject}</span></a>)}
          </div>
        )}
      </div>
      {confirm && <Confirm title={`Delete “${a.title}”?`} danger confirm="Delete" onClose={() => setConfirm(false)} onConfirm={() => { store().remove('articles', a.id, 'Article deleted'); onClose(); }}>Undo brings it back.</Confirm>}
    </Drawer>
  );
}
