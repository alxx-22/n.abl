// Puts the business's look on the page: glass over its own colours (shared/
// theme.ts makes every ink readable), its heading font from Google Fonts or the
// nearest free match, light or dark as its website is (or as the settings or
// the viewer choose), and its density and corner style.

import { useEffect, useState } from 'react';
import { brandFont, googleFontsHref, hex, luminance, modeFor, palette, parseColour, type Mode } from '../../src/shared/theme.ts';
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

export interface Applied {
  mode: Mode;
  /** The sidebar's colour, for the logo plate. */
  side: string;
}

export function applyBrand(theme: Theme | null, brand: BrandSettings, viewer: Mode): Applied {
  const mode = modeFor(brand.theme, theme, viewer);
  const { vars } = palette(theme, brand, mode);
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) {
    if (k === 'color-scheme') root.style.colorScheme = v;
    else root.style.setProperty(k, v);
  }
  root.dataset.mode = mode;
  root.dataset.density = brand.density;
  root.dataset.radius = brand.radius;
  root.dataset.glass = brand.glass;
  const heading = brandFont(brand.font_heading ?? theme?.font_heading, brand.font_heading ? true : theme?.heading_google);
  const body = brandFont(theme?.font_body, theme?.body_google);
  root.style.setProperty('--font-heading', heading?.stack ?? 'var(--font-ui)');
  // Tables and forms read best in one clean sans: the brand's body font only when it is a sans the site loads from Google.
  root.style.setProperty('--font-body', body && theme?.body_google && /sans|system/.test(body.stack) ? body.stack : 'var(--font-ui)');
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
 * (its header), when the sidebar is a very different lightness. Null: it reads as it is.
 */
export function logoPlate(theme: Theme | null, side: string, mode: Mode): string | null {
  const drawnFor = parseColour(theme?.primary ?? theme?.background ?? '#ffffff');
  const now = parseColour(side) ?? (mode === 'dark' ? [24, 26, 33] as [number, number, number] : [250, 250, 252] as [number, number, number]);
  if (!drawnFor) return null;
  return Math.abs(luminance(drawnFor) - luminance(now)) > 0.35 ? hex(drawnFor) : null;
}

/** Initials for a business with no logo. */
export function monogram(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? 'N').slice(0, 2)).toUpperCase();
}

/** A steady colour for a company or person without a logo, from its name. */
export function tint(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${h} 46% 46%)`;
}
