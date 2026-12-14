// Filters as chips above a table: "Owner is me", "Close date in the next 30
// days". Each chip edits in place; "Add filter" picks any property or score.

import { useMemo, useState } from 'react';
import { FILTER_OPS, opsFor } from '../../../src/shared/objects.ts';
import type { Filter, FilterOp, Value } from '../../../src/shared/types.ts';
import type { FieldDef } from '../fields.tsx';
import { Button, Icon, Popover } from './kit.tsx';

const NO_VALUE: FilterOp[] = ['empty', 'not_empty'];
const DAYS: FilterOp[] = ['next_days', 'last_days', 'older_days'];

export function describeFilter(f: Filter, field: FieldDef | undefined, meName: string): string {
  if (!field) return f.prop;
  const op = FILTER_OPS[f.op] ?? f.op;
  if (NO_VALUE.includes(f.op)) return `${field.label} ${op}`;
  const v = f.value === '__me' ? meName : field.options?.find((o) => o.value === f.value)?.label ?? String(f.value ?? '');
  if (DAYS.includes(f.op)) return `${field.label} ${op.replace('…', String(f.value))}`;
  if (field.type === 'checkbox') return `${field.label} ${f.value === true || f.value === 'true' ? 'is yes' : 'is no'}`;
  return `${field.label} ${op} ${v}`;
}

function FilterEditor({ fields, initial, onApply, onClose, meName }: { fields: FieldDef[]; initial?: Filter; onApply: (f: Filter) => void; onClose: () => void; meName: string }) {
  const [prop, setProp] = useState<string | null>(initial?.prop ?? null);
  const [q, setQ] = useState('');
  const field = fields.find((f) => f.id === prop);
  const ops = field ? (opsFor(field.type) as FilterOp[]) : [];
  const [op, setOp] = useState<FilterOp>(initial?.op ?? 'is');
  const [value, setValue] = useState<Value>(initial?.value ?? '');
  const groups = useMemo(() => {
    const list = fields.filter((f) => !q || f.label.toLowerCase().includes(q.toLowerCase()));
    const map = new Map<string, FieldDef[]>();
    for (const f of list) map.set(f.group, [...(map.get(f.group) ?? []), f]);
    return [...map.entries()];
  }, [fields, q]);

  if (!field) {
    return (
      <div style={{ width: 280 }}>
        <div className="input-wrap" style={{ margin: 6 }}><Icon name="search" size={14} /><input className="input input-sm" autoFocus placeholder="Filter by…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div style={{ maxHeight: 320, overflow: 'auto' }}>
          {groups.map(([g, list]) => (
            <div key={g}>
              <div className="menu-label">{g}</div>
              {list.map((f) => (
                <button key={f.id} className="menu-item" onClick={() => {
                  setProp(f.id);
                  const first = (opsFor(f.type) as FilterOp[])[0];
                  setOp(first);
                  setValue(DAYS.includes(first) ? 30 : f.type === 'owner' ? '__me' : f.options?.[0]?.value ?? (f.type === 'checkbox' ? true : ''));
                }}>
                  {f.computed && <Icon name="spark" size={13} />}<span className="grow ellipsis">{f.label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }
  const needsValue = !NO_VALUE.includes(op);
  return (
    <form style={{ width: 300, padding: 10 }} className="col" onSubmit={(e) => { e.preventDefault(); onApply({ prop: field.id, op, value: needsValue ? value : undefined }); onClose(); }}>
      <div className="row"><b className="grow">{field.label}</b><button type="button" className="btn btn-ghost btn-sm" onClick={() => setProp(null)}>Change</button></div>
      <select className="select" value={op} onChange={(e) => setOp(e.target.value as FilterOp)} aria-label="Condition">
        {ops.map((o) => <option key={o} value={o}>{FILTER_OPS[o]}</option>)}
      </select>
      {needsValue && (DAYS.includes(op) ? (
        <div className="row"><input className="input" type="number" min={0} value={Number(value) || 0} onChange={(e) => setValue(Number(e.target.value))} aria-label="Days" /><span className="muted">days</span></div>
      ) : field.type === 'checkbox' ? (
        <select className="select" value={String(value)} onChange={(e) => setValue(e.target.value === 'true')} aria-label="Value"><option value="true">Yes</option><option value="false">No</option></select>
      ) : field.options ? (
        <select className="select" value={String(value ?? '')} onChange={(e) => setValue(e.target.value)} aria-label="Value">
          {field.type === 'owner' && <option value="__me">Me ({meName})</option>}
          {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <input className="input" autoFocus type={field.type === 'number' || field.type === 'currency' || field.type === 'percent' || field.type === 'computed' ? 'number' : 'text'} value={String(value ?? '')} onChange={(e) => setValue(field.type === 'text' || field.type === 'email' || field.type === 'phone' || field.type === 'textarea' ? e.target.value : Number(e.target.value))} aria-label="Value" />
      ))}
      <div className="row" style={{ justifyContent: 'flex-end' }}><Button small onClick={onClose}>Cancel</Button><Button small kind="primary" type="submit">Apply</Button></div>
    </form>
  );
}

export function FilterBar({ fields, filters, onChange, meName }: { fields: FieldDef[]; filters: Filter[]; onChange: (f: Filter[]) => void; meName: string }) {
  const [open, setOpen] = useState<{ rect: DOMRect; index: number | null } | null>(null);
  return (
    <div className="row wrap" style={{ gap: 6 }}>
      {filters.map((f, i) => (
        <span key={i} className="chip on" onClick={(e) => setOpen({ rect: (e.currentTarget as HTMLElement).getBoundingClientRect(), index: i })} style={{ cursor: 'pointer' }}>
          {describeFilter(f, fields.find((x) => x.id === f.prop), meName)}
          <button className="x" aria-label="Remove filter" onClick={(e) => { e.stopPropagation(); onChange(filters.filter((_, j) => j !== i)); }}><Icon name="close" size={11} stroke={2.4} /></button>
        </span>
      ))}
      <button className="chip" onClick={(e) => setOpen({ rect: (e.currentTarget as HTMLElement).getBoundingClientRect(), index: null })}><Icon name="filter" size={13} />{filters.length ? 'Add' : 'Filter'}</button>
      {filters.length > 1 && <button className="chip" onClick={() => onChange([])}>Clear all</button>}
      {open && (
        <Popover rect={open.rect} onClose={() => setOpen(null)}>
          <FilterEditor fields={fields} meName={meName} initial={open.index !== null ? filters[open.index] : undefined} onClose={() => setOpen(null)} onApply={(f) => onChange(open.index !== null ? filters.map((x, j) => (j === open.index ? f : x)) : [...filters, f])} />
        </Popover>
      )}
    </div>
  );
}

/** Which columns a table shows, in order. */
export function ColumnPicker({ fields, columns, onChange }: { fields: FieldDef[]; columns: string[]; onChange: (c: string[]) => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [q, setQ] = useState('');
  return (
    <>
      <Button small icon="columns" onClick={(e) => setRect((e.currentTarget as HTMLElement).getBoundingClientRect())}>Columns</Button>
      {rect && (
        <Popover rect={rect} align="right" onClose={() => setRect(null)} width={280}>
          <div className="input-wrap" style={{ margin: 6 }}><Icon name="search" size={14} /><input className="input input-sm" autoFocus placeholder="Find a property" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div style={{ maxHeight: 360, overflow: 'auto' }}>
            {fields.filter((f) => !q || f.label.toLowerCase().includes(q.toLowerCase())).map((f) => {
              const on = columns.includes(f.id);
              const i = columns.indexOf(f.id);
              return (
                <div key={f.id} className="menu-item" style={{ cursor: 'default' }}>
                  <input type="checkbox" className="cbox" checked={on} disabled={i === 0} onChange={() => onChange(on ? columns.filter((c) => c !== f.id) : [...columns, f.id])} aria-label={f.label} />
                  <span className="grow ellipsis">{f.computed && <Icon name="spark" size={12} />} {f.label}</span>
                  {on && i > 1 && <button className="btn btn-ghost btn-sm btn-icon" title="Move left" onClick={() => { const c = [...columns]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; onChange(c); }}><Icon name="up" size={12} /></button>}
                </div>
              );
            })}
          </div>
        </Popover>
      )}
    </>
  );
}
