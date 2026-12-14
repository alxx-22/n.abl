// A record's properties, grouped as Settings defines them, each editable in
// place: click, change, Enter to save, Esc to leave it. Saving goes through
// actions.update, so the change is logged, undoable and seen by workflows.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { allProps, firstOpen, getValue, optionsOf, type Option } from '../../../src/shared/objects.ts';
import type { Company, Deal, ObjectType, PropDef, Value } from '../../../src/shared/types.ts';
import { patchFor, update } from '../actions.ts';
import { dayLabel, distance, money } from '../format.ts';
import { companyOptions, contactOptions, hrefOf, type AnyRecord } from '../records.ts';
import { member, useSnap, type Snapshot } from '../store.ts';
import { Avatar, Badge, Icon } from './kit.tsx';

export function optionsFor(object: ObjectType, def: PropDef, snap: Snapshot, record?: AnyRecord): Option[] {
  const company = record && 'company' in record ? (record as { company: string | null }).company : null;
  return optionsOf(object, def, snap.config, {
    record,
    sectors: [...new Set(snap.data.companies.map((c) => c.sector).filter(Boolean))],
    companies: companyOptions(snap),
    contacts: def.id === 'contact' ? contactOptions(snap, company || undefined) : contactOptions(snap),
  });
}

/** A value as words, for reading. */
export function PropValue({ object, def, value, snap, record }: { object: ObjectType; def: PropDef; value: Value; snap: Snapshot; record?: AnyRecord }): ReactNode {
  if (value === null || value === '' || (Array.isArray(value) && !value.length)) return <span className="faint">—</span>;
  switch (def.type) {
    case 'owner': {
      const m = member(snap, String(value));
      return m ? <span className="row" style={{ gap: 7 }}><Avatar name={m.name} colour={m.colour} size={20} />{m.name}</span> : <span className="faint">Unassigned</span>;
    }
    case 'currency': return <span className="num">{money(Number(value))}</span>;
    case 'percent': return <span className="num">{String(value)}%</span>;
    case 'number': return <span className="num">{Number(value).toLocaleString('en-GB')}</span>;
    case 'checkbox': return value ? 'Yes' : 'No';
    case 'date': return <span>{dayLabel(String(value), snap.today)} <span className="faint small">· {distance(String(value), snap.today)}</span></span>;
    case 'multi': {
      const opts = optionsFor(object, def, snap, record);
      return <span className="row wrap" style={{ gap: 4 }}>{(value as string[]).map((v) => <Badge key={v} tone="line">{opts.find((o) => o.value === v)?.label ?? v}</Badge>)}</span>;
    }
    case 'select': {
      if (def.id === 'company' || def.id === 'contact') {
        const opts = optionsFor(object, def, snap, record);
        const label = opts.find((o) => o.value === value)?.label;
        return label ? <a href={hrefOf(def.id === 'company' ? 'companies' : 'contacts', String(value))}>{label}</a> : <span className="faint">—</span>;
      }
      return optionsFor(object, def, snap, record).find((o) => o.value === value)?.label ?? String(value);
    }
    default: return String(value);
  }
}

/** The control for changing one value. */
export function PropInput({ object, def, value, snap, record, onCommit, onCancel, autoFocus = true }: { object: ObjectType; def: PropDef; value: Value; snap: Snapshot; record?: AnyRecord; onCommit: (v: Value) => void; onCancel: () => void; autoFocus?: boolean }) {
  const [v, setV] = useState<Value>(value);
  const ref = useRef<HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onCancel(); }
    if (e.key === 'Enter' && def.type !== 'textarea') { e.preventDefault(); onCommit(v); }
  };
  if (def.type === 'select' || def.type === 'owner') {
    const opts = optionsFor(object, def, snap, record);
    return (
      <select ref={ref} className="select input-sm" value={String(v ?? '')} onKeyDown={key} onChange={(e) => onCommit(e.target.value || null)} onBlur={onCancel} aria-label={def.label}>
        <option value="">{def.type === 'owner' ? 'Unassigned' : 'None'}</option>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  if (def.type === 'checkbox') {
    return (
      <select ref={ref} className="select input-sm" value={v ? 'yes' : 'no'} onKeyDown={key} onChange={(e) => onCommit(e.target.value === 'yes')} onBlur={onCancel} aria-label={def.label}>
        <option value="yes">Yes</option><option value="no">No</option>
      </select>
    );
  }
  if (def.type === 'multi') {
    const opts = optionsFor(object, def, snap, record);
    const list = (v as string[] | null) ?? [];
    if (!opts.length) {
      return <input ref={ref} className="input input-sm" value={list.join(', ')} placeholder="Comma, separated" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onCommit((e.currentTarget.value).split(',').map((x) => x.trim()).filter(Boolean)); } else key(e); }} onChange={(e) => setV(e.target.value.split(',').map((x) => x.trimStart()))} onBlur={(e) => onCommit(e.currentTarget.value.split(',').map((x) => x.trim()).filter(Boolean))} aria-label={def.label} />;
    }
    return (
      <div className="col" style={{ gap: 4 }} onKeyDown={key}>
        <div className="row wrap" style={{ gap: 4 }}>
          {opts.map((o) => {
            const on = list.includes(o.value);
            return <button key={o.value} type="button" className={`chip${on ? ' on' : ''}`} onClick={() => setV(on ? list.filter((x) => x !== o.value) : [...list, o.value])}>{on && <Icon name="check" size={12} />}{o.label}</button>;
          })}
        </div>
        <div className="row"><button type="button" className="btn btn-primary btn-sm" onClick={() => onCommit(list)}>Save</button><button type="button" className="btn btn-sm" onClick={onCancel}>Cancel</button></div>
      </div>
    );
  }
  if (def.type === 'textarea') {
    return <textarea ref={ref} className="textarea" rows={3} value={String(v ?? '')} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) onCommit(v); else key(e); }} onChange={(e) => setV(e.target.value)} onBlur={() => onCommit(v)} aria-label={def.label} />;
  }
  const numeric = def.type === 'number' || def.type === 'currency' || def.type === 'percent';
  return (
    <input
      ref={ref}
      className="input input-sm"
      type={def.type === 'date' ? 'date' : numeric ? 'number' : def.type === 'email' ? 'email' : def.type === 'phone' ? 'tel' : 'text'}
      value={v === null || v === undefined ? '' : String(v).slice(0, def.type === 'date' ? 10 : undefined)}
      onKeyDown={key}
      onChange={(e) => setV(numeric ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value || (def.type === 'date' ? null : ''))}
      onBlur={() => onCommit(v)}
      aria-label={def.label}
    />
  );
}

/** One editable property row. */
export function PropRow({ object, record, def, snap, label }: { object: ObjectType; record: AnyRecord; def: PropDef; snap: Snapshot; label?: string }) {
  const [editing, setEditing] = useState(false);
  const value = getValue(record, def);
  const save = (v: Value) => {
    setEditing(false);
    if (JSON.stringify(v ?? null) === JSON.stringify(value ?? null)) return;
    if (object === 'deals' && def.id === 'pipeline' && v) {
      const stage = firstOpen(snap.config, String(v));
      update('deals', record.id, { pipeline: String(v), stage: stage?.id } as Partial<Deal>);
      return;
    }
    update(object, record.id, patchFor(object, record, def.id, v));
  };
  const editable = !def.readonly;
  return (
    <div className={`prop${editing ? ' editing' : ''}`} onClick={() => editable && !editing && setEditing(true)} role={editable ? 'button' : undefined} tabIndex={editable && !editing ? 0 : undefined} onKeyDown={(e) => { if (!editing && e.key === 'Enter') setEditing(true); }} title={def.description}>
      <span className="k">{label ?? def.label}{def.custom && <Badge tone="line">Custom</Badge>}{!editable && <Icon name="lock" size={11} />}</span>
      <span className={`v${value === null || value === '' ? ' empty' : ''}`}>
        {editing ? <PropInput object={object} def={def} value={value} snap={snap} record={record} onCommit={save} onCancel={() => setEditing(false)} /> : <PropValue object={object} def={def} value={value} snap={snap} record={record} />}
      </span>
    </div>
  );
}

const HIDE: Partial<Record<ObjectType, string[]>> = {
  contacts: [],
  deals: ['name'],
  companies: [],
  tickets: [],
};

/** Every property of a record, in its groups; empty ones can be hidden. */
export function PropertyPanel({ object, record, only, title = 'About' }: { object: ObjectType; record: AnyRecord; only?: string[]; title?: string }) {
  const snap = useSnap();
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [hideEmpty, setHideEmpty] = useState(false);
  const [q, setQ] = useState('');
  let defs = allProps(object, snap.config).filter((d) => !HIDE[object]?.includes(d.id));
  if (object === 'deals' && snap.config.pipelines.find((p) => p.id === (record as Deal).pipeline)?.stages.find((s) => s.id === (record as Deal).stage)?.kind !== 'lost') defs = defs.filter((d) => d.id !== 'lost_reason');
  // A person has no web address or headcount to fill in.
  if (object === 'companies' && (record as Company).private) defs = defs.filter((d) => d.id !== 'domain' && d.id !== 'staff');
  if (only) defs = only.map((id) => defs.find((d) => d.id === id)).filter((d): d is PropDef => Boolean(d));
  if (hideEmpty) defs = defs.filter((d) => { const v = getValue(record, d); return !(v === null || v === '' || (Array.isArray(v) && !v.length)); });
  if (q) defs = defs.filter((d) => d.label.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(defs.map((d) => d.group))];
  return (
    <div className="props">
      {!only && (
        <div className="row" style={{ marginBottom: 6 }}>
          <div className="input-wrap grow"><Icon name="search" size={14} /><input className="input input-sm" placeholder="Find a field" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a field" /></div>
          <button className={`chip${hideEmpty ? ' on' : ''}`} onClick={() => setHideEmpty(!hideEmpty)} title="Hide fields with no value">Hide empty</button>
        </div>
      )}
      {groups.map((g) => (
        <div key={g} className="prop-group">
          {!only && <button onClick={() => setClosed({ ...closed, [g]: !closed[g] })} aria-expanded={!closed[g]}><Icon name={closed[g] ? 'right' : 'chevron'} size={13} />{g === 'About' ? title : g}</button>}
          {!closed[g] && defs.filter((d) => d.group === g).map((d) => <PropRow key={d.id} object={object} record={record} def={d} snap={snap} />)}
        </div>
      ))}
    </div>
  );
}
