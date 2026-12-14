// Numbers and dates the way a UK team writes them.

import { daysBetween, parseDay } from '../../src/shared/random.ts';
import type { Unit } from '../../src/shared/reports.ts';

export function money(n: number, compact = false): string {
  if (!Number.isFinite(n)) return '£0';
  if (compact && Math.abs(n) >= 1000) {
    const k = n / 1000;
    if (Math.abs(k) >= 1000) return `£${(k / 1000).toFixed(Math.abs(k) >= 10000 ? 0 : 1).replace(/\.0$/, '')}m`;
    return `£${Math.abs(k) >= 100 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `£${Math.round(n).toLocaleString('en-GB')}`;
}

export const count = (n: number) => Math.round(n).toLocaleString('en-GB');
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
export const pct = (n: number) => `${Math.round(n)}%`;

/** A report's number in its own unit. */
export function inUnit(v: number, unit: Unit, compact = false): string {
  switch (unit) {
    case 'money': return money(v, compact);
    case 'minutes': return v >= 120 ? `${(v / 60).toFixed(1).replace(/\.0$/, '')} h` : `${Math.round(v)} min`;
    case 'hours': return v >= 48 ? `${(v / 24).toFixed(1).replace(/\.0$/, '')} days` : `${v.toFixed(v < 10 ? 1 : 0).replace(/\.0$/, '')} h`;
    case 'days': return `${Math.round(v)} days`;
    case 'rating': return v.toFixed(1);
    case 'points': return `${Math.round(v)}`;
    default: return compact && Math.abs(v) >= 10000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k` : count(v);
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "14 Dec", with the year when it is not this one. */
export function dayLabel(s: string | null | undefined, today?: string): string {
  if (!s) return '';
  const d = parseDay(s);
  const y = today ? Number(today.slice(0, 4)) : new Date().getFullYear();
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== y ? ` ${d.getFullYear()}` : ''}`;
}

export const weekdayLabel = (s: string) => DAYS[parseDay(s).getDay()];
export const timeLabel = (at: string) => (at.length > 10 ? at.slice(11, 16) : '');

/** "Today", "Yesterday", "In 3 days", "4 days ago", else a date. */
export function relDay(s: string | null | undefined, today: string): string {
  if (!s) return '';
  const n = daysBetween(today, s.slice(0, 10));
  if (n === 0) return 'Today';
  if (n === -1) return 'Yesterday';
  if (n === 1) return 'Tomorrow';
  if (n < 0 && n > -7) return `${-n} days ago`;
  if (n > 0 && n < 7) return `In ${n} days`;
  return dayLabel(s, today);
}

/** How far a date is from today, always in words: "In 3 weeks", "2 months ago". Shown
 *  beside the date itself, so unlike relDay it never falls back to the date. */
export function distance(s: string, today: string): string {
  const n = daysBetween(today, s.slice(0, 10));
  if (Math.abs(n) < 7) return relDay(s, today);
  const [count, unit] = Math.abs(n) < 56 ? [Math.round(Math.abs(n) / 7), 'week'] : Math.abs(n) < 365 ? [Math.round(Math.abs(n) / 30.4), 'month'] : [Math.round(Math.abs(n) / 365), 'year'];
  const words = `${count} ${unit}${count === 1 ? '' : 's'}`;
  return n > 0 ? `In ${words}` : `${words} ago`;
}

/** For a timeline: "Today 14:30", "Yesterday", "3 Dec". */
export function when(at: string, today: string): string {
  const n = daysBetween(at.slice(0, 10), today);
  const t = timeLabel(at);
  if (n === 0) return t ? `Today ${t}` : 'Today';
  if (n === 1) return t ? `Yesterday ${t}` : 'Yesterday';
  if (n > 0 && n < 7) return `${weekdayLabel(at)}${t ? ` ${t}` : ''}`;
  return dayLabel(at, today);
}

/** How long ago, short: "5m", "3h", "2d", "3w". */
export function ago(at: string, now = new Date()): string {
  const ms = now.getTime() - new Date(at.length === 10 ? `${at}T12:00:00` : at).getTime();
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return d < 14 ? `${d}d` : `${Math.round(d / 7)}w`;
}

export const greeting = (now = new Date()) => (now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening');
export const firstName = (name: string) => name.split(' ')[0];
export const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
