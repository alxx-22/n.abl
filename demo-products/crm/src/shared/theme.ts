// A business's look on the base CRM: glass over a mesh of its own colours.
// The website decides the ground: a dark site gets a dark CRM, a light site a
// light one (BUILD-PLAN D7). Its accent goes on buttons, focus and charts; its
// other strong colours drift behind frosted panels; its heading font and logo
// sit on top. Every ink is checked for WCAG contrast against the glass as it
// lands on the strongest part of the mesh, so a pale yellow or a near-black
// brand still gives readable text. Status colours keep their own meanings.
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

const distance = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function toHsl([r, g, b]: RGB): [number, number, number] {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z), min = Math.min(x, y, z);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === x ? (y - z) / d + (y < z ? 6 : 0) : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): RGB {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)) as RGB;
}

/** A neighbour on the colour wheel, kept vivid: one brand colour alone makes a flat wash. */
function neighbour(c: RGB, degrees: number): RGB {
  const [h, s, l] = toHsl(c);
  return fromHsl((h + degrees + 360) % 360, Math.max(0.45, s), Math.min(0.62, Math.max(0.42, l)));
}

/** A brand colour made vivid enough to glow behind glass, at a lightness that suits the mode. */
function vivid(c: RGB, mode: Mode): RGB {
  const [h, s, l] = toHsl(c);
  const [lo, hi] = mode === 'light' ? [0.5, 0.66] : [0.42, 0.58];
  return fromHsl(h, Math.max(0.5, s), Math.min(hi, Math.max(lo, l)));
}

/** Light or dark, as the business's own website is: its page background decides. */
export function siteMode(theme: Theme | null | undefined): Mode {
  const bg = parseColour(theme?.background);
  return bg && luminance(bg) < 0.2 ? 'dark' : 'light';
}

/** The mode a setting gives: the site's, the viewer's device's, or fixed. */
export function modeFor(setting: BrandSettings['theme'], theme: Theme | null | undefined, viewer: Mode): Mode {
  return setting === 'site' ? siteMode(theme) : setting === 'viewer' ? viewer : setting;
}

/** The brand's strong colours, for the mesh behind the glass: never greys, never two alike. */
export function meshColours(theme: Theme | null | undefined, brand: Pick<BrandSettings, 'accent' | 'primary'>): RGB[] {
  const list: RGB[] = [];
  const push = (c: RGB | null) => {
    if (c && chroma(c) > 40 && luminance(c) > 0.02 && luminance(c) < 0.85 && !list.some((x) => distance(x, c) < 70)) list.push(c);
  };
  push(parseColour(brand.accent) ?? parseColour(theme?.accent));
  push(parseColour(brand.primary) ?? parseColour(theme?.primary));
  for (const p of theme?.palette ?? []) push(parseColour(p));
  if (!list.length) list.push(BASE_ACCENT);
  const first = list[0];
  if (list.length < 2) list.push(neighbour(first, 28));
  if (list.length < 3) list.push(neighbour(first, -32));
  return list.slice(0, 4);
}

/** The reference categorical order (the dataviz palette): fixed, validated for colour-blind readers in both modes. */
const SERIES: Record<Mode, string[]> = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
};
/** Status marks: never themed, always with an icon and a word. */
const STATUS = { good: '#0aac23', warning: '#fbb315', serious: '#f18a59', critical: '#dc3c3d' };

export const chartSeries = (mode: Mode) => SERIES[mode];

export interface Palette {
  mode: Mode;
  vars: Record<string, string>;
}

type Look = Pick<BrandSettings, 'strength' | 'accent' | 'primary' | 'glass' | 'backdrop'>;

/**
 * Every colour variable the app reads. `strength` sets how much of the brand
 * shows (the mesh, and at bold a sidebar in its main colour); `glass` how
 * see-through panels are; `backdrop` the shape of the colour behind them.
 */
export function palette(theme: Theme | null | undefined, brand: Look, mode: Mode): Palette {
  const light = mode === 'light';
  const accentIn = parseColour(brand.accent) ?? parseColour(theme?.accent) ?? BASE_ACCENT;
  // Pools of colour should glow, not muddy: a navy header colour on a light page is lifted, a pastel on a dark one deepened.
  const mesh = meshColours(theme, brand).map((c) => vivid(c, mode));
  const hue = chroma(accentIn) > 20 ? accentIn : mesh[0];
  const away = light ? BLACK : WHITE;

  // The ground, and the mesh on it.
  const ground: RGB = light ? mix([243, 244, 247], hue, 0.035) : mix([9, 10, 14], hue, 0.07);
  const meshAlpha = (light ? { subtle: 0.16, balanced: 0.28, bold: 0.4 } : { subtle: 0.2, balanced: 0.32, bold: 0.46 })[brand.strength];
  const backdropAlpha = brand.backdrop === 'plain' ? meshAlpha * 0.45 : meshAlpha;
  const hotspots = mesh.map((c) => mix(ground, c, backdropAlpha));

  // Glass: white frost on a light ground, smoked glass on a dark one.
  const glassBase: RGB = light ? mix(WHITE, hue, 0.012) : mix([22, 24, 31], hue, 0.05);
  const glassAlpha = brand.glass === 'solid' ? 1 : (light ? { frosted: 0.64, clear: 0.46 } : { frosted: 0.6, clear: 0.44 })[brand.glass];
  const strongAlpha = brand.glass === 'solid' ? 1 : light ? 0.86 : 0.88;
  const onGlass = [ground, ...hotspots].map((m) => mix(m, glassBase, glassAlpha));
  const onStrong = [ground, ...hotspots].map((m) => mix(m, glassBase, strongAlpha));
  const panel = mix(ground, glassBase, glassAlpha);
  // Text can sit on the page itself (page titles, away from the centres of the pools, which sit
  // off the corners), on glass, or on the stronger glass of menus.
  const onPage = mesh.map((c) => mix(ground, c, backdropAlpha * 0.55));
  const panes = [ground, ...onPage, ...onGlass, ...onStrong];

  const ink = until(light ? mix([14, 17, 24], hue, 0.06) : mix([244, 245, 248], hue, 0.03), away, panes, 11);
  const ink2 = until(light ? mix([62, 69, 82], hue, 0.06) : mix([198, 203, 212], hue, 0.05), away, panes, 6.5);
  const ink3 = until(light ? mix([98, 106, 120], hue, 0.05) : mix([150, 157, 170], hue, 0.05), away, panes, 4.6);

  // The accent: the brand's own colour on buttons, nudged only when it would vanish.
  let fill = until(accentIn, away, onGlass, 1.6);
  const onDark: RGB = mix(BLACK, hue, 0.12);
  const onAccent = contrast(onDark, fill) >= contrast(WHITE, fill) ? onDark : WHITE;
  fill = until(fill, onAccent === WHITE ? BLACK : WHITE, [onAccent], 4.5);
  const fillHover = mix(fill, onAccent === WHITE ? BLACK : WHITE, 0.12);
  const accentInk = until(fill, away, panes, 4.6);
  const softAlpha = light ? 0.12 : 0.2;
  const accentSoftOn = onGlass.map((p) => mix(p, fill, softAlpha));
  const accentSoftInk = until(accentInk, away, accentSoftOn, 4.6);
  // Chart marks need 3:1 against what they sit on; the accent leads a one-series chart.
  const chart1 = until(fill, away, onGlass, 3);
  const ramp = [0.62, 0.44, 0.26, 0.1, 0].map((t) => until(mix(chart1, light ? WHITE : BLACK, t), away, onGlass, 2));

  // The sidebar: glass like the rest, or at bold the brand's main colour.
  const primaryIn = parseColour(brand.primary) ?? parseColour(theme?.primary);
  const sideSolid = brand.strength === 'bold' ? (primaryIn && chroma(primaryIn) > 24 && luminance(primaryIn) < 0.6 ? primaryIn : mix(fill, BLACK, light ? 0.5 : 0.7)) : null;
  let side = sideSolid;
  let onSide = ink, onSide2 = ink2, sideActive = `rgba(${rgbList(fill)}, ${softAlpha})`, sideActiveInk = accentSoftInk, sideLine = `rgba(${rgbList(light ? ink : WHITE)}, .08)`;
  if (side) {
    onSide = contrast(onDark, side) >= contrast(WHITE, side) ? onDark : WHITE;
    side = until(side, onSide === WHITE ? BLACK : WHITE, [onSide], 7);
    onSide2 = until(mix(onSide, side, 0.3), onSide, [side], 4.6);
    sideActive = hex(mix(side, onSide, 0.14));
    sideActiveInk = onSide;
    sideLine = hex(mix(side, onSide, 0.12));
  }

  const keep = (lightOne: RGB, darkOne: RGB) => until(light ? lightOne : darkOne, away, panes, 4.6);
  const ok = keep([21, 122, 58], [74, 222, 128]);
  const warn = keep([176, 80, 8], [251, 191, 36]);
  const danger = keep([196, 30, 30], [248, 113, 113]);
  const info = keep([29, 78, 216], [147, 197, 253]);
  const soft = (c: RGB) => `rgba(${rgbList(c)}, ${light ? 0.12 : 0.18})`;

  const glass = (a: number) => (a >= 1 ? hex(glassBase) : `rgba(${rgbList(glassBase)}, ${a})`);
  const line = light ? rgbList(ink) : '255, 255, 255';
  const meshCss = backdropCss(mesh, ground, backdropAlpha, brand.backdrop);
  return {
    mode,
    vars: {
      '--ground': hex(ground), '--backdrop': meshCss,
      '--glass': glass(glassAlpha), '--glass-strong': glass(strongAlpha), '--glass-soft': light ? `rgba(255, 255, 255, ${brand.glass === 'solid' ? 0.9 : 0.55})` : `rgba(255, 255, 255, ${brand.glass === 'solid' ? 0.05 : 0.06})`,
      '--glass-edge': light ? 'rgba(255, 255, 255, .75)' : 'rgba(255, 255, 255, .09)',
      '--glass-blur': brand.glass === 'solid' ? 'none' : brand.glass === 'clear' ? 'blur(14px) saturate(140%)' : 'blur(22px) saturate(170%)',
      '--panel': hex(panel), '--panel-solid': hex(mix(ground, glassBase, 0.92)),
      '--ink': hex(ink), '--ink-2': hex(ink2), '--ink-3': hex(ink3),
      '--line': `rgba(${line}, ${light ? 0.09 : 0.09})`, '--line-strong': `rgba(${line}, ${light ? 0.16 : 0.17})`,
      '--hover': `rgba(${line}, ${light ? 0.045 : 0.06})`,
      '--shadow': light ? `0 1px 1px rgba(${rgbList(ink)}, .04), 0 10px 30px -8px rgba(${rgbList(ink)}, .12)` : '0 1px 1px rgba(0, 0, 0, .3), 0 14px 36px -10px rgba(0, 0, 0, .6)',
      '--shadow-strong': light ? `0 2px 4px rgba(${rgbList(ink)}, .05), 0 24px 60px -12px rgba(${rgbList(ink)}, .22)` : '0 2px 4px rgba(0, 0, 0, .4), 0 28px 70px -14px rgba(0, 0, 0, .75)',
      '--accent': hex(fill), '--accent-hover': hex(fillHover), '--on-accent': hex(onAccent), '--accent-rgb': rgbList(fill),
      '--accent-ink': hex(accentInk), '--accent-soft': `rgba(${rgbList(fill)}, ${softAlpha})`, '--accent-soft-ink': hex(accentSoftInk),
      '--side': side ? hex(side) : glass(glassAlpha), '--on-side': hex(onSide), '--on-side-2': hex(onSide2), '--side-active': sideActive, '--side-active-ink': hex(sideActiveInk), '--side-line': sideLine,
      '--ok': hex(ok), '--ok-soft': soft(ok), '--warn': hex(warn), '--warn-soft': soft(warn),
      '--danger': hex(danger), '--danger-soft': soft(danger), '--info': hex(info), '--info-soft': soft(info),
      '--chart-1': hex(chart1), ...Object.fromEntries(ramp.map((c, i) => [`--ramp-${i + 1}`, hex(c)])),
      ...Object.fromEntries(SERIES[mode].map((c, i) => [`--series-${i + 1}`, c])),
      '--status-good': STATUS.good, '--status-warning': STATUS.warning, '--status-serious': STATUS.serious, '--status-critical': STATUS.critical,
      '--grid': light ? `rgba(${rgbList(ink)}, .08)` : 'rgba(255, 255, 255, .08)',
      'color-scheme': mode,
    },
  };
}

/** The colour behind the glass, as CSS: soft pools of the brand's colours on the ground. */
function backdropCss(mesh: RGB[], ground: RGB, alpha: number, shape: BrandSettings['backdrop']): string {
  const c = (i: number, a: number) => `rgba(${rgbList(mesh[i % mesh.length])}, ${Math.round(a * 1000) / 1000})`;
  const layers = shape === 'aurora'
    ? [
      `radial-gradient(110vw 42vw at 50% -12%, ${c(0, alpha)} 0%, transparent 70%)`,
      `radial-gradient(70vw 34vw at 4% 18%, ${c(1, alpha * 0.85)} 0%, transparent 70%)`,
      `radial-gradient(70vw 34vw at 98% 26%, ${c(2, alpha * 0.8)} 0%, transparent 70%)`,
      `radial-gradient(80vw 40vw at 50% 112%, ${c(3, alpha * 0.45)} 0%, transparent 70%)`,
    ]
    : shape === 'plain'
      ? [`radial-gradient(80vw 56vw at 100% 0%, ${c(0, alpha)} 0%, transparent 70%)`, `radial-gradient(60vw 50vw at 0% 100%, ${c(1, alpha * 0.7)} 0%, transparent 70%)`]
      : [
        `radial-gradient(62vw 62vw at -6% -8%, ${c(0, alpha)} 0%, transparent 62%)`,
        `radial-gradient(54vw 54vw at 104% 6%, ${c(1, alpha * 0.92)} 0%, transparent 62%)`,
        `radial-gradient(66vw 58vw at 86% 108%, ${c(2, alpha * 0.88)} 0%, transparent 64%)`,
        `radial-gradient(48vw 48vw at 8% 96%, ${c(3, alpha * 0.6)} 0%, transparent 62%)`,
      ];
  return `${layers.join(', ')}, ${hex(ground)}`;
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
