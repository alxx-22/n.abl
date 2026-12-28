import { E, ctx, lerp, map, A, F, txt } from '../the-blob/kit.js'
import { CUES, Q, w, T } from './clock.js'
/* what is on screen, word for word; *word* is picked out. the button on the phone says "Maybe tomorrow" itself */
const SAY = { y: 'One night in *2022,*', rang: 'something rang your *doorbell.*', small: 'It was *small.*', green: 'It was *green.*', case: 'And it had packed a *suitcase.*', help: 'It said it could *help.*', seven: 'It had *seven* *fingers.*', back: 'Tomorrow, it came *back.*', fixed: 'It had *fixed* its fingers.', paint: 'The next day, it could *paint.*', tax: 'Then it did your *tax* *return* on the doorstep.',
  rain: 'It came back in the *rain.*', snow: 'It came back in the *snow.*', xmas: 'It came back on *Christmas* *Day.*', big: 'And every time you looked, it was a little bit *bigger.*', morn: 'Then, one morning,', noring: "it *didn't* *ring.*", open: 'So you opened the *door.*', next: 'It was *next* *door.*', come: 'Next door had said: *come* *in.*', h1: 'So had the house *after* *that.*', h2: 'And the house *after* *that.*', angry: "It wasn't *angry.*", stop: 'It just *stopped* *asking.*' }
const CAP = CUES.filter(q => SAY[q.id]).map((q, i, L) => ({ a: q.at, z: Math.min(q.end + .26, L[i + 1] ? L[i + 1].at - .07 : 99, T.black), ws: SAY[q.id].split(' ').map((s, k) => ({ s: s.replace(/\*/g, ''), hi: s.includes('*'), at: q.w[k] })) }))
for (const [a, b] of [['said', 'back']]) CAP.forEach(k => { if (k.a < Q[a].at && k.z > T.s1) k.z = T.s1 })
CAP.forEach(k => { for (const x of [T.s2, T.s3]) if (k.a < x && k.z > x) k.z = x })
function lines(ws, max) { const c = ctx(), m = ws.map(q => c.measureText(q.s).width), sp = c.measureText(' ').width, tot = m.reduce((a, b) => a + b + sp, -sp), n = Math.ceil(tot / max), goal = tot / n + 30, L = [[]]; let x = 0; ws.forEach((q, i) => { if (x && (x + m[i] > max || (x + m[i] * .5 > goal && L.length < n))) { L.push([]); x = 0 } L.at(-1).push({ ...q, x, w: m[i] }); x += m[i] + sp }); return L }
const CREAM = '#FBF6EC', AMB = '#E9AC57'
const say = (s, x, y, px, wt, at0, col = CREAM) => { const p = map(ctx().T, at0 - .06, at0 + .09), z = lerp(.86, 1, E.b(p, 1.5)); if (p > 0) A(p * 2, () => { const c = ctx(); c.translate(x, y - px * .34); c.scale(z, z); c.shadowColor = 'rgba(4,7,10,.75)'; c.shadowBlur = 46; txt(s, 0, px * .34, px, col, { w: wt }) }) }
const line = (y, parts) => { const c = ctx(), m = parts.map(([s, px, wt]) => { c.font = F(px, wt); return c.measureText(s).width }), gap = 26, tot = m.reduce((a, b) => a + b + gap, -gap); let x = 540 - tot / 2; parts.forEach(([s, px, wt, a0, col], i) => { say(s, x + m[i] / 2, y, px, wt, a0, col); x += m[i] + gap }) }
export function words(t) {
  const c = ctx(), k = CAP.find(q => t >= q.a - .06 && t < q.z); c.T = t
  if (k) {
    const px = 74; c.font = F(px, 700); const L = lines(k.ws, 840), lh = px * 1.2, y0 = 1392 - (L.length - 1) * lh, gone = map(t, k.z - .08, k.z)
    A(.55 * map(t, k.a - .06, k.a + .1) * (1 - gone), () => { const wd = Math.max(...L.map(l => l.at(-1).x + l.at(-1).w)) / 2 + 150, y = y0 + (L.length - 1) * lh / 2 - px * .3; c.translate(540, y); c.scale(wd, L.length * lh / 2 + 80); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(3,22,30,.95)'); g.addColorStop(.55, 'rgba(3,22,30,.62)'); g.addColorStop(1, 'rgba(3,22,30,0)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2) })
    L.forEach((l, i) => { const e = l.at(-1), x0 = 540 - (e.x + e.w) / 2; l.forEach(q => { const p = map(t, q.at - .07, q.at + .11), s = E.b(p, 1.6); if (p > 0) A(Math.min(1, p * 2) * (1 - gone), () => { c.translate(x0 + q.x + q.w / 2, y0 + i * lh - px * .3); c.scale(lerp(.7, 1, s), lerp(.7, 1, s)); c.shadowColor = 'rgba(3,22,30,.75)'; c.shadowBlur = 22; c.shadowOffsetY = 5; txt(q.s, 0, px * .3, px, q.hi ? '#FFD65A' : '#FFFFFF', { w: 700, st: 'rgba(4,28,38,.55)', sw: 13 }) }) }) })
  }
  if (t < T.r1) return
  for (const [id, s, a, b] of [['wrote', 'wrote.', T.r1, T.r2], ['drew', 'drew.', T.r2, T.r3], ['spoke', 'spoke.', T.r3, T.r4], ['worked', 'worked.', T.r4, T.ys]]) if (t >= a && t < b) { const on = t >= w(id, 1) - .05, x = w(id, on ? 1 : 0), p = E.b(map(t, x - .05, x + .11), 1.5); c.save(); c.translate(540, 1270); c.scale(lerp(.84, 1, p), lerp(.84, 1, p)); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; txt(on ? s : 'It', 0, 60, 176, CREAM); c.restore() }
  if (t >= T.ys && t < T.sun) { line(1190, [['You', 92, 400, w('ys', 0)], ['said', 92, 400, w('ys', 1)]]); say('tomorrow.', 540, 1346, 172, 700, w('ys', 2)) }
  if (t >= T.sun && t < T.door) { line(1160, [['This', 128, 400, w('this', 0)], ['is', 128, 700, w('this', 1), AMB]]); say('tomorrow.', 540, 1346, 194, 700, w('this', 2), AMB) }
  if (t >= T.door && t < T.left) { line(1190, [['Open', 92, 400, w('door', 0)], ['the', 92, 400, w('door', 1)]]); say('door.', 540, 1380, 236, 700, w('door', 2)) }
  if (t >= T.left && t < T.line + .2) A(1 - map(t, T.line - .1, T.line + .16), () => { line(1230, [['Or', 88, 400, w('left', 0)], ['get', 88, 400, w('left', 1)]]); line(1384, [['left', 160, 700, w('left', 2)], ['behind.', 160, 700, w('left', 3)]]) })
}
