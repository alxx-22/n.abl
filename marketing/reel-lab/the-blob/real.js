import { K, W, H, E, R, TAU, ctx, clamp, lerp, map, kf, mix, al, lin, rad, at, A, circ, ell, ring, rr, poly, path, ln, bez, clip, glow, blur, txt, cam, F, stars, spring, wob, nz } from './kit.js'
import { Q, HITS as HT, LENGTH } from './clock.js'
const FOOT = new URLSearchParams(location.search).get('foot') || '/foot/', cache = new Map()
const img = async u => { if (cache.has(u)) return cache.get(u); const i = new Image(); i.src = FOOT + u; await i.decode(); cache.set(u, i); if (cache.size > 90) cache.delete(cache.keys().next().value); return i }
const n4 = n => String(Math.max(1, Math.round(n))).padStart(4, '0')
const off = Object.assign(document.createElement('canvas'), { width: W, height: H }), o = off.getContext('2d')

/* ---------------------------------------------------------------- the recap: every shot here was filmed, and no two are of the same thing.
   [from, clip, first frame, frames in the clip, speed, zoom from, zoom to, focus x, focus y, exposure, whose it is] */
const a = i => Q[i].at - .13, w = (i, k) => Q[i].w[k] - .05
const SHOTS = [
  [HT.grew, 'rise', 1, 33, 1, 1.0, 1.10, 560, 760, 'contrast(1.18) brightness(.74)', 'NASA/JPL-Caltech'],
  [HT.walked, 'walk', 1, 37, 1, 1.05, 1.055, 560, 1750, 'contrast(1.2) brightness(.74)', 'Unitree H2'],
  [a('r3'), 'aisle', 1, 21, 1, 1.0, 1.10, 300, 960, 'contrast(1.2) brightness(.95) hue-rotate(-24deg) saturate(.75)', 'NASA'], [w('r3', 1) + .30, 'chip', 1, 21, 1, 1.0, 1.10, 540, 960, 'contrast(1.2) brightness(.85)', 'NASA'],
  [a('r4'), 'hands', 1, 33, 1, 1.0, 1.08, 540, 820, 'contrast(1.12) brightness(.92)', 'Unitree G1, RoboCOIN'],
  [HT.followed, 'screens', 1, 30, 1, 1.0, 1.10, 540, 700, 'contrast(1.15) brightness(.95)'], [w('r5', 2) - .04, 'nyse', 1, 24, 1, 1.05, 1.12, 540, 760, 'contrast(1.35) brightness(.70)'], [w('r5', 3) - .02, 'count', 4, 24, 1, 1.0, 1.10, 540, 900, 'contrast(1.3) brightness(.84)'], [HT.money, 'heap', 1, 30, 1, 1.0, 1.12, 540, 900, 'contrast(1.2) brightness(.80)'],
  [HT.swell, 'dusk', 1, 108, .9, 1.0, 1.10, 540, 900, 'contrast(1.1) brightness(.92)'], [HT.adapt]]
export const REAL = [SHOTS[0][0], SHOTS.at(-1)[0]], TURN = Q.new.w[3]
export const CUTS = SHOTS.map(s => [s[0], s[1]])
const grain = Array.from({ length: 4 }, (_, k) => { const g = Object.assign(document.createElement('canvas'), { width: 540, height: 960 }), x = g.getContext('2d'), d = x.createImageData(540, 960); let s = 9871 * (k + 1); for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const q = 128 + (s / 2147483647 - .5) * 150; d.data[i] = d.data[i + 1] = d.data[i + 2] = q; d.data[i + 3] = 255 } x.putImageData(d, 0, 0); return g })
const lit = Object.assign(document.createElement('canvas'), { width: W, height: H }), lx2 = lit.getContext('2d')
/* one look for all of it: the same cold cast, the same grain. a cut tears for four frames */
function look(t, k, col) { o.globalCompositeOperation = 'color'; o.globalAlpha = k; o.fillStyle = col; o.fillRect(0, 0, W, H); o.globalAlpha = .22; o.globalCompositeOperation = 'overlay'; o.drawImage(grain[Math.floor(t * 30) % 4], 0, 0, W, H); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over' }
function tear(t, g) {
  const c = ctx()
  if (g > 0) { c.drawImage(off, 0, 0); let y = 0, k = 0; const s = Math.floor(t * 30); while (y < H) { const h = 24 + R(k + s * 3) * 190, d = (R(k * 2 + s * 7) - .5) * 260 * g * (R(k + s) > .45 ? 1 : 0); if (d) c.drawImage(off, 0, y, W, h, d, y, W, h); if (R(k * 5 + s) > .86) { c.globalAlpha = .55 * g; c.fillStyle = k % 2 ? '#5CB8FF' : '#E9AC57'; c.fillRect(0, y, W, 5); c.globalAlpha = 1 } y += h; k++ } } else c.drawImage(off, 0, 0)
}
function shade() { const c = ctx(); c.fillStyle = lin(0, 0, 0, H, ['rgba(6,14,18,.45)', [.22, 'rgba(6,14,18,0)'], [.5, 'rgba(6,14,18,0)'], [.72, 'rgba(6,14,18,.62)'], 'rgba(6,14,18,.86)']); c.fillRect(0, 0, W, H); c.fillStyle = rad(540, 860, 1250, ['rgba(4,10,14,0)', [.42, 'rgba(4,10,14,0)'], 'rgba(4,10,14,.72)']); c.fillRect(0, 0, W, H) }
export async function recap(t) {
  const c = ctx(), i = SHOTS.findLastIndex(s => t >= s[0]), [t0, clipN, f0, N, sp, z0, z1, fx, fy, gr, who] = SHOTS[i], t1 = SHOTS[i + 1][0], p = (t - t0) / (t1 - t0), im = await img(`seq/${clipN}/${n4(Math.min(N, f0 + (t - t0) * 30 * sp))}.jpg`), z = lerp(z0, z1, p), last = i === SHOTS.length - 2
  const place = (x, flt) => { x.setTransform(1, 0, 0, 1, 0, 0); x.filter = flt; x.drawImage(im, fx - fx * z, fy - fy * z, W * z, H * z); x.filter = 'none' }
  place(o, gr)
  look(t, last ? .62 : .34, last ? '#125066' : '#1B4C58')
  if (last && t > TURN - .1) await wake(t, place)
  tear(t, clamp(1 - (t - t0) / .13) * (i === 0 ? 1 : .9)); shade()
  if (!last) A(.92, () => { c.shadowColor = 'rgba(4,10,14,.95)'; c.shadowBlur = 14; circ(76, 314, 9, '#FF5A36'); txt('Real footage', 98, 328, 36, '#FBF6EC', { w: 400, al: 'left' }); if (who) A(.7, () => txt(who, 98, 366, 26, '#FBF6EC', { w: 400, al: 'left' })) })
}
/* 2050: the windows of a real city turn its green, from the street up. then it opens its eyes. this shot is never called real */
async function wake(t, place) {
  const up = map(t, TURN - .02, TURN + .62), Y = lerp(1950, 60, E.io(up)); place(lx2, 'grayscale(1) contrast(4.6) brightness(.92)')
  lx2.globalCompositeOperation = 'multiply'; lx2.fillStyle = '#A6F24B'; lx2.fillRect(0, 0, W, H); const m = lx2.createLinearGradient(0, Y - 120, 0, Y + 160); m.addColorStop(0, '#000'); m.addColorStop(1, '#fff'); lx2.fillStyle = m; lx2.fillRect(0, 0, W, H); lx2.globalCompositeOperation = 'source-over'
  o.save(); const m2 = o.createLinearGradient(0, Y - 120, 0, Y + 160); m2.addColorStop(0, 'rgba(28,110,60,0)'); m2.addColorStop(1, 'rgba(28,110,60,.75)'); o.globalCompositeOperation = 'color'; o.fillStyle = m2; o.fillRect(0, 0, W, H); o.globalCompositeOperation = 'screen'; o.drawImage(lit, 0, 0); o.filter = 'blur(26px)'; o.drawImage(lit, 0, 0); o.restore()
  const k = map(t, HT.eyes - .02, HT.eyes + .13), bl = 1 - Math.max(0, 1 - Math.abs(t - HT.eyes - .46) / .07); if (k > 0) { o.save(); o.globalCompositeOperation = 'screen'; for (const d of [-1, 1]) { const X = 540 + d * 170; let q = o.createRadialGradient(X, 520, 0, X, 520, 250); q.addColorStop(0, `rgba(190,245,110,${.50 * k})`); q.addColorStop(1, 'rgba(120,220,80,0)'); o.fillStyle = q; o.fillRect(X - 260, 260, 520, 520) } o.restore(); for (const d of [-1, 1]) { const X = 540 + d * 170, h = 92 * E.o(k) * (1 - .94 * (1 - bl)); o.save(); o.filter = 'blur(2px)'; o.fillStyle = '#DDFBA6'; o.beginPath(); o.ellipse(X, 520, 78, h, 0, 0, TAU); o.fill(); o.fillStyle = '#062418'; o.beginPath(); o.ellipse(X, 532, 36, h * .46, 0, 0, TAU); o.fill(); o.fillStyle = 'rgba(255,255,255,.9)'; o.beginPath(); o.ellipse(X - 12, 532 - h * .2, 9, Math.min(9, h * .12), 0, 0, TAU); o.fill(); o.restore() } }
}

/* ---------------------------------------------------------------- adapt, or get left behind.
   a train comes in. it goes, and somebody is still standing there. the lights go off, and then there is another train */
const P1 = HT.adapt + .55, GONE = HT.hush, OFF = [HT.chord - .52, HT.chord - .34, HT.chord - .15]
const LX = [[22, 893], [33, 884], [49, 871], [57, 862], [65, 845], [73, 813]], LY = [[22, 950], [33, 953], [49, 965], [57, 976], [65, 994], [73, 1021]]      // where its headlight is, by frame
const headlight = t => clamp((t - HT.chord) / .80, 0, 1.4) * 40 + 24
export async function station(t) {
  const c = ctx(), put = (im, flt, x, y, z, w = W, h = H) => { o.setTransform(1, 0, 0, 1, 0, 0); o.fillStyle = '#04070A'; o.fillRect(0, 0, W, H); o.filter = flt; o.drawImage(im, x, y, w * z, h * z); o.filter = 'none' }
  if (t < P1) {                                                                // it comes in
    const z = lerp(1.0, 1.14, (t - HT.adapt) / (P1 - HT.adapt)); put(await img(`seq/doors/${n4(4 + (t - HT.adapt) * 30 * 1.6)}.jpg`), 'contrast(1.22) brightness(1.08)', 840 - 840 * z, 900 - 900 * z, z); look(t, .42, '#1B4C58'); tear(t, clamp(1 - (t - HT.adapt) / .13))
  } else if (t < HT.chord) {                                                   // it goes. full frame while it passes, then back, until there is only the platform and the dark around it
    const src = kf(t, [[P1, 9.80], [GONE, 10.42, 'l'], [GONE + .35, 10.60, 'l'], [HT.chord, 11.05, 'l']]), z = kf(t, [[P1, 1.92], [GONE - .16, 1.80, 'l'], [GONE + .42, .97, 'o'], [HT.chord, .93, 'l']]), fx = kf(t, [[P1, 960], [GONE - .16, 980, 'l'], [GONE + .42, 1100, 'o'], [HT.chord, 1096, 'l']])
    const X = x => 540 + (x - fx) * z, Y = y => 860 + (y - 480) * z; put(await img(`seq/leave/${n4(Math.min(108, 1 + (src - 9.6) * 75))}.jpg`), 'contrast(1.28) brightness(1.02)', X(0), Y(0), z, 1920, 1080)
    const e = o.createLinearGradient(0, Y(0), 0, Y(1080)); for (const [k, q] of [[0, 1], [.09, 0], [.80, 0], [.97, 1]]) e.addColorStop(k, `rgba(4,7,10,${q})`); o.fillStyle = e; o.fillRect(0, Y(0) - 2, W, 1080 * z + 4)          // the shot's own black runs on to the edges of the frame
    // the platform's lights go off, the far end first. for a moment there is only the one over them
    const px = X(kf(t, [[GONE, 850], [HT.chord, 780, 'l']])), py = Y(500), d = OFF.map((x, i) => t < x ? 0 : t < x + .034 ? .35 : t < x + .067 ? .75 : t < x + .1 ? .55 : 1)
    if (d[0]) { const g = o.createLinearGradient(X(1010), 0, X(1160), 0); g.addColorStop(0, 'rgba(4,7,10,0)'); g.addColorStop(1, `rgba(4,7,10,${.95 * d[0]})`); o.fillStyle = g; o.fillRect(0, 0, W, H) }
    if (d[1]) { const g = o.createRadialGradient(px, py, 60, px, py, 330); g.addColorStop(0, 'rgba(4,7,10,0)'); g.addColorStop(1, `rgba(4,7,10,${.96 * d[1]})`); o.fillStyle = g; o.fillRect(0, 0, W, H) }
    if (d[2]) { o.fillStyle = `rgba(4,7,10,${d[2]})`; o.fillRect(0, 0, W, H) }
    look(t, .34, '#1B4C58'); tear(t, clamp(1 - (t - P1) / .13) * .9)
  } else {                                                                     // the next one. in, through its light
    const k = headlight(t), q = L => { const i = Math.max(1, L.findIndex(p => p[0] >= k)); return k >= 73 ? L.at(-1)[1] : lerp(L[i - 1][1], L[i][1], (k - L[i - 1][0]) / (L[i][0] - L[i - 1][0])) }, L0 = HT.chord + .80
    const z = kf(t, [[HT.chord, 1.5], [HT.chord + .38, 1.8, 'l'], [L0 + .1, 7, 'i']]), dx = kf(t, [[HT.chord, 806], [HT.chord + .38, 758, 'l'], [L0 - .02, 540, 's']]), dy = kf(t, [[HT.chord, 900], [L0 - .02, 800, 's']]), warm = E.s(map(t, HT.chord + .28, L0)), up = map(t, HT.chord - .01, HT.chord + .12)
    put(await img(`seq/next/${n4(Math.min(90, k))}.jpg`), `contrast(1.5) brightness(${lerp(.30, .80, up).toFixed(3)})${z > 2.6 ? ` blur(${((z - 2.6) * 2.2).toFixed(1)}px)` : ''}`, dx - q(LX) * z, dy - q(LY) * z, z)
    look(t, lerp(.45, .78, warm), warm > .5 ? '#A8620F' : '#1B4C58')
    c.drawImage(off, 0, 0); const f = .9 + .1 * Math.sin(t * 61); glow(dx, dy, 150 + 520 * warm, mix('#D9F1FF', '#E9AC57', warm), (.55 * up + .35 * warm) * f); glow(dx, dy, 60 + 150 * warm, mix('#FFFFFF', '#FFE9C4', warm), (.7 * up + .3 * warm) * f)
  }
  shade()
}

/* ---------------------------------------------------------------- the light, then leaves, then the leaf */
const LEAF = 'M8 8H42A34 34 0 0 1 76 42V76H42A34 34 0 0 1 8 42Z', CREAM = '#FBF6EC', AMB = '#E9AC57', OVER = '#A8620F', leafP = new Path2D(LEAF)
export const BL = { L0: HT.chord + .80, WASH: HT.chord + 1.04, FOLD: HT.chord + 1.42, LAND: HT.chord + 1.76 }, STOP = Q.you.end + .06
export async function bloom(t) {
  const c = ctx(), { L0, WASH, FOLD, LAND } = BL, out = map(t, L0 - .02, L0 + .36)
  c.fillStyle = '#0E0C0A'; c.fillRect(0, 0, W, H)
  if (out < 1) { await station(t); c.fillStyle = `rgba(14,12,10,${E.s(out)})`; c.fillRect(0, 0, W, H) }
  // the site's own light comes up behind the mark
  const li = map(t, WASH, LAND + .6); A(li, () => { c.globalCompositeOperation = 'screen'; c.fillStyle = rad(860, 1500, 1000, ['rgba(233,172,87,.34)', 'rgba(168,98,15,.12)', 'rgba(168,98,15,0)']); c.fillRect(0, 0, W, H); c.fillStyle = rad(120, 260, 900, ['rgba(58,168,255,.20)', 'rgba(58,168,255,.06)', 'rgba(58,168,255,0)']); c.fillRect(0, 0, W, H) })
  const fold = E.io(map(t, FOLD, FOLD + .34)), land = E.io(map(t, FOLD + .30, LAND + .2)), spin = lerp(45, 0, fold) + (1 - map(t, L0, FOLD)) * -10, u = lerp(lerp(4.9, 5.0, fold), 3.5, land), px = lerp(540, 540 + 25 * u * fold, 1), py = lerp(800, 690 + 25 * u, Math.max(fold * .5, land))
  const M = (ang, k) => new DOMMatrix().translate(px, py).rotate(spin + ang).scale(u * k).translate(-75, -75)
  const still = t < WASH + .42 ? await img(`seq/doors/${n4(Math.min(130, 36 + (t - L0) * 30 * 1.6))}.jpg`) : null            // the train runs on inside the leaves
  const leaves = [[-88, .10], [88, .16], [0, 0]]
  for (const [turn, dl] of leaves) {
    const k = E.oo(map(t, L0 + dl, L0 + dl + .42)) * lerp(.9, 1, fold), an = turn * (1 - fold), tone = turn ? lerp(.70, 1, fold) : 1; if (k < .01) continue
    const p = new Path2D(); p.addPath(leafP, M(an, k)); c.save(); c.clip(p)
    if (still) { c.save(); c.filter = 'brightness(1.9) contrast(1.1) sepia(.75) saturate(1.5)'; c.drawImage(still, px - 620, py - 1010, 1242, 2208); c.restore() }
    // colour runs out from the middle and leaves cream
    const wr = E.io(map(t, WASH + dl * .4, WASH + dl * .4 + .36)) * 640; if (wr > 1) { c.save(); c.beginPath(); c.arc(px, py, wr, 0, TAU); c.clip(); c.fillStyle = turn ? mix('#0E0C0A', CREAM, tone) : CREAM; c.fillRect(0, 0, W, H); c.restore() }
    c.restore()
    if (still) { c.save(); c.globalAlpha = 1 - map(t, WASH, WASH + .4); c.strokeStyle = 'rgba(255,220,160,.75)'; c.lineWidth = 3; c.stroke(p); c.restore() }
  }
  const dk = E.b(map(t, L0 - .06, L0 + .24), 2.2), dm = new DOMMatrix().translate(px, py).rotate(spin).scale(u * dk).translate(-75, -75), ds = new Path2D(), sq = new Path2D(), ov = new Path2D(); sq.rect(58, 58, 34, 34); ds.addPath(sq, dm); glow(px, py, 330, '#FFB95E', .5 * map(t, L0 - .1, L0 + .2) * (1 - land * .7)); c.fillStyle = AMB; c.fill(ds)
  const oq = new Path2D(); oq.rect(58, 58, 18, 18); ov.addPath(oq, dm); A(map(fold, .7, 1), () => { c.fillStyle = OVER; c.fill(ov) })
  endline(t)
}
function endline(t) {
  const px = 96, f = 100, show = (x0, hard) => hard ? E.oo(map(t, x0 - .04, x0 + .16)) : E.o(map(t, x0 - .04, x0 + .42)), rowY = [1130, 1250], c = ctx()
  const row = (parts, y, hard) => { let w = 0; const m = parts.map(([s, wt, , , fam, k]) => { c.font = F(px * (k || 1), wt, fam); const x = c.measureText(s).width; w += x; return x }); let x = 540 - w / 2; parts.forEach(([s, wt, col, at0, fam, k, gl], i) => { const p = show(at0, hard); A(p, () => { if (gl) { c.save(); c.shadowColor = gl; c.shadowBlur = 34; txt(s, x, y + (1 - p) * 26, px * (k || 1), col, { w: wt, al: 'left', f: fam }); c.restore() } txt(s, x, y + (1 - p) * 26, px * (k || 1), col, { w: wt, al: 'left', f: fam }) }); x += m[i] }) }
  row([['AI', f, '#8FCBFF', Q.ai.w[0], , , 'rgba(92,184,255,.65)'], [' keeps', f, CREAM, Q.ai.w[1]], [' changing.', f, CREAM, Q.ai.w[2]]], rowY[0]); row([['So ', f, CREAM, Q.you.w[0]], ['can ', f, CREAM, Q.you.w[1]], ['you', 'i', AMB, Q.you.w[2], 'ISerif', 1.12, 'rgba(233,172,87,.6)'], ['.', f, CREAM, Q.you.w[2]]], rowY[1], 1)
  A(map(t, STOP - .02, STOP + .10) * .92, () => txt('n.abl', 540, 1400, 64, CREAM, { w: 400 }))
}
