// A table of records: sortable columns, a selection for bulk changes, and
// rows that open the record. Filtering and sorting happen in applyView so a
// board, a CSV export and the count in the tab all see the same rows.

import { useEffect, useState } from 'react';
import { passes } from '../../../src/shared/objects.ts';
import type { Filter, Value } from '../../../src/shared/types.ts';
import type { FieldDef } from '../fields.tsx';
import type { AnyRecord } from '../records.ts';
import { Button, Icon } from './kit.tsx';

/** "__me" in a saved filter means whoever is signed in. */
const resolve = (v: Value | undefined, me: string) => (v === '__me' ? me : v);

export function applyView(rows: AnyRecord[], fields: FieldDef[], view: { filters: Filter[]; sort: { prop: string; dir: 'asc' | 'desc' } | null }, opts: { today: string; me: string; search?: string }): AnyRecord[] {
  const byId = new Map(fields.map((f) => [f.id, f]));
  let out = rows.filter((r) => view.filters.every((f) => {
    const field = byId.get(f.prop);
    if (!field) return true;
    return passes(field.get(r), { ...f, value: resolve(f.value, opts.me) }, opts.today);
  }));
  const q = opts.search?.trim().toLowerCase();
  if (q) {
    const words = q.split(/\s+/);
    const text = fields.filter((f) => f.type === 'text' || f.type === 'email' || f.type === 'phone' || f.id === 'company' || f.id === 'name' || f.id === 'subject');
    out = out.filter((r) => {
      const hay = text.map((f) => {
        const v = f.get(r);
        return f.options ? f.options.find((o) => o.value === v)?.label ?? v : v;
      }).join(' ').toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }
  const sort = view.sort && byId.get(view.sort.prop);
  if (sort) {
    const dir = view.sort!.dir === 'asc' ? 1 : -1;
    const key = (r: AnyRecord) => {
      const v = sort.get(r);
      if (sort.options && typeof v === 'string') {
        const i = sort.options.findIndex((o) => o.value === v);
        return sort.id === 'stage' || sort.id === 'lifecycle' || sort.id === 'priority' ? i : sort.options[i]?.label ?? v;
      }
      return Array.isArray(v) ? v.join(',') : v;
    };
    out = [...out].sort((a, b) => {
      const x = key(a), y = key(b);
      if (x === null || x === '' || x === undefined) return 1;
      if (y === null || y === '' || y === undefined) return -1;
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }
  return out;
}

export function DataTable({ rows, fields, columns, selected, onSelect, sort, onSort, onOpen, pageSize = 60 }: {
  rows: AnyRecord[];
  fields: FieldDef[];
  columns: string[];
  selected?: Set<string>;
  onSelect?: (ids: Set<string>) => void;
  sort: { prop: string; dir: 'asc' | 'desc' } | null;
  onSort: (s: { prop: string; dir: 'asc' | 'desc' } | null) => void;
  onOpen: (r: AnyRecord) => void;
  pageSize?: number;
}) {
  const [shown, setShown] = useState(pageSize);
  useEffect(() => setShown(pageSize), [rows.length, pageSize]);
  const cols = columns.map((id) => fields.find((f) => f.id === id)).filter((f): f is FieldDef => Boolean(f));
  const all = selected && rows.length > 0 && rows.every((r) => selected.has(r.id));
  const some = selected && rows.some((r) => selected.has(r.id));
  const toggle = (id: string) => {
    if (!selected || !onSelect) return;
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelect(next);
  };
  const cycle = (prop: string) => {
    if (!sort || sort.prop !== prop) onSort({ prop, dir: 'asc' });
    else if (sort.dir === 'asc') onSort({ prop, dir: 'desc' });
    else onSort(null);
  };
  return (
    <div className="table-wrap" style={{ maxHeight: 'calc(100vh - 260px)' }}>
      <table className="table">
        <thead>
          <tr>
            {onSelect && (
              <th className="check">
                <input type="checkbox" className="cbox" aria-label="Select all" checked={Boolean(all)} ref={(el) => { if (el) el.indeterminate = Boolean(some && !all); }} onChange={() => onSelect(all ? new Set() : new Set(rows.map((r) => r.id)))} />
              </th>
            )}
            {cols.map((f) => (
              <th key={f.id} className={`sortable${f.align === 'right' ? ' right' : ''}`} onClick={() => cycle(f.id)} aria-sort={sort?.prop === f.id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                {f.computed && <Icon name="spark" size={11} />} {f.label}
                {sort?.prop === f.id && <span className="sort"><Icon name={sort.dir === 'asc' ? 'up' : 'down'} size={12} stroke={2.2} /></span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, shown).map((r) => (
            <tr key={r.id} className={`click${selected?.has(r.id) ? ' sel' : ''}`} onClick={() => onOpen(r)}>
              {onSelect && <td className="check" onClick={(e) => { e.stopPropagation(); toggle(r.id); }}><input type="checkbox" className="cbox" aria-label="Select" checked={selected!.has(r.id)} onChange={() => toggle(r.id)} onClick={(e) => e.stopPropagation()} /></td>}
              {cols.map((f) => <td key={f.id} className={f.align === 'right' ? 'right' : ''}>{f.cell ? f.cell(r) : <span>{String(f.get(r) ?? '—')}</span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > shown && (
        <div className="row" style={{ justifyContent: 'center', padding: 12 }}>
          <Button small onClick={() => setShown((n) => n + pageSize)}>Show {Math.min(pageSize, rows.length - shown)} more of {rows.length - shown}</Button>
        </div>
      )}
    </div>
  );
}

/** Rows as a CSV file, in the columns shown. */
export function toCsv(rows: AnyRecord[], fields: FieldDef[], columns: string[]): string {
  const cols = columns.map((id) => fields.find((f) => f.id === id)).filter((f): f is FieldDef => Boolean(f));
  const cell = (v: Value, f: FieldDef) => {
    const s = Array.isArray(v) ? v.map((x) => f.options?.find((o) => o.value === x)?.label ?? x).join('; ') : f.options && typeof v === 'string' ? f.options.find((o) => o.value === v)?.label ?? v : v === null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map((f) => cell(f.label, f)).join(','), ...rows.map((r) => cols.map((f) => cell(f.get(r), f)).join(','))].join('\n');
}

export function download(name: string, text: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A small CSV reader: quoted fields, commas and new lines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}
