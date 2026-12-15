// A niche is a kind of business narrowed to what a prospect actually does.
// Within events, a wedding planner, a venue stylist and a marquee hire firm
// sell in different ways, to different people, at different prices. A niche
// changes only what differs from its kind of business: stages and words,
// products, who its clients are, and the demo's inbox, tickets and help
// articles. The first niche of each kind is the one the kind was written for,
// so it changes nothing. Each niche is also a starting template for a real
// build (src/build/template.ts), and the niche report counts demos and
// outcomes by niche (src/build/niches.ts).

import type { Pack } from '../content.ts';
import type { Preset } from '../presets.ts';
import type { PresetId } from '../types.ts';
import { B2B_NICHES } from './b2b.ts';
import { EVENTS_NICHES } from './events.ts';
import { HOSPITALITY_NICHES } from './hospitality.ts';
import { REALESTATE_NICHES } from './realestate.ts';
import { SERVICES_NICHES } from './services.ts';

export interface Niche {
  id: string;
  preset: PresetId;
  label: string;
  /** Who it is for, in a line, as the wizard says it. */
  blurb: string;
  /** Words on a website that set this niche apart from the others of its kind. */
  words: string[];
  /** What differs from the kind of business: stages, words, products, clients. A list given here replaces the kind's own. */
  shape?: Partial<Omit<Preset, 'id' | 'label'>>;
  /** What differs in the demo's content: tickets, enquiries, help articles, meetings. */
  pack?: Partial<Pack>;
}

export const NICHES: Niche[] = [...B2B_NICHES, ...HOSPITALITY_NICHES, ...EVENTS_NICHES, ...REALESTATE_NICHES, ...SERVICES_NICHES];

export const nichesOf = (preset: PresetId): Niche[] => NICHES.filter((n) => n.preset === preset);

/** The niche of this kind of business with this id, or the kind's first (the one it was written for). */
export function nicheOf(preset: PresetId, id?: string | null): Niche | null {
  const all = nichesOf(preset);
  return all.find((n) => n.id === id) ?? all[0] ?? null;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** How often each niche's own words appear in a website's text, most first. */
export function nicheScores(text: string, preset: PresetId): { niche: Niche; score: number; words: string[] }[] {
  return nichesOf(preset).map((niche) => {
    const words: string[] = [];
    let score = 0;
    for (const w of niche.words) {
      const n = (text.match(new RegExp(`\\b${escape(w).replace(/ /g, '[\\s-]+')}\\b`, 'gi')) ?? []).length;
      if (n) {
        score += n;
        words.push(w);
      }
    }
    return { niche, score, words };
  }).sort((a, b) => b.score - a.score);
}
