/* The test. One seek per frame; see clock.js for when every shot, click and key happens.
   The header of the test is the caption. The card is our own drawing, not any real product's. */
import { W, H, E, R, TAU, use, ctx, lerp, map, kf, mix, rad, A, rr, clip, glow, ring, poly, txt, F } from '../the-blob/kit.js'
import { sheet } from '../the-blob/scale.js'
import { LENGTH, FPS, START, CUES, Q, T, G, SQ, w, CLICKS, HAND, HAND2, HAND3, SKIP, TICK, LAST, KEYS, GRIDS, LANDS } from './clock.js'
const cv = sheet(W, H, document.getElementById('film')), c = cv.getContext('2d', { alpha: false }); use(c); window.LENGTH = LENGTH; window.FPS = FPS; window.CUTS = T
const AMB = '#E9AC57', OVER = '#A8620F', CREAM = '#FBF6EC', INK = '#15181D', ESP = '#0E0C0A', ICE = '#5CB8FF', PALE = '#8FCBFF'
/* ---------------------------------------------------------------- pictures */
const store = new Map()
const img = p => { let e = store.get(p); if (!e) { const i = new Image(); i.src = '/foot/' + p; e = i.decode().then(() => i, () => { throw Error('missing ' + p) }); store.set(p, e); if (store.size > 95) for (const k of store.keys()) if (k.startsWith('live/')) { store.delete(k); break } } return e }
const live = (k, t) => img(`live/${k}/${String(Math.min(435, Math.max(1, 1 + Math.floor((t - T.grid + .1) * 30)))).padStart(4, '0')}.jpg`)
const put = (i, x, y, s, z = 1, fx = .5, fy = .5) => { const sw = i.naturalWidth / z, sh = i.naturalHeight / z; c.drawImage(i, (i.naturalWidth - sw) * fx, (i.naturalHeight - sh) * fy, sw, sh, x, y, s, s) }
/* ---------------------------------------------------------------- the header, which is the caption. [cue, first word, small line, big line] */
const LINES = [['lights', 0, 'Click all the', 'traffic lights.'], ['easy', 0, '', 'Easy.'], ['pole', 0, 'Does the', 'pole count?'], ['nobody', 0, '', 'Nobody knows.'], ['buses', 0, 'Now the', 'buses.'], ['bikes', 0, 'Now the', 'bikes.'], ['hyd', 0, 'Now the', 'fire hydrants.'], ['never', 0, 'You have never seen', 'a fire hydrant'], ['never', 7, '', 'in your life.'],
  ['school', 0, 'You’ve been doing this', 'since school'], ['school', 6, 'to prove you’re', 'not a robot.'], ['test', 0, 'But it was never', 'just a test.'], ['lesson', 0, 'It was a', 'lesson.'], ['teacher', 0, 'And you were', 'the teacher.'], ['books', 0, 'You read it', 'old books'], ['books', 5, 'one wobbly', 'word at a time.'], ['doors', 0, 'You read it the numbers', 'on people’s front doors.'],
  ['every', 0, 'You showed it', 'every bus.'], ['every', 5, '', 'Every bike.'], ['every', 7, '', 'Every crossing.'], ['millions', 0, 'Millions of times', 'a day.'], ['hw', 0, 'You did its', 'homework.'], ['free', 0, '', 'For free.'], ['gave', 0, 'Then somebody gave', 'the computer the test.'], ['got', 0, 'It got', '100%.'], ['still', 0, 'You still don’t know', 'about the pole.'],
  ['more', 0, '', 'One more.'], ['click', 0, 'Click the', 'human.'], ['driver', 0, 'Not the', 'driver.'], ['cleaner', 0, 'Not the', 'cleaner.'], ['striker', 0, 'Not the', 'striker.'], ['there', 0, '', 'There you are.'], ['adapt', 0, '', 'Adapt.'], ['left', 0, 'Or get', 'left behind.']].map(([id, k, a, b]) => ({ id, k, a, b, t: Q[id].w[k] - .10 }))
LINES.forEach(l => { const s = Object.entries(T).find(([k, v]) => k !== 'auto' && v < l.t && l.t - v < .36); if (s) l.t = s[1] }); LINES[0].t = -1;      // a caption changes with its shot, never after it
 LINES.forEach((l, i) => l.to = LINES[i + 1]?.t ?? Q.left.end + .55)
const fit = (s, px, wt, max) => { c.font = F(px, wt); const m = c.measureText(s).width; return m > max ? px * max / m : px }
function header(t, o = {}) {
  const l = LINES.findLast(l => t >= l.t); if (!l || t > l.to) return; const y0 = 262, x = 138, k = l.t < 0 ? 1 : E.oo(map(t, l.t, l.t + .16)), dy = (1 - k) * 16, times = Q[l.id].w
  const row = (s, y, px, wt, k0) => { px = fit(s, px, wt, 812); c.font = F(px, wt); const sp = c.measureText(' ').width; let xx = x; s.split(' ').forEach((s2, i) => { const on = l.t < 0 ? 1 : map(t, times[k0 + i] - .06, times[k0 + i] + .04); A((.34 + .66 * on) * k, () => txt(s2, xx, y + dy, px, l.id === 'adapt' ? AMB : '#FFFFFF', { w: wt, al: 'left' })); c.font = F(px, wt); xx += c.measureText(s2).width + sp }) }
  const a = l.a ? l.a.split(' ').length : 0; if (a) row(l.a, y0 + 88, 50, 400, l.k); row(l.b, l.a ? y0 + 200 : y0 + 164, l.a ? 118 : 128, 700, l.k + a)
}
/* ---------------------------------------------------------------- the card */
const street = async (t, dark = 0, tint = ESP) => { const i = await img('back.jpg'), z = 1.06 + .01 * Math.sin(t * .5), wd = W * z, h = H * z; c.drawImage(i, (W - wd) / 2 - 12 * Math.sin(t * .37), (H - h) / 2, wd, h); if (dark) A(dark, () => { c.fillStyle = tint; c.fillRect(0, 0, W, H) }) }
function card(t, o = {}) {
  c.save(); c.shadowColor = 'rgba(8,10,14,.45)'; c.shadowBlur = 60; c.shadowOffsetY = 22; rr(82, 254, 916, 1262, 30, o.paper || '#FFFFFF'); c.restore()
  c.save(); c.beginPath(); c.roundRect(82, 254, 916, 244, [30, 30, 0, 0]); c.fillStyle = INK; c.fill(); c.restore(); header(t)
  const b = o.button || 'Verify', dn = o.press ? Math.max(0, 1 - Math.abs(t - o.press - .05) / .08) : 0; c.save(); c.translate(850, 1453); c.scale(1 - .06 * dn, 1 - .06 * dn); rr(-130, -40, 260, 80, 14, dn ? AMB : INK); txt(b, 0, 13, 38, '#FFFFFF', { w: 700 }); c.restore()
  for (let i = 0; i < 3; i++) rr(118 + i * 34, 1444, 18, 18, 5, i === (o.dot || 0) ? AMB : '#D5D3CD')
}
const badge = (x, y, s, k) => { if (k <= 0) return; const z = E.b(k, 2.4), q = s * .30 * z; c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 10; rr(x + s - q * .92, y + s - q * .92, q, q, q * .16, AMB); c.restore(); const cx = x + s - q * .42, cy = y + s - q * .42; c.save(); c.strokeStyle = INK; c.lineWidth = q * .13; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(cx - q * .22, cy + q * .02); c.lineTo(cx - q * .05, cy + q * .18); c.lineTo(cx + q * .24, cy - q * .18); c.stroke(); c.restore() }
/* how picked a square is, from the clicks */
const picked = (t, n, i, from, to = 99) => { let p = 0; for (const [at, g, k, on] of CLICKS) if (g === n && k === i && at >= from && at < to && t >= at) p = on ? map(t, at, at + .12) : 1 - map(t, at, at + .10); return p }
const cell = (im, n, i, p, o = {}) => { const [x, y, s] = SQ(n, i), q = s * .085 * E.o(p) + (o.inset || 0), a = o.pop ?? 1; if (a <= 0) return; c.save(); if (a < 1) { c.translate(x + s / 2, y + s / 2); c.scale(a, a); c.translate(-x - s / 2, -y - s / 2) } o.draw ? o.draw(x + q, y + q, s - 2 * q) : put(im, x + q, y + q, s - 2 * q, o.z || 1); c.restore(); if (!o.bare) badge(x, y, s, p) }
/* one photo cut into sixteen */
const hero = async (t, from, to, z = 1) => { const im = await img('hero.jpg'), N = im.naturalWidth / 4; for (let i = 0; i < 16; i++) cell(null, 4, i, picked(t, 4, i, from, to), { draw: (x, y, s) => c.drawImage(im, i % 4 * N, Math.floor(i / 4) * N, N, N, x, y, s, s) }) }
const nine = async (t, set, from, to) => { const I = await Promise.all([...Array(9)].map((_, i) => img(`${set}/${i}.jpg`))); I.forEach((im, i) => cell(im, 3, i, picked(t, 3, i, from, to), { pop: from ? lerp(.86, 1, E.oo(map(t, from + i * .012, from + .13 + i * .012))) : 1 })) }
const hand = (t, K, o = {}) => {
  const x = kf(t, K.map(k => [k[0], k[1], k[3] || 'io'])), y = kf(t, K.map(k => [k[0], k[2], k[3] || 'io'])), dn = Math.max(0, ...CLICKS.map(q => 1 - Math.abs(t - q[0]) / .07), 1 - Math.abs(t - SKIP) / .07, 1 - Math.abs(t - TICK) / .07, 1 - Math.abs(t - LAST) / .08), s = (o.s || 1.12) * (1 - .16 * dn)
  for (const q of [...CLICKS.map(q => q[0]), SKIP, TICK]) { const r = map(t, q, q + .30); if (r > 0 && r < 1) A((1 - r) * .75, () => ring(x, y, 14 + 62 * E.o(r), 7 * (1 - r) + 1, AMB)) }
  c.save(); c.translate(x, y); c.scale(s, s); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 16; c.shadowOffsetY = 8; c.beginPath(); for (const [a, b] of [[0, 0], [0, 84], [20, 66], [34, 98], [52, 90], [38, 59], [64, 58]]) c.lineTo(a, b); c.closePath(); c.lineJoin = 'round'; c.fillStyle = '#FFFFFF'; c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.fill(); c.restore()
}
/* ---------------------------------------------------------------- 1. the test you know */
const shake = (t, at, a = 9) => { const d = t - at; return d > 0 && d < .3 ? Math.sin(d * 60) * a * (1 - d / .3) : 0 }
async function one(t) {
  await street(t); const z = lerp(1, 1.62, E.io(map(t, 2.45, 3.25)) * (1 - E.io(map(t, 4.80, T.buses)))), sx = kf(t, [[2.5, 0], [3.2, -120], [4.8, -120], [T.buses, 0]]); c.save(); c.translate(540 + sx * (z - 1) * .3, 820); c.scale(z * (1 + .012 * Math.max(0, 1 - t / .4)), z * (1 + .012 * Math.max(0, 1 - t / .4))); c.translate(-lerp(540, 760, map(z, 1, 1.62)), -lerp(820, 930, map(z, 1, 1.62)))
  card(t); await hero(t, 0, T.buses); const [x, y, s] = SQ(4, 11), q = map(t, 2.95, 3.15) * (1 - map(t, 4.75, 4.95)); A(q * (.55 + .45 * Math.sin(t * 13)), () => { c.strokeStyle = AMB; c.lineWidth = 9; c.strokeRect(x + 2, y + 2, s - 4, s * 2 + 2) }); hand(t, HAND, { s: 1.12 / Math.sqrt(z) }); c.restore()
  if (z > 1.02) { const k = map(z, 1.02, 1.3); A(k, () => { c.fillStyle = INK; c.fillRect(0, 0, W, 498); header(t) }) }
}
const buses = async t => { await street(t); card(t, { dot: 1 }); await nine(t, 'bus', T.buses, T.bikes); hand(t, HAND) }
const bikes = async t => { await street(t); card(t, { dot: 1 }); await nine(t, 'bike', T.bikes, T.hyd); hand(t, HAND) }
async function hydrants(t) {
  const z = lerp(1, 1.035, map(t, T.hyd + 1, T.school)); await street(t, .30 * map(t, T.hyd + 1, T.school)); c.save(); c.translate(540, 880); c.scale(z, z); c.translate(-540, -880); card(t, { dot: 2, button: 'Skip', press: SKIP }); await nine(t, 'hyd', T.hyd, T.school)
  const [hx, hy] = [kf(t, HAND.map(k => [k[0], k[1]])), kf(t, HAND.map(k => [k[0], k[2]]))]; for (let i = 0; i < 9; i++) { const [x, y, s] = SQ(3, i); if (hx > x && hx < x + s && hy > y && hy < y + s && t > T.hyd + .3) A(.9, () => { c.strokeStyle = '#FFFFFF'; c.lineWidth = 8; c.strokeRect(x + 4, y + 4, s - 8, s - 8) }) } hand(t, HAND); c.restore()
}
/* ten years of them */
async function school(t) {
  await street(t, .30); const [t0, d, sets, ages] = GRIDS, k = Math.min(sets.length - 1, Math.floor((t - t0) / d)), u = (t - t0 - k * d) / d, ko = E.oo(map(u, 0, .5)); c.save(); c.translate(540, 880); c.rotate((k % 2 ? 1 : -1) * .022 * (1 - ko)); c.scale(1 + .03 * (1 - ko), 1 + .03 * (1 - ko)); c.translate(-540, -880); card(t, { dot: k % 3 })
  const I = await Promise.all([...Array(9)].map((_, i) => img(`${sets[k]}/${i}.jpg`))), on = [0, 1, 2].map(j => Math.floor(R(k * 7 + j * 3 + 2) * 9)); I.forEach((im, i) => cell(im, 3, i, on.includes(i) ? map(u, .22 + .16 * on.indexOf(i), .40 + .16 * on.indexOf(i)) : 0))
  c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 40; rr(290, 850, 500, 200, 26, INK); c.restore(); txt('Age ' + ages[k], 540, 986, 128, '#FFFFFF', { w: 700 }); c.restore()
}
async function robot(t) { await street(t, .30); card(t); rr(G.x, G.y, G.s, G.s, 6, '#F2F0EA'); const k = map(t, TICK, TICK + .14); c.save(); c.lineWidth = 14; c.strokeStyle = '#B9B6AD'; c.beginPath(); c.roundRect(390, 660, 300, 300, 40); c.fillStyle = '#FFFFFF'; c.fill(); c.stroke(); c.restore(); if (k > 0) { const z = E.b(k, 2.2); c.save(); c.translate(540, 810); c.scale(z, z); rr(-157, -157, 314, 314, 46, AMB); c.strokeStyle = INK; c.lineWidth = 38; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-70, 6); c.lineTo(-18, 60); c.lineTo(80, -58); c.stroke(); c.restore() } txt('Definitely human', 540, 1130, 78, INK, { w: 700 }); hand(t, HAND) }
/* ---------------------------------------------------------------- 2. what it was for. the picture turns into what a machine sees */
const LIGHTS = [[.805, .165, .925, .445], [.145, .51, .196, .607], [.666, .505, .71, .614]]
const see = ([a, b, x, y], label, k, o = {}) => { if (k <= 0) return; const X = G.x + a * G.s, Y = G.y + b * G.s, w2 = (x - a) * G.s, h2 = (y - b) * G.s, g = (1 - E.oo(k)) * 40, col = o.col || ICE, px = o.px || 34; A(map(k, 0, .4), () => { c.save(); c.strokeStyle = col; c.lineWidth = 7; c.strokeRect(X - g - 5, Y - g - 5, w2 + 2 * g + 10, h2 + 2 * g + 10); c.restore(); c.font = F(px, 700); const m = c.measureText(label).width + 28, lx = Math.min(X - 9, G.x + G.s - m); rr(lx, Y - px * 1.6 - 5, m, px * 1.6, 5, col); txt(label, lx + 14, Y - px * .42 - 5, px, INK, { w: 700, al: 'left' }) }) }
const cold = (a, x = G.x, wd = G.s) => A(a, () => { c.save(); c.globalCompositeOperation = 'color'; c.fillStyle = '#1D5E93'; c.fillRect(x, G.y, wd, G.s); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#7FA9CC'; c.fillRect(x, G.y, wd, G.s); c.restore() })
async function lesson(t) {
  const d = E.io(map(t, T.test, T.test + 1.2)); await street(t, .30 + .55 * d); card(t, { paper: mix('#FFFFFF', '#2A2D33', d) }); const im = await img('hero.jpg'), j = E.io(map(t, T.test + .1, T.lesson - .1)), z = lerp(1, 1.0, 0)
  clip(x => x.rect(G.x, G.y, G.s, G.s), () => put(im, G.x, G.y, G.s, z)); A(1 - j, () => { c.fillStyle = '#FFFFFF'; for (let i = 1; i < 4; i++) { const [x] = SQ(4, i); c.fillRect(x - 6, G.y, 6, G.s); c.fillRect(G.x, SQ(4, i * 4)[1] - 6, G.s, 6) } })
  const s = E.io(map(t, T.lesson, T.lesson + .75)), X = G.x + s * G.s; if (s > 0) { cold(1, G.x, s * G.s); if (s < 1) { glow(X, 950, 300, ICE, .35); c.fillStyle = '#DDF1FF'; c.fillRect(X - 4, G.y, 8, G.s) } }
  LIGHTS.forEach((b, i) => see(b, i ? 'light' : 'traffic light', map(t, T.lesson + .75 * b[2] + .02, T.lesson + .75 * b[2] + .22), { px: i ? 27 : 36 }))
  const k = map(t, w('teacher', 4) - .06, w('teacher', 4) + .16); if (k > 0) { c.save(); c.translate(540, 1300); c.scale(E.b(k), E.b(k)); rr(-270, -62, 540, 124, 18, AMB); txt('Taught by: you', 0, 23, 68, INK, { w: 700 }); c.restore() }
}
/* the wobbly words. Darwin, The Origin of Species, page 100: "of those which do survive, the best adapted" */
const field = (t, [word, at, dt], y) => { rr(160, y, 760, 132, 14, '#FFFFFF'); c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.roundRect(160, y, 760, 132, 14); c.stroke(); const n = Math.max(0, Math.min(word.length, Math.floor((t - at) / dt) + 1)), s = word.slice(0, t < at ? 0 : n); txt(s, 196, y + 92, 82, INK, { w: 400, al: 'left' }); c.font = F(82, 400); const x = 196 + c.measureText(s).width + 8; if (n < word.length || Math.floor(t * 3) % 2) { c.fillStyle = OVER; c.fillRect(x, y + 28, 6, 78) } }
async function books(t) {
  await street(t, .5); card(t); const im = await img('page.jpg'), two = t >= T.word2, zz = lerp(1, 1.10, E.s(map(t, T.books, T.doors))), sw = 1500 / zz, X0 = 95 + (1500 - sw) * .3, Y0 = 1180 + (1500 - sw) * .9
  clip(x => x.rect(G.x, G.y, G.s, G.s), () => { c.drawImage(im, X0, Y0, sw, sw, G.x, G.y, G.s, G.s); const K = G.s / sw, [a, b, x, y] = two ? [537, 2308, 712, 2356] : [135, 2309, 336, 2354]; c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#FFD08A'; c.fillRect(G.x + (a - 8 - X0) * K, G.y + (b - 6 - Y0) * K, (x - a + 16) * K, (y - b + 12) * K); c.restore() })
  const at = two ? T.word2 : T.books + .3, k = E.oo(map(t, at, at + .18)); if (k <= 0) return
  c.save(); c.translate(0, (1 - k) * 60); c.globalAlpha = map(k, 0, .4); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 40; rr(130, 560, 820, 500, 24, '#FBF3DC'); c.restore(); c.save(); c.translate(0, (1 - k) * 60)
  const [a, b, x, y] = two ? [530, 2300, 716, 2362] : [130, 2300, 326, 2362], wd = x - a, sc = 3.5, L = 540 - wd * sc / 2; clip(q => q.rect(140, 575, 800, 300), () => { c.globalCompositeOperation = 'multiply'; for (let i = 0; i < wd; i += 1.5) { const p = i / wd, dy = Math.sin(p * 9 + t * 1.6 + (two ? 2 : 0)) * 24, s = 1 + .22 * Math.sin(p * 6.4 + 1 + (two ? 2.4 : 0)); c.drawImage(im, a + i, b, 2.1, y - b, L + i * sc, 722 - 108 * s + dy, 1.5 * sc + 1.2, 216 * s) } })
  c.save(); c.strokeStyle = '#2A2018'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(L - 20 + i / 40 * (wd * sc + 40), 726 + Math.sin(i / 40 * 7 + (two ? 1.5 : 4)) * 34); c.stroke(); c.restore(); field(t, KEYS[two ? 1 : 0], 890); c.restore()
}
async function doors(t) {
  const k = t < T.d2 ? 0 : t < T.d3 ? 1 : 2, at = [T.doors, T.d2, T.d3][k], im = await img(`door/${k}.jpg`); await street(t, .5); card(t); clip(x => x.rect(G.x, G.y, G.s, G.s), () => put(im, G.x, G.y, G.s, 1.10 - .06 * E.o(map(t, at, at + .5)))); field(t, KEYS[2 + k], 1210)
}
const SEEN = [['every', 'bus0', [.24, .26, .76, .71], 'bus'], ['b2', 'bus1', [.02, .0, .99, .70], 'bus'], ['b3', 'bus2', [.22, .38, .83, .63], 'bus'], ['k1', 'bike0', [.31, .33, .72, .97], 'bike'], ['k2', 'bike1', [.0, .27, .45, .98], 'bike'], ['x1', 'cross0', [.06, .62, .98, .99], 'crossing'], ['x2', 'cross1', [.33, .67, .99, .93], 'crossing']]
async function every(t) { const s = SEEN.findLast(s => t >= T[s[0]]), u = t - T[s[0]], im = await img(`big/${s[1]}.jpg`); await street(t, .5); card(t); clip(x => x.rect(G.x, G.y, G.s, G.s), () => { put(im, G.x, G.y, G.s, 1); cold(map(u, .10, .22) * .85) }); const b = [...s[2]]; b[1] = Math.max(b[1], .075); see(b, s[3], map(u, .06, .24), { px: 54 }) }
/* the wall: everybody else, doing the same */
async function wall(t, dim = 0) {
  const im = await img('wall.jpg'), k = E.s(map(t, T.millions - .2, T.hw + 1.2)), px = 293 * Math.pow(62 / 293, k), n = 24, cx = 540, cy = 950; c.fillStyle = '#3A3630'; c.fillRect(0, 0, W, H); const x0 = Math.floor(-cx / px) - 1, x1 = Math.ceil((W - cx) / px), y0 = Math.floor(-cy / px) - 1, y1 = Math.ceil((H - cy) / px), g = Math.max(.8, px * .03)
  c.imageSmoothingQuality = px < 100 ? 'high' : 'medium'; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const q = (((i * 7 + j * 3) % n) + n) % n, r = (((j * 5 + i) % n) + n) % n, x = cx + i * px, y = cy + j * px; c.globalAlpha = .64; c.drawImage(im, q * 160, r * 160, 160, 160, x, y, px - g, px - g); c.globalAlpha = 1; const s = R(i * 57 + j * 131), at = T.millions + .1 + s * 2.2, p = map(t, at, at + .1); if (s < .62 && p > 0) { const b = px * .42 * E.b(p); c.fillStyle = AMB; c.fillRect(x + px - g - b, y + px - g - b, b, b) } }
  if (dim) A(dim, () => { c.fillStyle = ESP; c.fillRect(0, 0, W, H) })
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 50; rr(82, 254, 916, 244, 30, INK); c.restore(); header(t)
}
async function payslip(t) {
  await wall(t, .80 * E.o(map(t, T.hw, T.hw + .4))); const k = E.oo(map(t, T.hw, T.hw + .3)), on = i => map(t, T.hw + .22 + i * .28, T.hw + .34 + i * .28); c.save(); c.translate(0, (1 - k) * 1100); c.translate(540, 940); c.rotate(-.014); c.translate(-540, -940); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 60; rr(130, 556, 820, 780, 10, '#FFFDF6'); c.shadowColor = 'transparent'
  txt('Payslip', 184, 672, 84, INK, { w: 700, al: 'left' }); c.fillStyle = INK; c.fillRect(184, 706, 712, 6); [['Job', 'Teacher'], ['Hours', '819 million*']].forEach(([a, b], i) => A(on(i), () => { txt(a, 184, 816 + i * 122, 62, '#6A675F', { w: 400, al: 'left' }); txt(b, 896, 816 + i * 122, 74, INK, { w: 700, al: 'right' }) })); c.fillRect(184, 996, 712, 3)
  const f = map(t, w('free', 1), w('free', 1) + .16); txt('Pay', 184, 1142, 62, '#6A675F', { w: 400, al: 'left' }); if (f > 0) { c.save(); c.translate(896, 1174); const z = lerp(1.7, 1, E.oo(f)); c.scale(z, z); A(map(f, 0, .4), () => txt('£0.00', 0, 0, 176, OVER, { w: 700, al: 'right' })); c.restore() }
  txt('*Everyone’s, in 13 years. UC Irvine estimate, 2023', 184, 1284, 32, '#6A675F', { w: 400, al: 'left' }); c.restore()
}
/* ---------------------------------------------------------------- 3. the computer sits it */
async function computer(t) {
  await street(t, .86, '#06121E'); const st = t >= T.still, z = st ? lerp(1, 1.22, E.io(map(t, T.still, T.still + .6))) : 1; c.save(); c.translate(540, 900); c.scale(z, z); c.translate(-lerp(540, 640, map(z, 1, 1.22)), -lerp(900, 980, map(z, 1, 1.22)))
  card(t, { paper: '#23272E' }); const im = await img('hero.jpg'), N = im.naturalWidth / 4, right = [3, 7, 8, 10]; for (let i = 0; i < 16; i++) cell(null, 4, i, st ? picked(t, 4, i, T.still) : right.includes(i) ? map(t, T.auto, T.auto + .10) : 0, { bare: !st, draw: (x, y, s) => c.drawImage(im, i % 4 * N, Math.floor(i / 4) * N, N, N, x, y, s, s) })
  if (!st) { cold(.55); for (const i of right) { const [x, y, s] = SQ(4, i); badge(x, y, s, map(t, T.auto, T.auto + .10)) } const f = map(t, T.auto, T.auto + .30); if (f > 0 && f < 1) A((1 - f) * .5, () => { c.fillStyle = ICE; c.fillRect(G.x, G.y, G.s, G.s) }); const g = map(t, T.got, T.got + .14); if (g > 0) { A(.62 * g, () => { c.fillStyle = '#04101B'; c.fillRect(G.x, G.y, G.s, G.s) }); c.save(); c.translate(540, 1010); const s = lerp(1.6, 1, E.oo(g)); c.scale(s, s); c.shadowColor = 'rgba(92,184,255,.8)'; c.shadowBlur = 60; txt('100%', 0, 60, 330, '#FFFFFF', { w: 700 }); c.restore(); A(map(t, T.got + .15, T.got + .3), () => txt('ETH Zurich study, 2024', 540, 1230, 44, PALE, { w: 400 })) } }
  else { const [x, y, s] = SQ(4, 11); A(.55 + .45 * Math.sin(t * 13), () => { c.strokeStyle = AMB; c.lineWidth = 9; c.strokeRect(x + 2, y + 2, s - 4, s * 2 + 2) }); hand(t, HAND2, { s: 1.0 }) } c.restore()
  if (z > 1.01) A(map(z, 1.01, 1.12), () => { c.fillStyle = INK; c.fillRect(0, 0, W, 498); header(t) })
}
/* ---------------------------------------------------------------- 4. one more. nine things, really filmed. one of them is you */
const black = () => { c.fillStyle = ESP; c.fillRect(0, 0, W, H) }
const LOOKS = [['driver', 0], ['cleaner', 4], ['striker', 7]]
async function last(t) {
  black(); const zz = 1 + .11 * E.s(map(t, Q.there.at - .05, CLICKS[18][0])) * (1 - E.io(map(t, T.leave - .05, T.on - .56))), [fx, fy, fs] = SQ(3, 8); c.save(); c.translate(fx + fs * .6, G.y); c.scale(zz, zz); c.translate(-fx - fs * .6, -G.y); if (t >= T.grid) {
    const I = await Promise.all([...Array(9)].map((_, i) => live(i, t))), you = E.o(map(t, Q.there.at - .05, Q.there.at + .35)), ad = map(t, CLICKS[18][0], CLICKS[18][0] + .16), lone = E.io(map(t, T.leave, T.leave + .7))
    for (let i = 0; i < 9; i++) {
      const [x, y, s] = SQ(3, i), p = map(t, LANDS[i], LANDS[i] + .14); if (p <= 0) continue; const k = lerp(.7, 1, E.b(p, 1.4)); let dim = 0, up = 0
      for (const [id, n] of LOOKS) { const a = Q[id].at - .1; if (n === i) { up = Math.max(up, map(t, a, a + .16) * (1 - map(t, Q[id].end + .35, Q[id].end + .6))); dim = Math.max(dim, .66 * map(t, Q[id].end + .30, Q[id].end + .6)) } else dim = Math.max(dim, .5 * map(t, a, a + .16) * (1 - map(t, Q[id].end + .3, Q[id].end + .6))) }
      if (i < 8) dim = Math.max(dim, .72 * you); else dim = lerp(dim * (1 - you), .45, lone) * (1 - map(t, T.on - .5, T.on - .3))
      const go = i < 8 ? E.i(map(t, T.leave - .10 + (8 - i) * .012, T.leave + .36 + (8 - i) * .012)) : 0, dx = -900 * go * (1 + .25 * (i % 3)), dy = -1500 * go * (1 + .1 * Math.floor(i / 3)), ghosts = go > .01 && go < 1 ? 7 : 1; if (go >= 1) continue
      for (let g = ghosts - 1; g >= 0; g--) { const b = 1 - g * .055 * Math.min(1, go * 6); c.save(); c.globalAlpha = (g ? .16 : 1) * map(p, 0, .5); c.translate(x + s / 2 + dx * b, y + s / 2 + dy * b); const z = k * (1 + .055 * up + (i === 8 ? .05 * you * (1 - ad * .6) : 0)) * (1 - .5 * go); c.scale(z, z); put(I[i], -s / 2, -s / 2, s); if (dim > 0) { c.globalAlpha *= dim; c.fillStyle = ESP; c.fillRect(-s / 2 - 1, -s / 2 - 1, s + 2, s + 2) } c.restore() }
      if (up > 0 && i < 8) A(up, () => { c.strokeStyle = '#FFFFFF'; c.lineWidth = 7; const q = s * 1.055; c.strokeRect(x + s / 2 - q / 2, y + s / 2 - q / 2, q, q) })
      if (i === 8 && ad > 0) A(1 - lone, () => { const q = s * 1.03; c.save(); c.strokeStyle = AMB; c.lineWidth = 14; c.strokeRect(x + s / 2 - q / 2, y + s / 2 - q / 2, q, q); c.restore(); glow(x + s / 2, y + s / 2, 420, AMB, .22 * ad); badge(x + 8, y + 8, s, ad) })
    }
  }
  if (t < T.leave + .5) hand(t, HAND3); c.restore()
  if (t >= T.grid) credits(t); header(t)
}
const credits = t => A(.62 * map(t, T.grid + .5, T.grid + .8) * (1 - map(t, T.leave - .3, T.leave)), () => txt('Clips: JJRicks Studios (CC BY 3.0), NASA/JPL-Caltech, NASA, Unitree, Coverr', 540, 1544, 24, CREAM, { w: 400 }))
/* ---------------------------------------------------------------- 5. your square becomes the logo's square, and the leaf opens behind it */
const leafP = new Path2D('M8 8H42A34 34 0 0 1 76 42V76H42A34 34 0 0 1 8 42Z'), BL = { L0: T.on + .10, WASH: T.on + .34, FOLD: T.on + .80, LAND: T.on + 1.14 }, STOP = Q.you.end + .02
async function bloom(t) {
  const { L0, WASH, FOLD, LAND } = BL; black(); const li = map(t, WASH, LAND + .6); A(li, () => { c.globalCompositeOperation = 'screen'; c.fillStyle = rad(860, 1500, 1000, ['rgba(233,172,87,.34)', 'rgba(168,98,15,.12)', 'rgba(168,98,15,0)']); c.fillRect(0, 0, W, H); c.fillStyle = rad(120, 260, 900, ['rgba(58,168,255,.20)', 'rgba(58,168,255,.06)', 'rgba(58,168,255,0)']); c.fillRect(0, 0, W, H) })
  const fold = E.io(map(t, FOLD, FOLD + .34)), land = E.io(map(t, FOLD + .30, LAND + .2)), g = E.io(map(t, T.on - .50, T.on + .04)), spin = lerp(45, 0, fold) + (1 - map(t, L0, FOLD)) * -10, u = lerp(lerp(4.9, 5.0, fold), 3.5, land), px = 540 + 25 * u * fold, py = lerp(800, 690 + 25 * u, Math.max(fold * .5, land)), M = (ang, k) => new DOMMatrix().translate(px, py).rotate(spin + ang).scale(u * k).translate(-75, -75)
  for (const [turn, dl] of [[-88, .10], [88, .16], [0, 0]]) {
    const k = E.oo(map(t, L0 + dl, L0 + dl + .42)) * lerp(.9, 1, fold), an = turn * (1 - fold), tone = turn ? lerp(.70, 1, fold) : 1; if (k < .01) continue; const p = new Path2D(); p.addPath(leafP, M(an, k)); c.save(); c.clip(p)
    c.fillStyle = rad(px, py, 74 * u, ['#FFD79A', [.35, 'rgba(233,172,87,.85)'], 'rgba(168,98,15,.30)']); c.fillRect(0, 0, W, H); const wr = E.io(map(t, WASH + dl * .4, WASH + dl * .4 + .36)) * 640; if (wr > 1) { c.save(); c.beginPath(); c.arc(px, py, wr, 0, TAU); c.clip(); c.fillStyle = turn ? mix(ESP, CREAM, tone) : CREAM; c.fillRect(0, 0, W, H); c.restore() } c.restore()
  }
  const push = Math.max(1 - Math.abs(t - LAST - .04) / .09, 0), dk = 1 - .15 * push, dm = new DOMMatrix().translate(px, py).rotate(spin).scale(u).translate(-75, -75), q = (x, y) => { const v = dm.transformPoint(new DOMPoint(75 + (x - 75) * dk, 75 + (y - 75) * dk)); return [v.x, v.y] }
  const [sx, sy, ss] = SQ(3, 8), from = [[sx, sy], [sx + ss, sy], [sx + ss, sy + ss], [sx, sy + ss]], sq = [q(58, 58), q(92, 58), q(92, 92), q(58, 92)], P = from.map((v, i) => [lerp(v[0], sq[i][0], g), lerp(v[1], sq[i][1], g)]); glow(px, py, 620, AMB, .30 * g * (1 - fold))
  const am = E.s(map(t, T.on - .42, T.on - .08)); if (am < 1) { const im = await live(8, t), m = P.reduce((a, v) => [a[0] + v[0] / 4, a[1] + v[1] / 4], [0, 0]), wd = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), r = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]); c.save(); c.translate(m[0], m[1]); c.rotate(r); put(im, -wd / 2, -wd / 2, wd); const d = .45 * (1 - map(t, T.on - .5, T.on - .3)); A(d, () => { c.fillStyle = ESP; c.fillRect(-wd / 2 - 1, -wd / 2 - 1, wd + 2, wd + 2) }); c.restore() }
  for (const k of [0, 1]) { const r = map(t, LAST + .03 + k * .16, LAST + .75 + k * .16); if (r > 0 && r < 1) A((1 - r) * .6, () => ring(px, py, lerp(17 * u, 320, E.o(r)), 5, AMB)) }
  A(am, () => poly(P, AMB)); const ov = [q(58, 58), q(76, 58), q(76, 76), q(58, 76)]; A(map(fold, .7, 1), () => poly(ov, OVER)); endline(t)
  const hx = kf(t, [[LAST - .75, 1160], [LAST - .06, px + 6, 'o'], [LAST + .35, px + 6], [LAST + .9, px + 40]]), hy = kf(t, [[LAST - .75, 1500], [LAST - .06, py + 8, 'o'], [LAST + .35, py + 8], [LAST + .9, py + 60]]); if (t > LAST - .75) A(1 - map(t, LAST + .45, LAST + .8), () => hand(t, [[t, hx, hy]]))
}
function endline(t) {
  const px = 96, f = 100, show = (x0, hard) => hard ? E.oo(map(t, x0 - .04, x0 + .16)) : E.o(map(t, x0 - .04, x0 + .42))
  const row = (parts, y, hard) => { const m = parts.map(([s, wt, , , fam, k]) => { c.font = F(px * (k || 1), wt, fam); return c.measureText(s).width }); let x = 540 - m.reduce((a, b) => a + b, 0) / 2; parts.forEach(([s, wt, col, at0, fam, k, gl], i) => { const p = show(at0, hard); A(p, () => { if (gl) { c.save(); c.shadowColor = gl; c.shadowBlur = 34; txt(s, x, y + (1 - p) * 26, px * (k || 1), col, { w: wt, al: 'left', f: fam }); c.restore() } txt(s, x, y + (1 - p) * 26, px * (k || 1), col, { w: wt, al: 'left', f: fam }) }); x += m[i] }) }
  row([['AI', f, PALE, w('ai', 0), , , 'rgba(92,184,255,.65)'], [' keeps', f, CREAM, w('ai', 1)], [' changing.', f, CREAM, w('ai', 2)]], 1130); row([['So ', f, CREAM, w('you', 0)], ['can ', f, CREAM, w('you', 1)], ['you', 'i', AMB, w('you', 2), 'ISerif', 1.12, 'rgba(233,172,87,.6)'], ['.', f, CREAM, w('you', 2)]], 1250, 1)
  A(map(t, STOP - .02, STOP + .10) * .92, () => txt('n.abl', 540, 1400, 64, CREAM, { w: 400 }))
}
/* ---------------------------------------------------------------- the running order */
const SC = [[0, one], [T.buses, buses], [T.bikes, bikes], [T.hyd, hydrants], [T.school, school], [T.robot, robot], [T.test, lesson], [T.books, books], [T.doors, doors], [T.every, every], [T.millions, wall], [T.hw, payslip], [T.gave, computer], [T.cut, black], [T.more, last], [T.on - .50, bloom]]
const mark = t => A(.30 * (1 - map(t, T.on - .5, T.on - .2)) * (t > T.cut && t < T.more ? 0 : 1), () => txt('n.abl', 966, 300, 27, '#FFFFFF', { w: 400, al: 'right' }))
window.seek = async t => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.imageSmoothingQuality = 'high'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); await SC.findLast(s => t >= s[0])[1](t); c.setTransform(1, 0, 0, 1, 0, 0); mark(t) }
window.grab = q => cv.toDataURL('image/jpeg', q)
try { await Promise.all(['700 80px Manjari', '400 80px Manjari', '100 80px Manjari', 'italic 400 80px ISerif'].map(f => document.fonts.load(f))); window.READY = true } catch (e) { window.ERROR = String(e.stack || e) }
