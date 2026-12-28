/* What was really filmed, the door, and the logo. The four words are cold. Tomorrow is warm, and it stays warm to the end. */
import { K, W, H, E, R, TAU, ctx, clamp, lerp, map, kf, mix, lin, rad, A, circ, ring, poly, glow, txt, F, wob } from '../the-blob/kit.js'
import { sheet } from '../the-blob/scale.js'
import { Q, w, T, RINGS, LENGTH } from './clock.js'
const FOOT = new URLSearchParams(location.search).get('foot') || '/foot/', cache = new Map(), CREAM = '#FBF6EC', AMB = '#E9AC57', OVER = '#A8620F'
const img = async u => { if (cache.has(u)) return cache.get(u); const i = new Image(); i.src = FOOT + u; await i.decode(); cache.set(u, i); if (cache.size > 90) cache.delete(cache.keys().next().value); return i }
const n4 = n => String(Math.max(1, Math.round(n))).padStart(4, '0'), off = sheet(W, H), o = off.getContext('2d')
/* [from, clip, frames in it, zoom from, zoom to, focus x, focus y, exposure, how cold] */
const SHOTS = [
  [T.r1, 'gpt', 36, 1.0, 1.12, 560, 760, 'contrast(1.25) brightness(1.12)', .42], [T.r2, 'eyes', 36, 1.0, 1.12, 520, 420, 'contrast(1.22) brightness(1.10)', .55], [T.r3, 'voice', 36, 1.02, 1.16, 520, 780, 'contrast(1.30) brightness(1.55)', .55], [T.r4, 'shirt', 43, 1.0, 1.05, 560, 900, 'contrast(1.22) brightness(.80)', .42],
  [T.ys, 'wake', 54, 1.0, 1.08, 560, 620, 'contrast(1.12) brightness(.92)', .42], [T.sun, 'car', 78, 1.0, 1.07, 560, 540, 'contrast(1.10) brightness(1.02) saturate(1.05)', 0], [T.door]]
export const CUTS = SHOTS.map(s => s[0])
const grain = Array.from({ length: 4 }, (_, k) => { const g = Object.assign(document.createElement('canvas'), { width: 540, height: 960 }), x = g.getContext('2d'), d = x.createImageData(540, 960); let s = 9871 * (k + 1); for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const q = 128 + (s / 2147483647 - .5) * 150; d.data[i] = d.data[i + 1] = d.data[i + 2] = q; d.data[i + 3] = 255 } x.putImageData(d, 0, 0); return g })
function look(t, k, col) { o.setTransform(1, 0, 0, 1, 0, 0); if (k) { o.globalCompositeOperation = 'color'; o.globalAlpha = k; o.fillStyle = col; o.fillRect(0, 0, W, H) } o.globalAlpha = .20; o.globalCompositeOperation = 'overlay'; o.drawImage(grain[Math.floor(t * 30) % 4], 0, 0, W, H); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over' }
function tear(t, g) { const c = ctx(); c.drawImage(off, 0, 0); if (g <= 0) return; let y = 0, k = 0; const s = Math.floor(t * 30); while (y < H) { const h = 24 + R(k + s * 3) * 190, d = (R(k * 2 + s * 7) - .5) * 260 * g * (R(k + s) > .45 ? 1 : 0); if (d) c.drawImage(off, 0, y, W, h, d, y, W, h); if (R(k * 5 + s) > .86) { c.globalAlpha = .55 * g; c.fillStyle = k % 2 ? '#5CB8FF' : AMB; c.fillRect(0, y, W, 5); c.globalAlpha = 1 } y += h; k++ } }
function shade() { const c = ctx(); c.fillStyle = lin(0, 0, 0, H, ['rgba(6,14,18,.45)', [.22, 'rgba(6,14,18,0)'], [.5, 'rgba(6,14,18,0)'], [.72, 'rgba(6,14,18,.62)'], 'rgba(6,14,18,.86)']); c.fillRect(0, 0, W, H); c.fillStyle = rad(540, 860, 1250, ['rgba(4,10,14,0)', [.42, 'rgba(4,10,14,0)'], 'rgba(4,10,14,.72)']); c.fillRect(0, 0, W, H) }
const place = (im, flt, z, fx, fy) => { o.setTransform(1, 0, 0, 1, 0, 0); o.filter = flt; o.drawImage(im, fx - fx * z, fy - fy * z, W * z, H * z); o.filter = 'none' }
export async function recap(t) {
  const i = SHOTS.findLastIndex(s => t >= s[0]), [t0, clip, N, z0, z1, fx, fy, gr, cold] = SHOTS[i], t1 = SHOTS[i + 1][0], p = (t - t0) / (t1 - t0), car = clip === 'car'
  place(await img(`seq/${clip}/${n4(Math.min(N, 1 + (t - t0) * 30))}.jpg`), gr, lerp(z0, z1, p), fx, fy); look(t, cold, '#1B4C58'); tear(t, car ? 0 : clamp(1 - (t - t0) / .13) * (i ? .9 : 1)); shade()
  if (car) { const f = 1 - map(t, t0, t0 + .22), c = ctx(); c.fillStyle = lin(0, 0, 0, 620, ['rgba(6,10,14,.72)', [.7, 'rgba(6,10,14,.45)'], 'rgba(6,10,14,0)']); c.fillRect(0, 0, W, 620); glow(760, 740, 760, '#FFC46B', .20); A(f * .50, () => { c.fillStyle = '#FFE1A8'; c.fillRect(0, 0, W, H) }); A(.62, () => { c.shadowColor = 'rgba(4,10,14,.95)'; c.shadowBlur = 10; txt('Filmed by JJRicks Studios, CC BY 3.0', 540, 1428, 25, CREAM, { w: 400 }) }) }
  else if (i < 4) A(.92, () => { const c = ctx(); c.shadowColor = 'rgba(4,10,14,.95)'; c.shadowBlur = 14; circ(76, 314, 9, '#FF5A36'); txt('Real footage', 98, 328, 36, CREAM, { w: 400, al: 'left' }) })
}
/* the same door, both ways. it opens; then it shuts, until there is one line of light */
export async function door(t) {
  const n = t < T.left ? kf(t, [[T.door, 128], [T.door + .85, 52, 'o'], [T.left, 46, 'l']]) : kf(t, [[T.left, 46], [T.left + .30, 54, 'l'], [T.left + 1.62, 140, 'io'], [T.left + 2.06, 150, 'l']]), z = t < T.left ? lerp(1.02, 1.10, E.o(map(t, T.door, T.left))) : lerp(1.10, 1.02, E.s(map(t, T.left, T.line)))
  place(await img(`seq/door/${n4(n)}.jpg`), 'contrast(1.30) brightness(2.0) saturate(1.25)', z, 620, 800); look(t, .30, '#8A5A1E'); tear(t, 0); shade()
  const open = map(n, 140, 60); glow(650, 700, 760, '#FFC46B', .26 * open)
}
/* ---------------------------------------------------------------- the line of light draws in to the amber dot. a doorbell, if you like. then the leaves */
const leafP = new Path2D('M8 8H42A34 34 0 0 1 76 42V76H42A34 34 0 0 1 8 42Z'), BL = { L0: T.on + .12, WASH: T.on + .36, FOLD: T.on + .82, LAND: T.on + 1.16 }, STOP = Q.you.end + .02
export async function bloom(t) {
  const c = ctx(), { L0, WASH, FOLD, LAND } = BL; c.fillStyle = '#0E0C0A'; c.fillRect(0, 0, W, H)
  const dark = map(t, T.line + .02, T.line + .12); if (dark < 1) { place(await img('seq/door/0150.jpg'), 'contrast(1.30) brightness(2.0) saturate(1.25)', 1.02, 620, 800); look(t, .30, '#8A5A1E'); A(1 - dark, () => { tear(t, 0); shade() }) }
  const li = map(t, WASH, LAND + .6); A(li, () => { c.globalCompositeOperation = 'screen'; c.fillStyle = rad(860, 1500, 1000, ['rgba(233,172,87,.34)', 'rgba(168,98,15,.12)', 'rgba(168,98,15,0)']); c.fillRect(0, 0, W, H); c.fillStyle = rad(120, 260, 900, ['rgba(58,168,255,.20)', 'rgba(58,168,255,.06)', 'rgba(58,168,255,0)']); c.fillRect(0, 0, W, H) })
  const fold = E.io(map(t, FOLD, FOLD + .34)), land = E.io(map(t, FOLD + .30, LAND + .2)), spin = lerp(45, 0, fold) + (1 - map(t, L0, FOLD)) * -10, u = lerp(lerp(4.9, 5.0, fold), 3.5, land), px = lerp(540, 540 + 25 * u * fold, 1), py = lerp(800, 690 + 25 * u, Math.max(fold * .5, land)), M = (ang, k) => new DOMMatrix().translate(px, py).rotate(spin + ang).scale(u * k).translate(-75, -75)
  for (const [turn, dl] of [[-88, .10], [88, .16], [0, 0]]) {
    const k = E.oo(map(t, L0 + dl, L0 + dl + .42)) * lerp(.9, 1, fold), an = turn * (1 - fold), tone = turn ? lerp(.70, 1, fold) : 1; if (k < .01) continue; const p = new Path2D(); p.addPath(leafP, M(an, k)); c.save(); c.clip(p)
    c.fillStyle = rad(px, py, 74 * u, ['#FFD79A', [.35, 'rgba(233,172,87,.85)'], 'rgba(168,98,15,.30)']); c.fillRect(0, 0, W, H); const wr = E.io(map(t, WASH + dl * .4, WASH + dl * .4 + .36)) * 640; if (wr > 1) { c.save(); c.beginPath(); c.arc(px, py, wr, 0, TAU); c.clip(); c.fillStyle = turn ? mix('#0E0C0A', CREAM, tone) : CREAM; c.fillRect(0, 0, W, H); c.restore() } c.restore()
  }
  // the light: from the gap in the door to the dot
  const g = E.io(map(t, T.line + .02, T.on + .16)), bell = RINGS[4], push = Math.max(1 - Math.abs(t - bell - .05) / .09, 0) + Math.max(1 - Math.abs(t - bell - .36) / .09, 0), dk = 1 - .13 * push, dm = new DOMMatrix().translate(px, py).rotate(spin).scale(u).translate(-75, -75), q = (x, y) => { const v = dm.transformPoint(new DOMPoint(75 + (x - 75) * dk, 75 + (y - 75) * dk)); return [v.x, v.y] }
  const gap = [[870, 0], [880, 0], [798, 1920], [788, 1920]], sq = [q(58, 58), q(92, 58), q(92, 92), q(58, 92)], on = map(t, T.line - .02, T.line + .04); glow(px, py, 620, AMB, .34 * g * (1 - fold)); glow(lerp(850, px, g), py, 330, '#FFB95E', (.25 + .45 * g) * on * (1 - land * .75))
  for (const k of [0, 1]) { const r = map(t, bell + .05 + k * .31, bell + .75 + k * .31); if (r > 0 && r < 1) A((1 - r) * .6, () => ring(px, py, lerp(17 * u, 300, E.o(r)), 5, AMB)) }
  A(on, () => poly(gap.map((v, i) => [lerp(v[0], sq[i][0], g), lerp(v[1], sq[i][1], g)]), mix('#FFE3B0', AMB, g))); const ov = [q(58, 58), q(76, 58), q(76, 76), q(58, 76)]; A(map(fold, .7, 1), () => poly(ov, OVER)); endline(t)
}
function endline(t) {
  const px = 96, f = 100, show = (x0, hard) => hard ? E.oo(map(t, x0 - .04, x0 + .16)) : E.o(map(t, x0 - .04, x0 + .42)), c = ctx()
  const row = (parts, y, hard) => { const m = parts.map(([s, wt, , , fam, k]) => { c.font = F(px * (k || 1), wt, fam); return c.measureText(s).width }); let x = 540 - m.reduce((a, b) => a + b, 0) / 2; parts.forEach(([s, wt, col, at0, fam, k, gl], i) => { const p = show(at0, hard); A(p, () => { if (gl) { c.save(); c.shadowColor = gl; c.shadowBlur = 34; txt(s, x, y + (1 - p) * 26, px * (k || 1), col, { w: wt, al: 'left', f: fam }); c.restore() } txt(s, x, y + (1 - p) * 26, px * (k || 1), col, { w: wt, al: 'left', f: fam }) }); x += m[i] }) }
  row([['AI', f, '#8FCBFF', w('ai', 0), , , 'rgba(92,184,255,.65)'], [' keeps', f, CREAM, w('ai', 1)], [' changing.', f, CREAM, w('ai', 2)]], 1130); row([['So ', f, CREAM, w('you', 0)], ['can ', f, CREAM, w('you', 1)], ['you', 'i', AMB, w('you', 2), 'ISerif', 1.12, 'rgba(233,172,87,.6)'], ['.', f, CREAM, w('you', 2)]], 1250, 1)
  A(map(t, STOP - .02, STOP + .10) * .92, () => txt('n.abl', 540, 1400, 64, CREAM, { w: 400 }))
}
