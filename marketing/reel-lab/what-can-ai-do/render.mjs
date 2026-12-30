/* node render.mjs --out <dir> [--stills 0,1.2] [--jobs 4] [--from s --to s] [--scale 2] [--step 1]
   Frame by frame, 60 a second. Where something big is moving, a frame is several pictures (00123_2.jpg); blur.py turns those into motion blur. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..'), { chromium } = createRequire(import.meta.url)('playwright'), a = process.argv, opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1] }, OUT = path.resolve(opt('out')), TY = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', jpg: 'image/jpeg' }
fs.mkdirSync(OUT, { recursive: true })
const srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), p = path.join(ROOT, u.startsWith('/fonts/') ? '/public' + u : u); // the site serves public/ from its root
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TY[p.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r) }); await new Promise(r => srv.listen(0, '127.0.0.1', r))
const EXE = '/opt/pw-browsers/chromium', all = []
async function open() { // a browser each: they don't share a compositor, so four really do work side by side
  const b = await chromium.launch({ ...(fs.existsSync(EXE) ? { executablePath: EXE } : {}), args: ['--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--run-all-compositor-stages-before-draw', '--disable-new-content-rendering-timeout', '--disable-checker-imaging'] }); all.push(b); const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: +opt('scale', 1) })
  p.on('pageerror', e => { console.error('page:', e.stack || e.message); process.exit(1) }); await p.goto(`http://127.0.0.1:${srv.address().port}/marketing/reel-lab/${path.basename(HERE)}/index.html`); await p.waitForFunction(() => window.READY, null, { timeout: 40000 }); const c = await p.context().newCDPSession(p)
  p.shot = async (t, f) => { await p.evaluate(t => { window.seek(t) }, t); const { data } = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true }); fs.writeFileSync(f, Buffer.from(data, 'base64')) }; return p
}
const st = opt('stills'), J = +opt('jobs', 4)
if (st) { const L = st.split(',').map(Number); let i = 0; await Promise.all(Array.from({ length: Math.min(J, L.length) }, async () => { const p = await open(); while (i < L.length) { const t = L[i++]; await p.shot(t, path.join(OUT, `s_${t.toFixed(3).padStart(6, "0")}.jpg`)) } })) }
else {
  const p0 = await open(), [len, fps] = await p0.evaluate(() => [window.LENGTH, window.FPS]), N = Math.round(len * fps), to = Math.min(N, Math.round(+opt('to', len) * fps)), sh = await p0.evaluate(([n, f]) => Array.from({ length: n }, (_, k) => window.shutter(k / f)), [N, fps]); let i = Math.round(+opt('from', 0) * fps), n = 0
  console.log('frames', N, 'pictures', sh.reduce((a, b) => a + b, 0)); await p0.close()
  await Promise.all(Array.from({ length: J }, async () => { const p = await open(); while (i < to) { const k = i++; for (let s = 0; s < sh[k]; s++) await p.shot((k + s / sh[k] / 2) / fps, path.join(OUT, String(k).padStart(5, "0") + (sh[k] > 1 ? "_" + String(s).padStart(2, "0") : "") + '.jpg')); if (++n % 240 === 0) console.log(n, '/', to) } }))
}
await Promise.all(all.map(b => b.close())); srv.close()
