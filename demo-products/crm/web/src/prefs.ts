// How this visitor likes the CRM laid out: saved views, the sidebar, recent
// records and the getting-started checklist. Kept in this browser only; it is
// not demo data, so a reset keeps it and undo never touches it.

import { useSyncExternalStore } from 'react';
import type { Filter, ObjectType } from '../../src/shared/types.ts';

export interface View {
  id: string;
  name: string;
  filters: Filter[];
  sort: { prop: string; dir: 'asc' | 'desc' } | null;
  columns: string[] | null;
  layout: 'table' | 'board';
  /** Deals: which pipeline the board shows. */
  pipeline?: string;
  /** A built-in view: it can be changed but not deleted. */
  fixed?: boolean;
}

export interface Prefs {
  collapsed: boolean;
  views: Partial<Record<ObjectType, View[]>>;
  active: Partial<Record<ObjectType, string>>;
  recent: { object: string; id: string }[];
  checklist: Record<string, boolean>;
  setup: 'todo' | 'done' | 'skipped';
  /** On the demo service the set-up belongs to the team; this browser asked to go through it again. */
  rerun: boolean;
  dismissed: Record<string, boolean>;
  dashboard: string | null;
  /** When the activity bell was last opened. */
  seen: number;
}

const blank = (): Prefs => ({ collapsed: false, views: {}, active: {}, recent: [], checklist: {}, setup: 'todo', rerun: false, dismissed: {}, dashboard: null, seen: 0 });

let key = '';
let prefs: Prefs = blank();
const listeners = new Set<() => void>();

export function loadPrefs(workspace: string) {
  key = `nabl-crm2-prefs:${workspace}`;
  try {
    const raw = localStorage.getItem(key);
    prefs = raw ? { ...blank(), ...(JSON.parse(raw) as Partial<Prefs>) } : blank();
  } catch {
    prefs = blank();
  }
  for (const fn of listeners) fn();
}

export const getPrefs = () => prefs;

export function setPrefs(change: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) {
  prefs = { ...prefs, ...(typeof change === 'function' ? change(prefs) : change) };
  try {
    localStorage.setItem(key, JSON.stringify(prefs));
  } catch {
    /* no storage: kept for this visit */
  }
  for (const fn of listeners) fn();
}

export function usePrefs(): Prefs {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, () => prefs);
}

export function remember(object: string, id: string) {
  setPrefs((p) => ({ recent: [{ object, id }, ...p.recent.filter((r) => !(r.object === object && r.id === id))].slice(0, 12) }));
}

export function tick(step: string) {
  if (!prefs.checklist[step]) setPrefs((p) => ({ checklist: { ...p.checklist, [step]: true } }));
}
