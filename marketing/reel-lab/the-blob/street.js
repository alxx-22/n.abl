import { K, W, H, E, R, TAU, ctx, clamp, lerp, map, kf, mix, al, lin, rad, at, A, circ, ell, ring, rr, poly, path, ln, bez, clip, glow, blur, txt, cam, ball, coin, discs, motes, stars, ground, spring, wob, nz, blob, person, sheet, tile } from './kit.js'
import { Q } from './clock.js'
const GY = 1236
const row = (sx, step, fn) => { const i0 = Math.floor((sx - 400) / step); for (let i = i0; i < i0 + Math.ceil(1900 / step); i++) fn(i * step - sx, i) }
const win = (x, y, w, h, lit, frame = K.cream) => { rr(x - 5, y - 5, w + 10, h + 10, 5, frame); rr(x, y, w, h, 3, lit); poly([[x + w * .15, y], [x + w * .5, y], [x + w * .1, y + h], [x, y + h], [x, y + h * .4]], 'rgba(255,255,255,.20)'); ln([[x + w / 2, y], [x + w / 2, y + h]], 4, frame); ln([[x, y + h * .5], [x + w, y + h * .5]], 4, frame) }
const cloud = (x, y, s, col = '#FFFFFF') => at(x, y, s, 0, () => { circ(-60, 0, 38, col); circ(-14, -24, 52, col); circ(44, -8, 42, col); rr(-98, -4, 186, 42, 21, col) })
const tree = (x, y, s, a, b, t, i) => at(x, y, s, Math.sin(t * 1.4 + i) * .02, () => { rr(-9, -120, 18, 120, 6, K.woodD); ball(-38, -150, 46, a, b); ball(38, -156, 44, a, b); ball(0, -200, 58, a, b, al('#FFFFFF', .25)) })
const lamp = (x, y, on) => { rr(x - 6, y - 360, 12, 360, 5, '#12384A'); rr(x - 14, y - 26, 28, 26, 5, '#12384A'); path(`M${x - 24} ${y - 408}H${x + 24}L${x + 14} ${y - 356}H${x - 14}Z`, on ? '#FFEFB0' : '#CDE9E2'); rr(x - 28, y - 418, 56, 14, 6, '#12384A'); if (on) glow(x, y - 380, 210, '#FFDF8A', .75) }
const pave = (sx, a, b, line, road) => { const c = ctx(); c.fillStyle = a; c.fillRect(0, GY - 34, W, 92); c.fillStyle = b; c.fillRect(0, GY + 58, W, 18); row(sx, 150, x => ln([[x + 24, GY - 32], [x - 10, GY + 56]], 3, line)); c.fillStyle = road; c.fillRect(0, GY + 76, W, H); row(sx * 1.25, 300, x => poly([[x, GY + 250], [x + 150, GY + 250], [x + 130, GY + 276], [x - 24, GY + 276]], 'rgba(255,241,216,.30)')) }

/* one: a British terrace, a bright morning */
function terrace(sx, t) {
  const c = ctx(); c.fillStyle = lin(0, 0, 0, GY, ['#1F9FB5', '#7ED8D0', '#FFE9B8']); c.fillRect(0, 0, W, H); discs(830, 330, '#FFF6D0', [430, 330, 230], .13); ball(830, 330, 118, '#FFE27A', '#FFC24A', null, .1)
  row(sx * .06, 520, (x, i) => cloud(x + 120, 250 + R(i) * 260, .9 + R(i + 3) * .6, 'rgba(255,255,255,.85)'))
  row(sx * .18, 170, (x, i) => { const h = 210 + R(i + 11) * 240; rr(x, GY - 330 - h, 140, h + 340, 5, '#5FC2C2'); if (i % 4 === 0) poly([[x, GY - 330 - h], [x + 70, GY - 420 - h], [x + 140, GY - 330 - h]], '#5FC2C2') })
  row(sx * .36, 240, (x, i) => tree(x, GY - 300, 1.35 + R(i) * .4, '#3FAE8B', '#2A8C78', t, i))
  row(sx, 330, (x, i) => {
    const wallc = ['#E8704F', '#F4B35A', '#F7E3BE', '#4FB0A8', '#D9574A'][((i % 5) + 5) % 5], d = mix(wallc, K.navy, .22), top = GY - 690, door = [K.sea, K.coral, K.navy, K.yellow, '#2F8F6A'][((i * 3 % 5) + 5) % 5]
    rr(x, top, 330, 660, 0, wallc); c.fillStyle = al(K.navy, .07); c.fillRect(x + 250, top, 80, 660); poly([[x - 14, top + 6], [x + 22, top - 118], [x + 308, top - 118], [x + 344, top + 6]], '#3B5361'); for (let k = 0; k < 4; k++) ln([[x + 4, top - 18 - k * 26], [x + 326, top - 18 - k * 26]], 3, 'rgba(8,30,40,.25)')
    rr(x + 214, top - 200, 66, 110, 4, d); rr(x + 206, top - 208, 82, 16, 4, mix(d, K.navy, .3)); for (const k of [0, 1]) rr(x + 222 + k * 28, top - 236, 20, 32, 4, '#D9824F')
    win(x + 38, top + 62, 92, 128, '#BFEDEA'); win(x + 196, top + 62, 92, 128, '#BFEDEA'); win(x + 38, top + 290, 92, 128, '#FFE8A6'); win(x + 196, top + 290, 92, 128, '#BFEDEA')
    rr(x + 24, top + 452, 154, 160, 4, d); win(x + 36, top + 466, 130, 118, '#CFF3EE'); rr(x + 212, top + 446, 84, 216, 8, '#FFF6E2'); rr(x + 220, top + 456, 68, 206, 6, door); circ(x + 276, top + 566, 5, K.yellow); rr(x + 230, top + 470, 48, 42, 4, '#FFF1C4')
    if (i % 2) { rr(x + 30, top + 424, 142, 18, 4, K.brick); for (let k = 0; k < 7; k++) ball(x + 40 + k * 20, top + 420, 12, k % 2 ? K.coral : K.yellow, k % 2 ? K.red : K.orange) }
  })
  pave(sx, '#F3DDB4', '#D8B98A', 'rgba(150,110,70,.25)', '#2C6E7C')
  row(sx, 990, x => { rr(x + 700, GY - 218, 86, 200, 10, K.red); path(`M${x + 692} ${GY - 206}Q${x + 743} ${GY - 262} ${x + 794} ${GY - 206}Z`, K.red); rr(x + 690, GY - 212, 106, 14, 6, '#B82C32'); rr(x + 716, GY - 176, 54, 12, 4, K.ink); rr(x + 716, GY - 146, 54, 50, 4, '#FFF1D8'); rr(x + 694, GY - 24, 98, 20, 6, K.ink) }); row(sx, 780, x => lamp(x + 300, GY - 14, false))
  row(sx * 1.0, 1240, (x, i) => person({ x: x + 1000, y: GY - 96, s: 1.18, legs: true, shirt: [K.yellow, K.sea, K.coral][((i % 3) + 3) % 3], skin: ['#E9A77C', '#8D5A3C', '#F3C39C'][((i % 3) + 3) % 3], hair: ['#5A3522', '#1D1514', '#C9782E'][((i % 3) + 3) % 3], style: ((i % 3) + 3) % 3, look: [-1, .1], wideEyes: true, mouth: 'o', hr: [30, -34], t }))
}
/* two: canals at sunset */
function canal(sx, t) {
  const c = ctx(); c.fillStyle = lin(0, 0, 0, GY, ['#D9483F', '#FF8A4C', '#FFD27A']); c.fillRect(0, 0, W, H); discs(300, 620, '#FFF0B8', [560, 420, 290], .12); ball(300, 620, 150, '#FFF0B0', '#FFD467', null, .06)
  for (let i = 0; i < 5; i++) rr(120 + i * 130 - sx * .03, 560 + i * 46, 380 - i * 50, 14, 7, 'rgba(255,240,190,.35)')
  row(sx * .16, 150, (x, i) => { const h = 160 + R(i + 31) * 300; rr(x, GY - 300 - h, 128, h + 300, 3, '#C7503F'); poly([[x, GY - 300 - h], [x + 64, GY - 380 - h], [x + 128, GY - 300 - h]], '#C7503F'); if (i % 3 === 0) { rr(x + 50, GY - 560 - h, 26, 260, 2, '#C7503F'); poly([[x + 44, GY - 556 - h], [x + 63, GY - 660 - h], [x + 82, GY - 556 - h]], '#C7503F') } })
  row(sx, 214, (x, i) => {
    const k = ((i % 5) + 5) % 5, col = ['#7E2F33', '#0F5C6B', '#E9A24B', '#A93A35', '#174A5A'][k], h = 640 + R(i + 5) * 170, top = GY - h, lit = '#FFE79A'
    rr(x + 3, top, 208, h, 0, col); if (k % 2) { poly([[x + 3, top], [x + 34, top - 66], [x + 34, top - 66], [x + 60, top - 66], [x + 60, top - 126], [x + 154, top - 126], [x + 154, top - 66], [x + 180, top - 66], [x + 211, top]], col); rr(x + 52, top - 136, 110, 14, 4, '#FFF1D8') } else { path(`M${x + 3} ${top}Q${x + 40} ${top - 30} ${x + 46} ${top - 84}Q${x + 60} ${top - 150} ${x + 107} ${top - 150}Q${x + 154} ${top - 150} ${x + 168} ${top - 84}Q${x + 174} ${top - 30} ${x + 211} ${top}Z`, col); ln([[x + 72, top - 146], [x + 142, top - 146]], 10, '#FFF1D8') }
    circ(x + 107, top - 74, 18, lit); for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) { const y = top + 26 + r * 150; if (y < GY - 210) win(x + 22 + q * 60, y, 42, 92, R(i * 9 + r * 3 + q) > .35 ? lit : '#4F7D86', '#FFF1D8') } rr(x + 76, GY - 178, 62, 150, 5, '#FFF1D8'); rr(x + 82, GY - 172, 50, 146, 4, K.ink)
  })
  pave(sx, '#E3A56B', '#B86F47', 'rgba(110,50,30,.25)', '#0E5A68'); for (let j = 0; j < 14; j++) row(sx * (1 + j * .04), 260 + j * 20, (x, i) => rr(x + R(i + j) * 130, GY + 110 + j * 46 + Math.sin(t * 2 + i + j) * 4, 60 + R(i * 2 + j) * 110, 8, 4, j < 7 ? 'rgba(255,190,110,.40)' : 'rgba(255,190,110,.18)'))
  row(sx, 620, (x, i) => { ln([[x + 150, GY - 34], [x + 150, GY - 118]], 9, '#4A2530'); ln([[x + 470, GY - 34], [x + 470, GY - 118]], 9, '#4A2530'); ln([[x + 150, GY - 108], [x + 470, GY - 108]], 7, '#4A2530'); at(x + 316, GY - 40, 1, 0, () => { for (const d of [-62, 62]) { ring(d, -44, 40, 7, '#12384A'); for (let k = 0; k < 4; k++) ln([[d, -44], [d + Math.cos(k * 1.57 + .4) * 38, -44 + Math.sin(k * 1.57 + .4) * 38]], 2, '#12384A') } ln([[-62, -44], [-20, -104], [44, -104], [62, -44], [0, -44], [-20, -104]], 8, K.yellow); ln([[0, -44], [44, -104]], 8, K.yellow); ln([[44, -104], [38, -132], [58, -138]], 7, '#12384A'); rr(-40, -120, 38, 11, 5, '#12384A') }) })
}
/* three: neon, late */
const SIGNS = ['OPEN', '24H', 'RAMEN', 'EXIT', 'GYM', 'TAXI', 'VAPES', 'SALE', 'KARAOKE', 'BUS', 'PIZZA', 'HOTEL', 'NO ENTRY', 'BAR']
function neon(sx, t) {
  const c = ctx(); c.fillStyle = lin(0, 0, 0, GY, ['#04161F', '#0B3A4B', '#157282']); c.fillRect(0, 0, W, H); stars(40, 0, 0, W, 600, t, 7); discs(760, 420, '#8FF0E0', [480, 350, 240], .06); ball(780, 300, 92, '#F9F0D0', '#D9CFA8', null, .13)
  row(sx * .16, 132, (x, i) => { const h = 380 + R(i + 71) * 460; rr(x, GY - 200 - h, 118, h + 200, 4, '#0F5160'); for (let k = 0; k < 30; k++) if (R(i * 31 + k) > .5) rr(x + 14 + (k % 5) * 20, GY - 180 - h + Math.floor(k / 5) * 48, 10, 18, 2, al(k % 3 ? '#FFE08A' : '#7DEBDD', .55)) })
  row(sx, 272, (x, i) => {
    const h = 720 + R(i + 15) * 260, top = GY - h, col = ['#0C3F50', '#12505F', '#0A3344', '#164B52'][((i % 4) + 4) % 4]; rr(x, top, 268, h, 0, col); rr(x, top, 268, 12, 0, mix(col, '#FFFFFF', .14))
    for (let r = 0; r < 6; r++) for (let q = 0; q < 4; q++) { const y = top + 34 + r * 92; if (y < GY - 330) rr(x + 22 + q * 58, y, 40, 56, 4, R(i * 13 + r * 5 + q) > .45 ? ['#FFD766', '#FF9A5A', '#8FF0E0'][(r + q + i * 7) % 3 & 3] || '#FFD766' : '#0A2B39') }
    const sc = [K.coral, '#FFD24A', '#53E0CF', '#FF9138'][((i % 4) + 4) % 4], fl = .86 + .14 * Math.sin(t * 7 + i * 3)
    rr(x + 16, GY - 292, 236, 74, 12, '#06222E'); A(fl, () => { glow(x + 134, GY - 255, 170, sc, .55); ctx().lineWidth = 5; ctx().strokeStyle = sc; ctx().beginPath(); ctx().roundRect(x + 22, GY - 286, 224, 62, 9); ctx().stroke(); txt(SIGNS[((i * 5 % 14) + 14) % 14], x + 134, GY - 238, 42, '#FFFBEA') })
    rr(x + 28, GY - 206, 134, 176, 5, '#FFE6A0'); rr(x + 28, GY - 206, 134, 60, 5, 'rgba(255,145,56,.35)'); rr(x + 180, GY - 206, 64, 176, 5, '#0A2B39'); if (i % 2) { rr(x + 226, top + 120, 58, 250, 10, '#06222E'); A(fl, () => { ['B', 'A', 'R'].forEach((s, k) => txt(s, x + 255, top + 192 + k * 72, 56, sc)); glow(x + 255, top + 240, 160, sc, .4) }) }
  })
  pave(sx, '#1E6671', '#0F4551', 'rgba(5,30,40,.4)', '#072531'); row(sx, 272, (x, i) => { const sc = [K.coral, '#FFD24A', '#53E0CF', '#FF9138'][((i % 4) + 4) % 4]; A(.35, () => rr(x + 40, GY + 96, 190, 420, 60, lin(0, GY + 96, 0, GY + 516, [al(sc, .6), al(sc, 0)]))) })
  row(sx, 900, x => lamp(x + 620, GY - 14, true))
}
/* every book */
function library(sx, t) {
  const c = ctx(); c.fillStyle = lin(0, 0, 0, GY, ['#5B2A22', '#8C4630']); c.fillRect(0, 0, W, H); const P = [K.coral, K.yellow, '#2FA59B', K.orange, K.cream, '#14596A', '#C93B3B', '#E9B872']
  for (let r = 0; r < 5; r++) { const y = 250 + r * 222; row(sx, 34, (x, i) => { const s = i * 3 + r * 97, h = 118 + R(s) * 68, w = 30 - R(s + 1) * 6, col = P[Math.floor(R(s + 2) * 8)], tl = R(s + 9) > .93 ? .16 : 0; at(x + 17, y, 1, tl, () => { rr(-w / 2, -h, w, h, 3, col); rr(-w / 2, -h * .84, w, 6, 0, al(K.navy, .28)); rr(-w / 2, -h * .22, w, 6, 0, al(K.navy, .28)); rr(w / 2 - 7, -h, 7, h, 3, al(K.navy, .16)) }) }); rr(-10, y, W + 20, 24, 0, '#C9763F'); rr(-10, y + 15, W + 20, 9, 0, '#7A3B26') }
  row(sx, 560, x => { rr(x, 0, 38, GY, 0, '#B8683A'); rr(x + 26, 0, 12, GY, 0, '#7A3B26') }); A(.5, () => { c.globalCompositeOperation = 'screen'; row(sx * .7, 480, x => poly([[x + 160, 0], [x + 300, 0], [x + 40, GY], [x - 260, GY]], lin(0, 0, 0, GY, ['rgba(255,220,140,.5)', 'rgba(255,220,140,0)']))) })
  c.fillStyle = lin(0, GY - 34, 0, H, ['#E3A25E', '#7A3B26', '#2A1512']); c.fillRect(0, GY - 34, W, H); row(sx, 190, x => ln([[x + 40, GY - 32], [x - 90, GY + 260]], 4, 'rgba(90,36,20,.30)'))
}
/* every comment section */
const COM = [['first', 0], ['source?', 1], ['actually…', 2], ['this aged well', 3], ['ratio', 4], ['who asked', 1], ['skill issue', 0], ['big if true', 2], ['not me crying at 2am', 3], ['delete this', 4], ['link in bio?', 1], ['mum said no', 2], ['real', 0], ['pov: you scrolled', 3]]
function comments(sx, t, t0) {
  const c = ctx(); c.fillStyle = lin(0, 0, 0, H, ['#07303F', '#0F5D69', '#0A3644']); c.fillRect(0, 0, W, H); discs(540, 760, K.mint, [760, 560, 380], .05)
  for (let L = 0; L < 2; L++) for (let i = -1; i < 9; i++) { const sp = L ? 520 : 300, off = ((t - t0) * sp), step = 176, k = i + Math.floor(off / step), y = i * step + 100 - 0 + (step - off % step) - step * (L ? .5 : 0), m = COM[((k * (L ? 5 : 3) + L * 4) % 14 + 14) % 14], x = L ? 560 : 40, w = 470
    A(y > 1150 ? 0 : 1, () => { rr(x + 4, y + 7, w, 140, 30, 'rgba(3,24,32,.35)'); rr(x, y, w, 140, 30, L ? '#1C7680' : '#F6E9CF'); ball(x + 62, y + 70, 36, [K.coral, K.yellow, K.aqua, K.orange, K.lime][m[1]], [K.red, K.orange, K.sea, '#D96A1E', K.green][m[1]]); circ(x + 52, y + 64, 4.5, K.ink); circ(x + 72, y + 64, 4.5, K.ink); ln([[x + 52, y + 84], [x + 72, y + 84]], 4, K.ink); txt(m[0], x + 116, y + 72, m[0].length > 15 ? 34 : 42, L ? K.cream : K.ink, { al: 'left' }); rr(x + 116, y + 92, 130, 12, 6, al(L ? K.cream : K.ink, .22)); path(`M${x + 420} ${y + 108}c-18 -12 -13 -27 -4 -25c4 1 4 5 4 9c0 -4 0 -8 4 -9c9 -2 14 13 -4 25Z`, K.coral) }) }
  c.fillStyle = lin(0, GY - 60, 0, H, ['#1B7A82', '#0A3644']); c.fillRect(0, GY - 34, W, H)
}

/* words fly off the world and into its head */
function feed(t, hx, hy, list) {
  let hit = 0
  list.forEach(([t0, x, y, kind, s], i) => { const d = .52, p = (t - t0) / d; if (p > 1 && p < 1.5) hit = Math.max(hit, 1 - (p - 1) * 2); if (p < 0 || p > 1) return
    const e = E.i(p) * .75 + p * .25, X = lerp(lerp(x, (x + hx) / 2 + (i % 2 ? 90 : -120), e), hx, e), Y = lerp(lerp(y, Math.min(y, hy) - 190, e), hy, e), k = lerp(1, .22, E.i(p)) * E.b(clamp(p * 5)), rot = Math.sin(i * 5) * .3 + p * (i % 2 ? 2.2 : -2.2) * p
    A(1 - map(p, .93, 1), () => at(X, Y, k, rot, () => { if (kind === 'book') { for (const d of [-1, 1]) { poly([[0, -52], [d * 84, -66], [d * 84, 44], [0, 58]], d < 0 ? '#FFF8E8' : '#F1E2C4'); for (let l = 0; l < 4; l++) ln([[d * 14, -30 + l * 20], [d * 68, -40 + l * 20]], 5, '#B9A98C') } } else if (kind === 'page') sheet(0, 0, 110, 146, 0, { seed: i }); else tile(s, 0, 0, 46, 0, i % 3 === 0 ? K.yellow : i % 3 === 1 ? K.cream : K.mint, K.ink) })) })
  return hit
}
const T0 = Q.walk.at, T2 = Q.street.at + .28, T3 = Q.street.at + .98, T4 = Q.book.at - .1, T5 = Q.comment.at - .1, END = Q.law.at
const FEED = []; for (let i = 0; i < 7; i++) FEED.push([T0 + .75 + i * .2, 700 + R(i) * 330, 480 + R(i + 4) * 420, 't', ['NO. 9', 'POST', 'SLOW', 'MIND THE STEP', 'B&B', 'TO LET', 'BIKES'][i]]); for (let i = 0; i < 9; i++) FEED.push([T3 + .16 + i * .125, 640 + R(i + 20) * 420, 640 + R(i + 24) * 380, 't', SIGNS[i]]); for (let i = 0; i < 8; i++) FEED.push([T4 + .02 + i * .1, 120 + R(i + 40) * 900, 180 + R(i + 44) * 560, i % 3 === 2 ? 'page' : 'book']); for (let i = 0; i < 10; i++) FEED.push([T5 + .1 + i * .1, i % 2 ? 860 : 220, 300 + R(i + 60) * 700, 't', COM[(i * 3) % 14][0]])

export function street(t) {
  const c = ctx(), sx = (t - T0) * 560 + 40 * map(t, T0, T0 + 1), cuts = [[T2, canal], [T3, neon], [T4, library], [T5, comments]], bg = [[T0, terrace], ...cuts]
  let k = 0; bg.forEach(([a], i) => { if (t >= a - .11) k = i }); const draw = i => bg[i][1](sx + i * 400, t, bg[i][0]), a = bg[k][0], p = k ? map(t, a - .11, a + .12) : 1
  if (p < 1) { const X = lerp(W + 160, -160, p); draw(k - 1); clip(q => q.rect(X, 0, W * 2, H), () => draw(k)); blur(3, () => { rr(X - 70, -20, 140, H + 40, 0, '#062029'); rr(X - 70, -20, 34, H + 40, 0, '#0E4252') }) } else draw(k)
  const s = kf(t, [[T0, 1.16], [T2, 1.3, 's'], [T3, 1.45, 's'], [T4, 1.62, 's'], [T5, 1.8, 's'], [END, 2.05, 's']]), hx = 520, hy = GY - (46 + 92) * s
  const lk = [Math.sin(t * 5.2) * .7 + .2, -.35 + Math.cos(t * 4.1) * .3]
  let h2 = 0; FEED.forEach(([t0]) => { const q = t - t0 - .52; if (q > 0 && q < .26) h2 = Math.max(h2, 1 - q / .26) })
  A(map(t, T3, T3 + .4) * .9, () => { glow(hx, hy, 300 * s * (.8 + .3 * h2), '#D8FF8A', .32) })
  blob({ x: hx, y: GY + 26, s, t, walk: (t - T0) * 13.2, face: t > T5 ? .35 : .9, look: t > T5 ? [0, -.75 + Math.sin(t * 16) * .2] : lk, blink: Math.max(0, 1 - Math.abs((t - T0) % 1.9 - 1.1) / .06), net: map(t, T0 + .9, T3 + .3), sq: h2 * .05, mouth: h2 > .35 ? 'open' : 'smile', cheek: .8, pupil: t > T3 ? 15 : 13, stride: 38 })
  feed(t, hx, hy, FEED)
  motes(t, 16, '#FFF3C4', 8, .4)
  // a page fills the screen and becomes the exam
  const f = map(t, END - .30, END + .02); if (f > 0) at(lerp(900, 540, E.o(f)), lerp(500, 960, f), lerp(.3, 9.5, E.i(f)), lerp(-1.2, 0, f), () => sheet(0, 0, 180, 240, 0, { seed: 3, lines: 6 }))
}
