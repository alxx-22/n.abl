import { K, W, H, E, R, ctx, clamp, lerp, map, A, F, txt, mix } from './kit.js'
import { Q } from './clock.js'
import { REAL, BL } from './real.js'
/* what is on screen, word for word; | starts a new caption, *word* is picked out */
const SAY = { y: 'In *2022,*', lab: 'something started *growing* in a lab.', small: 'It was *small.*', green: 'It was *green.*', cute: 'And honestly? | It was quite *cute.*', eyes: 'Then it grew *eyes.*', hands: 'Then *hands.*', legs: 'Then *legs.*', dish: "And you can't keep something | with *legs* in a dish.",
  walk: 'So it went for a *walk.*', street: 'Down *every* *street* it could find.', sign: 'It read every *sign.*', book: 'Every *book.*', comment: 'Every *comment* *section.*', law: 'It passed a *law* *exam.*', maths: 'It won *gold* in maths.', job: 'So it got a *job.*', fast: 'It was *fast.*', cheap: 'It was *cheap.*', slept: 'It *never* slept.', desk: 'It learned the *next* *desk* along.', next1: 'And the *next.*', next2: 'And the *next.*',
  biz: 'Before long, it was running the *business.*', bank: 'Then it was running the *bank* | that lent the business the *money.*', window: 'And then it looked out of the window.', else: 'At *everything* *else.*' }
const PLAIN = { soil: 'Same soil.', sun: 'Same sun.', light: 'But when the light moves,', some: 'some things move with it.', dont: "And some don't.", adapt: 'Adapt.', left: 'Or get left behind.' }
const split = (s, id) => { const out = []; let cur = [], i = 0; for (const w of s.split(' ')) { if (w === '|') { out.push(cur); cur = []; continue } cur.push({ s: w.replace(/\*/g, ''), hi: w.includes('*'), at: Q[id].w[i++] }) } out.push(cur); return out }
const CAP = []; for (const [set, big] of [[SAY, 1], [PLAIN, 0]]) for (const id in set) split(set[id], id).forEach((ws, i, L) => CAP.push({ ws, big, a: i ? ws[0].at : Q[id].at, z: i < L.length - 1 ? L[i + 1][0].at - .02 : Q[id].end + .28 }))
CAP.sort((p, q) => p.a - q.a).forEach((c, i) => { if (CAP[i + 1]) c.z = Math.min(c.z, CAP[i + 1].a - .01) })
function lines(ws, max) { const c = ctx(); const m = ws.map(w => c.measureText(w.s).width), sp = c.measureText(' ').width, tot = m.reduce((a, b) => a + b + sp, -sp), n = Math.ceil(tot / max), goal = tot / n + 30, L = [[]]; let x = 0; ws.forEach((w, i) => { if (x && (x + m[i] > max || (x + m[i] * .5 > goal && L.length < n))) { L.push([]); x = 0 } L.at(-1).push({ ...w, x, w: m[i] }); x += m[i] + sp }); return L }
export function words(t) {
  const c = ctx(), k = CAP.find(q => t >= q.a - .06 && t < q.z)
  if (k) {
    const px = k.big ? 74 : 66, wt = k.big ? 700 : 400; c.font = F(px, wt); const L = lines(k.ws, 840), lh = px * 1.2, y0 = 1392 - (L.length - 1) * lh, gone = map(t, k.z - .08, k.z)
    if (k.big) A(.5 * map(t, k.a - .06, k.a + .1) * (1 - gone), () => { const wd = Math.max(...L.map(l => l.at(-1).x + l.at(-1).w)) / 2 + 150, y = y0 + (L.length - 1) * lh / 2 - px * .3, h = L.length * lh / 2 + 80; c.translate(540, y); c.scale(wd, h); c.fillStyle = (() => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(3,22,30,.95)'); g.addColorStop(.55, 'rgba(3,22,30,.62)'); g.addColorStop(1, 'rgba(3,22,30,0)'); return g })(); c.fillRect(-1, -1, 2, 2) })
    L.forEach((l, i) => { const e = l.at(-1), x0 = 540 - (e.x + e.w) / 2; l.forEach(w => { const p = map(t, w.at - .07, w.at + .11), s = k.big ? E.b(p, 1.6) : 1; if (p <= 0) return; A(Math.min(1, p * 2) * (1 - gone), () => { c.save(); c.translate(x0 + w.x + w.w / 2, y0 + i * lh - px * .3 + (k.big ? 0 : (1 - E.o(p)) * 14)); c.scale(lerp(.7, 1, s), lerp(.7, 1, s)); if (k.big) { c.shadowColor = 'rgba(3,22,30,.75)'; c.shadowBlur = 22; c.shadowOffsetY = 5 } txt(w.s, 0, px * .3, px, k.big ? (w.hi ? '#FFD65A' : '#FFFFFF') : '#FBF6EC', { w: wt, ...(k.big ? { st: 'rgba(4,28,38,.55)', sw: 13 } : {}) }); c.restore() }) }) })
  }
  // black, and the question
  if (t > Q.fam.at - .08 && t < REAL[0]) { const px = 132; ['Sounds', 'familiar?'].forEach((s, i) => { const p = E.o(map(t, Q.fam.w[i] - .06, Q.fam.w[i] + .16)); A(p, () => txt(s, 540, 880 + i * 140 + (1 - p) * 22, px, '#FBF6EC', { w: i ? 700 : 400 })) }) }
  // the recap, a word at a time, big
  const REC = [['r1', ['It', 'grew.']], ['r2', ['It', 'walked.']], ['r3', ['It', 'learned.']], ['r4', ['It', 'worked.']], ['r5', ['And it', null, 'followed', 'the', 'money.']]]
  REC.forEach(([id, ws], n) => { const q = Q[id], end = (Q[REC[n + 1]?.[0]] || Q.now).at - (n === 4 ? .30 : .07); if (t < q.at - .07 || t >= end) return; const big = id !== 'r5'
    if (big) { const px = 176, on = t >= q.w[1] - .05, p = E.b(map(t, (on ? q.w[1] : q.w[0]) - .05, (on ? q.w[1] : q.w[0]) + .11), 1.5); c.save(); c.translate(540, 1270); c.scale(lerp(.84, 1, p), lerp(.84, 1, p)); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; txt(on ? ws[1] : ws[0], 0, 60, px, '#FBF6EC'); c.restore() }
    else { const i = q.w.findLastIndex(x => t >= x - .05), j = i <= 1 ? 0 : i; if (i < 0) return; const p = E.b(map(t, q.w[j] - .05, q.w[j] + .1), 1.5); c.save(); c.translate(540, 1270); c.scale(lerp(.84, 1, p), lerp(.84, 1, p)); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; txt(ws[j], 0, 60, j === 4 ? 210 : 176, j === 4 ? '#E9AC57' : '#FBF6EC'); c.restore() } })
  // the year turns over
  if (t > Q.now.at - .1 && t < REAL[1]) { const T5 = Q.new.w[3], roll = map(t, T5 - .08, T5 + .40), px = 268; c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 50
    const pop = (at0, y, fn) => { const p = map(t, at0 - .06, at0 + .1), s = lerp(.86, 1, E.b(p, 1.5)); A(p * 2, () => { c.translate(540, y - 90); c.scale(s, s); c.translate(-540, -(y - 90)); fn(y) }) }
    pop(Q.now.at, 905, y => txt('2027', 540, y, px, '#FBF6EC', { ls: 4 })); c.font = F(80, 400); const ws = ['is', 'the', 'new'], m = ws.map(s => c.measureText(s + ' ').width), tw = m.reduce((a, b) => a + b, 0) - 22; let X = 540 - tw / 2; ws.forEach((s, i) => { A(map(t, Q.new.w[i] - .05, Q.new.w[i] + .1), () => txt(s, X, 1030, 80, '#FBF6EC', { w: 400, al: 'left' })); X += m[i] })
    pop(T5, 1290, y => txt(String(Math.round(2027 + 23 * E.o(roll))), 540, y, px, '#E9AC57', { ls: 4 })); c.restore() }
}
