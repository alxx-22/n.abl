/* --page <folder> draws another film's folder instead of this one's.
   node render.mjs --out <dir> --stills 0,1.2 [--scale .5]           a few pictures, to look at
   node render.mjs --out <dir> --film [--jobs 4] [--from s --to s]    the film, as short pieces of video (piece_0000.mp4). blend.py makes each frame out of several pictures, so nothing big is ever kept on disk */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..'), { chromium } = createRequire(import.meta.url)('playwright'), a = process.argv, opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1] }, OUT = path.resolve(opt('out')), PY = opt('python', 'python3'), TY = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json' }
fs.mkdirSync(OUT, { recursive: true })
const srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), p = path.join(ROOT, u.startsWith('/fonts/') ? '/public' + u : u); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TY[p.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r) }); await new Promise(r => srv.listen(0, '127.0.0.1', r))
const EXE = '/opt/pw-browsers/chromium', all = []
async function open() { // a browser each: they don't share a compositor, so four really do work side by side
  const b = await chromium.launch({ ...(fs.existsSync(EXE) ? { executablePath: EXE } : {}), args: ['--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--run-all-compositor-stages-before-draw', '--disable-new-content-rendering-timeout', '--disable-checker-imaging'] }); all.push(b); const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: +opt('scale', 1) })
  p.on('pageerror', e => { console.error('page:', e.stack || e.message); process.exit(1) }); await p.goto(`http://127.0.0.1:${srv.address().port}/marketing/reel-lab/${opt('page', path.basename(HERE))}/index.html`); await p.waitForFunction(() => window.READY, null, { timeout: 40000 }); const c = await p.context().newCDPSession(p)
  p.shot = async (t, bg = true) => { await p.evaluate(([t, g]) => { window.seek(t, g) }, [t, bg]); const { data } = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, optimizeForSpeed: true }); return Buffer.from(data, 'base64') }; return p
}
const st = opt('stills'), J = +opt('jobs', 4)
if (st) { const L = st.split(',').map(Number); let i = 0; await Promise.all(Array.from({ length: Math.min(J, L.length) }, async () => { const p = await open(); while (i < L.length) { const t = L[i++]; fs.writeFileSync(path.join(OUT, `s_${t.toFixed(3).padStart(6, '0')}.jpg`), await p.shot(t)) } })) }
else {
  const p0 = await open(), [len, fps] = await p0.evaluate(() => [window.LENGTH, window.FPS]), N = Math.round(len * fps), from = Math.round(+opt('from', 0) * fps), to = Math.min(N, Math.round(+opt('to', len) * fps)), sh = await p0.evaluate(([n, f]) => Array.from({ length: n }, (_, k) => window.shutter(k / f)), [N, fps]), CH = 60; await p0.close(); let next = Math.floor(from / CH), n = 0
  console.log('frames', to - from, 'pictures', sh.slice(from, to).reduce((a, b) => a + b, 0))
  await Promise.all(Array.from({ length: J }, async () => { const p = await open(); while (next * CH < to) { const c = next++, f = path.join(OUT, `piece_${String(c).padStart(4, '0')}.mp4`); if (fs.existsSync(f)) continue
    const x = spawn(PY, ['-I', path.join(HERE, 'blend.py'), f + '.part.mp4', String(fps)], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok, no) => x.on('close', c => c ? no(Error('blend.py ' + c)) : ok()))
    for (let k = Math.max(from, c * CH); k < Math.min(to, (c + 1) * CH); k++) { const h = Buffer.alloc(4); h.writeUInt32LE(sh[k]); x.stdin.write(h); for (let s = 0; s < sh[k]; s++) { const d = await p.shot((k + s / sh[k] / 2) / fps, s === 0), l = Buffer.alloc(4); l.writeUInt32LE(d.length); x.stdin.write(l); if (!x.stdin.write(d)) await new Promise(r => x.stdin.once('drain', r)) } if (++n % 240 === 0) console.log(n, '/', to - from) }
    x.stdin.end(); await done; fs.renameSync(f + '.part.mp4', f) } }))
}
await Promise.all(all.map(b => b.close())); srv.close()
