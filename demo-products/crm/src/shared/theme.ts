// A business's look on the base CRM. The base is a calm, modern UI; the
// brand changes four things and leaves the layout alone: the accent (buttons,
// focus, the active item, charts), the main colour (the sidebar, more or less
// of it by "strength"), the heading font and the logo. Every colour is
// checked for WCAG contrast here, so a pale yellow or a near-black brand still
// gives readable text. Warnings, errors and success keep their own colours.
// Adapted from the voice agent's web/src/reception/brand.ts.

import type { BrandSettings, Theme } from './types.ts';

export type RGB = [number, number, number];
export type Mode = 'light' | 'dark';

export function parseColour(c: string | null | undefined): RGB | null {
  const s = (c ?? '').trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return m[1].split('').map((x) => parseInt(x + x, 16)) as RGB;
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as RGB;
  m = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/.exec(s);
  if (m) return [m[1], m[2], m[3]].map((x) => Math.min(255, Math.round(Number(x)))) as RGB;
  return null;
}

export const hex = (c: RGB) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const rgbList = (c: RGB) => c.join(', ');

export function luminance(c: RGB): number {
  const [r, g, b] = c.map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: RGB, b: RGB): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** `c` moved towards `to` in small steps until it reaches `ratio` against each of `against`. */
function until(c: RGB, to: RGB, against: RGB[], ratio: number): RGB {
  let x = c;
  for (let i = 0; i < 60 && against.some((b) => contrast(x, b) < ratio); i++) x = mix(x, to, 0.08);
  return against.some((b) => contrast(x, b) < ratio) ? to : x;
}

/** How far a colour is from grey: brand colours are not greys. */
export function chroma(c: RGB): number {
  return Math.max(...c) - Math.min(...c);
}

const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];
/** The base when a business gives no colour: a deep teal that suits most B2B brands. */
const BASE_ACCENT: RGB = [14, 116, 144];
const BASE_SIDE: RGB = [17, 24, 39];

export interface Palette {
  mode: Mode;
  vars: Record<string, string>;
}

/**
 * Every colour variable the app reads. `strength` decides how much of the
 * brand's main colour shows: subtle keeps a neutral sidebar, balanced paints
 * the sidebar in it, bold also tints the page.
 */
export function palette(theme: Theme | null, brand: Pick<BrandSettings, 'strength' | 'accent' | 'primary'>, mode: Mode): Palette {
  const light = mode === 'light';
  const accentIn = parseColour(brand.accent) ?? parseColour(theme?.accent) ?? BASE_ACCENT;
  let primaryIn = parseColour(brand.primary) ?? parseColour(theme?.primary);
  // A white or near-page header is a choice for a website, but a white sidebar reads as no brand at all.
  if (primaryIn && (luminance(primaryIn) > 0.82 || (light && chroma(primaryIn) < 14 && luminance(primaryIn) > 0.5))) primaryIn = null;
  const hue = chroma(accentIn) > 20 ? accentIn : primaryIn ?? accentIn;

  // The ground and its panels: neutral, leaning a touch towards the brand's hue.
  const tintBy = brand.strength === 'bold' ? 0.06 : brand.strength === 'balanced' ? 0.025 : 0.012;
  let ground: RGB, panel: RGB, panel2: RGB, panel3: RGB, ink: RGB, ink2: RGB, ink3: RGB, lineBase: RGB;
  if (light) {
    ground = mix([246, 247, 249], hue, tintBy);
    panel = mix(WHITE, hue, tintBy / 4);
    panel2 = mix(ground, BLACK, 0.025);
    panel3 = mix(ground, BLACK, 0.06);
    ink = until(mix([16, 20, 28], hue, 0.08), BLACK, [ground, panel, panel2], 12);
    ink2 = until(mix([70, 78, 92], hue, 0.06), BLACK, [ground, panel, panel2], 7);
    ink3 = until(mix([104, 112, 126], hue, 0.05), BLACK, [ground, panel, panel2], 4.6);
    lineBase = ink;
  } else {
    ground = mix([13, 15, 19], hue, tintBy * 1.4);
    panel = mix([22, 25, 31], hue, tintBy * 1.4);
    panel2 = mix(panel, WHITE, 0.04);
    panel3 = mix(panel, WHITE, 0.09);
    ink = until(mix([240, 242, 246], hue, 0.04), WHITE, [ground, panel, panel2], 12);
    ink2 = until(mix([190, 196, 206], hue, 0.05), WHITE, [ground, panel, panel2], 7);
    ink3 = until(mix([146, 153, 166], hue, 0.05), WHITE, [ground, panel, panel2], 4.6);
    lineBase = ink;
  }
  const away = light ? BLACK : WHITE;
  const panes = [ground, panel, panel2];

  // The accent: the brand's own colour on buttons, nudged only when it would vanish on the page.
  let fill = until(accentIn, away, [panel], 1.5);
  const onDark: RGB = mix(BLACK, hue, 0.12);
  const onAccent = contrast(onDark, fill) >= contrast(WHITE, fill) ? onDark : WHITE;
  fill = until(fill, onAccent === WHITE ? BLACK : WHITE, [onAccent], 4.5);
  const fillHover = mix(fill, onAccent === WHITE ? BLACK : WHITE, 0.12);
  const accentInk = until(fill, away, panes, 4.6);
  const accentSoft = mix(panel, fill, light ? 0.1 : 0.18);
  const accentSoftInk = until(accentInk, away, [accentSoft], 4.6);

  // The sidebar.
  let side: RGB;
  if (brand.strength === 'subtle') side = light ? mix(panel, ground, 0.6) : mix(ground, panel, 0.5);
  else side = primaryIn ?? (light ? mix(fill, BLACK, 0.55) : mix(fill, BLACK, 0.72));
  if (brand.strength !== 'subtle' && !light && luminance(side) > 0.3) side = mix(side, BLACK, 0.55);
  if (brand.strength === 'balanced' && !primaryIn && light) side = mix(BASE_SIDE, fill, 0.18);
  const onSideDark = mix(BLACK, hue, 0.1);
  const onSide = brand.strength === 'subtle' ? ink : contrast(onSideDark, side) >= contrast(WHITE, side) ? onSideDark : WHITE;
  side = until(side, onSide === WHITE ? BLACK : WHITE, [onSide], 7);
  const onSide2 = until(mix(onSide, side, 0.3), onSide, [side], 4.6);
  const sideActive = brand.strength === 'subtle' ? accentSoft : mix(side, onSide, 0.14);
  const sideActiveInk = brand.strength === 'subtle' ? accentSoftInk : onSide;
  const sideLine = mix(side, onSide, 0.12);

  // Meaning colours stay put whatever the brand.
  const keep = (lightOne: RGB, darkOne: RGB) => until(light ? lightOne : darkOne, away, panes, 4.6);
  const ok = keep([22, 128, 61], [74, 222, 128]);
  const warn = keep([180, 83, 9], [251, 191, 36]);
  const danger = keep([200, 30, 30], [248, 113, 113]);
  const info = keep([29, 78, 216], [147, 197, 253]);

  const line = rgbList(lineBase);
  return {
    mode,
    vars: {
      '--ground': hex(ground), '--panel': hex(panel), '--panel-2': hex(panel2), '--panel-3': hex(panel3),
      '--ink': hex(ink), '--ink-2': hex(ink2), '--ink-3': hex(ink3),
      '--line': `rgba(${line}, ${light ? 0.1 : 0.12})`, '--line-strong': `rgba(${line}, ${light ? 0.18 : 0.22})`,
      '--shadow': light ? `0 1px 2px rgba(${line}, .06), 0 4px 16px rgba(${line}, .06)` : '0 1px 2px rgba(0,0,0,.4), 0 8px 24px rgba(0,0,0,.3)',
      '--accent': hex(fill), '--accent-hover': hex(fillHover), '--on-accent': hex(onAccent), '--accent-rgb': rgbList(fill),
      '--accent-ink': hex(accentInk), '--accent-soft': hex(accentSoft), '--accent-soft-ink': hex(accentSoftInk),
      '--side': hex(side), '--on-side': hex(onSide), '--on-side-2': hex(onSide2), '--side-active': hex(sideActive), '--side-active-ink': hex(sideActiveInk), '--side-line': hex(sideLine),
      '--ok': hex(ok), '--ok-soft': hex(mix(panel, ok, light ? 0.1 : 0.16)),
      '--warn': hex(warn), '--warn-soft': hex(mix(panel, warn, light ? 0.1 : 0.16)),
      '--danger': hex(danger), '--danger-soft': hex(mix(panel, danger, light ? 0.1 : 0.16)),
      '--info': hex(info), '--info-soft': hex(mix(panel, info, light ? 0.1 : 0.16)),
      'color-scheme': mode,
    },
  };
}

/** The colours charts draw series in: the accent first, then hues spaced from it. */
export function seriesColours(accent: string, mode: Mode): string[] {
  const a = parseColour(accent) ?? BASE_ACCENT;
  const fixed: RGB[] = mode === 'light'
    ? [[99, 102, 241], [217, 119, 6], [5, 150, 105], [219, 39, 119], [100, 116, 139]]
    : [[129, 140, 248], [251, 191, 36], [52, 211, 153], [244, 114, 182], [148, 163, 184]];
  return [hex(a), ...fixed.map(hex)];
}

// ── Fonts ────────────────────────────────────────────────────────────────

export type FontCategory = 'serif' | 'sans' | 'slab' | 'script' | 'mono' | 'display';

export function fontCategory(name: string): FontCategory {
  const n = name.toLowerCase();
  if (/mono|code|courier/.test(n)) return 'mono';
  if (/script|hand|brush|marker|pacifico|dancing|caveat|satisfy|sacramento|great vibes|allura|parisienne/.test(n)) return 'script';
  if (/slab|rockwell|arvo|zilla|bitter|crete/.test(n)) return 'slab';
  if (/bebas|oswald|anton|league gothic|abril|alfa|ultra|fjalla|archivo black|bungee/.test(n)) return 'display';
  if (/serif(?!.*sans)|garamond|playfair|lora|merriweather|baskerville|caslon|didot|bodoni|georgia|times|cormorant|crimson|spectral|prata|domine|cardo|gilda|marcellus|cinzel|trajan|freight|tiempos|canela|recoleta|ogg|fraunces/.test(n)) return 'serif';
  return 'sans';
}

/** The nearest free Google Font for a licensed one we will not copy. */
const NEAREST: Record<FontCategory, string> = {
  sans: 'Inter', serif: 'Source Serif 4', slab: 'Roboto Slab', script: 'Caveat', mono: 'JetBrains Mono', display: 'Oswald',
};

const STACK: Record<FontCategory, string> = {
  serif: 'Georgia, "Times New Roman", serif',
  sans: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  slab: 'Rockwell, Georgia, serif',
  script: '"Brush Script MT", cursive',
  mono: 'ui-monospace, monospace',
  display: 'Impact, "Arial Narrow", sans-serif',
};

export const safeFont = (name: string) => name.replace(/[^A-Za-z0-9 \-]/g, '').trim().slice(0, 40);

/**
 * The family to load and show for a brand font: the font itself where the
 * site loads it from Google Fonts, otherwise its nearest free match.
 * Script fonts are kept off headings that must read at a glance.
 */
export function brandFont(name: string | null | undefined, google: boolean | undefined): { family: string; load: string | null; stack: string } | null {
  if (!name || /^system-ui$/i.test(name)) return null;
  const safe = safeFont(name);
  if (!safe) return null;
  let cat = fontCategory(safe);
  let family = google ? safe : NEAREST[cat];
  if (cat === 'script') {
    cat = 'sans';
    family = NEAREST.sans;
  }
  return { family, load: family, stack: `"${family}", ${STACK[cat]}` };
}

export function googleFontsHref(families: string[]): string | null {
  const list = [...new Set(families.map(safeFont).filter(Boolean))];
  if (!list.length) return null;
  return `https://fonts.googleapis.com/css2?${list.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;500;600;700`).join('&')}&display=swap`;
}
