// Quotes built from the products and prices read off the website, previewed
// as the customer would see them, in the business's own name and logo.
// Marking one as sent logs it; nothing is ever sent from the demo. An
// accepted quote wins its deal.

import { useState } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import { lineValue, QTY_LABEL, UNIT_LABEL } from '../../../src/shared/presets.ts';
import { addDays, day } from '../../../src/shared/random.ts';
import type { LineItem, Product, Quote } from '../../../src/shared/types.ts';
import { nextQuoteNumber, saveQuote, setQuoteStatus } from '../actions.ts';
import { coverNote, useAi } from '../ai.ts';
import { dayLabel, money, pct } from '../format.ts';
import { aiErrorText } from '../platform.ts';
import { contactOptions, hrefOf } from '../records.ts';
import { setQuery, useRoute } from '../router.ts';
import { byId, member, newId, store, useSnap, type Snapshot } from '../store.ts';
import { Badge, Button, Card, Drawer, Empty, Field, Icon, Menu, PageHead, Stat, Tabs } from '../ui/kit.tsx';

export const QUOTE_TONE = { draft: 'plain', sent: 'info', viewed: 'accent', accepted: 'ok', declined: 'danger', expired: 'warn' } as const;
const STATUS_LABEL: Record<Quote['status'], string> = { draft: 'Draft', sent: 'Sent', viewed: 'Viewed', accepted: 'Accepted', declined: 'Declined', expired: 'Expired' };

export function totals(q: Pick<Quote, 'items' | 'discount_pct' | 'tax_pct'>, products: Product[]) {
  const sub = q.items.reduce((s, i) => s + lineValue(byId(products, i.product) ?? { unit: null }, i.qty, i.price, i.discount), 0);
  const discount = sub * (q.discount_pct / 100);
  const net = sub - discount;
  const tax = net * (q.tax_pct / 100);
  return { sub, discount, net, tax, total: net + tax };
}

export function Quotes() {
  const snap = useSnap();
  const route = useRoute();
  const [tab, setTab] = useState<'all' | 'open' | 'accepted' | 'lost'>('all');
  const openId = route.query.get('open');
  const isNew = route.query.get('new') === '1';
  const rows = snap.data.quotes
    .filter((q) => tab === 'all' || (tab === 'open' ? ['draft', 'sent', 'viewed'].includes(q.status) : tab === 'accepted' ? q.status === 'accepted' : ['declined', 'expired'].includes(q.status)))
    .sort((a, b) => b.created.localeCompare(a.created));
  const all = snap.data.quotes.map((q) => ({ q, t: totals(q, snap.config.products).total }));
  const openValue = all.filter((x) => ['sent', 'viewed'].includes(x.q.status)).reduce((s, x) => s + x.t, 0);
  const decided = all.filter((x) => ['accepted', 'declined', 'expired'].includes(x.q.status));
  const rate = decided.length ? (decided.filter((x) => x.q.status === 'accepted').length / decided.length) * 100 : 0;
  const discounts = snap.data.quotes.filter((q) => q.discount_pct > 0);

  return (
    <div className="page-inner">
      <PageHead title="Quotes" lede="Built from the products and prices on your website, in your name and logo. Marking one as sent logs it on the deal; nothing leaves the demo." actions={<Button kind="primary" icon="plus" onClick={() => setQuery({ new: '1' })}>New quote</Button>} />
      <div className="grid g-4">
        <Card><Stat label="Out with customers" value={money(openValue, true)} hint={`${all.filter((x) => ['sent', 'viewed'].includes(x.q.status)).length} sent or viewed`} icon="send" /></Card>
        <Card><Stat label="Accepted" value={pct(rate)} hint={`of ${decided.length} decided`} icon="trophy" /></Card>
        <Card><Stat label="Average discount" value={discounts.length ? pct(discounts.reduce((s, q) => s + q.discount_pct, 0) / discounts.length) : '0%'} hint={`Limit ${snap.config.quotes.max_discount}% (Settings)`} icon="percent" /></Card>
        <Card><Stat label="Expiring in 7 days" value={snap.data.quotes.filter((q) => ['sent', 'viewed'].includes(q.status) && q.expires >= snap.today && q.expires <= day(addDays(snap.today, 7))).length} icon="clock" /></Card>
      </div>
      <div className="toolbar mt-16">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'all', label: 'All', count: snap.data.quotes.length }, { id: 'open', label: 'Open' }, { id: 'accepted', label: 'Accepted' }, { id: 'lost', label: 'Declined or expired' }]} />
      </div>
      <Card flush className="mt-12">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Quote</th><th>{snap.config.terms.deal}</th><th>For</th><th>Status</th><th className="right">Total</th><th>Expires</th><th>Owner</th></tr></thead>
            <tbody>
              {rows.map((q) => {
                const deal = byId(snap.data.deals, q.deal);
                const c = byId(snap.data.contacts, q.contact);
                const expiring = ['sent', 'viewed'].includes(q.status) && q.expires <= day(addDays(snap.today, 7));
                return (
                  <tr key={q.id} className="click" onClick={() => setQuery({ open: q.id })}>
                    <td className="primary-cell">{q.number}<span className="sub">{q.title}</span></td>
                    <td>{deal ? <a href={hrefOf('deals', deal.id)} onClick={(e) => e.stopPropagation()}>{deal.name}</a> : '—'}</td>
                    <td>{c ? contactName(c) : '—'}</td>
                    <td><Badge tone={QUOTE_TONE[q.status]}>{STATUS_LABEL[q.status]}</Badge></td>
                    <td className="right num">{money(totals(q, snap.config.products).total)}</td>
                    <td style={expiring ? { color: 'var(--warn)' } : undefined}>{dayLabel(q.expires, snap.today)}</td>
                    <td>{member(snap, q.owner)?.name ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length && <Empty icon="quotes" title="No quotes here" action={<Button kind="primary" icon="plus" onClick={() => setQuery({ new: '1' })}>New quote</Button>}>Start one from a deal, or here.</Empty>}
        </div>
      </Card>
      {(openId || isNew) && <QuoteEditor key={openId ?? 'new'} id={openId} dealId={route.query.get('deal')} onClose={() => setQuery({ open: null, new: null, deal: null })} />}
    </div>
  );
}

function blankQuote(snap: Snapshot, dealId: string | null): Quote {
  const deal = byId(snap.data.deals, dealId) ?? null;
  return {
    id: newId('q'), number: nextQuoteNumber(), deal: deal?.id ?? '', contact: deal?.contact || null, owner: deal?.owner ?? snap.config.me,
    title: deal?.name ?? '', status: 'draft', created: snap.today, expires: day(addDays(snap.today, snap.config.quotes.valid_days)),
    items: deal?.items.length ? deal.items.map((i) => ({ ...i })) : [], discount_pct: 0, tax_pct: snap.config.tax_pct, terms: snap.config.quotes.terms, notes: '',
  };
}

function QuoteEditor({ id, dealId, onClose }: { id: string | null; dealId: string | null; onClose: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const saved = byId(snap.data.quotes, id);
  const [q, setQ] = useState<Quote>(() => saved ? structuredClone(saved) : blankQuote(snap, dealId));
  const [note, setNote] = useState('');
  const [noteBy, setNoteBy] = useState<'ai' | 'rules' | null>(null);
  const [busy, setBusy] = useState(false);
  const live = byId(snap.data.quotes, q.id);
  const status = live?.status ?? q.status;
  const t = totals(q, snap.config.products);
  const dirty = JSON.stringify(live ?? null) !== JSON.stringify({ ...q, status });
  const deal = byId(snap.data.deals, q.deal);
  const editable = status === 'draft';
  const over = Math.max(q.discount_pct, ...q.items.map((i) => i.discount ?? 0)) > snap.config.quotes.max_discount;
  const set = (patch: Partial<Quote>) => setQ((x) => ({ ...x, ...patch }));
  const setItem = (i: number, patch: Partial<LineItem>) => set({ items: q.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const save = (toast?: string) => { saveQuote({ ...q, status }, toast); };
  const mark = (s: Quote['status']) => {
    store().batch(() => {
      if (dirty || !live) saveQuote({ ...q, status }, undefined);
      setQuoteStatus({ ...q, status }, s);
    });
  };
  const write = async () => {
    setBusy(true);
    try {
      const r = await coverNote(q, t.total);
      setNote(r.text);
      setNoteBy(r.by);
    } catch (e) {
      setNote(aiErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  const products = snap.config.products.filter((p) => p.active !== false);
  const profile = snap.ws.profile;

  return (
    <Drawer wide title={<span className="row" style={{ gap: 8 }}>{q.number}<Badge tone={QUOTE_TONE[status]}>{STATUS_LABEL[status]}</Badge></span>} sub={deal ? deal.name : 'Not linked to a deal yet'} onClose={onClose} actions={<Button kind="ghost" icon="print" onClick={() => window.print()} title="Print or save as PDF" />} footer={
      <div className="row wrap" style={{ width: '100%' }}>
        {editable && <Button onClick={() => save('Draft saved')} disabled={!q.deal || !q.items.length}>Save draft</Button>}
        <span className="spacer" />
        {editable && <Button kind="primary" icon="send" disabled={!q.deal || !q.items.length} onClick={() => mark('sent')}>Mark as sent</Button>}
        {(status === 'sent' || status === 'viewed') && (
          <>
            {status === 'sent' && <Button onClick={() => mark('viewed')}>They opened it</Button>}
            <Button kind="danger" onClick={() => mark('declined')}>Declined</Button>
            <Button kind="primary" icon="trophy" onClick={() => mark('accepted')}>Accepted: win the deal</Button>
          </>
        )}
        {!editable && status !== 'accepted' && <Button kind="ghost" icon="copy" onClick={() => { const copy: Quote = { ...structuredClone(q), id: newId('q'), number: nextQuoteNumber(), status: 'draft', created: snap.today, expires: day(addDays(snap.today, snap.config.quotes.valid_days)) }; saveQuote(copy, 'New version started'); setQuery({ open: copy.id }); }}>New version</Button>}
      </div>
    }>
      <div className="grid g-2" style={{ gap: 18, alignItems: 'start' }}>
        <div className="col" style={{ gap: 12 }}>
          <div className="grid g-2" style={{ gap: 10 }}>
            <Field label={snap.config.terms.deal}>
              <select className="select" value={q.deal} disabled={!editable} onChange={(e) => { const d = byId(snap.data.deals, e.target.value); set({ deal: e.target.value, contact: d?.contact || q.contact, title: q.title || d?.name || '', items: q.items.length ? q.items : d?.items.map((i) => ({ ...i })) ?? [] }); }}>
                <option value="">Choose…</option>
                {snap.data.deals.slice(0, 300).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </Field>
            <Field label="For">
              <select className="select" value={q.contact ?? ''} disabled={!editable} onChange={(e) => set({ contact: e.target.value || null })}>
                <option value="">Choose…</option>
                {contactOptions(snap, deal?.company).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Title"><input className="input" value={q.title} disabled={!editable} onChange={(e) => set({ title: e.target.value })} /></Field>
          <div>
            <div className="row" style={{ marginBottom: 6 }}><b className="small grow">Lines</b>{editable && <Menu align="right" width={300} trigger={(open) => <Button small icon="plus" onClick={open}>Add a product</Button>} items={products.map((p) => ({ label: p.name, hint: `${money(p.price)}${p.unit ? ` ${UNIT_LABEL[p.unit]}` : ''}`, onClick: () => set({ items: [...q.items, { product: p.id, qty: 1, price: p.price }] }) }))} />}</div>
            {q.items.map((it, i) => {
              const p = byId(snap.config.products, it.product);
              return (
                <div key={i} className="inset" style={{ padding: 10, borderRadius: 12, marginBottom: 6 }}>
                  <div className="row"><b className="small grow ellipsis">{p?.name ?? 'Removed product'}</b><b className="small num">{money(lineValue(p ?? { unit: null }, it.qty, it.price, it.discount))}</b>{editable && <button className="btn btn-ghost btn-sm btn-icon" onClick={() => set({ items: q.items.filter((_, j) => j !== i) })} title="Remove"><Icon name="close" size={12} /></button>}</div>
                  <div className="row mt-8" style={{ gap: 6 }}>
                    <label className="xsmall faint row" style={{ gap: 4 }}>{p?.unit ? QTY_LABEL[p.unit] : 'qty'}<input className="input input-sm num" type="number" min={1} style={{ width: 64 }} value={it.qty} disabled={!editable} onChange={(e) => setItem(i, { qty: Math.max(1, Number(e.target.value)) })} /></label>
                    <label className="xsmall faint row" style={{ gap: 4 }}>£<input className="input input-sm num" type="number" min={0} style={{ width: 90 }} value={it.price} disabled={!editable} onChange={(e) => setItem(i, { price: Math.max(0, Number(e.target.value)) })} /></label>
                    <label className="xsmall faint row" style={{ gap: 4 }}>off<input className="input input-sm num" type="number" min={0} max={100} style={{ width: 58 }} value={it.discount ?? 0} disabled={!editable} onChange={(e) => setItem(i, { discount: Math.min(100, Math.max(0, Number(e.target.value))) })} />%</label>
                    {p?.unit === 'user_month' && <span className="xsmall faint">× 12 months</span>}
                  </div>
                </div>
              );
            })}
            {!q.items.length && <p className="small faint">Add what they are buying. Prices start from your website.</p>}
          </div>
          <div className="grid g-3" style={{ gap: 10 }}>
            <Field label="Discount %"><input className="input num" type="number" min={0} max={100} value={q.discount_pct} disabled={!editable} onChange={(e) => set({ discount_pct: Math.min(100, Math.max(0, Number(e.target.value))) })} /></Field>
            <Field label="VAT %"><input className="input num" type="number" min={0} max={30} value={q.tax_pct} disabled={!editable} onChange={(e) => set({ tax_pct: Math.max(0, Number(e.target.value)) })} /></Field>
            <Field label="Valid until"><input className="input" type="date" value={q.expires} disabled={!editable} onChange={(e) => set({ expires: e.target.value })} /></Field>
          </div>
          {over && <p className="small" style={{ color: 'var(--warn)' }}><Icon name="alert" size={13} /> Over your {snap.config.quotes.max_discount}% discount limit. In the live CRM a manager approves it first.</p>}
          <Field label="Terms"><textarea className="textarea" rows={3} value={q.terms} disabled={!editable} onChange={(e) => set({ terms: e.target.value })} /></Field>
          <Field label="Note to the customer"><textarea className="textarea" rows={2} value={q.notes} disabled={!editable} onChange={(e) => set({ notes: e.target.value })} placeholder="Shown on the quote" /></Field>
          <section className="ai-card">
            <div className="row" style={{ marginBottom: 8 }}><span className="ai-mark"><Icon name="mail" size={13} />Covering email</span><span className="spacer" /><Button small kind="ai" icon="wand" busy={busy} onClick={write} disabled={!q.items.length}>{note ? 'Again' : ai === 'on' ? 'Write it' : 'Draft it'}</Button></div>
            {note ? <div className="draft" style={{ marginTop: 0 }}>{note}</div> : <p className="small faint">A short email to go with the quote, in your voice.</p>}
            {noteBy && <p className="xsmall faint mt-8">{noteBy === 'ai' ? 'Written by the AI' : 'From the template'}. Copy it into your email: nothing is sent from the demo.</p>}
            {note && <Button small className="mt-8" icon="copy" onClick={() => { void navigator.clipboard?.writeText(note); store().toast('Copied', false); }}>Copy</Button>}
          </section>
        </div>
        <div className="paper" style={{ position: 'sticky', top: 0 }}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div className="grow">
              {profile.logo ? <img src={profile.logo} alt={profile.name} style={{ maxHeight: 40, maxWidth: 180, objectFit: 'contain' }} /> : <h2>{profile.name}</h2>}
              <div style={{ color: '#6b7280', fontSize: 12, marginTop: 6 }}>{[profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: '#6b7280' }}>Quote</div>
              <b style={{ fontSize: 16 }}>{q.number}</b>
              <div style={{ color: '#6b7280', fontSize: 12 }}>{dayLabel(q.created)}</div>
            </div>
          </div>
          <div style={{ marginTop: 22 }}>
            <div style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em' }}>For</div>
            <b>{contactName(byId(snap.data.contacts, q.contact)) || '—'}</b>
            <div>{byId(snap.data.companies, deal?.company)?.name}</div>
            <div style={{ marginTop: 10, fontWeight: 600 }}>{q.title}</div>
          </div>
          <table>
            <thead><tr><th>Item</th><th className="r">Qty</th><th className="r">Price</th><th className="r">Amount</th></tr></thead>
            <tbody>
              {q.items.map((it, i) => {
                const p = byId(snap.config.products, it.product);
                return <tr key={i}><td>{p?.name}{it.discount ? <span style={{ color: '#6b7280' }}> ({it.discount}% off)</span> : null}{p?.unit === 'user_month' && <div style={{ color: '#6b7280', fontSize: 11 }}>12 months</div>}</td><td className="r">{it.qty}</td><td className="r">{money(it.price)}{p?.unit && p.unit !== 'one_off' ? <span style={{ color: '#6b7280' }}> {UNIT_LABEL[p.unit]}</span> : null}</td><td className="r">{money(lineValue(p ?? { unit: null }, it.qty, it.price, it.discount))}</td></tr>;
              })}
              <tr className="tot"><td colSpan={3} className="r">Subtotal</td><td className="r">{money(t.sub)}</td></tr>
              {t.discount > 0 && <tr className="tot"><td colSpan={3} className="r">Discount {q.discount_pct}%</td><td className="r">−{money(t.discount)}</td></tr>}
              <tr className="tot"><td colSpan={3} className="r">VAT {q.tax_pct}%</td><td className="r">{money(t.tax)}</td></tr>
              <tr className="grand"><td colSpan={3} className="r">Total</td><td className="r">{money(t.total)}</td></tr>
            </tbody>
          </table>
          {q.notes && <p style={{ marginTop: 16 }}>{q.notes}</p>}
          <p style={{ marginTop: 16, color: '#4b5563', fontSize: 12, whiteSpace: 'pre-wrap' }}>{q.terms}</p>
          <p style={{ marginTop: 8, color: '#6b7280', fontSize: 12 }}>Valid until {dayLabel(q.expires)}. {snap.config.quotes.footer}</p>
        </div>
      </div>
    </Drawer>
  );
}
