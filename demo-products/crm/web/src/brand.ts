// Puts the business's look on the page: its colours (shared/theme.ts makes
// them readable), its heading font from Google Fonts or the nearest free
// match, and light or dark as the settings or the viewer choose.

import { useEffect, useState } from 'react';
import { brandFont, googleFontsHref, hex, luminance, palette, parseColour, type Mode } from '../../src/shared/theme.ts';
import type { BrandSettings, Theme } from '../../src/shared/types.ts';

function viewerMode(): Mode {
  const set = document.documentElement.getAttribute('data-theme');
  if (set === 'light' || set === 'dark') return set;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** The viewer's light or dark, followed live (claude.ai sets data-theme on the root). */
export function useViewerMode(): Mode {
  const [mode, setMode] = useState<Mode>(viewerMode);
  useEffect(() => {
    const update = () => setMode(viewerMode());
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', update);
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      mq.removeEventListener('change', update);
      mo.disconnect();
    };
  }, []);
  return mode;
}

export function applyBrand(theme: Theme | null, brand: BrandSettings, viewer: Mode): { mode: Mode; side: string } {
  const mode: Mode = brand.mode === 'auto' ? viewer : brand.mode;
  const { vars } = palette(theme, brand, mode);
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(vars)) {
    if (k === 'color-scheme') root.colorScheme = v;
    else root.setProperty(k, v);
  }
  const heading = brandFont(brand.font_heading ?? theme?.font_heading, brand.font_heading ? true : theme?.heading_google);
  const body = brandFont(theme?.font_body, theme?.body_google);
  root.setProperty('--font-heading', heading?.stack ?? 'var(--font-ui)');
  // The body keeps the base UI font unless the brand's body font is a sans it loads from Google: tables read best in one.
  root.setProperty('--font-body', body && theme?.body_google && /sans|system/.test(body.stack) ? body.stack : 'var(--font-ui)');
  const href = googleFontsHref([heading?.load, body?.load].filter((x): x is string => Boolean(x)));
  let link = document.getElementById('brand-fonts') as HTMLLinkElement | null;
  if (href) {
    if (!link) {
      link = document.createElement('link');
      link.id = 'brand-fonts';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (link.href !== href) link.href = href;
  } else link?.remove();
  return { mode, side: vars['--side'] };
}

/**
 * The colour a logo needs behind it: the ground it was drawn for on the website
 * (its header), when the sidebar is a different lightness. Null: it reads as it is.
 */
export function logoPlate(theme: Theme | null, side: string): string | null {
  const drawnFor = parseColour(theme?.primary ?? theme?.background ?? '#ffffff');
  const now = parseColour(side);
  if (!drawnFor || !now) return null;
  return Math.abs(luminance(drawnFor) - luminance(now)) > 0.35 ? hex(drawnFor) : null;
}

/** Initials for a business with no logo. */
export function monogram(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? 'N').slice(0, 2)).toUpperCase();
}
