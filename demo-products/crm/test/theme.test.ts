import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast, parseColour, palette, type Mode } from '../src/shared/theme.ts';
import type { Theme } from '../src/shared/types.ts';

const awkward: (Theme | null)[] = [
  null,
  { accent: '#ffd400', primary: '#ffffff', background: '#ffffff', font_heading: null, font_body: null }, // yellow on white
  { accent: '#c8bba8', primary: '#0e0c0a', background: '#0e0c0a', font_heading: null, font_body: null }, // pale on near-black
  { accent: '#111111', primary: '#111111', background: '#000000', font_heading: null, font_body: null }, // black brand
  { accent: '#e4572e', primary: '#0f3d4c', background: '#ffffff', font_heading: null, font_body: null },
  { accent: '#00ff00', primary: '#ff00ff', background: '#ffffff', font_heading: null, font_body: null },
];

const c = (v: Record<string, string>, a: string, b: string) => contrast(parseColour(v[a])!, parseColour(v[b])!);

test('whatever the brand, text stays readable in light and dark', () => {
  for (const theme of awkward) {
    for (const strength of ['subtle', 'balanced', 'bold'] as const) {
      for (const mode of ['light', 'dark'] as Mode[]) {
        const { vars } = palette(theme, { strength, accent: null, primary: null }, mode);
        const at = `${theme?.accent ?? 'base'} ${strength} ${mode}`;
        assert.ok(c(vars, '--ink', '--ground') >= 7, `ink on ground: ${at}`);
        assert.ok(c(vars, '--ink-3', '--panel') >= 4.5, `muted ink on panel: ${at}`);
        assert.ok(c(vars, '--on-accent', '--accent') >= 4.5, `button text: ${at}`);
        assert.ok(c(vars, '--accent-ink', '--ground') >= 4.5, `accent text: ${at}`);
        assert.ok(c(vars, '--on-side', '--side') >= 4.5, `sidebar text: ${at}`);
        assert.ok(c(vars, '--accent-soft-ink', '--accent-soft') >= 4.5, `soft badge: ${at}`);
      }
    }
  }
});

test('a usable brand colour is kept as it is', () => {
  const { vars } = palette(awkward[4], { strength: 'balanced', accent: null, primary: null }, 'light');
  assert.equal(vars['--accent'], '#e4572e');
  assert.equal(vars['--side'], '#0f3d4c');
});
