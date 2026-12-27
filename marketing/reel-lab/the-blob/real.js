import { K, W, H, E, R, TAU, ctx, clamp, lerp, map, kf, mix, al, lin, rad, at, A, circ, ell, ring, rr, poly, path, ln, bez, clip, glow, blur, txt, cam, F, stars, spring, wob, nz } from './kit.js'
import { Q, LENGTH } from './clock.js'
const FOOT = new URLSearchParams(location.search).get('foot') || '/foot/', cache = new Map()
const img = async u => { if (cache.has(u)) return cache.get(u); const i = new Image(); i.src = FOOT + u; await i.decode(); cache.set(u, i); if (cache.size > 90) cache.delete(cache.keys().next().value); return i }
const n4 = n => String(Math.max(1, Math.round(n))).padStart(4, '0')
const off = Object.assign(document.createElement('canvas'), { width: W, height: H }), o = off.getContext('2d')

/* ---------------------------------------------------------------- the recap: every shot here was filmed, and no two are of the same thing.
   [from, clip, first frame, frames in the clip, speed, zoom from, zoom to, focus x, focus y, exposure, whose it is] */
const a = i => Q[i].at - .07, w = (i, k) => Q[i].w[k] - .05
const SHOTS = [
  [a('r1'), 'rise', 1, 33, 1, 1.0, 1.10, 560, 760, 'contrast(1.18) brightness(.74)', 'NASA/JPL-Caltech'],
  [a('r2'), 'walk', 1, 37, 1, 1.05, 1.055, 560, 1750, 'contrast(1.2) brightness(.74)', 'Unitree H2'],
  [a('r3'), 'aisle', 1, 21, 1, 1.0, 1.10, 300, 960, 'contrast(1.2) brightness(.95) hue-rotate(-24deg) saturate(.75)', 'NASA'], [w('r3', 1) + .30, 'chip', 1, 21, 1, 1.0, 1.10, 540, 960, 'contrast(1.2) brightness(.85)', 'NASA'],
  [a('r4'), 'hands', 1, 33, 1, 1.0, 1.08, 540, 820, 'contrast(1.12) brightness(.92)', 'Unitree G1, RoboCOIN'],
  [a('r5'), 'screens', 1, 30, 1, 1.0, 1.10, 540, 700, 'contrast(1.15) brightness(.95)'], [w('r5', 2), 'nyse', 1, 24, 1, 1.05, 1.12, 540, 760, 'contrast(1.35) brightness(.70)'], [w('r5', 2) + .24, 'count', 4, 24, 1, 1.0, 1.10, 540, 900, 'contrast(1.3) brightness(.84)'], [w('r5', 4), 'heap', 1, 30, 1, 1.0, 1.12, 540, 900, 'contrast(1.2) brightness(.80)'],
  [a('now') - .18, 'dusk', 1, 108, 1, 1.0, 1.10, 540, 900, 'contrast(1.1) brightness(.92)'], [Q.new.end + .30]]
export const REAL = [SHOTS[0][0], SHOTS.at(-1)[0]], TURN = Q.new.w[3]
export const CUTS = SHOTS.map(s => [s[0], s[1]])
const grain = Array.from({ length: 4 }, (_, k) => { const g = Object.assign(document.createElement('canvas'), { width: 540, height: 960 }), x = g.getContext('2d'), d = x.createImageData(540, 960); let s = 9871 * (k + 1); for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const q = 128 + (s / 2147483647 - .5) * 150; d.data[i] = d.data[i + 1] = d.data[i + 2] = q; d.data[i + 3] = 255 } x.putImageData(d, 0, 0); return g })
const lit = Object.assign(document.createElement('canvas'), { width: W, height: H }), lx2 = lit.getContext('2d')
export async function recap(t) {
  const c = ctx(), i = SHOTS.findLastIndex(s => t >= s[0]), [t0, clipN, f0, N, sp, z0, z1, fx, fy, gr, who] = SHOTS[i], t1 = SHOTS[i + 1][0], p = (t - t0) / (t1 - t0), im = await img(`seq/${clipN}/${n4(Math.min(N, f0 + (t - t0) * 30 * sp))}.jpg`), z = lerp(z0, z1, p), last = i === SHOTS.length - 2
  const place = (x, flt) => { x.setTransform(1, 0, 0, 1, 0, 0); x.filter = flt; x.drawImage(im, fx - fx * z, fy - fy * z, W * z, H * z); x.filter = 'none' }
  place(o, gr)
  // one look for all of it: the same cold cast, the same grain
  o.globalCompositeOperation = 'color'; o.globalAlpha = last ? .62 : .34; o.fillStyle = last ? '#125066' : '#1B4C58'; o.fillRect(0, 0, W, H); o.globalAlpha = .22; o.globalCompositeOperation = 'overlay'; o.drawImage(grain[Math.floor(t * 30) % 4], 0, 0, W, H); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'
  if (last && t > TURN - .1) await wake(t, place)
  const g = clamp(1 - (t - t0) / .13) * (i === 0 ? 1 : .9)                      // the cut tears for four frames
  if (g > 0) { c.drawImage(off, 0, 0); let y = 0, k = 0; const s = Math.floor(t * 30); while (y < H) { const h = 24 + R(k + s * 3) * 190, d = (R(k * 2 + s * 7) - .5) * 260 * g * (R(k + s) > .45 ? 1 : 0); if (d) c.drawImage(off, 0, y, W, h, d, y, W, h); if (R(k * 5 + s) > .86) { c.globalAlpha = .55 * g; c.fillStyle = k % 2 ? '#5CB8FF' : '#E9AC57'; c.fillRect(0, y, W, 5); c.globalAlpha = 1 } y += h; k++ } } else c.drawImage(off, 0, 0)
  c.fillStyle = lin(0, 0, 0, H, ['rgba(6,14,18,.45)', [.22, 'rgba(6,14,18,0)'], [.5, 'rgba(6,14,18,0)'], [.72, 'rgba(6,14,18,.62)'], 'rgba(6,14,18,.86)']); c.fillRect(0, 0, W, H); c.fillStyle = rad(540, 860, 1250, ['rgba(4,10,14,0)', [.42, 'rgba(4,10,14,0)'], 'rgba(4,10,14,.72)']); c.fillRect(0, 0, W, H)
  if (!last) A(.92, () => { c.shadowColor = 'rgba(4,10,14,.95)'; c.shadowBlur = 14; circ(76, 314, 9, '#FF5A36'); txt('Real footage', 98, 328, 36, '#FBF6EC', { w: 400, al: 'left' }); if (who) A(.7, () => txt(who, 98, 366, 26, '#FBF6EC', { w: 400, al: 'left' })) })
}
/* 2050: the windows of a real city turn its green, from the street up. then it opens its eyes. this shot is never called real */
async function wake(t, place) {
  const up = map(t, TURN - .02, TURN + .62), Y = lerp(1950, 60, E.io(up)); place(lx2, 'grayscale(1) contrast(4.6) brightness(.92)')
  lx2.globalCompositeOperation = 'multiply'; lx2.fillStyle = '#A6F24B'; lx2.fillRect(0, 0, W, H); const m = lx2.createLinearGradient(0, Y - 120, 0, Y + 160); m.addColorStop(0, '#000'); m.addColorStop(1, '#fff'); lx2.fillStyle = m; lx2.fillRect(0, 0, W, H); lx2.globalCompositeOperation = 'source-over'
  o.save(); const m2 = o.createLinearGradient(0, Y - 120, 0, Y + 160); m2.addColorStop(0, 'rgba(28,110,60,0)'); m2.addColorStop(1, 'rgba(28,110,60,.75)'); o.globalCompositeOperation = 'color'; o.fillStyle = m2; o.fillRect(0, 0, W, H); o.globalCompositeOperation = 'screen'; o.drawImage(lit, 0, 0); o.filter = 'blur(26px)'; o.drawImage(lit, 0, 0); o.restore()
  const k = map(t, TURN + .52, TURN + .68), bl = 1 - Math.max(0, 1 - Math.abs(t - TURN - .98) / .07); if (k > 0) { o.save(); o.globalCompositeOperation = 'screen'; for (const d of [-1, 1]) { const X = 540 + d * 170; let q = o.createRadialGradient(X, 520, 0, X, 520, 250); q.addColorStop(0, `rgba(190,245,110,${.50 * k})`); q.addColorStop(1, 'rgba(120,220,80,0)'); o.fillStyle = q; o.fillRect(X - 260, 260, 520, 520) } o.restore(); for (const d of [-1, 1]) { const X = 540 + d * 170, h = 92 * E.o(k) * (1 - .94 * (1 - bl)); o.save(); o.filter = 'blur(2px)'; o.fillStyle = '#DDFBA6'; o.beginPath(); o.ellipse(X, 520, 78, h, 0, 0, TAU); o.fill(); o.fillStyle = '#062418'; o.beginPath(); o.ellipse(X, 532, 36, h * .46, 0, 0, TAU); o.fill(); o.fillStyle = 'rgba(255,255,255,.9)'; o.beginPath(); o.ellipse(X - 12, 532 - h * .2, 9, Math.min(9, h * .12), 0, 0, TAU); o.fill(); o.restore() } }
}

/* ---------------------------------------------------------------- two flowers, one light */
const SOIL = 1282, P0 = REAL[1], LT = P0 + .14, GROW = P0 + .24, WILT = Q.adapt.end + .10, B0 = Q.left.end + .02, B1 = B0 + .52
const BLOOM = 169, S = .47, RX = 1000, FX = 1600, FY = 560                                        // the plant's root, and the middle of its flower, in the cut-out
/* a flower drawn in slices from the stem up: lean tips the whole of it, droop folds it at the neck, as they do */
const tmp = document.createElement('canvas'), tc = tmp.getContext('2d'), lay = Object.assign(document.createElement('canvas'), { width: W, height: H }), lc = lay.getContext('2d')
function flower(im, x, y, s, bx, lean, droop, filter, neck = [.30, .66]) {
  const m = ctx(), fade = m.globalAlpha < .999, c = fade ? lc : m; if (fade) { lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H); lc.setTransform(m.getTransform()) }   // a fading flower is drawn whole first, or its slices show
  const n = droop ? 240 : 60, h = im.height / n, over = 1.5 + Math.abs(droop) * 3; tmp.width = im.width; tmp.height = im.height; tc.filter = filter; tc.drawImage(im, 0, 0); tc.filter = 'none'; let X = x, Y = y
  for (let i = 0; i < n; i++) { const v = i / n, th = lean * v ** 1.5 * 1.6 + droop * E.s(map(v, neck[0], neck[1])), sy = Math.max(0, im.height - (i + 1) * h - over); c.save(); c.translate(X, Y); c.rotate(th); c.drawImage(tmp, 0, sy, im.width, im.height - i * h - sy, -bx * s, -(im.height - i * h - sy) * s, im.width * s, (im.height - i * h - sy) * s); c.restore(); X += Math.sin(th) * h * s; Y -= Math.cos(th) * h * s }
  if (fade) { m.save(); m.setTransform(1, 0, 0, 1, 0, 0); m.drawImage(lay, 0, 0); m.restore() }
}
/* a plant that has gone without: everything away from the stem hangs, and the further out it is the further it hangs */
function limp(im, x, y, s, bx, k, lean, filter) {
  const c = ctx(), sag = X => 430 * k * (Math.abs(X - bx) / 600) ** 1.45, pull = X => (X - bx) * (1 - .20 * k * Math.min(1.4, Math.abs(X - bx) / 700)); tmp.width = im.width; tmp.height = im.height; tc.filter = filter; tc.drawImage(im, 0, 0); tc.filter = 'none'
  c.save(); c.translate(x, y); c.rotate(lean * k); c.scale(s, s * (1 - .10 * k)); for (let X = 0; X < im.width; X += 3) c.drawImage(tmp, X, 0, 4, im.height, pull(X), sag(X) - im.height, pull(X + 4) - pull(X) + .6, im.height); c.restore()
}
export async function patch(t, flat) {
  const c = ctx(), lx = kf(t, [[LT - .25, 540], [LT + .75, 905, 'io']]), ly = kf(t, [[LT - .25, 170], [LT + .75, 300, 'io']]), dark = map(t, LT - .1, LT + .9), wilt = E.s(map(t, WILT, Q.left.end - .12)), open = kf(t, [[P0, 1], [GROW, 6, 'l'], [Q.adapt.at + .1, 96, 's'], [Q.adapt.end + .35, 150, 'o'], [B0, 160], [B1, BLOOM]]), fl = 1 + .035 * Math.sin(t * 9) + .02 * Math.sin(t * 23)
  const hib = n => img(`fl/hib/${n4(n)}.webp`), A0 = await hib(1 + 6 * map(t, P0, WILT)), B = await hib(open), b1 = await hib(1), b2 = await hib(12), late = await hib(kf(t, [[LT + .3, 1], [Q.adapt.end + .4, 146, 's']])), later = await hib(kf(t, [[LT + .6, 6], [Q.left.end, 150, 's']]))
  // where the picture looks: both, then the one that stayed, then into the one that opened
  // everything stays whole and in the frame: light and focus do the pointing, not the camera
  const cx = kf(t, [[P0, 540], [B0, 540], [B1 + .06, 842, 'io']]), cy = kf(t, [[P0, 800], [B0, 806], [B1 + .06, 855, 'io']]), z = kf(t, [[P0, 1.0], [B0, 1.03, 's'], [B1 + .16, 2.2, 'io']])
  const sad = kf(t, [[Q.left.at - .22, 0], [Q.left.at + .16, 1, 'io'], [B0 + .05, 1], [B0 + .35, 0, 'io']]), push = map(t, B0 + .1, B1)
  cam(cx, cy, z, 0, () => {
    c.fillStyle = '#0B0A08'; c.fillRect(-900, -900, 2900, 3800); c.save(); c.globalCompositeOperation = 'screen'; const gl = (r, col, a) => { c.fillStyle = rad(lx, ly, r, [al(col, a * fl), al(col, a * .30 * fl), al(col, 0)]); c.fillRect(-900, -900, 2900, 3800) }; gl(1250, '#C27A2C', .62 * (1 - .5 * sad)); gl(560, '#FFD79A', .55 * (1 - .45 * sad)); if (sad > 0) { c.fillStyle = rad(240, 900, 620, [`rgba(150,190,205,${.20 * sad})`, 'rgba(150,190,205,0)']); c.fillRect(-900, -900, 2900, 3800) }; c.restore()
    // shafts of light
    A(.5, () => blur(16, () => { c.globalCompositeOperation = 'screen'; for (let i = 0; i < 5; i++) { const d = lerp(-430, 430, i / 4) * lerp(1, .55, dark), e = d * 1.9 + (lx - 540) * .1; poly([[lx - 36, ly], [lx + 36, ly], [lx + e + 90, SOIL + 40], [lx + e - 90, SOIL + 40]], lin(0, ly, 0, SOIL, ['rgba(255,214,150,.42)', 'rgba(255,214,150,.02)'])) } }))
    const lit = x => clamp(1.12 - Math.abs(x - lx) / 760 * lerp(.25, 1.35, dark), .22, 1.08)
    const soilBack = () => { c.fillStyle = '#17110B'; c.beginPath(); c.moveTo(-900, 2600); for (let x = -900; x <= 2000; x += 20) c.lineTo(x, SOIL - 34 + Math.sin(x * .011) * 9 + Math.sin(x * .05) * 4); c.lineTo(2000, 2600); c.fill() }; soilBack()
    // the rest of the bed, out of focus, all of it whole
    const dead = (k = 1) => `blur(2.4px) brightness(${lerp(.62, .20, wilt * k)}) saturate(${lerp(.9, .25, wilt)}) sepia(${.5 * wilt})`
    const flip = fn => { c.save(); c.translate(1080, 0); c.scale(-1, 1); fn(); c.restore() }, soft = `blur(${2.4 + sad * 2}px) `
    A(1 - push, () => { limp(b1, 78, SOIL - 22, .27, RX, wilt, .10, dead()); flip(() => limp(b2, 1080 - 330, SOIL - 26, .22, RX, wilt, .14, dead())) })
    A(1 - push, () => { flip(() => flower(late, 1080 - 1004, SOIL - 22, .28, RX, .03 * Math.sin(t * 2), 0, soft + `brightness(${(.66 * lit(820) * (1 - .5 * sad)).toFixed(3)})`)); flower(later, 742, SOIL - 26, .22, RX, .03 * Math.sin(t * 1.7), 0, soft + `brightness(${(.6 * lit(800) * (1 - .5 * sad)).toFixed(3)})`) })
    // the same bud, twice, out of the same soil
    flip(() => limp(A0, 1080 - 516, SOIL + 8, S, RX, wilt, .07, `brightness(${lerp(Math.max(.5, lit(262)), .62 + .34 * sad, wilt).toFixed(3)}) saturate(${lerp(1.02, .30, wilt).toFixed(3)}) sepia(${(.62 * wilt).toFixed(3)})`))
    flower(B, 564, SOIL + 8, S, RX, (.05 * E.s(map(t, LT, LT + .9)) + .01 * Math.sin(t * 1.8 + 1)) * (1 - map(t, B0 - .1, B1)), 0, `blur(${(sad * 3.4).toFixed(2)}px) brightness(${(lit(800) * 1.08 * (1 - .52 * sad)).toFixed(3)}) saturate(1.04)`)
    // soil
    const g = lin(0, SOIL - 20, 0, SOIL + 260, ['#3A2817', '#1A120B', '#0B0906']); c.fillStyle = g; c.beginPath(); c.moveTo(-900, 2800); for (let x = -900; x <= 2000; x += 14) c.lineTo(x, SOIL + Math.sin(x * .013 + 2) * 9 + Math.sin(x * .061) * 5 + R(Math.round(x)) * 5); c.lineTo(2000, 2800); c.fill(); for (let i = 0; i < 210; i++) { const x = -300 + R(i) * 1700, y = SOIL + 14 + R(i + 300) ** 1.6 * 240; ell(x, y, 5 + R(i + 9) * 17, 3 + R(i + 19) * 8, al(i % 3 ? '#5B4126' : '#080604', .5 * (1 - (y - SOIL) / 300) * lerp(1, clamp(lit(x) * 1.1), dark)), R(i) * 3) }
    // petals nobody will miss
    for (let i = 0; i < 5; i++) { const q = map(t, Q.left.at - .05 + i * .13, Q.left.at + .85 + i * .13); if (q > 0) at(lerp(110, 40 + i * 74, q) + Math.sin(q * 9 + i) * 24, lerp(960, SOIL + 10 + i * 3, E.i(q) * .5 + q * .5), 1, q * 5 + i, () => ell(0, 0, 27, 10, '#5E3620')) }
  })
  const v = rad(540, 820, 1250, ['rgba(5,4,3,0)', [.5, 'rgba(5,4,3,0)'], 'rgba(5,4,3,.72)']); c.fillStyle = v; c.fillRect(0, 0, W, H); const inn = 1 - map(t, P0, P0 + .3); if (inn > 0) { c.fillStyle = `rgba(11,10,8,${inn})`; c.fillRect(0, 0, W, H) }
  return { cx, cy, z }
}

/* ---------------------------------------------------------------- petals, then leaves, then the leaf */
const LEAF = 'M8 8H42A34 34 0 0 1 76 42V76H42A34 34 0 0 1 8 42Z', CREAM = '#FBF6EC', AMB = '#E9AC57', OVER = '#A8620F', leafP = new Path2D(LEAF)
export const BL = { B0, B1, L0: B1 - .02, WASH: B1 + .26, FOLD: B1 + .72, LAND: B1 + 1.06 }
export async function bloom(t) {
  const c = ctx(), { L0, WASH, FOLD, LAND } = BL, out = map(t, L0 + .12, L0 + .62)
  c.fillStyle = '#0E0C0A'; c.fillRect(0, 0, W, H)
  if (out < 1) { await patch(t); c.fillStyle = `rgba(14,12,10,${E.s(out)})`; c.fillRect(0, 0, W, H) }
  // the site's own light comes up behind the mark
  const li = map(t, WASH, LAND + .6); A(li, () => { c.globalCompositeOperation = 'screen'; c.fillStyle = rad(860, 1500, 1000, ['rgba(233,172,87,.34)', 'rgba(168,98,15,.12)', 'rgba(168,98,15,0)']); c.fillRect(0, 0, W, H); c.fillStyle = rad(120, 260, 900, ['rgba(58,168,255,.20)', 'rgba(58,168,255,.06)', 'rgba(58,168,255,0)']); c.fillRect(0, 0, W, H) })
  const fold = E.io(map(t, FOLD, FOLD + .34)), land = E.io(map(t, FOLD + .30, LAND + .2)), spin = lerp(45, 0, fold) + (1 - map(t, L0, FOLD)) * -10, u = lerp(lerp(4.9, 5.0, fold), 3.5, land), px = lerp(540, 540 + 25 * u * fold, 1), py = lerp(800, 690 + 25 * u, Math.max(fold * .5, land))
  const M = (ang, k) => new DOMMatrix().translate(px, py).rotate(spin + ang).scale(u * k).translate(-75, -75)
  const still = t < WASH + .42 ? await img(`fl/hib/${n4(BLOOM)}.webp`) : null
  const leaves = [[-88, .10], [88, .16], [0, 0]]
  for (const [turn, dl] of leaves) {
    const k = E.oo(map(t, L0 + dl, L0 + dl + .42)) * lerp(.9, 1, fold), an = turn * (1 - fold), tone = turn ? lerp(.70, 1, fold) : 1; if (k < .01) continue
    const p = new Path2D(); p.addPath(leafP, M(an, k)); c.save(); c.clip(p)
    if (still && turn !== undefined) { c.save(); c.filter = 'brightness(1.25) saturate(1.05)'; const s = 1.55; c.translate(px, py); c.rotate((turn ? turn < 0 ? 24 : 28 : -21) * .0174); c.drawImage(still, -FX * s, -FY * s, 2000 * s, 1500 * s); c.restore() }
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
  const px = 96, f = 100, show = (x0, i) => E.o(map(t, x0 - .04, x0 + .42)), rowY = [1130, 1250], c = ctx()
  const row = (parts, y) => { let w = 0; const m = parts.map(([s, wt, , , fam, k]) => { c.font = F(px * (k || 1), wt, fam); const x = c.measureText(s).width; w += x; return x }); let x = 540 - w / 2; parts.forEach(([s, wt, col, at0, fam, k, gl], i) => { const p = show(at0); A(p, () => { if (gl) { c.save(); c.shadowColor = gl; c.shadowBlur = 34; txt(s, x, y + (1 - p) * 26, px * (k || 1), col, { w: wt, al: 'left', f: fam }); c.restore() } txt(s, x, y + (1 - p) * 26, px * (k || 1), col, { w: wt, al: 'left', f: fam }) }); x += m[i] }) }
  row([['AI', f, '#8FCBFF', Q.ai.w[0], , , 'rgba(92,184,255,.65)'], [' keeps', f, CREAM, Q.ai.w[1]], [' changing.', f, CREAM, Q.ai.w[2]]], rowY[0]); row([['So ', f, CREAM, Q.you.w[0]], ['can ', f, CREAM, Q.you.w[1]], ['you', 'i', AMB, Q.you.w[2], 'ISerif', 1.12, 'rgba(233,172,87,.6)'], ['.', f, CREAM, Q.you.w[2]]], rowY[1])
  A(map(t, Q.you.end + .15, Q.you.end + .6) * .92, () => txt('n.abl', 540, 1400, 64, CREAM, { w: 400 }))
}
