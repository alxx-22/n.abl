// Every niche's demo set-up as a build plan, for templates/. Seeded on a fixed day with a fixed seed, so the
// files only change when a niche does, and a test can tell when they are out of date.

import { blueprint, blueprintMarkdown } from '../shared/blueprint.ts';
import { nichesOf } from '../shared/niches/index.ts';
import { defaultConfig, PRESET_IDS, PRESETS } from '../shared/presets.ts';
import { seedData } from '../shared/seed.ts';

const DAY = '2027-01-04';

/** Each file under templates/, by its path there. */
export function templateFiles(): Map<string, string> {
  const files = new Map<string, string>();
  const index: string[] = ['# CRM blueprints by niche', '',
    "Each file is one niche's demo written down as a build plan: its words, stages, fields, price list, forms, automation and agents, then the questions to ask the client and the steps to build it. A real build for a client in that niche starts from its plan.", '',
    "Made by `npm run templates` from the demo's own niches, so they change when a niche does. Prices are examples: a real build uses the client's own. A prospect's demo downloads its own plan, with their changes, from Settings, Demo data and key.", ''];
  for (const preset of PRESET_IDS) {
    index.push(`## ${PRESETS[preset].label}`, '');
    for (const niche of nichesOf(preset)) {
      const config = defaultConfig(preset, null, {}, null, niche.id);
      const b = blueprint({ config, data: seedData(config, { seed: 7, today: DAY }), today: DAY });
      files.set(`${preset}/${niche.id}.md`, blueprintMarkdown(b));
      files.set(`${preset}/${niche.id}.json`, `${JSON.stringify(b, null, 2)}\n`);
      index.push(`- [${niche.label}](${preset}/${niche.id}.md): ${niche.blurb}`);
    }
    index.push('');
  }
  files.set('README.md', index.join('\n'));
  return files;
}
