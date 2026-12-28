import { K, W, H, E, R, ctx, clamp, lerp, map, A, F, txt, mix } from './kit.js'
import { Q, HITS as HT } from './clock.js'
import { REAL } from './real.js'
/* what is on screen, word for word; | starts a new caption, *word* is picked out */
const SAY = { y: 'In *2022,*', lab: 'something started *growing* in a lab.', small: 'It was *small.*', green: 'It was *green.*', cute: 'And honestly? | It was quite *cute.*', eyes: 'Then it grew *eyes.*', hands: 'Then *hands.*', legs: 'Then *legs.*', dish: "And you can't keep something | with *legs* in a dish.",
  walk: 'So it went for a *walk.*', street: 'Down *every* *street* it could find.', sign: 'It read every *sign.*', book: 'Every *book.*', comment: 'Every *comment* *section.*', law: 'It passed a *law* *exam.*', maths: 'It won *gold* in maths.', job: 'So it got a *job.*', fast: 'It was *fast.*', cheap: 'It was *cheap.*', slept: 'It *never* slept.', desk: 'It learned the *next* *desk* along.', next1: 'And the *next.*', next2: 'And the *next.*',
  biz: 'Before long, it was running the *business.*', bank: 'Then it was running the *bank* | that lent the business the *money.*', window: 'And then it looked out of the window.', else: 'At *everything* *else.*' }
const split = (s, id) => { const out = []; let cur = [], i = 0; for (const w of s.split(' ')) { if (w === '|') { out.push(cur); cur = []; continue } cur.push({ s: w.replace(/\*/g, ''), hi: w.includes('*'), at: Q[id].w[i++] }) } out.push(cur); return out }
const CAP = []; for (const id in SAY) split(SAY[id], id).forEach((ws, i, L) => CAP.push({ ws, a: i ? ws[0].at : Q[id].at, z: i < L.length - 1 ? L[i + 1][0].at - .02 : Q[id].end + .28 }))
CAP.sort((p, q) => p.a - q.a).forEach((c, i) => { if (CAP[i + 1]) c.z = Math.min(c.z, CAP[i + 1].a - .01) })
function lines(ws, max) { const c = ctx(); const m = ws.map(w => c.measureText(w.s).width), sp = c.measureText(' ').width, tot = m.reduce((a, b) => a + b + sp, -sp), n = Math.ceil(tot / max), goal = tot / n + 30, L = [[]]; let x = 0; ws.forEach((w, i) => { if (x && (x + m[i] > max || (x + m[i] * .5 > goal && L.length < n))) { L.push([]); x = 0 } L.at(-1).push({ ...w, x, w: m[i] }); x += m[i] + sp }); return L }
export function words(t) {
  const c = ctx(), k = CAP.find(q => t >= q.a - .06 && t < q.z)
  if (k) {
    const px = 74; c.font = F(px, 700); const L = lines(k.ws, 840), lh = px * 1.2, y0 = 1392 - (L.length - 1) * lh, gone = map(t, k.z - .08, k.z)
    A(.5 * map(t, k.a - .06, k.a + .1) * (1 - gone), () => { const wd = Math.max(...L.map(l => l.at(-1).x + l.at(-1).w)) / 2 + 150, y = y0 + (L.length - 1) * lh / 2 - px * .3, h = L.length * lh / 2 + 80; c.translate(540, y); c.scale(wd, h); c.fillStyle = (() => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(3,22,30,.95)'); g.addColorStop(.55, 'rgba(3,22,30,.62)'); g.addColorStop(1, 'rgba(3,22,30,0)'); return g })(); c.fillRect(-1, -1, 2, 2) })
    L.forEach((l, i) => { const e = l.at(-1), x0 = 540 - (e.x + e.w) / 2; l.forEach(w => { const p = map(t, w.at - .07, w.at + .11), s = E.b(p, 1.6); if (p <= 0) return; A(Math.min(1, p * 2) * (1 - gone), () => { c.save(); c.translate(x0 + w.x + w.w / 2, y0 + i * lh - px * .3); c.scale(lerp(.7, 1, s), lerp(.7, 1, s)); c.shadowColor = 'rgba(3,22,30,.75)'; c.shadowBlur = 22; c.shadowOffsetY = 5; txt(w.s, 0, px * .3, px, w.hi ? '#FFD65A' : '#FFFFFF', { w: 700, st: 'rgba(4,28,38,.55)', sw: 13 }); c.restore() }) }) })
  }
  // black, and the question
  if (t > Q.fam.at - .08 && t < REAL[0]) { const px = 132; ['Sounds', 'familiar?'].forEach((s, i) => { const p = E.o(map(t, Q.fam.w[i] - .06, Q.fam.w[i] + .16)); A(p, () => txt(s, 540, 880 + i * 140 + (1 - p) * 22, px, '#FBF6EC', { w: i ? 700 : 400 })) }) }
  // the recap, a word at a time, big
  const REC = [['r1', ['It', 'grew.']], ['r2', ['It', 'walked.']], ['r3', ['It', 'learned.']], ['r4', ['It', 'worked.']], ['r5', ['And it', null, 'followed', 'the', 'money.']]]
  REC.forEach(([id, ws], n) => { const q = Q[id], end = n === 4 ? HT.swell - .02 : Q[REC[n + 1][0]].at - .13; if (t < q.at - .10 || t >= end) return; const big = id !== 'r5'
    if (big) { const px = 176, on = t >= q.w[1] - .05, p = E.b(map(t, (on ? q.w[1] : q.w[0]) - .05, (on ? q.w[1] : q.w[0]) + .11), 1.5); c.save(); c.translate(540, 1270); c.scale(lerp(.84, 1, p), lerp(.84, 1, p)); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; txt(on ? ws[1] : ws[0], 0, 60, px, '#FBF6EC'); c.restore() }
    else { const i = q.w.findLastIndex(x => t >= x - .05), j = i <= 1 ? 0 : i; if (i < 0) return; const p = E.b(map(t, q.w[j] - .05, q.w[j] + .1), 1.5); c.save(); c.translate(540, 1270); c.scale(lerp(.84, 1, p), lerp(.84, 1, p)); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; txt(ws[j], 0, 60, j === 4 ? 210 : 176, j === 4 ? '#E9AC57' : '#FBF6EC'); c.restore() } })
  // the year turns over
  if (t > Q.now.at - .1 && t < REAL[1]) { const T5 = Q.new.w[3], roll = map(t, T5 - .08, T5 + .40), px = 268; c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 50
    const pop = (at0, y, fn) => { const p = map(t, at0 - .06, at0 + .1), s = lerp(.86, 1, E.b(p, 1.5)); A(p * 2, () => { c.translate(540, y - 90); c.scale(s, s); c.translate(-540, -(y - 90)); fn(y) }) }
    pop(Q.now.at, 905, y => txt('2027', 540, y, px, '#FBF6EC', { ls: 4 })); c.font = F(80, 400); const ws = ['is', 'the', 'new'], m = ws.map(s => c.measureText(s + ' ').width), tw = m.reduce((a, b) => a + b, 0) - 22; let X = 540 - tw / 2; ws.forEach((s, i) => { A(map(t, Q.new.w[i] - .05, Q.new.w[i] + .1), () => txt(s, X, 1030, 80, '#FBF6EC', { w: 400, al: 'left' })); X += m[i] })
    pop(T5, 1290, y => txt(String(Math.round(2027 + 23 * E.o(roll))), 540, y, px, '#E9AC57', { ls: 4 })); c.restore() }
  // the message. one of them goes with the train, the other is still there when it has gone
  const say = (s, x, y, px, wt, at0) => { const p = map(t, at0 - .06, at0 + .09), z = lerp(.86, 1, E.b(p, 1.5)); if (p > 0) A(p * 2, () => { c.save(); c.translate(x, y - px * .34); c.scale(z, z); c.shadowColor = 'rgba(4,7,10,.75)'; c.shadowBlur = 46; txt(s, 0, px * .34, px, '#FBF6EC', { w: wt }); c.restore() }) }
  if (t > Q.adapt.at - .1 && t < HT.hush + .14) { const off = x => 2300 * Math.max(0, x - HT.hush + .19) ** 1.7 * 3.1, d = off(t), n = d > 4 ? 9 : 1; for (let i = 0; i < n; i++) A(n > 1 ? .26 : 1, () => say('Adapt.', 540 - off(t - i * .0035), 1010, 316, 700, Q.adapt.w[0])) }
  if (t > Q.left.at - .1 && t < HT.chord) { const w = Q.left.w; c.font = F(88, 400); say('Or', 540 - 72, 1262, 88, 400, w[0]); say('get', 540 + 62, 1262, 88, 400, w[1]); c.font = F(166, 700); const m = ['left ', 'behind.'].map(x => c.measureText(x).width), x0 = 540 - (m[0] + m[1]) / 2; say('left', x0 + (m[0] - c.measureText(' ').width) / 2, 1412, 166, 700, w[2]); say('behind.', x0 + m[0] + m[1] / 2, 1412, 166, 700, w[3]) }
}
