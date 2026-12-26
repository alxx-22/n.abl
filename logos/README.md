# n.abl brand assets

**The logo changed on 26 December 2026: it is the leaf, then the wordmark.** These
exports have not been regenerated, so none of them carries the leaf. Use
`public/brand/leaf.svg`, or `public/favicon.svg` for an avatar. The rules are in
`business/02-brand/brand-guidelines.md`, section 2.0.

Regenerate with `node scripts/build-logos.mjs`. They are rendered from the drawn
masters, `public/brand/wordmark.svg` and `mark.svg`, not from a typeface.

| File | Use |
|---|---|
| `nabl-wordmark-cream.png` | Full wordmark, transparent — for dark backgrounds |
| `nabl-wordmark-espresso.png` | Full wordmark, transparent — for light backgrounds |
| `nabl-wordmark-on-espresso.png` | Wordmark on the brand ground, with the accent bloom |
| `nabl-wordmark-on-cream.png` | Wordmark on the light card tone |
| `nabl-mark-cream.png` | Retired short mark (n + dot). Do not use |
| `nabl-mark-espresso.png` | Retired short mark. Do not use |

Vector masters live in `public/`: `brand/leaf.svg`, `brand/wordmark.svg` and
`favicon.svg` (the leaf in its rounded tile). The social
card is `public/brand/og.png` at 1200x630.

## Colours

| Token | Hex | Use |
|---|---|---|
| Espresso | `#0E0C0A` | Page ground |
| Surface | `#1A1613` | Raised panels |
| Cream | `#F0E7D8` | Body text on dark |
| Cream bright | `#FBF6EC` | Headings on dark |
| Muted cream | `#9A8F80` | Secondary text on dark |
| Amber | `#E9AC57` | Accent, the square dot |
| Amber deep | `#B87718` | Accent on light grounds — plain amber fails contrast there |
| Ink | `#14110E` | Body text on light |

Typefaces: **Space Grotesk** (display) and **Inter Tight** (UI), with
**JetBrains Mono** for keys and figures. All self-hosted in `public/fonts/`;
loading them from Google would disclose every visitor's IP to a third party.

## The dot

The square full stop is the one piece of equity carried over from the previous
identity. It replaces the full stop on key headlines and sits inside the
wordmark. It is amber now, not lime — but it is still the mark.
