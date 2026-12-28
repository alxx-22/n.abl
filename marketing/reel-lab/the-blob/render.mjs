/* node render.mjs --foot <dir> --out <dir> [--stills 0,1.2] [--jobs 4] [--scale 2] [--film the-doorbell]
   Frame by frame: every picture is an explicit seek, so pages can share the work. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), require = createRequire(import.meta.url)
const { chromium } = require('playwright'), a = process.argv, opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1] }
const FOOT = path.resolve(opt('foot', '.')), OUT = path.resolve(opt('out')), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }
fs.mkdirSync(OUT, { recursive: true })
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), base = u.startsWith('/foot/') ? FOOT : ROOT, p = path.join(base, u.startsWith('/foot/') ? u.slice(5) : u)
  if (!p.startsWith(base) || !fs.existsSync(p)) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r)
})
await new Promise(r => srv.listen(0, '127.0.0.1', r))
const b = await chromium.launch({ ...(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), args: ['--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
async function open() {
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 })
  p.on('pageerror', e => { console.error('page:', e.message); process.exit(1) }); p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.error('console:', m.text()))
  await p.goto(`http://127.0.0.1:${srv.address().port}/marketing/reel-lab/${opt('film', 'the-blob')}/${opt('page', 'index.html')}?foot=/foot/&s=${opt('scale', 1)}`)
  await p.waitForFunction(() => window.READY || window.ERROR, null, { timeout: 40000 }); const e = await p.evaluate(() => window.ERROR); if (e) throw new Error(e)
  return p
}
const shot = async (p, t, f) => { const d = await p.evaluate(async t => { await window.seek(t); return window.grab(.95) }, t); fs.writeFileSync(f, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64')) }
const st = opt('stills')
if (st) { const L = st.split(',').map(Number), n = Math.min(4, L.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { const p = await open(); while (i < L.length) { const t = L[i++], s = Date.now(); await shot(p, t, path.join(OUT, `s_${t.toFixed(2).padStart(5, '0')}.jpg`)); console.log(t, Date.now() - s, 'ms') } })) }
else {
  const p0 = await open(), [len, fps] = await p0.evaluate(() => [window.LENGTH, window.FPS]); await p0.close(); const N = Math.round(len * fps), from = +opt('from', 0) * fps | 0, to = Math.min(N, Math.round(+opt('to', len) * fps)); let i = from
  await Promise.all(Array.from({ length: +opt('jobs', 4) }, async () => { const p = await open(); while (i < to) { const k = i++; await shot(p, k / fps, path.join(OUT, String(k).padStart(5, '0') + '.jpg')); if (k % 60 === 0) console.log(k, '/', N) } }))
}
await b.close(); srv.close()
