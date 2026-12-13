// The scout's manners and its fence, as in the voice agent's scout
// (voice-agent/src/scout/scan.ts and src/ingest/ingest.ts): an honest user
// agent, robots.txt respected, one request a second, size caps, and every
// address (redirects included) checked to be a public one, so the scout can
// never be pointed at our own network.

import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export const UA = 'nabl-demo-scout/1.0 (+https://nabl.agency; reads a few public pages once, for a demo the owner asked for)';

function privateAddress(ip: string): boolean {
  if (ip === '::1' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true;
  const m = /^(\d+)\.(\d+)\./.exec(ip.replace(/^::ffff:/, ''));
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

/**
 * Where outbound traffic goes through a proxy (this container, some offices),
 * the proxy resolves names and the machine may not: then the name is checked
 * for the obvious private forms only, and the proxy's own rules do the rest.
 */
const viaProxy = () => Boolean(process.env.HTTPS_PROXY && process.env.NODE_USE_ENV_PROXY === '1');

export async function assertPublicUrl(raw: string, allowPrivate = false): Promise<URL> {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new Error('That is not a web address.');
  }
  if (allowPrivate) return u;
  if (!['http:', 'https:'].includes(u.protocol) || (u.port && !['80', '443'].includes(u.port))) throw new Error('Only ordinary http(s) websites.');
  if (/^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i.test(u.hostname)) throw new Error('Not a public website.');
  if (isIP(u.hostname)) {
    if (privateAddress(u.hostname)) throw new Error('Not a public website.');
    return u;
  }
  try {
    const addrs = await lookup(u.hostname, { all: true });
    if (addrs.some((a) => privateAddress(a.address))) throw new Error('Not a public website.');
  } catch (err) {
    if ((err as Error).message === 'Not a public website.') throw err;
    if (!viaProxy()) throw err;
  }
  return u;
}

export interface Fetched {
  url: string;
  status: number;
  type: string;
  body: Buffer;
}

/** A GET that checks every redirect hop is a public address, with a size cap. */
export async function fetchChecked(raw: string, accept: string, cap: number, allowPrivate?: boolean): Promise<Fetched | null> {
  let url = raw;
  for (let hop = 0; hop < 5; hop++) {
    const u = await assertPublicUrl(url, allowPrivate).catch(() => null);
    if (!u) return null;
    let res: Response;
    try {
      res = await fetch(u, { headers: { 'user-agent': UA, accept, 'accept-language': 'en-GB,en;q=0.8' }, redirect: 'manual', signal: AbortSignal.timeout(15000) });
    } catch {
      return null;
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = new URL(res.headers.get('location')!, u).href;
      continue;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    if (res.body) {
      for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) {
        size += c.length;
        if (size > cap) break;
        chunks.push(Buffer.from(c));
      }
    }
    return { url: u.href, status: res.status, type: res.headers.get('content-type') ?? '', body: Buffer.concat(chunks) };
  }
  return null;
}

export async function robots(origin: URL, allowPrivate?: boolean): Promise<{ disallow: string[]; sitemaps: string[] }> {
  const r = await fetchChecked(new URL('/robots.txt', origin).href, 'text/plain', 200_000, allowPrivate);
  const out = { disallow: [] as string[], sitemaps: [] as string[] };
  if (!r || r.status >= 400) return out;
  let applies = false;
  for (const line of r.body.toString('utf8').split('\n')) {
    const i = line.indexOf(':');
    if (i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase();
    const v = line.slice(i + 1).replace(/#.*/, '').trim();
    if (k === 'user-agent') applies = v === '*' || /nabl/i.test(v);
    else if (k === 'disallow' && applies && v) out.disallow.push(v);
    else if (k === 'sitemap' && v) out.sitemaps.push(v);
  }
  return out;
}

/** Logos and images as data: URLs, so they render inside an artifact. */
export async function imageAsDataUrl(src: string, allowPrivate = false): Promise<string | null> {
  if (src.startsWith('data:image/')) return /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(src) && src.length < 400_000 ? src : null;
  const r = await fetchChecked(src, 'image/*', 300_000, allowPrivate).catch(() => null);
  if (!r || r.status >= 400) return null;
  const type = r.type.split(';')[0].trim();
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(type) || r.body.length > 280_000) return null;
  if (type === 'image/svg+xml' && /<script|on\w+\s*=|javascript:/i.test(r.body.toString('utf8'))) return null;
  return `data:${type};base64,${r.body.toString('base64')}`;
}
