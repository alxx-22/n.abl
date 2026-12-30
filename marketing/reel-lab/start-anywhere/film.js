/* Start anywhere. Four windows hang in one dark room, in no order. The camera goes round them; then steps back and all four are working at once.
   Every word is in the room too: set on a window's own plane, or on a plane of its own, and seen through the same camera. Nothing is ever laid flat over the picture.
   Everything is a function of the time, so any frame can be drawn on its own. */
import { T, BT, FPS, LEN } from './clock.js'
import { clamp, lerp, seg, WHIP, GLIDE, EASE, POP, DROP, SOFT, OUTB, SETTLE, inn, bump, go, wave, ring, css, bez } from '../sales-process/kit.js'
import { load, widths, letter } from './letters.js'
import { ground } from '../sales-process/ground.js'
import { build } from './windows.js'
const $ = s => document.querySelector(s), R = Array.from, b = n => n * BT, CREAM = '#FBF6EC', rad = Math.PI / 180
const [W, U] = build($('#world'))
/* ------------------------------------------------ the room. at: where a plane is. a: turned to one side. b: tipped up or down */
const PLACE = { crm: { at: [-580, -1090, -150], a: 17, b: -5 }, week: { at: [600, -900, -330], a: -21, b: -4 }, chat: { at: [-590, 930, -60], a: 20, b: 6 }, quiet: { at: [590, 1130, -220], a: -15, b: 5 }, last: { at: [0, 0, 60], a: 0, b: 0 }, first: { at: [0, 0, 0], a: 17, b: -5 } }
const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), ap = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2])
const RX = d => { const c = Math.cos(d * rad), s = Math.sin(d * rad); return [[1, 0, 0], [0, c, -s], [0, s, c]] }, RY = d => { const c = Math.cos(d * rad), s = Math.sin(d * rad); return [[c, 0, s], [0, 1, 0], [-s, 0, c]] }, RZ = d => { const c = Math.cos(d * rad), s = Math.sin(d * rad); return [[c, -s, 0], [s, c, 0], [0, 0, 1]] }
for (const n in PLACE) { const p = PLACE[n]; p.M = mul(RY(p.a), RX(p.b)); p.pt = (x, y, z = 0) => { const v = ap(p.M, [x, y, z]); return [v[0] + p.at[0], v[1] + p.at[1], v[2] + p.at[2]] } }
for (const n in W) W[n].c.style.transform = `translate3d(${PLACE[n].at.map(v => v + 'px').join(',')}) rotateY(${PLACE[n].a}deg) rotateX(${PLACE[n].b}deg)`
/* ------------------------------------------------ the camera. Everything it does is in this list. p: the window it looks at, and the point on it. s: how close. rx ry rz: how far it stands off to the side, compared with facing that window square on */
const PP = 2400, CY = 905, K = [], S = n => n - b(.62), WD = b(1.02), cam = (a, d, e, o) => K.push({ a, d, e, ...o })
const aim = q => { const [n, x, y] = typeof q.p === 'function' ? q.p(q.t) : q.p, P = PLACE[n]; return { f: P.pt(x, y), rx: (q.rx || 0) - P.b, ry: (q.ry || 0) - P.a } }
let V0
function shots() {
  V0 = { p: ['first', -330, -110], s: 4.3, rx: 14, ry: -30, rz: -8 }
  // off the first letter, and back until you can read it; then through the o of "process", and there is a room behind it
  cam(.04, b(2.2), bez(.45, 0, .1, 1), { p: ['first', 10, 0], s: .885, rx: 0, ry: 0, rz: 0 }); cam(T.dive - b(.1), b(.7), bez(.6, 0, .45, 1), { p: ['first', ...OO], s: 1.5 }); cam(T.dive, b(1.35), bez(.7, 0, .14, 1), { p: ['crm', ...A0], s: .95, rz: 0 })
  // customers: read it, go in on one card while it writes, and travel across with it
  cam(T.crm + b(.15), b(1.5), SOFT, { p: ['crm', ...A0], s: .98, ry: 7, rx: 2 }); cam(T.note - b(.7), b(1.15), GLIDE, { p: ['crm', U.noteAt[0], U.noteAt[1] + 30], s: 2.35, rx: 20, ry: -20, rz: 5 }); cam(T.note + b(.3), b(1), SOFT, { ry: -13, rx: 15 }); cam(T.lift + b(.05), T.won - T.lift, SETTLE, { p: ['crm', U.wonAt[0] - 20, U.wonAt[1] + 30], s: 2.0, rx: 16, ry: 16, rz: -4 }); cam(T.won + b(.12), b(1.15), GLIDE, { p: ['crm', 0, 0], s: .94, rx: 4, ry: 6, rz: 0 })
  // messages: the question arrives; then along the line as the answer is written
  cam(S(T.chat), WD, WHIP, { p: ['chat', 90, 90], s: 1.42, rx: -6, ry: 24, rz: -4 }); cam(T.type - b(.55), b(1.0), GLIDE, { p: t => ['chat', lerp(U.caret(t)[0], 60, .35), U.caret(t)[1] - 75], s: 1.95, rx: 16, ry: -16, rz: 4 }); cam(T.typed - b(.1), b(1.1), GLIDE, { p: ['chat', 0, 0], s: 1.0, rx: 2, ry: -6, rz: 0 })
  // the week: low over it, and along with each thing as it lands
  cam(S(T.week), WD, WHIP, { p: ['week', U.drop[0][0] + 90, U.drop[0][1] - 120], s: 1.32, rx: 58, ry: 0, rz: -20 }); cam(T.one + b(.05), b(.95), SETTLE, { p: ['week', U.drop[1][0] - 90, U.drop[1][1]], rz: 8, rx: 52 }); cam(T.two + b(.05), b(.95), SETTLE, { p: ['week', U.drop[2][0], U.drop[2][1] + 20], rz: -3, rx: 40, s: 1.25 }); cam(T.three + b(.05), b(1.05), GLIDE, { p: ['week', 0, 10], s: .98, rx: 3, rz: 0, ry: -5 })
  // waiting to hear back: alongside the list as it turns over
  cam(S(T.quiet), WD, WHIP, { p: ['quiet', 0, -40], s: .96, rx: 4, ry: 26, rz: 0 }); cam(T.flip - b(.15), b(1.9), SOFT, { p: ['quiet', 0, 0], s: 1.03, rx: 10, ry: -24, rz: 2 }); cam(T.yes1 - b(.25), b(.95), GLIDE, { p: ['quiet', 0, -10], s: .96, rx: 2, ry: -5, rz: 0 })
  // and back, far enough to see them all
  cam(S(T.all), b(1.55), bez(.6, 0, .1, 1), { p: ['last', 0, 0], s: .47, ry: -9, rx: 5, rz: 0 }); cam(T.all + b(.6), b(4), SOFT, { ry: 8, rx: -3, s: .485 })
}
const HOPS = [[T.chat, -1], [T.week, 1], [T.quiet, -1]]
function camera(t) {
  let v = { ...aim(V0), z: Math.log(V0.s), rz: V0.rz }
  for (const q of K) { if (t <= q.a) continue; const k = q.e(clamp((t - q.a) / q.d)); if (q.p) q._p = q.p; const P = q.p ? aim({ ...q, t }) : null; if (P) v.f = v.f.map((x, i) => lerp(x, P.f[i], k)); const own = PLACE[(q.p ? (typeof q.p === 'function' ? q.p(t) : q.p) : last(q))[0]]; if (q.rx !== undefined) v.rx = lerp(v.rx, q.rx - own.b, k); if (q.ry !== undefined) v.ry = lerp(v.ry, q.ry - own.a, k); if (q.rz !== undefined) v.rz = lerp(v.rz, q.rz, k); if (q.s) v.z = lerp(v.z, Math.log(q.s), k) }
  for (const [a, d] of HOPS) { const k = bump(seg(t, S(a), S(a) + WD * .9)) ** 2; v.z -= k * .55; v.rz += d * k * 9 } // between windows: back, and round
  v.ry += Math.sin(t * .8) * .7; v.rx += Math.sin(t * .63 + 1) * .6; const r = ring(t, T.won, 7, 9) * 6 + ring(t, T.one, 7, 9) * 9 + ring(t, T.two, 7, 9) * 9 + ring(t, T.three, 7, 9) * 9; v.s = Math.exp(v.z); v.f = [v.f[0], v.f[1] - r, v.f[2]]; v.M = mul(RZ(v.rz), mul(RX(v.rx), RY(v.ry))); v.d = PP - PP / v.s; return v
}
const last = q => { for (let i = K.indexOf(q); i >= 0; i--) if (K[i].p && typeof K[i].p !== 'function') return K[i].p; return V0.p }
const seen = (c, w) => { const v = ap(c.M, [w[0] - c.f[0], w[1] - c.f[1], w[2] - c.f[2]]), z = PP - v[2] - c.d; return z < 60 ? null : [540 + v[0] * PP / z, CY + v[1] * PP / z, PP / z] } // a point in the room, on the screen; and how big things are there
/* ------------------------------------------------ the words */
const g2 = $('#type').getContext('2d'), hexc = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mixh = (a, c, k) => { const p = hexc(a), q = hexc(c); return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], clamp(k)))).join(',')})` }
const rise = (t, a, i, st, d) => clamp((t - a - i * st) / d), L = []
/* a line: on: whose plane it's on. x y: where. f(i, t): how each letter comes in. z: when it's gone */
const say = (s, on, x, y, size, a, z, f, o = {}) => L.push({ s, on, x, y, size, a, z, f, n: s.length, ...o })
let OO, A0 = [0, -46]
function script() {
  const wd = (s, sz) => widths(s, R(s, () => .2)).at(-1) * sz, w1 = widths('AI for your', R('AI for your', () => .2)), w2 = widths('sales process', R('sales process', () => .2)), Z1 = 206, Z2 = 163, x1 = -w1.at(-1) * Z1 / 2, x2 = -(w2.at(-1) + .26) * Z2 / 2
  OO = [x2 + (w2[8] + w2[9]) / 2 * Z2, 110 - .235 * Z2]; { const P = PLACE.crm, F = PLACE.first, o = ap(F.M, [...OO, 0]), c = P.pt(A0[0], A0[1], 2500); F.at = c.map((v, i) => v - o[i]) } // the first plane hangs in front of the customers, with the o exactly on the way in

  const come = (a, st, d, y) => (i, t) => { const k = rise(t, a, i, st, d), e = OUTB(k); return { o: clamp(k * 5), w: lerp(1, .17, SOFT(k)), dy: (1 - e) * y, dz: (1 - e) * 260, rx: (1 - e) * 1.4 } }
  say('AI for your', 'first', x1, -66, Z1, 0, 1e9, (i, t) => i < 2 ? { w: .2 + .62 * (1 - go(t, .05, b(1.7), SOFT)) } : come(T.for - .03 * 3, .03, .55, 120)(i, t), { ai: 1 })
  say('sales process', 'first', x2, 110, Z2, T.sales, 1e9, come(T.sales, .03, .55, 130), { stop: T.sales + .03 * 13 })
  // on the top edge of the window, as if it were printed there: each letter stands up off the glass
  const stand = (a, st) => (i, t) => { const k = rise(t, a, i, st, .5), e = OUTB(k); return { o: clamp(k * 5), w: lerp(.95, .2, SOFT(k)), rx: (1 - e) * -1.5, dy: (1 - e) * 70, dz: (1 - e) * 60 } }
  { const s = 'Updates your CRM', z = 960 / widths(s, R(s, () => .2)).at(-1); say(s, 'crm', -484, -478, z, T.crm - b(.45), S(T.chat) + b(.5), stand(T.crm - b(.45), .02)) }
  { const s = 'Follows up', z = 960 / widths(s, R(s, () => .2)).at(-1) * .86; say(s, 'quiet', -484, -482, z, T.quiet - b(.25), S(T.all) + b(.9), (i, t) => { const q = stand(T.quiet - b(.25), .034)(i, t), h = t - T.flip - i * b(1.3) / 10; return { ...q, rx: q.rx + (h > 0 && h < .5 ? Math.PI * 2 * SETTLE(h / .5) : 0), w: q.w + .5 * bump(clamp(h / .6)) } }) } // it turns over with the rows
  const pop = a => (i, t) => { const k = rise(t, a, i, .028, .5), e = OUTB(k); return { o: clamp(k * 5), w: lerp(1, .17, SOFT(clamp((t - a - i * .028) / .8))), dy: (1 - e) * 260, dz: (1 - e) * 700, rx: (1 - e) * 1.5 } }
  const s1 = 430; say('Start', 'last', -wd('Start', s1) / 2, -34, s1, T.start, 1e9, pop(T.start), { fold: 1 }); say('anywhere', 'last', -(wd('anywhere', s1) + .26 * s1) / 2, 352, s1, T.any, 1e9, pop(T.any), { stop: T.any + .3, fold: 1 })
}

const FOLD = T.logo - b(.9), HOME = { x: 540 + 25 * 5.2 - 17 * 5.2 + 34 * 2.6, y: 690 + 25 * 5.2 + 17 * 5.2 - 34 * 2.6, a: 34 * 5.2 }
const line = (l, t) => { const q = R({ length: l.n }, (_, i) => l.f(i, t)), ws = q.map(p => clamp(p.w ?? .2)); return { q, ws, X: widths(l.s, ws) } }
/* the amber full stop. It lies on the same plane as its line; at the very end it comes off it and becomes the logo's square */
function stopAt(l, t, c) { const { X } = line(l, t), P = PLACE[l.on], a = l.size * .19, h = clamp((t - l.stop) / .26), r = h < 1 ? 0 : ring(t, l.stop + .26, 5, 9), x = l.x + (X[l.n] + .055) * l.size, y = l.y - (1 - DROP(h)) * -0 - 520 * (1 - DROP(h)); if (t < l.stop) return null; const g = .14 * r; return { P, x: x - a * g / 2, y: y, w: a * (1 + g), h: a * (1 - g), mid: seen(c, P.pt(x + a / 2, y - a / 2)) } }
function square(c, x, y, a, glow = 1) { g2.save(); g2.shadowColor = `rgba(233,172,87,${(.55 * glow).toFixed(3)})`; g2.shadowBlur = a * 1.6; g2.fillStyle = '#E9AC57'; g2.fillRect(x - a / 2, y - a / 2, a, a); g2.restore() }
function words(t, c) {
  g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, 1080, 1920); if (t > T.logo + .02) return
  const lead = L.at(-1), end = t > FOLD - .1 ? stopAt(lead, t, c) : null, g = go(t, FOLD + b(.12), T.logo - FOLD - b(.14), SETTLE), fly = end && end.mid ? { x: lerp(end.mid[0], HOME.x, g), y: lerp(end.mid[1], HOME.y, g) - 120 * bump(g), a: lerp(end.w * end.mid[2], HOME.a, g) } : null
  for (const l of L) {
    if (t < l.a - .01 || t > l.z + .5 || (l.on === 'first' && t > T.dive + b(1.2))) continue; const { q, ws, X } = line(l, t), P = PLACE[l.on], to = (x, y, z) => seen(c, P.pt(x, y, z)), m0 = to(l.x, l.y, 0), m1 = to(l.x + X[l.n] * l.size, l.y, 0), out = SOFT(seg(t, l.z, l.z + .22)); let ice = null
    if (l.ai) { const p = to(l.x - 20, l.y - .5 * l.size, 0), e = to(l.x + X[2] * l.size + 10, l.y - .3 * l.size, 0); if (p && e) { ice = g2.createLinearGradient(p[0], p[1], e[0], e[1]); const m = .5 + .42 * Math.sin(t * 1.5 - .9);[[0, '#3AA8FF'], [clamp(m - .22, .01, .97), '#8FCBFF'], [clamp(m, .02, .98), '#FBF6EC'], [clamp(m + .22, .03, .99), '#8FCBFF'], [1, '#3AA8FF']].forEach(v => ice.addColorStop(...v)) } }
    for (let i = 0; i < l.n; i++) { const e = { ...q[i] }; if (l.s[i] === ' ') continue; const zi = l.fold ? inn(clamp((t - FOLD - (l.n - i) * .014) / .4)) : 0; e.o = (e.o ?? 1) * (1 - out); if (zi > .999) continue
      const tf = zi > 0 && fly ? (x, y, z) => { const p = to(x, y, z); return p && [lerp(p[0], fly.x, zi), lerp(p[1], fly.y, zi)] } : to; letter(g2, l.s[i], { ...e, x: l.x + X[i] * l.size, y: l.y, size: l.size, w: ws[i], adv: X[i + 1] - X[i], ink: ice && i < 2 ? ice : CREAM }, tf) }
    if (l.stop && !(l.fold && t > FOLD)) { const d = stopAt(l, t, c); if (d) { const p = [[0, 0], [1, 0], [1, -1], [0, -1]].map(([u, v]) => to(d.x + u * d.w, d.y + v * d.h, 0)); if (p.every(Boolean)) { g2.save(); g2.shadowColor = 'rgba(233,172,87,.6)'; g2.shadowBlur = 40 * d.mid[2]; g2.fillStyle = '#E9AC57'; g2.beginPath(); p.forEach((v, i) => i ? g2.lineTo(v[0], v[1]) : g2.moveTo(v[0], v[1])); g2.closePath(); g2.fill(); g2.restore() } } }
  }
  if (fly && t > FOLD) square(c, fly.x, fly.y, fly.a, (1 + bump(g)) * (1 - go(t, T.logo - .28, .28)))
}
/* ------------------------------------------------ the light on the silk: [x, up, size, strength] for three embers, two ambers, three ices */
const G = (rows, o = {}) => ({ g: 1, f: 0, a: 0, fw: 26, k: 1, silk: .82, zoom: 4.6, tau: .6, cy: .7, rows, ...o }), LIGHT = [
  [0, G([[.12, .04, .26, .5], [1.02, .2, .2, .4], [.5, -.05, .26, .4], [.1, .26, .14, .4], [.9, .08, .2, .5], [.95, .95, .36, 1], [.02, .9, .24, .9], [.6, .84, .12, .4]], { k: .9 })],
  [T.dive - b(.5), G([[.12, .06, .28, 1], [1.02, .24, .2, .9], [.5, -.05, .28, .7], [.1, .28, .16, .7], [.9, .1, .2, .7], [.95, .95, .34, 1], [.03, .92, .22, .8], [.6, .84, .12, .3]])],
  [T.crm + b(.4), G([[1.03, .06, .26, .8], [-.02, .24, .16, .6], [.5, -.06, .24, .6], [.02, .02, .3, 1], [1.03, .36, .14, .7], [.06, .97, .30, 1], [.96, .97, .24, .8], [1.03, .72, .1, .3]], { zoom: 3.8 })],
  [T.won + b(.5), G([[1.0, .04, .22, .5], [-.02, .2, .16, .4], [.5, -.06, .24, .5], [.05, .04, .34, 1], [1.0, .1, .30, 1], [.06, .97, .28, .9], [.96, .97, .24, .8], [1.03, .72, .1, .3]], { zoom: 3.8 })],
  [T.chat + b(.4), G([[.0, .04, .22, .7], [1.03, .1, .18, .5], [.5, -.08, .2, .5], [1.0, .02, .2, .6], [.0, .3, .1, .4], [.95, .96, .34, 1], [.02, .8, .22, .9], [1.03, .5, .16, .8]], { f: 1, fw: 40 })],
  [T.week + b(.4), G([[.98, .06, .26, .8], [.0, .06, .22, .7], [1.04, .4, .14, .6], [.5, -.02, .3, 1], [.02, .36, .14, .8], [.0, .97, .28, .9], [.95, 1.0, .24, .9], [1.02, .75, .1, .3]], { zoom: 5.6 })],
  [T.quiet + b(.4), G([[.0, .04, .30, 1], [1.02, .24, .20, .9], [.4, -.05, .24, .8], [1.02, .02, .2, .6], [-.02, .4, .12, .4], [.95, .98, .24, .8], [.1, 1.0, .2, .6], [.0, .75, .1, .3]])],
  [T.yes2, G([[.0, .04, .20, .5], [1.02, .2, .16, .4], [.4, -.05, .2, .5], [1.0, .06, .32, 1], [.0, .2, .26, 1], [.95, .98, .28, .9], [.1, 1.0, .24, .8], [.0, .75, .1, .3]])],
  [T.all + b(.9), G([[.0, .06, .26, .9], [1.02, .1, .26, .9], [.5, -.1, .2, .6], [.98, .34, .16, .6], [.02, .34, .14, .5], [.0, .95, .30, 1], [1.0, .95, .30, 1], [.5, 1.06, .2, .6]], { zoom: 5 })],
  [FOLD, G([[.0, .06, .26, .9], [1.02, .1, .26, .9], [.5, -.1, .2, .6], [.98, .34, .16, .6], [.02, .34, .14, .5], [.0, .95, .30, 1], [1.0, .95, .30, 1], [.5, 1.06, .2, .6]], { zoom: 5 })],
  [T.logo + b(1.4), G([[.15, .04, .32, 1], [1.02, .24, .24, 1], [.5, -.05, .3, .8], [.2, .26, .18, .8], [.9, .10, .22, .8], [.92, .96, .34, 1], [.05, .94, .24, .9], [.6, .84, .12, .3]])] ]
function lightAt(t) { let i = clamp(LIGHT.findLastIndex(q => t >= q[0]), 0, LIGHT.length - 1); const [ta, A] = LIGHT[i], [tb, B] = LIGHT[Math.min(i + 1, LIGHT.length - 1)], hold = i ? .5 : 0, k = tb > ta ? SOFT(clamp(((t - ta) / (tb - ta) - hold) / (1 - hold))) : 0, o = {}; for (const q in A) if (q !== 'rows') o[q] = lerp(A[q], B[q], k); o.rows = A.rows.map((r, j) => r.map((v, m) => lerp(v, B.rows[j][m], k))); return o }
const draw = ground($('#silk'), 720, 1280, 720 / 420), slide = t => { const c = camera(Math.min(t, T.logo - .3)); return 60 - c.f[1] * .16 + (c.ry + PLACE.crm.a) * 2.2 + c.f[2] * -.05 + (t > T.logo - .3 ? 90 * go(t, T.logo - .3, 1.6) : 0) }
function silk(t) {
  const l = lightAt(t), y = slide(t), v = clamp(Math.abs(slide(t + .02) - slide(t - .02)) / .04 / 900, 0, .35), hit = (t > T.crm - .1 && t < FOLD ? .07 * wave(t, T.crm + 2 * Math.max(0, Math.floor((t - T.crm + .05) / 2)), .05, .5) : 0) /* the light lifts on the first beat of each bar */ + .16 * wave(t, T.won, .05, .6) + .10 * U.bang(t) + .10 * wave(t, T.yes1, .05, .5) + .10 * wave(t, T.yes2, .05, .5); l.k *= .96 + hit; for (let i = 0; i < 8; i++) { l.rows[i][0] += .02 * Math.sin(t * .5 + i * 1.7); l.rows[i][1] += .014 * Math.cos(t * .43 + i * 2.3) }
  const cx = HOME.x / 1080, cy = 1 - HOME.y / 1920, cv = t < T.logo - .05 ? inn(seg(t, FOLD, T.logo - .06)) : 0; if (cv > 0) { l.rows.forEach(r => { r[0] = lerp(r[0], cx, cv); r[1] = lerp(r[1], cy, cv); r[2] *= lerp(1, .25, cv) }); l.k *= lerp(1, .55, cv) }
  if (t > T.logo - .05) { l.rows.forEach((r, i) => { const e = 1 - (1 - clamp((t - T.logo + .05 - i * .05) / 1.15)) ** 3; r[0] = lerp(cx, r[0], e); r[1] = lerp(cy, r[1], e); r[2] *= lerp(.25, 1, e) }); l.k *= lerp(.55, 1, go(t, T.logo - .05, 1.3)) }
  const mix = (p, q, k) => p.map((x, i) => lerp(x, q[i], k)); draw(l, t, y, v, [.5, .5, 0], t < T.logo - .3 ? mix(mix([60, 640, 1020, 1120, .55], [60, 500, 1020, 1300, .45], go(t, T.dive - .1, .5)), [330, 640, 750, 1220, 0], go(t, FOLD, T.logo - .3 - FOLD)) : [330, 640, 750, 1220, .7 * go(t, T.logo - .3, 1)]) // where the light is held down behind the words
}
/* ------------------------------------------------ one picture. bg: also redraw the silk (once a frame is enough) */
const SPAN = { crm: [T.dive, S(T.chat) + b(.75)], chat: [S(T.chat), S(T.week) + b(.75)], week: [S(T.week), S(T.quiet) + b(.75)], quiet: [S(T.quiet), 1e9] }, GLOW = { week: T.lit1, chat: T.lit2, crm: T.lit3, quiet: T.lit3 + b(.35) }
window.seek = (t, bg = true) => {
  if (bg) silk(t); const c = camera(t), live = t < T.logo - .02 && t > T.dive - b(.3)
  css($('#hold'), { display: live ? 'block' : 'none' })
  if (live) {
    css($('#world'), { transform: `translate(540px,${CY}px) perspective(${PP}px) translateZ(${c.d.toFixed(2)}px) rotateZ(${c.rz.toFixed(4)}deg) rotateX(${c.rx.toFixed(4)}deg) rotateY(${c.ry.toFixed(4)}deg) translate3d(${c.f.map(v => (-v).toFixed(3) + 'px').join(',')})` })
    const fold = seg(t, FOLD, T.logo - .06), ov = go(t, S(T.all) + b(.2), b(1))
    if (fold > 0) { const e = stopAt(L.at(-1), t, c), g = go(t, FOLD + b(.12), T.logo - FOLD - b(.14), SETTLE), q = inn(clamp((t - FOLD) / .5)), x = lerp(e.mid[0], HOME.x, g), y = lerp(e.mid[1], HOME.y, g); css($('#hold'), { transformOrigin: `${x.toFixed(1)}px ${y.toFixed(1)}px`, transform: `scale(${Math.max(.001, 1 - q).toFixed(4)})`, opacity: (1 - q ** 3).toFixed(3) }) } else css($('#hold'), { transform: 'none', opacity: '1' })
    for (const n in W) {
      const w = W[n], [a, z] = SPAN[n], on = (t > a - .03 && t < z) || ov > 0; css(w.c, { display: on ? 'block' : 'none' }); if (!on) continue; U[n](t)
      let o = n === 'crm' && t < T.crm ? go(t, T.dive + b(.35), b(.6), SOFT) : 1; if (t > z && ov < 1) o = ov; else if (n !== 'quiet' && t > a && t < z && z - t < .16) o = clamp((z - t) / .16)
      const gl = wave(t, GLOW[n], .08, 1.1), br = lerp(1, lerp(.62, 1.06, Math.max(gl, go(t, GLOW[n], .12) * .55)), ov); css(w.f, { opacity: o.toFixed(3), filter: Math.abs(br - 1) > .004 ? `brightness(${br.toFixed(3)})` : 'none' })
      const P = PLACE[n], h = c.ry + P.a, v = c.rx + P.b, x = 50 + h * 3.2, y = 20 + v * 1.4, A = w.dark ? .16 : .55; css(w.sheen, { background: `linear-gradient(${(105 + h * .6).toFixed(1)}deg,rgba(255,255,255,0) ${(x - 34).toFixed(1)}%,rgba(255,250,240,${(A * (.25 + clamp(Math.abs(h) / 26))).toFixed(3)}) ${x.toFixed(1)}%,rgba(255,255,255,0) ${(x + 30).toFixed(1)}%),radial-gradient(80% 90% at ${(100 - y).toFixed(0)}% -12%,rgba(58,168,255,${w.dark ? .20 : .14}),transparent 70%),radial-gradient(80% 90% at ${y.toFixed(0)}% 114%,rgba(255,110,60,${w.dark ? .18 : .16}),transparent 70%)` })
    }
  }
  words(t, c); css($('#mark'), { opacity: '.16' }); css($('#grain'), { backgroundPosition: `${(Math.floor(t * 24) * 173) % 256}px ${(Math.floor(t * 24) * 97) % 256}px` })
  css($('#end'), { display: t >= T.logo ? 'block' : 'none' }) // the logo opens exactly as it does on the website
  if (t >= T.logo) { const s = (t - T.logo) / 1.2 + .1, sg = (a, d, f) => f(clamp((s - a) / d)), op = sg(.12, .5, OUTB), fd = sg(.62, .3, EASE), land = sg(.92, .62, SETTLE), sz = lerp(5.2, 4.2, land), y = lerp(690, 800, land); css($('#leaf'), { transform: `translate(${(540 - 50 * sz).toFixed(2)}px,${(y - 50 * sz).toFixed(2)}px) scale(${sz.toFixed(4)})` }); document.querySelectorAll('#leaf .l').forEach((l, i) => { const turn = [88, -88, 0][i], q = lerp(.82 * op, 1, fd); l.setAttribute('transform', `translate(75 75) rotate(${(turn * op * (1 - fd)).toFixed(3)}) scale(${Math.max(.0001, q).toFixed(5)}) translate(-75 -75)`); l.setAttribute('opacity', lerp([.7, .7, 1][i], 1, fd).toFixed(3)) }); $('#ov').setAttribute('opacity', clamp((s - .74) / .2).toFixed(3)); const e = go(t, T.url, .7); css($('#url'), { opacity: e.toFixed(3), filter: e < .98 ? `blur(${((1 - e) * 10).toFixed(1)}px)` : 'none', transform: `translateY(${((1 - e) * 36).toFixed(2)}px)` }) }
}
/* how many pictures a frame needs: as far as anything big moves while the shutter is open */
const BUSY = [[T.dive + b(.15), b(.35), 9], [T.dive + b(.5), b(.75), 28], [T.for - .1, .7, 5], [T.sales, .8, 5], [T.lift, T.won - T.lift, 5], [T.also - b(.1), b(.8), 3], [T.ask, .25, 5], [T.send, .3, 5], [T.thanks, .25, 5], ...[T.one, T.two, T.three].map(a => [a - b(.62), b(.7), 9]), [T.flip, b(1.9), 5], [T.start, .7, 6], [T.any, .8, 6], [FOLD, T.logo - FOLD, 12], [T.logo, 1.3, 4]]
window.shutter = t => { if (t > T.logo + 1.3) return t > T.url && t < T.url + .5 ? 3 : 1; let n = 1; if (t < T.logo) { const c = camera(t), d = camera(t + .5 / FPS); let m = 0; for (const [i, j] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const v = ap([[c.M[0][0], c.M[1][0], c.M[2][0]], [c.M[0][1], c.M[1][1], c.M[2][1]], [c.M[0][2], c.M[1][2], c.M[2][2]]], [i * 440 / c.s, j * 520 / c.s, 0]), w = v.map((q, k) => q + c.f[k]), p = seen(c, w), q = seen(d, w); if (p && q) m = Math.max(m, Math.hypot(p[0] - q[0], p[1] - q[1])) } n = m < .6 ? 1 : Math.ceil(m / 2.6) + 1 } for (const [a, l, k] of BUSY) if (t >= a - .02 && t < a + l) n = Math.max(n, k); return Math.min(n, 34) }
window.FPS = FPS; window.LENGTH = LEN; window.camera = camera
{ const g = document.createElement('canvas'); g.width = g.height = 256; const x = g.getContext('2d'), d = x.createImageData(256, 256); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = 128 + ((s % 1000) / 1000 - .5) * 210; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 } x.putImageData(d, 0, 0); css($('#grain'), { backgroundImage: `url(${g.toDataURL()})` }) }
Promise.all([load('type.json'), document.fonts.load('400 50px Manjari'), document.fonts.load('700 50px Manjari')]).then(() => { U.ready(); script(); shots(); window.seek(0); window.READY = 1 })
