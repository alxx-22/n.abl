import { VERT, DISH, WORLD, POST } from './shaders.js'
import { LINES, CUTS, LABELS, TODAY, LENGTH, FPS } from './script.js'

const W = 1080, H = 1920, Q = new URLSearchParams(location.search)
const FOOT = Q.get('foot') || '/marketing/reel-lab/day-one/footage/'
const C = { ink: '#0E0C0A', cream: '#FBF6EC', amber: '#E9AC57', over: '#A8620F', ember: '#FF5A36', ice: '#5CB8FF' }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, p) => a + (b - a) * p
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const out = p => 1 - Math.pow(1 - clamp(p), 3), io = p => { p = clamp(p); return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2 }

/* ---------------------------------------------------------------- pictures */
const cache = new Map()
async function img(url) {
  if (cache.has(url)) return cache.get(url)
  const p = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.blob() }).then(b => createImageBitmap(b, { premultiplyAlpha: url.endsWith('.webp') ? 'premultiply' : 'none', colorSpaceConversion: 'none' }))
  cache.set(url, p)
  if (cache.size > 90) { const k = cache.keys().next().value; const o = await cache.get(k); cache.delete(k); o.close?.() }
  return p
}
const NF = { h2_stare: 60, h2_march: 102, g1_wild: 150, g1_cart: 240, pov: 180, hall: 210, office: 120, eyes: 120, lilyA: 210, blossomA: 211 }
const frame = (clip, i) => img(`${FOOT}${clip}/${String(clamp(Math.round(i), 0, (NF[clip] || 42) - 1) + 1).padStart(4, '0')}.${clip.endsWith('A') ? 'webp' : 'jpg'}`)

const cv = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const pic = cv(), P = pic.getContext('2d', { alpha: false }), layer = cv(), Ly = layer.getContext('2d')
const hud = document.getElementById('hud').getContext('2d')

/* ---------------------------------------------------------------- GL */
const gl = document.getElementById('gl').getContext('webgl2', { preserveDrawingBuffer: true, antialias: false })
function prog(fs) {
  const p = gl.createProgram()
  for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o)
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o)
  }
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type] }
  return { p, u }
}
const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
function tex(src) {
  const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  return x
}
function draw(pr, u, target) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target || null); gl.viewport(0, 0, W, H); gl.useProgram(pr.p); let unit = 0
  for (const [k, v] of Object.entries({ res: [W, H], ...u })) {
    const s = pr.u[k]; if (!s) continue
    if (s[1] === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(s[0], unit++) }
    else if (Array.isArray(v)) gl.uniform2f(s[0], ...v); else gl.uniform1f(s[0], v)
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

/* ---------------------------------------------------------------- type */
const font = (px, wt = 400, fam = 'Manjari') => `${wt === 'i' ? 'italic 400' : wt} ${px}px ${fam}`
function text(g, s, x, y, f, col, o = {}) {
  g.save(); g.font = f; g.fillStyle = col; g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic'; g.globalAlpha = o.a ?? 1
  if (o.track) g.letterSpacing = o.track + 'px'
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.blur || 24 }
  g.fillText(s, x, y); const w = g.measureText(s).width; g.restore(); return w
}
function captions(t) {
  for (const [i, L] of LINES.entries()) {
    if (L.cap === null) continue
    const len = L.len || L.src[1] - L.src[0], end = L.hold || Math.min(L.at + len + 1.1, (LINES.slice(i + 1).find(x => x.cap !== null)?.at ?? 99) - .04)
    if (t < L.at || t > end) continue
    const words = L.say.split(' '), px = L.px || (L.big ? 104 : 82), wt = L.big ? 700 : 400, lab = t < 11.86
    hud.font = font(px, wt); const sp = px * .26, rows = [[]]; let w = 0
    for (const wd of words) { const m = hud.measureText(wd).width; if (w + m > 830) { rows.push([]); w = 0 } rows.at(-1).push([wd, m]); w += m + sp }
    let k = 0; const fade = 1 - ss(end - .1, end, t)
    // Instagram draws its own text over the bottom quarter: the last row never goes below 1420
    const y0 = Math.min(L.y || 1400, 1420 - (rows.length - 1) * px * 1.08)
    if (lab) { const g = hud.createRadialGradient(0, 0, 0, 0, 0, 1); for (let q = 0; q <= 8; q++) g.addColorStop(q / 8, `rgba(6,9,9,${.52 * (1 - ss(0, 1, q / 8))})`); hud.save(); hud.globalAlpha = fade * ss(L.at, L.at + .2, t); hud.translate(W / 2, y0 - 26); hud.scale(640, 300); hud.fillStyle = g; hud.fillRect(-1, -1, 2, 2); hud.restore() }
    rows.forEach((r, ri) => {
      const tot = r.reduce((a, [, m]) => a + m + sp, -sp); let x = W / 2 - tot / 2
      for (const [wd, m] of r) {
        const on = L.at + (lab ? 0 : len * .5 * (k++ / words.length)), p = out((t - on) / .16)
        if (p > 0) text(hud, wd, x + m / 2, y0 + ri * px * 1.08 + (1 - p) * 18, font(px, wt), C.cream, { a: p * fade, glow: 'rgba(0,0,0,.72)', blur: 26 })
        x += m + sp
      }
    })
  }
}

/* ---------------------------------------------------------------- one: the dish, 0 to 11.9 */
let GROW, WIDTH, FBO, FT, pDish, pWorld, pPost, PT
const G_IN = .385
function dish(t) {
  // it is already moving when you arrive, in lunges
  const lunge = [.12, .52, .98, 1.5, 2.05].reduce((a, x) => a + (t > x ? out((t - x) / .34) : 0), 0) / 5
  let g = lerp(.128, .188, lunge) + lerp(0, .09, ss(2.5, 5.2, t)) + lerp(0, .115, ss(5.2, 9.0, t))
  g += (1.02 - .39) * Math.pow(clamp((t - 9.0) / 2.75), 1.7)                    // over the glass and out
  const fear = ss(8.8, 10.6, t)
  draw(pDish, { t, growT: GROW, widthT: WIDTH, grow: g, thick: lerp(.95, 1.08, ss(0, 9, t)), zoom: lerp(1.52, 1.0, io(t / 9.3)) + 2.7 * Math.pow(1 - clamp(t / 2.5), 2.6) + .10 * ss(9.6, 11.9, t), pan: [0, lerp(-.012, -.036, ss(0, 9, t))], pulse: Math.max(ss(5, 9.5, t), .85 * ss(1.05, 1.25, t) * (1 - ss(2.1, 2.6, t))), fear }, FBO)
  const shake = .012 * ss(9.4, 11.8, t)
  const g1 = t > 11.55 ? .55 * ss(11.55, 11.86, t) : (t > 9.98 && t < 10.08 ? .35 : 0)
  draw(pPost, { t, src: FT, flip: 1, g: g1, seed: 3, fade: lerp(1, .55, ss(10.2, 11.7, t)), vig: .55, shake, crt: 0 })
  // the counter
  const day = t < 2.62 ? 1 : t < 4.4 ? Math.round(lerp(1, 104, io((t - 2.62) / 1.0))) : t < 8.8 ? Math.round(lerp(104, 700, ss(6, 8.8, t))) : Math.round(lerp(700, TODAY, out((t - 8.8) / 1.15)))
  const a = 1 - ss(11.3, 11.6, t)
  const top = hud.createLinearGradient(0, 0, 0, 860); for (let q = 0; q <= 8; q++) top.addColorStop(q / 8, `rgba(6,9,9,${.74 * (1 - ss(0, 1, q / 8))})`); hud.globalAlpha = 1 - ss(.6, 2.4, t) * .6; hud.fillStyle = top; hud.fillRect(0, 0, W, 860); hud.globalAlpha = 1
  const s = day.toLocaleString('en-GB').padStart(3, '0')
  text(hud, 'DAY', W / 2, 226, font(42, 500, 'JB'), C.cream, { a: a * .85, track: 14 })
  text(hud, s, W / 2, 338, font(116, 300, 'JB'), C.cream, { a, track: -4, glow: 'rgba(0,0,0,.5)' })
  if (t > 9.95) text(hud, 'TODAY', W / 2, 398, font(34, 700, 'JB'), C.ember, { a: a * ss(9.95, 10.05, t), track: 14 })
}

/* ---------------------------------------------------------------- two: the footage, 11.86 to 25.3 */
async function footage(t) {
  let i = CUTS.findIndex((c, k) => t >= c[0] && t < (CUTS[k + 1]?.[0] ?? 99)); const c = CUTS[i], n = CUTS[i + 1][0]
  const [at, clip, f0, sp, z0, z1, fx, fy] = c, k = t - at, d = n - at
  const im = await frame(clip, f0 + k * FPS * sp), z = lerp(z0, z1, clip === 'h2_march' ? io(k / .95) : k / d)
  const bank = clip.startsWith('b_')
  P.filter = bank ? 'saturate(.34) contrast(1.10) brightness(' + ({ b_bas: 1.7, b_hou: 1.35, b_chart: 1.5, b_vault: .8, b_phone: 1.25 }[clip] || .82) + ')' : clip === 'hall' ? 'saturate(.7) contrast(1.08)' : clip === 'office' ? 'saturate(.42) contrast(1.12) brightness(.72)' : 'saturate(.62) contrast(1.12) brightness(.84)'
  const w = W * z, h = H * z; P.drawImage(im, -(w - W) * fx, -(h - H) * fy, w, h); P.filter = 'none'
  const s = P.createLinearGradient(0, 1080, 0, 1700); s.addColorStop(0, 'rgba(8,8,10,0)'); s.addColorStop(1, 'rgba(8,8,10,.62)'); P.fillStyle = s; P.fillRect(0, 1000, W, 920)
  gl.bindTexture(gl.TEXTURE_2D, PT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic)
  const kick = Math.exp(-k / .065), g = t < 12.32 ? .95 - .3 * k : bank ? .30 * kick : .85 * kick + .22 * Math.exp(-(n - t) / .05)
  draw(pPost, { t, src: PT, flip: 0, g, seed: i * 7.3, fade: 1, vig: .6, shake: bank ? .010 : clip === 'pov' ? 0 : .006, crt: 1 })
  if (t > 12.32 && t < 18.32) {
    text(hud, 'REAL FOOTAGE', 118, 292, font(30, 700, 'JB'), C.cream, { align: 'left', track: 5 }); hud.fillStyle = C.ember; if (Math.floor(t * 1.6) % 2 === 0) hud.fillRect(72, 270, 24, 24)
    const l = LABELS.find(l => t >= l[0] && t < l[1]); if (l) l[2].split('\n').forEach((s, i) => text(hud, s, 72, 342 + i * 44, font(36, 400), C.cream, { align: 'left', a: .9, glow: 'rgba(0,0,0,.7)' }))
  }
}

/* ---------------------------------------------------------------- three: 2027 is the new 2050 */
function world(t) {
  const u = ss(25.95, 26.7, t) * (1 - ss(31.0, 31.6, t))
  draw(pWorld, { t, growT: GROW, widthT: WIDTH, zoom: lerp(1.75, 1.0, out((t - 25.9) / 5.6)), pan: [0, 0], up: u * lerp(.72, .5, ss(27.6, 28.2, t)), hole: lerp(.55, .86, ss(27.6, 28.2, t)) }, FBO)
  draw(pPost, { t, src: FT, flip: 1, g: t > 29.36 && t < 29.5 ? .3 : 0, seed: 5, fade: 1, vig: .4, shake: 0, crt: 0 })
  if (t > 27.85) {
    const a = ss(27.85, 28.1, t) * (1 - ss(31.05, 31.45, t)), p = io((t - 29.0) / 1.25), yr = lerp(2027, 2050, p), base = Math.floor(yr), f = yr - base
    const cx = W / 2, y = 1010, px = 330, col = p >= 1 ? C.amber : C.cream, step = 330
    hud.save(); hud.beginPath(); hud.rect(0, y - 285, W, 370); hud.clip()
    text(hud, String(base), cx, y - f * step, font(px, 100), col, { a: a * (1 - f * .5), track: -8, glow: p >= 1 ? 'rgba(233,172,87,.55)' : null, blur: 50 })
    if (f > 0) text(hud, String(base + 1), cx, y + step - f * step, font(px, 100), col, { a: a * f, track: -8 })
    hud.restore()
    // for anyone on mute
    text(hud, '2027 is the new', cx, 690, font(72, 400), C.cream, { a: a * ss(29.7, 30.1, t) })
  }
}

/* ---------------------------------------------------------------- four: the patch */
// Real flowers, filmed on black over days. x, base, height, clip, flip, lean, depth (0 far, 1 near), follows the light, first and last frame
const PATCH = [
  [95, 1215, 400, 'blossomA', 1, 0, .1, 0, 10, 90], [985, 1200, 420, 'blossomA', 0, .10, .1, 1, 8, 150], [540, 1190, 440, 'lilyA', 1, .16, .15, 1, 1, 210],
  [330, 1270, 520, 'lilyA', 0, 0, .35, 0, 1, 110], [820, 1255, 560, 'lilyA', 0, .10, .4, 1, 1, 210], [30, 1330, 560, 'lilyA', 1, 0, .6, 0, 1, 110], [1060, 1330, 560, 'lilyA', 1, .04, .6, 1, 1, 210],
  [560, 1370, 470, 'blossomA', 1, 0, .75, 0, 10, 90], [250, 1425, 680, 'lilyA', 1, 0, .95, 0, 1, 120], [775, 1440, 800, 'lilyA', 1, .10, 1, 1, 1, 210],
]
const mk = cv(1500, 900), Mk = mk.getContext('2d')
const rnd = i => { const r = Math.sin(i * 91.7 + 3.1) * 43758.5; return r - Math.floor(r) }
function blades(t, lx, up, from, to, front) {
  P.lineCap = 'round'
  for (let i = from; i < to; i++) {
    const x = rnd(i) * 1240 - 80, h = (front ? 150 : 210) + 260 * rnd(i + 500), b = (front ? 1500 : 1330) + 60 * rnd(i + 900), lean = (rnd(i + 70) - .5) * 190 + 10 * Math.sin(t * .9 + i), n = Math.exp(-Math.pow((x - lx) / 330, 2)) * up
    P.strokeStyle = front ? `rgba(${10 + 60 * n},${9 + 42 * n},${6 + 14 * n},1)` : `rgba(${20 + 120 * n},${20 + 96 * n},${10 + 34 * n},.85)`; P.lineWidth = front ? 9 - 4 * rnd(i + 5) : 4
    P.beginPath(); P.moveTo(x, b); P.quadraticCurveTo(x + lean * .2, b - h * .6, x + lean, b - h); P.stroke()
  }
}
async function patch(t, zoomTo = 0) {
  P.globalCompositeOperation = 'source-over'; P.fillStyle = '#070504'; P.fillRect(0, 0, W, H)
  const mv = io((t - 34.75) / 1.7), lx = lerp(285, 800, mv), up = ss(31.4, 32.4, t)
  P.save(); P.translate(0, -120 * (1 - zoomTo))                                   // clear of Instagram's own text
  if (zoomTo) { const z = lerp(1, 1.35, zoomTo); P.translate(W / 2, 960); P.scale(z, z); P.translate(-lerp(W / 2, 800, zoomTo), -lerp(960, 1080, zoomTo)) }
  // the light: a shaft from above, and the pool it makes
  P.globalCompositeOperation = 'lighter'
  const sky = P.createRadialGradient(lx, 1020, 0, lx, 1020, 820); sky.addColorStop(0, `rgba(214,132,56,${.42 * up})`); sky.addColorStop(.5, `rgba(120,62,24,${.17 * up})`); sky.addColorStop(1, 'rgba(20,10,4,0)'); P.fillStyle = sky; P.fillRect(-500, -500, W + 1000, H + 1000)
  P.filter = 'blur(38px)'
  for (let i = 0; i < 4; i++) {
    const o = (i - 1.5) * 95 + 14 * Math.sin(t * .5 + i * 2), g = P.createLinearGradient(0, -80, 0, 1500), a = (.19 + .06 * Math.sin(i * 2.1 + t * .8)) * up
    g.addColorStop(0, `rgba(255,214,146,${a})`); g.addColorStop(.6, `rgba(255,190,110,${a * .55})`); g.addColorStop(1, 'rgba(255,170,90,0)')
    P.fillStyle = g; P.beginPath(); P.moveTo(lx + o * .35 - 16, -120); P.lineTo(lx + o * .35 + 16, -120); P.lineTo(lx + o * 1.9 + 78, 1560); P.lineTo(lx + o * 1.9 - 78, 1560); P.fill()
  }
  P.filter = 'none'; P.globalCompositeOperation = 'source-over'; blades(t, lx, up, 0, 90, false)
  for (const [x, by, h, clip, flip, lean, z, fol, f0, f1] of PATCH) {
    const late = .3 * rnd(x), live = fol ? ss(35.3 + late, 40.2, t) : 0, dead = fol ? 0 : ss(35.6 + late, 39.4, t)
    const start = lerp(f0, lerp(f0, f1, .30), ss(31.4, 34.8, t)), im = await frame(clip, fol ? lerp(start, f1, live) : lerp(start, f0, dead))
    const near = Math.exp(-Math.pow((x - lx) / 380, 2)), br = (fol ? lerp(.24 + .66 * near, .50 + .46 * near, live) : lerp(.24 + .66 * near, .36, dead)) * lerp(.55, 1, z) * up
    const w = Math.round(h * im.width / im.height)
    Mk.clearRect(0, 0, mk.width, mk.height)
    Mk.filter = `brightness(${br}) contrast(1.06) saturate(${lerp(.74, .26, dead)}) sepia(${lerp(.24, .72, dead)}) hue-rotate(${clip === 'lilyA' ? lerp(16, -4, dead) : 0}deg)${z < .3 ? ' blur(2.5px)' : ''}`
    Mk.drawImage(im, 0, 0, w, h); Mk.filter = 'none'
    // light falls from above: the foot of each plant sits in the dark
    Mk.globalCompositeOperation = 'source-atop'; const m = Mk.createLinearGradient(0, h * .45, 0, h); m.addColorStop(0, 'rgba(7,5,4,0)'); m.addColorStop(1, 'rgba(7,5,4,.95)'); Mk.fillStyle = m; Mk.fillRect(0, 0, w, h); Mk.globalCompositeOperation = 'source-over'
    // the bend: towards the light, or down
    const N = Math.round(h / 3.2), side = flip ? 1 : -1, sway = Math.sin(t * .9 + x) * 7
    for (let s = 0; s < N; s++) {
      const v = 1 - (s + .5) / N, off = (lean * ss(35.0, 38.4, t) * v * v + dead * side * .30 * v * v) * h + sway * v, y = by - h * (v * (1 - .16 * dead) - .22 * dead * v * v)
      const st = h * Math.max(.2, 1 - .16 * dead - .44 * dead * v) / N
      P.save(); P.translate(x + off, y); if (flip) P.scale(-1, 1); P.drawImage(mk, 0, s * h / N, w, h / N, -w / 2, -st / 2 - .35, w, st + .7); P.restore()
    }
  }
  blades(t, lx, up, 200, 300, true)
  const fl = P.createLinearGradient(0, 1300, 0, 1490); fl.addColorStop(0, 'rgba(7,5,4,0)'); fl.addColorStop(1, 'rgba(7,5,4,.96)'); P.fillStyle = fl; P.fillRect(-500, 1300, W + 1000, 1300)
  P.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 70; i++) { const a = rnd(i), b = (i * .618) % 1, px = lx - 420 + 840 * a + 30 * Math.sin(t * .6 + i), py = 1380 - ((b * 1300 + t * (14 + 22 * a)) % 1300); P.fillStyle = `rgba(255,220,160,${.5 * up * (.3 + .7 * a) * Math.exp(-Math.pow((px - lx) / 260, 2))})`; P.beginPath(); P.arc(px, py, 1.2 + 2.2 * b, 0, 7); P.fill() }
  P.restore(); P.globalCompositeOperation = 'source-over'
}
const LEAF = new Path2D('M8 8H42A34 34 0 0 1 76 42V76H42A34 34 0 0 1 8 42Z')
async function garden(t) {
  const z = io((t - 41.0) / 1.5)
  if (t < 42.9) await patch(t, z)
  if (t > 41.2) {
    // everything outside the leaf goes, and what is left becomes the mark
    const p = io((t - 41.2) / 1.35), s = lerp(34, 4.3, p), cx = W / 2 - 42 * s - 4 * s * p, cy = lerp(960, 800, p) - 42 * s
    Ly.globalCompositeOperation = 'source-over'; Ly.fillStyle = C.ink; Ly.fillRect(0, 0, W, H)
    Ly.save(); Ly.translate(cx, cy); Ly.scale(s, s)
    Ly.globalCompositeOperation = 'destination-out'; Ly.fill(LEAF)
    Ly.globalCompositeOperation = 'source-over'; Ly.globalAlpha = ss(42.0, 42.75, t); Ly.fillStyle = C.cream; Ly.fill(LEAF); Ly.globalAlpha = 1
    const d = out((t - 42.45) / .4); if (d > 0) { const o = (1 - d) * 26; Ly.globalAlpha = d; Ly.fillStyle = C.amber; Ly.fillRect(58 + o, 58 + o, 34, 34); if (o < 18) { Ly.fillStyle = C.over; Ly.fillRect(58 + o, 58 + o, 18 - o, 18 - o) } Ly.globalAlpha = 1 }
    Ly.restore(); if (t >= 42.9) { P.fillStyle = C.ink; P.fillRect(0, 0, W, H) } P.globalAlpha = ss(41.2, 41.75, t); P.drawImage(layer, 0, 0); P.globalAlpha = 1
  }
  gl.bindTexture(gl.TEXTURE_2D, PT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic)
  draw(pPost, { t, src: PT, flip: 0, g: 0, seed: 1, fade: 1, vig: .5 * (1 - ss(41.2, 42.4, t)), shake: 0, crt: 0 })
  if (t > 42.6) endline(t)
}
function endline(t) {
  const px = 92, f = font(px, 100), a = i => out((t - 42.7 - i * .09) / .5), y = 1180
  const row = (parts, y, i0) => { let w = 0; const m = parts.map(([s, ff]) => { hud.font = ff; const x = hud.measureText(s).width; w += x; return x }); let x = W / 2 - w / 2; parts.forEach(([s, ff, c, gl], i) => { const p = a(i0 + i); text(hud, s, x, y + (1 - p) * 26, ff, c, { align: 'left', a: p, glow: gl, blur: 34 }); x += m[i] }) }
  row([['AI', f, C.ice, 'rgba(92,184,255,.45)'], [' keeps', f, C.cream], [' changing.', f, C.cream]], y, 0)
  row([['So can ', f, C.cream], ['you', font(px * 1.12, 'i', 'ISerif'), C.amber, 'rgba(233,172,87,.5)'], ['.', f, C.cream]], y + 112, 4)
  text(hud, 'n.abl', W / 2, 1470, font(72, 400), C.cream, { a: .92 * ss(43.7, 44.2, t) })
}

/* ---------------------------------------------------------------- */
window.LENGTH = LENGTH; window.FPS = FPS
window.seek = async t => {
  hud.clearRect(0, 0, W, H)
  if (t < 11.86) dish(t)
  else if (t < 25.3) await footage(t)
  else if (t < 25.95) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(.012, .011, .010, 1); gl.clear(gl.COLOR_BUFFER_BIT) }
  else if (t < 31.4) world(t)
  else await garden(t)
  captions(t); gl.finish(); return true
}
try {
  const im = async u => tex(await img(u))
  GROW = await im(FOOT + 'maps/grow.png'); WIDTH = await im(FOOT + 'maps/width.png')
  FT = tex(); PT = tex(); FBO = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, FBO); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, FT, 0)
  pDish = prog(DISH); pWorld = prog(WORLD); pPost = prog(POST)
  await Promise.all([font(80, 100), font(80, 400), font(80, 700), font(80, 'i', 'ISerif'), font(80, 300, 'JB'), font(80, 700, 'JB')].map(f => document.fonts.load(f)))
  window.READY = true
} catch (e) { window.ERROR = String(e.stack || e) }
