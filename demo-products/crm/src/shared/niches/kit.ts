// Small helpers the niche files share. Kept apart from index.ts so a niche
// file never imports the list it is part of.

import type { Stage } from '../types.ts';

export const st = (id: string, label: string, probability: number, kind: Stage['kind'] = 'open'): Stage => ({ id, label, probability, kind });

/** The last two stages every pipeline ends with. */
export const ends = (won: string, lost = 'Lost'): Stage[] => [st('won', won, 100, 'won'), st('lost', lost, 0, 'lost')];
