// What the business sells, as read off its website, with how each product
// actually sells in the CRM: won, in the pipeline, discounted, and what it
// tends to be bought with. Prices here feed deals and quotes.

import { useMemo, useState } from 'react';
import { isOpen, isWon } from '../../../src/shared/objects.ts';
import { lineValue, UNIT_LABEL } from '../../../src/shared/presets.ts';
import type { PriceUnit, Product } from '../../../src/shared/types.ts';
import { setConfig } from '../actions.ts';
import { money, pct, plural } from '../format.ts';
import { newId, useSnap } from '../store.ts';
import { Badge, Button, Card, Empty, Field, Icon, Modal, PageHead, SearchInput, SourceChip, Stat, Toggle } from '../ui/kit.tsx';

const UNITS: (NonNullable<PriceUnit> | '')[] = ['', 'one_off', 'month', 'user_month', 'year', 'day', 'hour', 'project', 'night', 'person', 'item'];

export function Products() {
  const snap = useSnap();
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Product | null>(null);
  const profile = snap.ws.profile;
  const stats = useMemo(() => {
    const m = new Map<string, { won: number; wonValue: number; open: number; discounted: number; lines: number }>();
    const pairs = new Map<string, number>();
    for (const d of snap.data.deals) {
      const won = isWon(snap.config, d);
      const open = isOpen(snap.config, d);
      for (const it of d.items) {
        const p = snap.config.products.find((x) => x.id === it.product);
        const v = lineValue(p ?? { unit: null }, it.qty, it.price, it.discount);
        const s = m.get(it.product) ?? { won: 0, wonValue: 0, open: 0, discounted: 0, lines: 0 };
        s.lines++;
        if (won) { s.won++; s.wonValue += v; }
        if (open) s.open += v;
        if ((it.discount ?? 0) > 0 || it.price < (p?.price ?? 0)) s.discounted++;
        m.set(it.product, s);
      }
      if (won) {
        const ids = [...new Set(d.items.map((i) => i.product))].sort();
        for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.set(`${ids[i]}|${ids[j]}`, (pairs.get(`${ids[i]}|${ids[j]}`) ?? 0) + 1);
      }
    }
    const together = [...pairs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => ({ names: k.split('|').map((id) => snap.config.products.find((p) => p.id === id)?.name ?? id), n }));
    return { m, together };
  }, [snap.version]);
  const list = snap.config.products.filter((p) => !q || `${p.name} ${p.category ?? ''} ${p.description ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const best = [...snap.config.products].sort((a, b) => (stats.m.get(b.id)?.wonValue ?? 0) - (stats.m.get(a.id)?.wonValue ?? 0))[0];
  const fromSite = snap.config.products.filter((p) => p.source === 'website').length;
  const save = (p: Product) => {
    setConfig((c) => ({ ...c, products: c.products.some((x) => x.id === p.id) ? c.products.map((x) => (x.id === p.id ? p : x)) : [...c.products, p] }), 'Product saved');
    setEdit(null);
  };

  return (
    <div className="page-inner">
      <PageHead title="Products and prices" lede={fromSite ? `${plural(fromSite, 'product')} and their prices were read from your website. They feed deals and quotes; change anything here.` : 'Your website did not list prices, so these are examples to change. They feed deals and quotes.'} actions={
        <>
          {profile.pricing_url && <a className="btn" href={profile.pricing_url} target="_blank" rel="noreferrer"><Icon name="external" size={15} />Your pricing page</a>}
          <Button kind="primary" icon="plus" onClick={() => setEdit({ id: newId('pr'), name: '', description: null, price: 0, unit: 'one_off', category: null, source: 'edited', active: true })}>Add a product</Button>
        </>
      } />
      <div className="grid g-4">
        <Card><Stat label="Products" value={snap.config.products.filter((p) => p.active !== false).length} hint={`${fromSite} from your website`} icon="products" /></Card>
        <Card><Stat label="Best seller" value={<span style={{ fontSize: 20 }}>{best && stats.m.get(best.id)?.wonValue ? best.name : '—'}</span>} hint={best && stats.m.get(best.id) ? `${money(stats.m.get(best.id)!.wonValue, true)} won` : undefined} icon="trophy" /></Card>
        <Card><Stat label="In open pipeline" value={money([...stats.m.values()].reduce((s, x) => s + x.open, 0), true)} hint="Across every product line" icon="deals" /></Card>
        <Card>
          <div className="stat">
            <span className="label"><Icon name="layers" size={14} />Bought together</span>
            {stats.together.length ? stats.together.map((t) => <span key={t.names.join()} className="small">{t.names.join(' + ')} <span className="faint">×{t.n}</span></span>) : <span className="small faint">Not enough won deals yet</span>}
          </div>
        </Card>
      </div>
      <Card flush className="mt-16">
        <div className="row" style={{ padding: 12 }}><div style={{ width: 280 }}><SearchInput value={q} onChange={setQ} placeholder="Find a product" /></div></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Product</th><th>Category</th><th className="right">Price</th><th>Where from</th><th className="right">Won</th><th className="right">Won value</th><th className="right">Discounted</th><th>Active</th></tr></thead>
            <tbody>
              {list.map((p) => {
                const s = stats.m.get(p.id);
                return (
                  <tr key={p.id} className="click" onClick={() => setEdit({ ...p })}>
                    <td className="primary-cell" style={{ maxWidth: 360 }}>{p.name}{p.description && <span className="sub ellipsis">{p.description}</span>}</td>
                    <td>{p.category ?? <span className="faint">—</span>}</td>
                    <td className="right num">{money(p.price)}{p.unit && p.unit !== 'one_off' && <span className="faint small"> {UNIT_LABEL[p.unit]}</span>}</td>
                    <td><SourceChip source={p.source} /></td>
                    <td className="right num">{s?.won ?? 0}</td>
                    <td className="right num">{s?.wonValue ? money(s.wonValue, true) : '—'}</td>
                    <td className="right num">{s?.lines ? pct((s.discounted / s.lines) * 100) : '—'}</td>
                    <td onClick={(e) => e.stopPropagation()}><Toggle on={p.active !== false} label={`${p.name} active`} onChange={(on) => save({ ...p, active: on })} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!list.length && <Empty icon="products" title="No products match" />}
        </div>
      </Card>
      {edit && <ProductModal p={edit} onSave={save} onClose={() => setEdit(null)} />}
    </div>
  );
}

function ProductModal({ p, onSave, onClose }: { p: Product; onSave: (p: Product) => void; onClose: () => void }) {
  const snap = useSnap();
  const [x, setX] = useState<Product>(p);
  const known = snap.config.products.some((y) => y.id === p.id);
  const set = (patch: Partial<Product>) => setX((v) => ({ ...v, ...patch }));
  const categories = [...new Set(snap.config.products.map((y) => y.category).filter(Boolean))] as string[];
  return (
    <Modal title={known ? x.name || 'Product' : 'New product'} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon="check" disabled={!x.name.trim()} onClick={() => onSave({ ...x, name: x.name.trim(), source: known && JSON.stringify(x) === JSON.stringify(p) ? x.source : 'edited' })}>Save</Button></>}>
      <div className="col" style={{ gap: 12 }}>
        {p.source === 'website' && <p className="small"><Badge tone="ok">From your website</Badge> Edits here only change the demo.</p>}
        <Field label="Name"><input className="input" autoFocus value={x.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Description"><textarea className="textarea" rows={2} value={x.description ?? ''} onChange={(e) => set({ description: e.target.value || null })} /></Field>
        <div className="grid g-3" style={{ gap: 10 }}>
          <Field label="Price (£)"><input className="input num" type="number" min={0} value={x.price} onChange={(e) => set({ price: Math.max(0, Number(e.target.value)) })} /></Field>
          <Field label="Charged"><select className="select" value={x.unit ?? ''} onChange={(e) => set({ unit: (e.target.value || null) as PriceUnit })}>{UNITS.map((u) => <option key={u} value={u}>{u ? UNIT_LABEL[u] : 'Not set'}</option>)}</select></Field>
          <Field label="Code"><input className="input" value={x.sku ?? ''} onChange={(e) => set({ sku: e.target.value })} placeholder="Optional" /></Field>
        </div>
        <Field label="Category">
          <input className="input" list="product-categories" value={x.category ?? ''} onChange={(e) => set({ category: e.target.value || null })} />
          <datalist id="product-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Toggle on={x.active !== false} onChange={(on) => set({ active: on })} label="Offered on new deals and quotes" />
      </div>
    </Modal>
  );
}
