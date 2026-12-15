// The create dialog for any record. Contacts can be filled from a pasted
// email signature; tickets are triaged as you type, the way the service
// agent would; deals take their value from the products you pick.

import { useMemo, useState, type FormEvent } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import { triageText } from '../../../src/shared/insights.ts';
import { allProps, aOrAn, firstOpen, OBJECT_LABELS, PRIORITY_LABELS } from '../../../src/shared/objects.ts';
import { lineValue } from '../../../src/shared/presets.ts';
import type { Company, Contact, ObjectType, PropDef, Value } from '../../../src/shared/types.ts';
import { create, nowStamp } from '../actions.ts';
import { personFromText, useAi } from '../ai.ts';
import { money } from '../format.ts';
import { hrefOf } from '../records.ts';
import { go } from '../router.ts';
import { byId, store, useSnap } from '../store.ts';
import { Badge, Button, Field, Icon, Modal } from '../ui/kit.tsx';
import { optionsFor } from '../ui/props.tsx';
import { PRIORITY_TONE } from '../fields.tsx';

const FORM: Record<ObjectType, string[]> = {
  contacts: ['first', 'last', 'email', 'phone', 'title', 'company', 'owner', 'lifecycle', 'source'],
  companies: ['name', 'domain', 'sector', 'staff', 'town', 'owner', 'type', 'source'],
  deals: ['name', 'company', 'contact', 'pipeline', 'stage', 'value', 'close', 'owner', 'type', 'source'],
  tickets: ['subject', 'contact', 'company', 'priority', 'category', 'channel', 'owner'],
};
const WIDE = new Set(['name', 'subject', 'email', 'title']);

export function CreateRecord({ object, fields, onClose }: { object: ObjectType; fields?: Record<string, unknown>; onClose: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const labels = OBJECT_LABELS(snap.config)[object];
  const defs = useMemo(() => {
    const all = allProps(object, snap.config);
    const pick = FORM[object].map((id) => all.find((d) => d.id === id)).filter(Boolean) as PropDef[];
    return [...pick, ...all.filter((d) => d.custom && d.required)];
  }, [object, snap.config]);
  const [v, setV] = useState<Record<string, Value>>(() => {
    const start: Record<string, Value> = { owner: snap.config.me };
    if (object === 'deals') {
      start.pipeline = snap.config.pipelines[0].id;
      start.stage = firstOpen(snap.config, snap.config.pipelines[0].id)?.id ?? '';
      start.type = 'new';
      start.source = 'Manual';
    }
    if (object === 'contacts') { start.lifecycle = 'lead'; start.source = 'Manual'; }
    if (object === 'companies') { start.type = 'prospect'; start.source = 'Manual'; }
    if (object === 'tickets') { start.priority = 'medium'; start.channel = 'email'; start.owner = null; }
    return { ...start, ...(fields as Record<string, Value>) };
  });
  const [body, setBody] = useState('');
  const [paste, setPaste] = useState('');
  const [reading, setReading] = useState(false);
  const [readBy, setReadBy] = useState<'ai' | 'rules' | null>(null);
  const [items, setItems] = useState<string[]>([]);
  const [open, setOpen] = useState(true);
  const set = (id: string, value: Value) => setV((x) => {
    const next = { ...x, [id]: value };
    if (object === 'deals' && id === 'pipeline') next.stage = firstOpen(snap.config, String(value))?.id ?? '';
    if ((object === 'deals' || object === 'tickets') && id === 'contact' && value) {
      const c = byId(snap.data.contacts, String(value));
      if (c?.company && !x.company) next.company = c.company;
    }
    if (object === 'deals' && id === 'company' && value && !x.name) {
      const co = byId(snap.data.companies, String(value));
      if (co) next.name = `${co.name}${items[0] ? ` · ${byId(snap.config.products, items[0])?.name}` : ''}`;
    }
    return next;
  });

  // Tickets: what the triage agent would make of it, live.
  const tri = useMemo(() => (object === 'tickets' && (String(v.subject ?? '') + body).trim().length > 8 ? triageText(`${v.subject ?? ''}. ${body}`, store().ctx()) : null), [object, v.subject, body]);

  // Contacts: one with the same email already exists.
  const twin = object === 'contacts' && v.email ? snap.data.contacts.find((c) => c.email && c.email.toLowerCase() === String(v.email).toLowerCase()) : undefined;
  // Companies: one with the same name or web address.
  const twinCo = object === 'companies' && (v.name || v.domain) ? snap.data.companies.find((c) => (v.name && c.name.toLowerCase() === String(v.name).trim().toLowerCase()) || (v.domain && c.domain && c.domain === String(v.domain).trim().toLowerCase())) : undefined;

  const read = async () => {
    setReading(true);
    const { guess, by } = await personFromText(paste);
    setReading(false);
    setReadBy(by);
    setV((x) => {
      const next = { ...x };
      for (const k of ['first', 'last', 'title', 'email', 'phone'] as const) if (guess[k]) next[k] = guess[k];
      if (guess.company) {
        const co = snap.data.companies.find((c) => c.name.toLowerCase() === guess.company.toLowerCase() || (guess.email && c.domain && guess.email.toLowerCase().endsWith(`@${c.domain}`)));
        if (co) next.company = co.id;
        else next.__new_company = guess.company;
      }
      return next;
    });
  };

  const itemsValue = items.reduce((s, id) => {
    const p = byId(snap.config.products, id);
    return p ? s + lineValue(p, 1, p.price) : s;
  }, 0);

  const missing = defs.filter((d) => d.required && (v[d.id] === undefined || v[d.id] === null || v[d.id] === ''));
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (missing.length) return;
    const out: Record<string, unknown> = {};
    const custom: Record<string, Value> = {};
    for (const d of defs) {
      if (v[d.id] === undefined) continue;
      if (d.custom) custom[d.id] = v[d.id];
      else out[d.id] = v[d.id];
    }
    for (const [k, val] of Object.entries(fields ?? {})) if (!(k in out)) out[k] = val;
    if (Object.keys(custom).length) out.custom = custom;
    let rec: { id: string } | null = null;
    store().batch(() => {
      if (object === 'contacts' && v.__new_company && !v.company) {
        const co = create<Company>('companies', { name: String(v.__new_company), domain: String(v.email ?? '').split('@')[1] ?? '' }, { toast: false });
        out.company = co.id;
      }
      if (object === 'deals') {
        if (items.length) {
          out.items = items.map((id) => ({ product: id, qty: 1, price: byId(snap.config.products, id)?.price ?? 0 }));
          if (!v.value) out.value = Math.round(itemsValue);
        }
        out.value = Number(out.value ?? 0);
      }
      if (object === 'companies') out.staff = Number(out.staff ?? 0);
      if (object === 'tickets') {
        const t = tri;
        if (!out.category) out.category = t?.category ?? snap.config.service.categories[0] ?? 'General';
        if (body.trim()) out.messages = [{ id: `m-${Date.now().toString(36)}`, at: nowStamp(), from: 'them', by: String(out.contact ?? ''), body: body.trim() }];
      }
      rec = create<Contact>(object, out as Partial<Contact>);
    });
    onClose();
    if (open && rec) go(hrefOf(object, (rec as { id: string }).id).slice(2));
  };

  return (
    <Modal title={`New ${labels.one.toLowerCase()}`} onClose={onClose} wide={object === 'tickets' || object === 'contacts'} footer={
      <div className="row" style={{ width: '100%' }}>
        <label className="row small muted" style={{ gap: 6, cursor: 'pointer' }}><input type="checkbox" className="cbox" checked={open} onChange={(e) => setOpen(e.target.checked)} />Open it after</label>
        <span className="spacer" />
        <Button onClick={onClose}>Cancel</Button>
        <Button kind="primary" icon="plus" disabled={missing.length > 0} onClick={() => submit()} title={missing.length ? `Fill in ${missing.map((m) => m.label.toLowerCase()).join(', ')}` : undefined}>Create</Button>
      </div>
    }>
      <form onSubmit={submit} className="col" style={{ gap: 14 }}>
        {object === 'contacts' && (
          <div className="ai-card" style={{ padding: 14 }}>
            <div className="row" style={{ marginBottom: 8 }}><span className="ai-mark"><Icon name="wand" size={13} />Fill from a signature</span>{readBy && <span className="xsmall faint">{readBy === 'ai' ? 'Read by the AI' : 'Read by pattern'}</span>}</div>
            <div className="row" style={{ alignItems: 'stretch', gap: 8 }}>
              <textarea className="textarea grow" rows={2} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Paste an email signature or a few lines about them\nPriya Raman · Operations Director · Harbour Lane Ltd · 0115 496 0123'} aria-label="Signature" />
              <Button kind="ai" icon="spark" busy={reading} disabled={paste.trim().length < 6} onClick={read}>{ai === 'on' ? 'Read it' : 'Fill'}</Button>
            </div>
            {v.__new_company && !v.company && <p className="xsmall muted mt-8">{String(v.__new_company)} is not in the CRM yet; it will be added as {aOrAn(snap.config.terms.company)} {snap.config.terms.company.toLowerCase()}.</p>}
          </div>
        )}
        <div className="grid g-2" style={{ gap: 12 }}>
          {defs.map((d) => (
            <div key={d.id} style={WIDE.has(d.id) && object !== 'contacts' ? { gridColumn: '1 / -1' } : undefined}>
              <Field label={<>{d.label}{d.required && <span style={{ color: 'var(--danger)' }}> *</span>}</>} hint={d.id === 'value' && items.length ? `From products: ${money(itemsValue)}` : undefined}>
                <FormInput object={object} def={d} value={v[d.id] ?? null} onChange={(x) => set(d.id, x)} record={v} autoFocus={d === defs[0]} placeholder={d.id === 'value' && items.length ? String(Math.round(itemsValue)) : undefined} />
              </Field>
            </div>
          ))}
        </div>
        {twin && <p className="small" style={{ color: 'var(--warn)' }}><Icon name="alert" size={13} /> {contactName(twin)} already has this email. <a href={hrefOf('contacts', twin.id)} onClick={onClose}>Open them</a> instead?</p>}
        {twinCo && <p className="small" style={{ color: 'var(--warn)' }}><Icon name="alert" size={13} /> {twinCo.name} is already in the CRM. <a href={hrefOf('companies', twinCo.id)} onClick={onClose}>Open it</a> instead?</p>}
        {object === 'deals' && snap.config.products.length > 0 && (
          <Field label="What they are buying" hint="Prices come from your website; you can change them on the deal.">
            <div className="row wrap" style={{ gap: 6 }}>
              {snap.config.products.filter((p) => p.active !== false).map((p) => {
                const on = items.includes(p.id);
                return <button key={p.id} type="button" className={`chip${on ? ' on' : ''}`} onClick={() => setItems(on ? items.filter((x) => x !== p.id) : [...items, p.id])}>{on && <Icon name="check" size={12} />}{p.name} <span className="faint">{money(p.price)}</span></button>;
              })}
            </div>
          </Field>
        )}
        {object === 'tickets' && (
          <>
            <Field label="What they said">
              <textarea className="textarea" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Paste or type the customer's message. Triage reads it as you type." />
            </Field>
            {tri && (
              <div className="ai-card" style={{ padding: 14 }}>
                <div className="row wrap" style={{ gap: 8 }}>
                  <span className="ai-mark"><Icon name="spark" size={13} />Triage suggests</span>
                  <Badge tone="line">{tri.category}</Badge>
                  <Badge tone={PRIORITY_TONE[tri.priority]}>{PRIORITY_LABELS[tri.priority]}</Badge>
                  <span className="small faint">sounds {tri.sentiment}</span>
                  <span className="spacer" />
                  {(v.category !== tri.category || v.priority !== tri.priority) && <Button small kind="primary" onClick={() => setV((x) => ({ ...x, category: tri.category, priority: tri.priority }))}>Use these</Button>}
                </div>
                {tri.reasons.length > 0 && <p className="xsmall faint mt-8">{tri.reasons.join(' · ')}</p>}
                {tri.article && <p className="small mt-8"><Icon name="knowledge" size={13} /> “{tri.article.title}” answers this: the reply box can drop it in.</p>}
              </div>
            )}
          </>
        )}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function FormInput({ object, def, value, onChange, record, autoFocus, placeholder }: { object: ObjectType; def: PropDef; value: Value; onChange: (v: Value) => void; record: Record<string, Value>; autoFocus?: boolean; placeholder?: string }) {
  const snap = useSnap();
  if (def.type === 'select' || def.type === 'owner') {
    const opts = optionsFor(object, def, snap, record as never);
    return (
      <select className="select" value={String(value ?? '')} onChange={(e) => onChange(e.target.value || null)} aria-label={def.label} autoFocus={autoFocus}>
        <option value="">{def.type === 'owner' ? 'Unassigned' : 'Choose…'}</option>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  if (def.type === 'checkbox') return <label className="row small" style={{ gap: 8, height: 38 }}><input type="checkbox" className="cbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />{def.label}</label>;
  if (def.type === 'textarea') return <textarea className="textarea" rows={3} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} aria-label={def.label} />;
  if (def.type === 'multi') return <input className="input" value={Array.isArray(value) ? value.join(', ') : ''} onChange={(e) => onChange(e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} placeholder="Comma, separated" aria-label={def.label} />;
  const numeric = def.type === 'number' || def.type === 'currency' || def.type === 'percent';
  return (
    <input
      className="input"
      autoFocus={autoFocus}
      type={def.type === 'date' ? 'date' : numeric ? 'number' : def.type === 'email' ? 'email' : def.type === 'phone' ? 'tel' : 'text'}
      value={value === null || value === undefined ? '' : String(value)}
      placeholder={placeholder}
      onChange={(e) => onChange(numeric ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value)}
      aria-label={def.label}
    />
  );
}
