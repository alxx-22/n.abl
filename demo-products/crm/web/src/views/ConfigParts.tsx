// The pieces of the settings, shared by the setup wizard (which edits a draft
// and builds the CRM at the end) and the Settings page (which saves as you
// go). Each takes the config and `put`. Text is saved when you leave the box,
// so typing a word is one undo step, not one a letter.

import { useEffect, useState, type ReactNode } from 'react';
import { AGENTS } from '../../../src/shared/agents.ts';
import { systemProps } from '../../../src/shared/objects.ts';
import { renewalPipeline, UNIT_LABEL } from '../../../src/shared/presets.ts';
import { hex, parseColour, siteMode } from '../../../src/shared/theme.ts';
import type { AgentSettings, BrandProfile, BrandSettings, CrmConfig, Member, ObjectType, Pipeline, PriceUnit, Priority, Product, PropDef, PropType, ScoreRule, Stage, Terms } from '../../../src/shared/types.ts';
import { newId } from '../store.ts';
import { Avatar, Badge, Button, Icon, Menu, Segmented, SourceChip, Toggle } from '../ui/kit.tsx';
import { AGENT_ICON } from './Approvals.tsx';

export type Put = (next: CrmConfig) => void;

// ── Small inputs ──────────────────────────────────────────────────────────

/** A text box that saves when you leave it or press Enter; Escape puts it back. */
export function TextIn({ value, onCommit, label, placeholder, multiline, rows = 3, small, width, maxLength = 200 }: {
  value: string; onCommit: (v: string) => void; label: string; placeholder?: string; multiline?: boolean; rows?: number; small?: boolean; width?: number | string; maxLength?: number;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { if (v !== value) onCommit(v.slice(0, maxLength)); };
  if (multiline) return <textarea className="textarea" rows={rows} value={v} aria-label={label} placeholder={placeholder} maxLength={maxLength} onChange={(e) => setV(e.target.value)} onBlur={commit} style={width ? { width } : undefined} />;
  return (
    <input className={`input${small ? ' input-sm' : ''}`} value={v} aria-label={label} placeholder={placeholder} maxLength={maxLength} style={width ? { width } : undefined}
      onChange={(e) => setV(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setV(value); }} />
  );
}

/** A number box, kept inside its range, saved when you leave it. */
export function NumIn({ value, onCommit, label, min = 0, max = 1e9, step = 1, width = 96, prefix, suffix }: {
  value: number; onCommit: (v: number) => void; label: string; min?: number; max?: number; step?: number; width?: number; prefix?: string; suffix?: string;
}) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const commit = () => {
    const n = Number(v);
    if (v.trim() === '' || !Number.isFinite(n)) return setV(String(value));
    const kept = Math.min(max, Math.max(min, n));
    setV(String(kept));
    if (kept !== value) onCommit(kept);
  };
  return (
    <span className="row nowrap" style={{ gap: 6 }}>
      {prefix && <span className="small faint">{prefix}</span>}
      <input className="input input-sm num" type="number" min={min} max={max} step={step} value={v} aria-label={label} style={{ width }}
        onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
      {suffix && <span className="small faint">{suffix}</span>}
    </span>
  );
}

/** A list of words as chips: type and press Enter to add, the cross to remove. */
export function ChipList({ items, onChange, label, placeholder = 'Add and press Enter', max = 40 }: { items: string[]; onChange: (next: string[]) => void; label: string; placeholder?: string; max?: number }) {
  const [v, setV] = useState('');
  const add = () => {
    const t = v.trim().slice(0, 60);
    if (t && !items.some((x) => x.toLowerCase() === t.toLowerCase()) && items.length < max) onChange([...items, t]);
    setV('');
  };
  return (
    <div className="row wrap" style={{ gap: 6 }}>
      {items.map((x) => (
        <span key={x} className="chip on">{x}
          <button type="button" className="x" aria-label={`Remove ${x}`} onClick={() => onChange(items.filter((y) => y !== x))} style={{ border: 0, background: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}><Icon name="close" size={11} /></button>
        </span>
      ))}
      <input className="input input-sm" style={{ width: 190 }} value={v} placeholder={placeholder} aria-label={label} onChange={(e) => setV(e.target.value)} onBlur={add}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
    </div>
  );
}

/** One line of settings: what it is on the left, the control on the right. */
export function Row({ title, desc, children }: { title: ReactNode; desc?: ReactNode; children: ReactNode }) {
  return (
    <div className="set-row">
      <div><div className="t">{title}</div>{desc && <div className="d">{desc}</div>}</div>
      <div className="row wrap" style={{ gap: 8, justifyContent: 'flex-end' }}>{children}</div>
    </div>
  );
}

// ── Branding ──────────────────────────────────────────────────────────────

/** Free fonts from Google Fonts, for anyone who wants a different heading face. */
export const FONTS = ['Inter', 'Manrope', 'DM Sans', 'Plus Jakarta Sans', 'Space Grotesk', 'Outfit', 'Sora', 'Lexend', 'Source Serif 4', 'Fraunces', 'Playfair Display', 'Roboto Slab'];

export function BrandEditor({ c, put, profile }: { c: CrmConfig; put: Put; profile: BrandProfile }) {
  const b = c.brand;
  const t = profile.theme;
  const set = (patch: Partial<BrandSettings>) => put({ ...c, brand: { ...b, ...patch } });
  const swatches = [...new Set([t?.accent, t?.primary, ...(t?.palette ?? [])].filter((x): x is string => Boolean(x && parseColour(x))).map((x) => hex(parseColour(x)!)))].slice(0, 8);
  const accent = hex(parseColour(b.accent ?? t?.accent) ?? [79, 70, 229]);
  const mode = siteMode(t);
  return (
    <div className="col">
      <Row title="Light or dark" desc={`Your website is ${mode}, so the CRM is too unless you choose.`}>
        <Segmented label="Light or dark" value={b.theme} onChange={(v) => set({ theme: v })} options={[{ id: 'site', label: 'As my site' }, { id: 'light', label: 'Light', icon: 'sun' }, { id: 'dark', label: 'Dark', icon: 'moon' }, { id: 'viewer', label: 'As my device' }]} />
      </Row>
      <Row title="Accent colour" desc={swatches.length ? 'Buttons, links and highlights. These come from your website.' : 'Buttons, links and highlights.'}>
        {swatches.map((s) => (
          <button key={s} type="button" className="swatch" title={s} aria-label={`Use ${s}`} aria-pressed={accent === s} onClick={() => set({ accent: s })}
            style={{ background: s, cursor: 'pointer', outline: accent === s ? '2px solid var(--ink)' : 'none', outlineOffset: 2 }} />
        ))}
        <label className="swatch" title="Any colour" style={{ background: 'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)', cursor: 'pointer', position: 'relative' }}>
          <input type="color" value={accent} onChange={(e) => set({ accent: e.target.value })} aria-label="Choose any colour" style={{ opacity: 0, position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'pointer' }} />
        </label>
        {b.accent && <Button small kind="ghost" onClick={() => set({ accent: null })}>Use my site’s</Button>}
      </Row>
      <Row title="Glass" desc="How much of your colour shows through the panels.">
        <Segmented label="Glass" value={b.glass} onChange={(v) => set({ glass: v })} options={[{ id: 'frosted', label: 'Frosted' }, { id: 'clear', label: 'Clear' }, { id: 'solid', label: 'Solid' }]} />
      </Row>
      <Row title="Background" desc="The wash of your brand colours behind the glass.">
        <Segmented label="Background" value={b.backdrop} onChange={(v) => set({ backdrop: v })} options={[{ id: 'mesh', label: 'Mesh' }, { id: 'aurora', label: 'Aurora' }, { id: 'plain', label: 'Quiet' }]} />
      </Row>
      <Row title="Colour strength" desc="Bold also puts the sidebar in your main colour.">
        <Segmented label="Colour strength" value={b.strength} onChange={(v) => set({ strength: v })} options={[{ id: 'subtle', label: 'Subtle' }, { id: 'balanced', label: 'Balanced' }, { id: 'bold', label: 'Bold' }]} />
      </Row>
      <Row title="Heading font" desc={t?.font_heading ? `Your site uses ${t.font_heading}${t.heading_google ? '.' : ', shown in the nearest free font.'}` : undefined}>
        <select className="select input-sm" style={{ width: 220 }} value={b.font_heading ?? ''} onChange={(e) => set({ font_heading: e.target.value || null })} aria-label="Heading font">
          <option value="">{t?.font_heading ? `As my site (${t.font_heading})` : 'The CRM’s own'}</option>
          {FONTS.map((f) => <option key={f}>{f}</option>)}
        </select>
      </Row>
      <Row title="Corners">
        <Segmented label="Corners" value={b.radius} onChange={(v) => set({ radius: v })} options={[{ id: 'square', label: 'Crisp' }, { id: 'soft', label: 'Soft' }, { id: 'round', label: 'Round' }]} />
      </Row>
      <Row title="Spacing">
        <Segmented label="Spacing" value={b.density} onChange={(v) => set({ density: v })} options={[{ id: 'comfortable', label: 'Comfortable' }, { id: 'compact', label: 'Compact' }]} />
      </Row>
      <Row title="Show my logo" desc={profile.logo ? 'At the top of the sidebar.' : 'No logo was found on your site, so your initials show instead.'}>
        <Toggle on={b.show_logo && Boolean(profile.logo)} onChange={(v) => set({ show_logo: v })} label="Show my logo" disabled={!profile.logo} />
      </Row>
    </div>
  );
}

// ── Team ──────────────────────────────────────────────────────────────────

export const COLOURS = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#ca8a04', '#4f46e5'];
const PERMISSIONS: { id: Member['permission']; label: string }[] = [
  { id: 'admin', label: 'Admin' }, { id: 'sales', label: 'Sales' }, { id: 'service', label: 'Service' }, { id: 'marketing', label: 'Marketing' }, { id: 'viewer', label: 'View only' },
];

export function TeamEditor({ c, put, owned }: { c: CrmConfig; put: Put; owned?: (id: string) => number }) {
  const setMember = (id: string, patch: Partial<Member>) => put({ ...c, team: c.team.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
  const add = () => put({ ...c, team: [...c.team, { id: newId('u'), name: 'New teammate', role: 'Account Executive', colour: COLOURS[c.team.length % COLOURS.length], team: c.teams[0] ?? 'Sales', permission: 'sales', quota: 0 }] });
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Name</th><th>Role</th><th>Team</th><th>Access</th><th className="right">Target a quarter</th><th aria-label="More" /></tr></thead>
        <tbody>{c.team.map((m) => (
          <tr key={m.id}>
            <td><div className="row nowrap" style={{ gap: 8 }}><Avatar name={m.name} colour={m.colour} size={26} /><TextIn small label="Name" value={m.name} maxLength={40} onCommit={(v) => v.trim() && setMember(m.id, { name: v.trim() })} />{m.id === c.me && <Badge tone="accent">You</Badge>}</div></td>
            <td><TextIn small label="Role" value={m.role} maxLength={50} onCommit={(v) => setMember(m.id, { role: v.trim() })} /></td>
            <td><select className="select input-sm" value={m.team} onChange={(e) => setMember(m.id, { team: e.target.value })} aria-label="Team">{[...new Set([m.team, ...c.teams])].map((x) => <option key={x}>{x}</option>)}</select></td>
            <td><select className="select input-sm" value={m.permission} onChange={(e) => setMember(m.id, { permission: e.target.value as Member['permission'] })} aria-label="Access">{PERMISSIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></td>
            <td className="right"><NumIn label="Target a quarter" value={m.quota} step={1000} prefix="£" width={110} onCommit={(v) => setMember(m.id, { quota: v })} /></td>
            <td className="right">
              <Menu align="right" width={220} trigger={(open) => <Button small kind="ghost" icon="more" title="More" onClick={open} />} items={[
                { label: 'Make this me', icon: 'users', disabled: m.id === c.me, onClick: () => put({ ...c, me: m.id }) },
                { label: owned && owned(m.id) ? `Remove (owns ${owned(m.id)} records)` : 'Remove', icon: 'trash', danger: true, disabled: m.id === c.me || c.team.length < 2, onClick: () => put({ ...c, team: c.team.filter((x) => x.id !== m.id) }) },
              ]} />
            </td>
          </tr>
        ))}</tbody>
      </table></div>
      <div className="row"><Button small icon="plus" onClick={add}>Add a teammate</Button><span className="spacer" /><span className="xsmall faint">Targets drive the forecast and the leaderboard.</span></div>
      <Row title="Teams" desc="Groups for owners, reports and routing.">
        <ChipList label="Teams" items={c.teams} onChange={(teams) => teams.length && put({ ...c, teams })} />
      </Row>
    </div>
  );
}

// ── Pipelines ─────────────────────────────────────────────────────────────

const st = (label: string, probability: number, kind: Stage['kind'] = 'open'): Stage => ({ id: newId('st'), label, probability, kind });

export function PipelineEditor({ c, put, used }: { c: CrmConfig; put: Put; used?: (pipeline: string, stage?: string) => number }) {
  const [pid, setPid] = useState(c.pipelines[0].id);
  const p = c.pipelines.find((x) => x.id === pid) ?? c.pipelines[0];
  const setPipe = (next: Pipeline) => put({ ...c, pipelines: c.pipelines.map((x) => (x.id === next.id ? next : x)) });
  const setStage = (i: number, patch: Partial<Stage>) => setPipe({ ...p, stages: p.stages.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const open = p.stages.filter((s) => s.kind === 'open');
  const move = (i: number, by: number) => {
    const j = i + by;
    if (p.stages[j]?.kind !== 'open') return;
    const stages = [...p.stages];
    [stages[i], stages[j]] = [stages[j], stages[i]];
    setPipe({ ...p, stages });
  };
  const addStage = () => {
    const at = p.stages.findIndex((s) => s.kind !== 'open');
    const before = open[open.length - 1]?.probability ?? 10;
    const stages = [...p.stages];
    stages.splice(at < 0 ? stages.length : at, 0, st('New stage', Math.min(95, before + 10)));
    setPipe({ ...p, stages });
  };
  const addPipeline = (next: Pipeline) => {
    put({ ...c, pipelines: [...c.pipelines, next], modules: next.kind === 'renewal' ? { ...c.modules, renewals: true } : c.modules });
    setPid(next.id);
  };
  const canDelete = p.id !== c.pipelines[0].id && !(used?.(p.id) ?? 0);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row wrap" style={{ gap: 6 }}>
        {c.pipelines.map((x) => <button key={x.id} type="button" className={`chip${x.id === p.id ? ' on' : ''}`} onClick={() => setPid(x.id)}>{x.label}</button>)}
        <Menu width={240} trigger={(o) => <Button small kind="ghost" icon="plus" onClick={o}>Pipeline</Button>} items={[
          { label: 'Renewals', hint: 'keep customers', icon: 'refresh', disabled: c.pipelines.some((x) => x.kind === 'renewal'), onClick: () => addPipeline({ ...renewalPipeline('Renewals'), id: c.pipelines.some((x) => x.id === 'renewals') ? newId('pl') : 'renewals' }) },
          { label: 'Delivery', hint: 'after the sale', icon: 'layers', onClick: () => addPipeline({ id: newId('pl'), label: 'Delivery', kind: 'project', stages: [st('Kick-off', 20), st('In progress', 50), st('Review', 80), st('Delivered', 100, 'won'), st('Cancelled', 0, 'lost')] }) },
          { label: 'Another sales pipeline', icon: 'deals', onClick: () => addPipeline({ id: newId('pl'), label: 'Partners', kind: 'new', stages: c.pipelines[0].stages.map((s) => ({ ...s, id: newId('st') })) }) },
        ]} />
      </div>
      <div className="row wrap" style={{ gap: 10 }}>
        <TextIn label="Pipeline name" value={p.label} maxLength={40} width={240} onCommit={(v) => v.trim() && setPipe({ ...p, label: v.trim() })} />
        <Badge tone="line">{p.kind === 'new' ? 'New business' : p.kind === 'renewal' ? 'Renewals' : 'Delivery'}</Badge>
        <span className="spacer" />
        {p.id !== c.pipelines[0].id && <Button small kind="ghost" icon="trash" disabled={!canDelete} title={canDelete ? undefined : 'Move its deals first'} onClick={() => { put({ ...c, pipelines: c.pipelines.filter((x) => x.id !== p.id) }); setPid(c.pipelines[0].id); }}>Delete pipeline</Button>}
      </div>
      <div className="col" style={{ gap: 6 }}>
        {p.stages.map((s, i) => {
          const n = used?.(p.id, s.id) ?? 0;
          return (
            <div key={s.id} className="inset row" style={{ gap: 10, padding: '8px 12px' }}>
              <span className="xsmall faint num" style={{ width: 18 }}>{i + 1}</span>
              <TextIn small label="Stage name" value={s.label} maxLength={40} onCommit={(v) => v.trim() && setStage(i, { label: v.trim() })} />
              {s.kind === 'open'
                ? <NumIn label="Chance of winning" value={s.probability} min={1} max={99} suffix="% likely" width={70} onCommit={(v) => setStage(i, { probability: v })} />
                : <Badge tone={s.kind === 'won' ? 'ok' : 'danger'}>{s.kind === 'won' ? 'Won' : 'Lost'}</Badge>}
              <span className="spacer" />
              {n > 0 && <span className="xsmall faint">{n} now</span>}
              {s.kind === 'open' && <>
                <Button small kind="ghost" icon="up" title="Move up" disabled={i === 0} onClick={() => move(i, -1)} />
                <Button small kind="ghost" icon="down" title="Move down" disabled={p.stages[i + 1]?.kind !== 'open'} onClick={() => move(i, 1)} />
                <Button small kind="ghost" icon="trash" title={n ? 'Move its deals first' : open.length < 2 ? 'A pipeline needs one open stage' : 'Remove'} disabled={n > 0 || open.length < 2} onClick={() => setPipe({ ...p, stages: p.stages.filter((_, j) => j !== i) })} />
              </>}
            </div>
          );
        })}
      </div>
      <div className="row"><Button small icon="plus" onClick={addStage}>Add a stage</Button><span className="spacer" /><span className="xsmall faint">The chance of winning weights the forecast.</span></div>
    </div>
  );
}

// The last three name fields on a company record; a hotel says "Spend a year", a letting agent "Tenancy renewal".
const TERMS: [keyof Terms, string, string][] = [
  ['deal', 'One deal', 'Deal'], ['deals', 'Many deals', 'Deals'], ['company', 'One company', 'Company'], ['companies', 'Many companies', 'Companies'], ['contact', 'One contact', 'Contact'], ['contacts', 'Many contacts', 'Contacts'], ['value', 'A deal’s value', 'Value'],
  ['sector', 'A company’s kind', 'Sector'], ['annual', 'What a customer is worth a year', 'Annual recurring revenue'], ['renewal', 'When a customer renews', 'Renewal date'],
];

export function TermsEditor({ c, put }: { c: CrmConfig; put: Put }) {
  return (
    <div className="grid g-2" style={{ gap: '10px 16px' }}>
      {TERMS.map(([k, label, plain]) => (
        <label key={k} className="col" style={{ gap: 4 }}>
          <span className="xsmall faint">{label}</span>
          <TextIn label={label} value={c.terms[k] ?? plain} maxLength={30} onCommit={(v) => v.trim() && put({ ...c, terms: { ...c.terms, [k]: v.trim() } })} />
        </label>
      ))}
    </div>
  );
}

// ── Products and quotes ───────────────────────────────────────────────────

const UNITS = Object.entries(UNIT_LABEL) as [NonNullable<PriceUnit>, string][];

export function ProductsEditor({ c, put }: { c: CrmConfig; put: Put }) {
  const setProduct = (id: string, patch: Partial<Product>) => put({ ...c, products: c.products.map((x) => (x.id === id ? { ...x, ...patch, source: 'active' in patch && Object.keys(patch).length === 1 ? x.source : 'edited' } : x)) });
  const add = () => put({ ...c, products: [...c.products, { id: newId('p'), name: 'New product', description: '', price: 100, unit: 'month', category: c.products[0]?.category ?? 'Other', source: 'edited', sku: `SKU-${String(c.products.length + 1).padStart(3, '0')}`, active: true }] });
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Product or service</th><th>Category</th><th className="right">Price</th><th>Charged</th><th>From</th><th>On sale</th><th aria-label="Remove" /></tr></thead>
        <tbody>{c.products.map((x) => (
          <tr key={x.id}>
            <td><TextIn small label="Name" value={x.name} maxLength={80} onCommit={(v) => v.trim() && setProduct(x.id, { name: v.trim() })} /></td>
            <td><TextIn small label="Category" value={x.category ?? ''} maxLength={40} width={130} onCommit={(v) => setProduct(x.id, { category: v.trim() || 'Other' })} /></td>
            <td className="right"><NumIn label="Price" value={x.price} step={1} prefix="£" width={100} onCommit={(v) => setProduct(x.id, { price: v })} /></td>
            <td><select className="select input-sm" value={x.unit ?? 'one_off'} onChange={(e) => setProduct(x.id, { unit: e.target.value as PriceUnit })} aria-label="Charged">{UNITS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></td>
            <td><SourceChip source={x.source} /></td>
            <td><Toggle on={x.active !== false} onChange={(v) => setProduct(x.id, { active: v })} label="On sale" /></td>
            <td className="right"><Button small kind="ghost" icon="trash" title="Remove" disabled={c.products.length < 2} onClick={() => put({ ...c, products: c.products.filter((y) => y.id !== x.id) })} /></td>
          </tr>
        ))}</tbody>
      </table></div>
      <div className="row"><Button small icon="plus" onClick={add}>Add a product</Button></div>
    </div>
  );
}

export function QuoteSettings({ c, put }: { c: CrmConfig; put: Put }) {
  const q = c.quotes;
  const set = (patch: Partial<CrmConfig['quotes']>) => put({ ...c, quotes: { ...q, ...patch } });
  return (
    <div className="col">
      <Row title="VAT" desc="Added to quotes."><NumIn label="VAT" value={c.tax_pct} max={40} suffix="%" width={70} onCommit={(v) => put({ ...c, tax_pct: v })} /></Row>
      <Row title="Quotes are valid for"><NumIn label="Days valid" value={q.valid_days} min={1} max={365} suffix="days" width={70} onCommit={(v) => set({ valid_days: v })} /></Row>
      <Row title="Largest discount without sign-off" desc="Bigger discounts are flagged on the quote."><NumIn label="Largest discount" value={q.max_discount} max={100} suffix="%" width={70} onCommit={(v) => set({ max_discount: v })} /></Row>
      <div className="set-row" style={{ gridTemplateColumns: '1fr' }}><div className="t">Terms printed on quotes</div><TextIn multiline rows={3} maxLength={1200} label="Quote terms" value={q.terms} onCommit={(v) => set({ terms: v })} /></div>
      <div className="set-row" style={{ gridTemplateColumns: '1fr' }}><div className="t">Closing line</div><TextIn label="Closing line" maxLength={200} value={q.footer} onCommit={(v) => set({ footer: v })} /></div>
    </div>
  );
}

// ── Lead scoring ──────────────────────────────────────────────────────────

export function ScoringEditor({ c, put }: { c: CrmConfig; put: Put }) {
  const s = c.scoring;
  const setRule = (group: 'fit' | 'engagement', id: string, patch: Partial<ScoreRule>) => put({ ...c, scoring: { ...s, [group]: s[group].map((r) => (r.id === id ? { ...r, ...patch } : r)) } });
  const rules = (group: 'fit' | 'engagement') => s[group].map((r) => (
    <div key={r.id} className="set-row">
      <div className="t" style={{ fontWeight: 500, opacity: r.on ? 1 : 0.55 }}>{r.label}</div>
      <div className="row" style={{ gap: 10 }}><NumIn label={`Points for ${r.label}`} value={r.points} max={100} suffix="points" width={64} onCommit={(v) => setRule(group, r.id, { points: v })} /><Toggle on={r.on} onChange={(v) => setRule(group, r.id, { on: v })} label={r.label} /></div>
    </div>
  ));
  return (
    <div className="col" style={{ gap: 18 }}>
      <div><b className="small">Fit: are they the kind of customer you want?</b>{rules('fit')}</div>
      <div><b className="small">Engagement: are they interested now?</b>{rules('engagement')}</div>
      <div>
        <b className="small">When a lead moves on</b>
        <Row title="Marketing qualified at" desc="Lifecycle moves to marketing qualified."><NumIn label="Marketing qualified score" value={s.mql} min={1} max={Math.max(1, s.sql - 1)} suffix="points" width={64} onCommit={(v) => put({ ...c, scoring: { ...s, mql: v } })} /></Row>
        <Row title="Sales qualified at" desc="The lead qualifier hands it to an owner."><NumIn label="Sales qualified score" value={s.sql} min={s.mql + 1} max={100} suffix="points" width={64} onCommit={(v) => put({ ...c, scoring: { ...s, sql: v } })} /></Row>
      </div>
      <div>
        <b className="small">Your ideal customer</b>
        <Row title="Sectors"><ChipList label="Sectors" items={c.icp.sectors} onChange={(sectors) => put({ ...c, icp: { ...c.icp, sectors } })} /></Row>
        <Row title="Job titles of buyers"><ChipList label="Job titles" items={c.icp.titles} onChange={(titles) => put({ ...c, icp: { ...c.icp, titles } })} /></Row>
        <Row title="Company size" desc="Staff numbers.">
          <NumIn label="Fewest staff" value={c.icp.min_staff} max={Math.max(1, c.icp.max_staff)} width={80} onCommit={(v) => put({ ...c, icp: { ...c.icp, min_staff: v } })} />
          <span className="small faint">to</span>
          <NumIn label="Most staff" value={c.icp.max_staff} min={c.icp.min_staff} max={100000} width={80} onCommit={(v) => put({ ...c, icp: { ...c.icp, max_staff: v } })} />
        </Row>
      </div>
    </div>
  );
}

// ── Service desk ──────────────────────────────────────────────────────────

const PRIORITIES: [Priority, string][] = [['urgent', 'Urgent'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];

export function ServiceEditor({ c, put }: { c: CrmConfig; put: Put }) {
  const sv = c.service;
  const set = (patch: Partial<CrmConfig['service']>) => put({ ...c, service: { ...sv, ...patch } });
  const setSla = (p: Priority, patch: Partial<{ first_hours: number; resolve_hours: number }>) => set({ sla: { ...sv.sla, [p]: { ...sv.sla[p], ...patch } } });
  return (
    <div className="col" style={{ gap: 18 }}>
      <div>
        <b className="small">Service levels</b>
        <div className="table-wrap mt-8"><table className="table">
          <thead><tr><th>Priority</th><th>First reply within</th><th>Solved within</th></tr></thead>
          <tbody>{PRIORITIES.map(([p, label]) => (
            <tr key={p}>
              <td>{label}</td>
              <td><NumIn label={`${label}: first reply`} value={sv.sla[p].first_hours} min={1} max={720} suffix="hours" width={70} onCommit={(v) => setSla(p, { first_hours: v })} /></td>
              <td><NumIn label={`${label}: solved`} value={sv.sla[p].resolve_hours} min={sv.sla[p].first_hours} max={2000} suffix="hours" width={70} onCommit={(v) => setSla(p, { resolve_hours: v })} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      <Row title="Opening hours" desc="Quoted in replies."><TextIn label="Opening hours" value={sv.hours} maxLength={80} width={280} onCommit={(v) => v.trim() && set({ hours: v.trim() })} /></Row>
      <Row title="Ask for a rating when a ticket closes"><Toggle on={sv.csat} onChange={(v) => set({ csat: v })} label="Satisfaction rating" /></Row>
      <div><b className="small">Ticket categories</b><p className="xsmall faint">Service triage sorts tickets into these. Some came from your policy pages.</p><div className="mt-8"><ChipList label="Ticket categories" items={sv.categories} onChange={(categories) => categories.length && set({ categories })} /></div></div>
      <div>
        <b className="small">Ticket stages</b>
        <div className="col mt-8" style={{ gap: 6 }}>{c.ticket_stages.map((s, i) => (
          <div key={s.id} className="inset row" style={{ gap: 10, padding: '8px 12px' }}>
            <TextIn small label="Stage name" value={s.label} maxLength={40} onCommit={(v) => v.trim() && put({ ...c, ticket_stages: c.ticket_stages.map((x, j) => (j === i ? { ...x, label: v.trim() } : x)) })} />
            <Badge tone={s.kind === 'closed' ? 'ok' : s.kind === 'waiting' ? 'warn' : 'line'}>{s.kind === 'open' ? 'With us' : s.kind === 'waiting' ? 'Waiting on them' : 'Closed'}</Badge>
          </div>
        ))}</div>
      </div>
    </div>
  );
}

// ── Modules, AI and agents ────────────────────────────────────────────────

export const MODULES: { id: keyof CrmConfig['modules']; label: string; desc: string; icon: string }[] = [
  { id: 'service', label: 'Service desk', desc: 'Tickets with service levels, a help centre and the service triage agent.', icon: 'tickets' },
  { id: 'marketing', label: 'Marketing', desc: 'Campaigns with return on spend, website forms and saved lists.', icon: 'campaigns' },
  { id: 'quotes', label: 'Quotes', desc: 'Branded quotes from your products, with discounts and VAT.', icon: 'quotes' },
  { id: 'sequences', label: 'Sequences', desc: 'Step-by-step email, call and LinkedIn cadences.', icon: 'sequences' },
  { id: 'renewals', label: 'Renewals', desc: 'A renewals pipeline and an agent that opens each renewal in time.', icon: 'refresh' },
];

export function ModulesEditor({ c, put }: { c: CrmConfig; put: Put }) {
  const set = (id: keyof CrmConfig['modules'], on: boolean) => {
    const modules = { ...c.modules, [id]: on };
    // Renewals needs somewhere to put renewal deals.
    const pipelines = id === 'renewals' && on && !c.pipelines.some((p) => p.kind === 'renewal') ? [...c.pipelines, renewalPipeline('Renewals')] : c.pipelines;
    put({ ...c, modules, pipelines });
  };
  return (
    <div className="pick">
      {MODULES.map((m) => (
        <button key={m.id} type="button" className={`pick-item${c.modules[m.id] ? ' on' : ''}`} aria-pressed={c.modules[m.id]} onClick={() => set(m.id, !c.modules[m.id])}>
          <span className="row" style={{ gap: 8, color: 'var(--ink)' }}><Icon name={m.icon} size={16} /><b className="grow">{m.label}</b>{c.modules[m.id] ? <Badge tone="ok">On</Badge> : <Badge>Off</Badge>}</span>
          <span>{m.desc}</span>
        </button>
      ))}
    </div>
  );
}

export function AiEditor({ c, put }: { c: CrmConfig; put: Put }) {
  const ai = c.ai;
  const set = (patch: Partial<CrmConfig['ai']>) => put({ ...c, ai: { ...ai, ...patch, never_send: true } });
  return (
    <div className="col">
      <Row title="AI features" desc="Drafts, summaries, the Copilot and answers from your data. Off, the same jobs are done by rules and templates.">
        <Toggle on={ai.on} onChange={(v) => set({ on: v })} label="AI features" />
      </Row>
      <div className="set-row" style={{ gridTemplateColumns: '1fr' }}>
        <div><div className="t">How the AI writes for you</div><div className="d">Taken from your website. Every draft, reply and summary uses it.</div></div>
        <TextIn label="Writing voice" value={ai.voice} maxLength={160} onCommit={(v) => v.trim() && set({ voice: v.trim() })} placeholder="plain, warm and confident" />
      </div>
      <Row title="Speed or care" desc="Careful takes a little longer and writes a little better.">
        <Segmented label="Speed or care" value={ai.tier} onChange={(v) => set({ tier: v })} options={[{ id: 'quick', label: 'Quick' }, { id: 'default', label: 'Careful' }]} />
      </Row>
      <Row title="Show the reasons" desc="Scores, health and agent suggestions say why.">
        <Toggle on={ai.show_reasons} onChange={(v) => set({ show_reasons: v })} label="Show the reasons" />
      </Row>
      <Row title={<span className="row" style={{ gap: 6 }}><Icon name="lock" size={14} />Nothing is ever sent</span>} desc="Emails and replies the AI writes always wait in Approvals. This demo cannot send anything.">
        <Badge tone="ok">Always on</Badge>
      </Row>
    </div>
  );
}

/** Agents that can act on their own for low-risk changes; the rest only ever suggest. */
const CAN_ACT: (keyof AgentSettings)[] = ['hygiene', 'qualifier', 'triage', 'renewals', 'steward', 'coach', 'logger'];

export function AgentsEditor({ c, put, compact }: { c: CrmConfig; put: Put; compact?: boolean }) {
  const set = <K extends keyof AgentSettings>(id: K, patch: Partial<AgentSettings[K]>) => put({ ...c, agents: { ...c.agents, [id]: { ...c.agents[id], ...patch } } });
  return (
    <div className="col">
      {AGENTS.map((a) => {
        const s = c.agents[a.id];
        return (
          <div key={a.id} className="set-row">
            <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
              <span className="icon-box" style={{ width: 30, height: 30, borderRadius: 9, display: 'grid', placeItems: 'center', background: s.on ? 'var(--accent-soft)' : 'var(--glass-soft)', color: s.on ? 'var(--accent-ink)' : 'var(--ink-3)', flex: 'none' }}><Icon name={AGENT_ICON[a.id] ?? 'agent'} size={15} /></span>
              <div><div className="t">{a.name}</div>{!compact && <div className="d">{a.does}</div>}</div>
            </div>
            <div className="row" style={{ gap: 10 }}>
              {CAN_ACT.includes(a.id) && <Segmented label={`${a.name}: suggest or act`} value={s.mode} onChange={(v) => set(a.id, { mode: v } as never)} options={[{ id: 'suggest', label: 'Suggest' }, { id: 'auto', label: 'Act' }]} />}
              <Toggle on={s.on} onChange={(v) => set(a.id, { on: v } as never)} label={a.name} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Integrations and notifications ────────────────────────────────────────

export const INTEGRATIONS: { id: string; name: string; kind: string; desc: string; seen: string[] }[] = [
  { id: 'gmail', name: 'Gmail and Google Calendar', kind: 'Email and calendar', desc: 'Emails and meetings logged on the right record.', seen: ['google workspace', 'gmail', 'google calendar'] },
  { id: 'outlook', name: 'Outlook and Microsoft 365', kind: 'Email and calendar', desc: 'Emails and meetings logged on the right record.', seen: ['microsoft 365', 'outlook', 'office 365'] },
  { id: 'slack', name: 'Slack', kind: 'Messaging', desc: 'Deals won, approvals waiting and breached tickets posted to a channel.', seen: ['slack'] },
  { id: 'teams', name: 'Microsoft Teams', kind: 'Messaging', desc: 'The same alerts in Teams.', seen: ['microsoft teams', 'teams'] },
  { id: 'zoom', name: 'Zoom', kind: 'Meetings', desc: 'A video link on every meeting, and recordings on the timeline.', seen: ['zoom'] },
  { id: 'calendly', name: 'Calendly', kind: 'Booking', desc: 'Bookings become meetings with the right contact.', seen: ['calendly'] },
  { id: 'xero', name: 'Xero', kind: 'Accounts', desc: 'Accepted quotes become invoices; payments show on the company.', seen: ['xero'] },
  { id: 'quickbooks', name: 'QuickBooks', kind: 'Accounts', desc: 'Accepted quotes become invoices.', seen: ['quickbooks'] },
  { id: 'stripe', name: 'Stripe', kind: 'Payments', desc: 'Subscriptions and payments on the company record.', seen: ['stripe'] },
  { id: 'docusign', name: 'DocuSign', kind: 'Signatures', desc: 'Quotes out for signature, signed ones won automatically.', seen: ['docusign'] },
  { id: 'linkedin', name: 'LinkedIn', kind: 'Social selling', desc: 'LinkedIn steps in sequences, and job changes among your contacts.', seen: ['linkedin'] },
  { id: 'zapier', name: 'Zapier', kind: 'Automation', desc: 'Workflows that reach thousands of other tools.', seen: ['zapier'] },
];

export function IntegrationsEditor({ c, put, tools }: { c: CrmConfig; put: Put; tools: string[] }) {
  const seen = new Set(tools.map((t) => t.toLowerCase()));
  return (
    <div className="col" style={{ gap: 12 }}>
      <p className="small muted"><Icon name="info" size={13} /> In the demo these only switch on practice behaviour, such as logged emails and video links. Nothing connects to your accounts.</p>
      <div className="pick">
        {INTEGRATIONS.map((x) => {
          const on = Boolean(c.integrations[x.id]);
          const onSite = x.seen.some((s) => seen.has(s));
          return (
            <div key={x.id} className={`pick-item${on ? ' on' : ''}`}>
              <span className="row" style={{ gap: 8, color: 'var(--ink)' }}><Icon name="plug" size={15} /><b className="grow ellipsis">{x.name}</b><Toggle on={on} onChange={(v) => put({ ...c, integrations: { ...c.integrations, [x.id]: v } })} label={x.name} /></span>
              <span>{x.desc}</span>
              <span className="row" style={{ gap: 6 }}><Badge tone="line">{x.kind}</Badge>{onSite && <Badge tone="accent">Seen on your site</Badge>}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const NOTIFY: [string, string, string][] = [
  ['approvals', 'An agent needs your approval', 'In the bell, and in the daily digest.'],
  ['mentions', 'Someone mentions you', 'In a note or a comment.'],
  ['sla', 'A ticket is about to miss its service level', 'An hour before it is due.'],
  ['deals_won', 'A deal is won', 'For the whole team.'],
  ['workflows', 'A workflow does something', 'Each run, in the bell.'],
  ['digest', 'A morning digest', 'What changed overnight and what is due today.'],
];

export function NotificationsEditor({ c, put }: { c: CrmConfig; put: Put }) {
  return (
    <div className="col">
      {NOTIFY.map(([id, title, desc]) => (
        <Row key={id} title={title} desc={desc}><Toggle on={Boolean(c.notifications[id])} onChange={(v) => put({ ...c, notifications: { ...c.notifications, [id]: v } })} label={title} /></Row>
      ))}
    </div>
  );
}

// ── Properties ────────────────────────────────────────────────────────────

const PROP_TYPES: [PropType, string][] = [
  ['text', 'Short text'], ['textarea', 'Long text'], ['number', 'Number'], ['currency', 'Money'], ['percent', 'Percentage'], ['date', 'Date'],
  ['select', 'One choice'], ['multi', 'Several choices'], ['checkbox', 'Yes or no'], ['email', 'Email'], ['phone', 'Phone'], ['owner', 'Team member'],
];

export function PropertiesEditor({ c, put, object }: { c: CrmConfig; put: Put; object: ObjectType }) {
  const custom = c.properties[object] ?? [];
  const [showBuilt, setShowBuilt] = useState(false);
  const setList = (list: PropDef[]) => put({ ...c, properties: { ...c.properties, [object]: list } });
  const setProp = (id: string, patch: Partial<PropDef>) => setList(custom.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const add = () => setList([...custom, { id: newId('cp'), label: 'New field', type: 'text', group: 'Custom', custom: true }]);
  const built = systemProps(object, c);
  return (
    <div className="col" style={{ gap: 12 }}>
      {custom.map((p) => (
        <div key={p.id} className="inset col" style={{ gap: 8 }}>
          <div className="row wrap" style={{ gap: 8 }}>
            <TextIn small label="Field name" value={p.label} maxLength={50} width={220} onCommit={(v) => v.trim() && setProp(p.id, { label: v.trim() })} />
            <select className="select input-sm" style={{ width: 150 }} value={p.type} aria-label="Type" onChange={(e) => {
              const type = e.target.value as PropType;
              setProp(p.id, { type, options: type === 'select' || type === 'multi' ? p.options ?? ['Option 1', 'Option 2'] : undefined });
            }}>{PROP_TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
            <TextIn small label="Group" value={p.group} maxLength={30} width={130} onCommit={(v) => setProp(p.id, { group: v.trim() || 'Custom' })} />
            <label className="row small nowrap" style={{ gap: 6 }}><input type="checkbox" checked={Boolean(p.required)} onChange={(e) => setProp(p.id, { required: e.target.checked })} />Required when creating</label>
            <span className="spacer" />
            <Button small kind="ghost" icon="trash" title="Delete field" onClick={() => setList(custom.filter((x) => x.id !== p.id))} />
          </div>
          {(p.type === 'select' || p.type === 'multi') && <TextIn small label="Choices, separated by commas" placeholder="Choices, separated by commas" maxLength={600} value={(p.options ?? []).join(', ')} onCommit={(v) => setProp(p.id, { options: v.split(',').map((o) => o.trim()).filter(Boolean) })} />}
        </div>
      ))}
      {!custom.length && <p className="small faint">No custom fields yet.</p>}
      <div className="row"><Button small icon="plus" onClick={add}>Add a field</Button><span className="spacer" /><Button small kind="ghost" icon={showBuilt ? 'up' : 'down'} onClick={() => setShowBuilt(!showBuilt)}>{showBuilt ? 'Hide' : 'Show'} the {built.length} built-in ones</Button></div>
      {showBuilt && (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Built in</th><th>Type</th><th>Group</th></tr></thead>
          <tbody>{built.map((p) => <tr key={p.id}><td>{p.label}{p.readonly && <span className="xsmall faint"> · worked out</span>}</td><td className="small">{PROP_TYPES.find(([id]) => id === p.type)?.[1] ?? p.type}</td><td className="small">{p.group}</td></tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}
