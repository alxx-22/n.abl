// A seeded random source, so a workspace's data is the same every time it is
// opened (and different for every key), and dates that follow "today".

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(list: readonly T[]): T;
  chance(p: number): boolean;
  shuffle<T>(list: readonly T[]): T[];
}

export function rng(seed: number): Rng {
  let a = seed >>> 0 || 1;
  const next = () => {
    // mulberry32
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    shuffle: (list) => {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A local date as YYYY-MM-DD (never toISOString, which is UTC). */
export function day(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(base: string | Date, n: number): Date {
  const d = typeof base === 'string' ? parseDay(base) : new Date(base);
  d.setDate(d.getDate() + n);
  return d;
}

/** "2026-12-13" as local midnight, not UTC. */
export function parseDay(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Whole days from a to b (b later is positive). */
export function daysBetween(a: string | Date, b: string | Date): number {
  const x = typeof a === 'string' ? parseDay(a) : new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const y = typeof b === 'string' ? parseDay(b) : new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((y.getTime() - x.getTime()) / 86400000);
}

/** A local timestamp: YYYY-MM-DDTHH:MM. */
export function stamp(d: Date, hour: number, minute: number): string {
  return `${day(d)}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

const closed = new Map<number, Set<string>>();

/** Christmas Day, Boxing Day and New Year's Day, each moved to the next free weekday when it falls at a weekend. */
function holidays(year: number): Set<string> {
  let out = closed.get(year);
  if (out) return out;
  out = new Set<string>();
  const free = (d: Date) => {
    while (d.getDay() === 0 || d.getDay() === 6 || out!.has(day(d))) d.setDate(d.getDate() + 1);
    out!.add(day(d));
  };
  free(new Date(year, 0, 1));
  free(new Date(year, 11, 25));
  free(new Date(year, 11, 26));
  closed.set(year, out);
  return out;
}

/** A day the team is in: not a weekend, and not a bank holiday over Christmas and New Year. */
export function isWorkingDay(d: Date): boolean {
  return d.getDay() !== 0 && d.getDay() !== 6 && !holidays(d.getFullYear()).has(day(d));
}

/** Monday to Friday: sales teams do not log calls at weekends, nor book meetings on Christmas Day. */
export function weekday(d: Date): Date {
  const x = new Date(d);
  if (x.getDay() === 6) x.setDate(x.getDate() - 1);
  while (!isWorkingDay(x)) x.setDate(x.getDate() + 1);
  return x;
}

/** The same, for things already done: a day off goes back to the last working day, so history never lands in the future. */
export function pastWeekday(d: Date): Date {
  const x = new Date(d);
  while (!isWorkingDay(x)) x.setDate(x.getDate() - 1);
  return x;
}

/** The quarter today falls in, counted from the month the financial year starts. */
export function currentQuarter(today: string, fiscalStart = 1): { start: string; end: string; label: string } {
  const [y, m] = today.split('-').map(Number);
  const offset = (m - fiscalStart + 12) % 12;
  const q = Math.floor(offset / 3);
  const startMonth = ((fiscalStart - 1 + q * 3) % 12) + 1;
  const startYear = startMonth > m ? y - 1 : y;
  const start = `${startYear}-${String(startMonth).padStart(2, '0')}-01`;
  const endDate = new Date(startYear, startMonth - 1 + 3, 0);
  const fyStart = fiscalStart === 1 ? startYear : startMonth >= fiscalStart ? startYear : startYear - 1;
  const fy = fiscalStart === 1 ? `${fyStart}` : `${String(fyStart).slice(2)}/${String(fyStart + 1).slice(2)}`;
  return { start, end: day(endDate), label: `Q${q + 1} FY${fy}` };
}
