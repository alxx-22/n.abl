// Demo keys, in the voice agent's format (voice-agent/src/demo/access.ts):
// 12 characters from the portal's 31 unambiguous glyphs, 59.5 bits, shown as
// DEMO-K7QX-M3RD-9WTF. The key itself is never stored.
//
// While demos are served as artifacts there is no server to check a key, so
// the key is the address: a workspace is saved as w/<id>.json, where id is
// derived from the key by SHA-256. Without the key the file cannot be found.
// When the demo moves to a server (BUILD-PLAN.md §6) the same id becomes the
// row the server looks up, and the check moves server-side.
//
// Web Crypto only, so this runs unchanged in Node 22 and the browser.

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no O 0 I 1 L
const LENGTH = 12;

export const KEY_ENTROPY_BITS = Math.log2(ALPHABET.length ** LENGTH);

function randomChars(n: number): string {
  // Rejection sampling, so every glyph is equally likely.
  const limit = Math.floor(256 / ALPHABET.length) * ALPHABET.length;
  let out = '';
  while (out.length < n) {
    for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) {
      if (b < limit && out.length < n) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

export function generateKey(): string {
  const r = randomChars(LENGTH);
  return `DEMO-${r.slice(0, 4)}-${r.slice(4, 8)}-${r.slice(8, 12)}`;
}

/** The twelve random characters from whatever was pasted: case, spaces, dashes and DEMO- are forgiven. */
export function normaliseKey(input: string): string | null {
  let s = String(input ?? '').toUpperCase().replace(/[\s-]/g, '');
  if (s.startsWith('DEMO')) s = s.slice(4);
  if (s.length !== LENGTH) return null;
  for (const c of s) if (!ALPHABET.includes(c)) return null;
  return s;
}

export const formatKey = (n: string) => `DEMO-${n.slice(0, 4)}-${n.slice(4, 8)}-${n.slice(8, 12)}`;
export const prefixOf = (n: string) => n.slice(0, 4);

/** The workspace's id: 24 hex characters (96 bits) of SHA-256 over the normalised key. */
export async function workspaceId(normalised: string): Promise<string> {
  const bytes = new TextEncoder().encode(`nabl-crm:${normalised}`);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const ID_PATTERN = /^[0-9a-f]{24}$/;
