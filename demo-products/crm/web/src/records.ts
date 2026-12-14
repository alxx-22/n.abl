// How a record is named, described and linked, wherever it shows: tables,
// the command palette, timelines, associations and the Copilot's answers.

import { contactName } from '../../src/shared/agents.ts';
import { dealStage } from '../../src/shared/objects.ts';
import type { Company, Contact, Deal, ObjectType, Ticket } from '../../src/shared/types.ts';
import { money } from './format.ts';
import { byId, type Snapshot } from './store.ts';

export type AnyRecord = Contact | Company | Deal | Ticket;

export const OBJECT_ICON: Record<ObjectType, string> = { contacts: 'contacts', companies: 'companies', deals: 'deals', tickets: 'tickets' };

export function titleOf(object: ObjectType, r: AnyRecord | undefined): string {
  if (!r) return 'Removed record';
  if (object === 'contacts') return contactName(r as Contact) || (r as Contact).email || 'Unnamed contact';
  if (object === 'companies') return (r as Company).name || 'Unnamed company';
  if (object === 'deals') return (r as Deal).name || 'Untitled deal';
  return (r as Ticket).subject || `Ticket #${(r as Ticket).number}`;
}

export function subOf(object: ObjectType, r: AnyRecord, snap: Snapshot): string {
  const company = (id: string | null) => byId(snap.data.companies, id)?.name;
  if (object === 'contacts') {
    const c = r as Contact;
    return [c.title, company(c.company)].filter(Boolean).join(' at ') || c.email;
  }
  if (object === 'companies') {
    const c = r as Company;
    return [c.sector, c.town].filter(Boolean).join(' · ') || c.domain;
  }
  if (object === 'deals') {
    const d = r as Deal;
    return [company(d.company), money(d.value), dealStage(snap.config, d)?.label].filter(Boolean).join(' · ');
  }
  const t = r as Ticket;
  return [`#${t.number}`, company(t.company), snap.config.ticket_stages.find((s) => s.id === t.stage)?.label].filter(Boolean).join(' · ');
}

export const hrefOf = (object: string, id: string) => `#/${object}/${encodeURIComponent(id)}`;

export function listOf(snap: Snapshot, object: ObjectType): AnyRecord[] {
  return snap.data[object] as AnyRecord[];
}

export function recordIn(snap: Snapshot, object: ObjectType, id: string | null | undefined): AnyRecord | undefined {
  return byId(listOf(snap, object), id);
}

export interface Hit {
  object: ObjectType;
  id: string;
  title: string;
  sub: string;
  score: number;
}

/** Records whose name, email, company or number contain every word typed, best first. */
export function searchRecords(snap: Snapshot, q: string, limit = 12): Hit[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out: Hit[] = [];
  const check = (object: ObjectType, r: AnyRecord, hay: string, title: string) => {
    const h = hay.toLowerCase();
    if (!words.every((w) => h.includes(w))) return;
    const t = title.toLowerCase();
    const score = (t.startsWith(words[0]) ? 3 : 0) + (t.includes(q.toLowerCase()) ? 2 : 0) + (object === 'deals' ? 0.5 : 0);
    out.push({ object, id: r.id, title, sub: subOf(object, r, snap), score });
  };
  for (const c of snap.data.contacts) check('contacts', c, `${c.first} ${c.last} ${c.email} ${c.title} ${byId(snap.data.companies, c.company)?.name ?? ''}`, titleOf('contacts', c));
  for (const c of snap.data.companies) check('companies', c, `${c.name} ${c.domain} ${c.sector} ${c.town}`, c.name);
  for (const d of snap.data.deals) check('deals', d, `${d.name} ${byId(snap.data.companies, d.company)?.name ?? ''}`, d.name);
  for (const t of snap.data.tickets) check('tickets', t, `${t.subject} ${t.number} ${byId(snap.data.companies, t.company)?.name ?? ''}`, titleOf('tickets', t));
  return out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}

/** Companies and contacts as choices for an association picker. */
export function companyOptions(snap: Snapshot) {
  return [...snap.data.companies].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ value: c.id, label: c.name }));
}

export function contactOptions(snap: Snapshot, company?: string | null) {
  return [...snap.data.contacts]
    .filter((c) => !company || c.company === company)
    .sort((a, b) => contactName(a).localeCompare(contactName(b)))
    .map((c) => ({ value: c.id, label: contactName(c) }));
}
