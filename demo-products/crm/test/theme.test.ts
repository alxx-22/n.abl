import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast, meshColours, palette, parseColour, siteMode, type Mode } from '../src/shared/theme.ts';
import type { BrandSettings, Theme } from '../src/shared/types.ts';

const awkward: (Theme | null)[] = [
  null,
  { accent: '#ffd400', primary: '#ffffff', background: '#ffffff', font_heading: null, font_body: null }, // yellow on white
  { accent: '#c8bba8', primary: '#0e0c0a', background: '#0e0c0a', font_heading: null, font_body: null }, // pale on near-black
  { accent: '#111111', primary: '#111111', background: '#000000', font_heading: null, font_body: null }, // black brand
  { accent: '#e4572e', primary: '#0f3d4c', background: '#ffffff', font_heading: null, font_body: null, palette: ['#f2c14e', '#5da9e9'] },
  { accent: '#00ff00', primary: '#ff00ff', background: '#ffffff', font_heading: null, font_body: null },
];

type Look = Pick<BrandSettings, 'strength' | 'accent' | 'primary' | 'glass' | 'backdrop'>;
const look = (over: Partial<Look> = {}): Look => ({ strength: 'balanced', accent: null, primary: null, glass: 'frosted', backdrop: 'mesh', ...over });

/** A colour variable as solid RGB: an rgba() one is laid over the panel it sits on. */
function solid(vars: Record<string, string>, name: string): [number, number, number] {
  const v = vars[name];
  const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(v);
  if (!m) return parseColour(v)!;
  const under = parseColour(vars['--panel'])!;
  const a = Number(m[4]);
  return [1, 2, 3].map((i, k) => Number(m[i]) * a + under[k] * (1 - a)) as [number, number, number];
}
const c = (v: Record<string, string>, a: string, b: string) => contrast(solid(v, a), solid(v, b));

test('whatever the brand and the glass, text stays readable in light and dark', () => {
  for (const theme of awkward) {
    for (const strength of ['subtle', 'balanced', 'bold'] as const) {
      for (const glass of ['frosted', 'clear', 'solid'] as const) {
        for (const backdrop of ['mesh', 'aurora', 'plain'] as const) {
          for (const mode of ['light', 'dark'] as Mode[]) {
            const { vars } = palette(theme, look({ strength, glass, backdrop }), mode);
            const at = `${theme?.accent ?? 'base'} ${strength} ${glass} ${backdrop} ${mode}`;
            assert.ok(c(vars, '--ink', '--ground') >= 7, `ink on the page: ${at}`);
            assert.ok(c(vars, '--ink', '--panel') >= 7, `ink on glass: ${at}`);
            assert.ok(c(vars, '--ink-3', '--panel') >= 4.5, `muted ink on glass: ${at}`);
            assert.ok(c(vars, '--on-accent', '--accent') >= 4.5, `button text: ${at}`);
            assert.ok(c(vars, '--accent-ink', '--panel') >= 4.5, `accent text: ${at}`);
            assert.ok(c(vars, '--on-side', '--side') >= 4.5, `sidebar text: ${at}`);
            assert.ok(c(vars, '--accent-soft-ink', '--accent-soft') >= 4.5, `soft badge: ${at}`);
            for (const s of ['--ok', '--warn', '--danger', '--info']) assert.ok(c(vars, s, '--panel') >= 4.5, `${s} text: ${at}`);
          }
        }
      }
    }
  }
});

test('a usable brand colour is kept as it is, and bold puts the header colour on the sidebar', () => {
  const { vars } = palette(awkward[4], look({ strength: 'bold' }), 'light');
  assert.equal(vars['--accent'], '#e4572e');
  assert.equal(vars['--side'], '#0f3d4c');
  // Below bold, the sidebar is glass like everything else.
  assert.match(palette(awkward[4], look(), 'light').vars['--side'], /^rgba\(/);
});

test('the site decides light or dark', () => {
  assert.equal(siteMode(awkward[2]), 'dark');
  assert.equal(siteMode(awkward[4]), 'light');
  assert.equal(siteMode(null), 'light');
});

test('the mesh behind the glass uses the brand’s colours, never greys', () => {
  const mesh = meshColours(awkward[4], { accent: null, primary: null });
  assert.ok(mesh.length >= 2);
  for (const rgb of mesh) assert.ok(Math.max(...rgb) - Math.min(...rgb) > 30, `not grey: ${rgb}`);
  assert.ok(meshColours(awkward[3], { accent: null, primary: null }).length >= 2, 'a black brand still gets a mesh');
});
