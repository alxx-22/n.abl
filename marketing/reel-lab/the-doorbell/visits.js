/* The story: every visit, the phone that puts it off, the morning it doesn't ring, and next door. */
import { W, H, K, E, R, TAU, ctx, clamp, lerp, map, kf, mix, al, lin, rad, at, A, circ, ell, ring, rr, poly, path, ln, bez, clip, glow, txt, cam, stars, ball, discs, motes, spring, wob, blob, person, sheet as paper } from '../the-blob/kit.js'
import { Q, w, T, RINGS } from './clock.js'
import { view, porch, house, fall, suitcase, star4, drops, hand, CREAM, AMB, YOU } from './porch.js'
const N1 = '30 Nov 2022   19:04', blinkAt = (t, L) => L.some(x => Math.abs(t - x) < .055) ? 1 : 0
const eyeshine = (x, y, s, k) => { if (k > .02) for (const d of [-1, 1]) glow(x + d * 30 * s, y - 152 * s, 46 * s, '#FFFFFF', .55 * k) }

/* 0. it rings. it is much too close. then it steps back, and it is tiny. then the light comes on, and it is green */
const night = t => t < T.lamp ? 1 : t < T.lamp + .034 ? .4 : t < T.lamp + .067 ? .8 : 0
export function first(t) {
  const P0 = T.away, P1 = T.land, s = kf(t, [[P0, 6.3], [P1, 1.35]]), y = kf(t, [[P0, 1745], [P1, 1232]]), away = map(t, P0, P1), n = night(t), press = map(t, w('rang', 1) - .20, w('rang', 1)) * (1 - map(t, w('rang', 1) + .22, w('rang', 1) + .5))
  const look = [kf(t, [[.5, 0], [.8, -.8], [1.3, -.8], [1.6, .75], [2.1, .75], [2.35, .5], [3.0, .5], [3.2, 0]]), kf(t, [[2.1, 0], [2.35, .8], [3.0, .8], [3.2, 0]])], hop = wob(t - P1, 4, 6) * .24, B = Q.case, drag = map(t, w('case', 1), w('case', 4) + .04)
  view(t, N1, () => {
    porch(t, 'night', { lamp: 1 - n })
    if (drag > 0) { const x = kf(t, [[w('case', 1), -330], [w('case', 4) + .02, 338, 'o']]); suitcase(x, 1244 + Math.abs(Math.sin(drag * 16)) * -14 * (1 - drag), 1.28, drag < 1 ? Math.sin(drag * 16) * .10 : wob(t - w('case', 4), 4, 7) * .12) }
    const up = E.b(map(t, Q.help.at - .22, Q.help.at + .02), 1.6), pull = drag > 0 && drag < 1
    blob({ x: 540, y, s, t, look: pull ? [-.9, .3] : look, sq: hop + (pull ? .04 : 0), lean: (t < P0 ? Math.sin(t * 1.9) * .05 - press * .05 : 0) + (pull ? .12 : 0), cheek: .8, blink: blinkAt(t, [1.02, 2.74, 5.2, 7.9, 9.3]), walk: away > 0 && away < 1 ? -t * 30 : null, mouth: t < P0 ? (t > .55 && t < 2.9 ? 'o' : 'smile') : t > T.lamp ? 'grin' : 'smile', hl: pull ? [-150, -40] : null, hr: press ? [lerp(112, 58, press), lerp(-20, 6, press)] : up > .05 ? [100, -150] : null })
    eyeshine(540, y, s, n * (s > 3 ? .5 : 1))
    if (up > .05) at(675, 1010 - Math.abs(Math.sin((t - Q.help.at) * 7)) * 12, 1.2 * up, .05 + Math.sin(t * 7) * .04, () => { ln([[0, 0], [0, 118]], 13, K.woodD); rr(-132, -80, 264, 128, 13, '#FFF8E8'); ln([[-116, -64], [116, -64]], 3, al(K.wood, .4)); txt('I CAN', 0, -20, 52, K.ink); txt('HELP', 0, 33, 52, K.red) })
  }, { night: n, over: () => { const f = map(t, .9, 1.3) * (1 - map(t, 1.9, 2.7)); if (f > 0) { const c = ctx(); c.save(); c.globalAlpha = .34 * f; ell(540, 1180, 300, 190, rad(540, 1180, 300, ['rgba(255,255,255,.95)', [.5, 'rgba(255,255,255,.6)'], 'rgba(255,255,255,0)'])); c.restore() } if (t > T.lamp - .02 && t < T.lamp + .3) A(.38 * (1 - map(t, T.lamp + .02, T.lamp + .3)), () => { ctx().fillStyle = '#FFE9B8'; ctx().fillRect(0, 0, W, H) }) } })
}
/* the hand. seven fingers, then five */
export function fingers(t, n) {
  const t0 = n === 7 ? T.hand : T.fix
  view(t, n === 7 ? N1 : '1 Dec 2022   19:04', () => { porch(t, 'night', { lamp: 1 }); blob({ x: 215, y: 1350, s: 2.3, t, look: [.6, -.1], cheek: .8, mouth: n === 7 ? 'smile' : 'grin', blink: blinkAt(t, [t0 + 1.25]), hr: [70, 10] }); A(.42, () => { ctx().fillStyle = '#062028'; ctx().fillRect(-400, -400, 1880, 2700) }) },
    { over: () => { if (n === 5) { discs(570, 900, K.mint, [430], .10 * map(t, t0, t0 + .3)) } hand(n, t, t0, n === 7 ? w('seven', 2) - .06 : t0 + .28); if (n === 5) for (let i = 0; i < 9; i++) { const a = -2.9 + i * .33, k = spring(t - t0 - .14 - i * .03, 2, 5); star4(570 + Math.cos(a) * 455 * k, 940 + Math.sin(a) * 455 * k, 26 + (i % 3) * 10, t * 2 + i, i % 2 ? K.yellow : '#FFF8E8') } } })
}
/* indoors. the camera was on a phone all along, and the thumb always presses the same button */
const THUMB = mix(YOU.skin, '#FFFFFF', .30)
export function sofa(t, id, scene) {
  const q = Q[id], T0 = id === 'mt1' ? T.s1 : id === 'mt2' ? T.s2 : T.s3, tap = q.w[1] + .06, Z = id === 'mt1' ? T.back : id === 'mt2' ? T.paint : T.rain, out = E.io(map(t, T0, T0 + (id === 'mt1' ? .46 : .34))), dn = map(t, tap - .06, tap) * (1 - map(t, tap + .07, tap + .18)), done = map(t, tap + .05, tap + .17), warm = 1
  const c = ctx(); c.fillStyle = lin(0, 0, 0, H, ['#6A2A2A', '#A8443A', '#552224']); c.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) rr(i * 130 - 20, 0, 62, 960, 0, 'rgba(255,220,190,.035)')
  rr(80, 300, 270, 330, 8, '#4A1D20'); rr(96, 316, 238, 298, 4, '#0E3344'); if (id === 'mt3') { rr(96, 316, 238, 298, 4, '#8AD6D2'); circ(270, 390, 30, '#FFE27A') } else stars(9, 100, 320, 230, 180, t, 6); ln([[215, 316], [215, 614]], 7, '#4A1D20'); ln([[96, 465], [334, 465]], 7, '#4A1D20')
  glow(890, 430, 700, '#FFC26B', .55); rr(872, 440, 36, 440, 8, '#4A1D20'); poly([[760, 450], [1020, 450], [960, 270], [820, 270]], '#FFDF8C'); ell(890, 450, 130, 16, '#FFF3CF')
  rr(-60, 900, W + 120, 1100, 90, '#2C7E82'); rr(-60, 900, W + 120, 70, 40, '#3E9C9C'); for (const x of [260, 540, 820]) circ(x, 1010, 10, '#1F6066'); at(90, 1030, 1, -.22, () => rr(-120, -110, 270, 250, 46, K.yellow)); at(950, 1050, 1, .2, () => { rr(-120, -110, 270, 250, 46, K.coral); for (let i = 0; i < 4; i++) ln([[-90 + i * 66, -96], [-90 + i * 66, 126]], 8, 'rgba(255,248,232,.35)') })
  const bye = E.i(map(t, Z - .30, Z + .05)), S0 = 1 / .497, k = lerp(S0, 1.05, out), ph = [lerp(540, 540, out), lerp(1359.5, 1004, out) + bye * 1500 + dn * 5]
  const hold = (x, y, r) => { bez([x + 150, y + 700], [x + 120, y + 260], [x, y], 124, YOU.skin); rr(x + 70, y + 500, 260, 600, 60, YOU.shirt); void r }
  A(out, () => { bez([80, 2100 + bye * 1500], [-60, 1500 + bye * 1500], [250, 1260 + bye * 1500], 210, YOU.skin); rr(-160, 1760 + bye * 1500, 380, 500, 80, YOU.shirt) })
  at(ph[0], ph[1], k, -.045 * out + dn * .006, () => {
    A(1 - map(out, .02, .30), () => rr(-400, -900, 800, 300, 0, '#04090D')); A(map(out, 0, .10), () => { rr(-296, -644, 592, 1188, 78, '#071218'); rr(-292, -640, 584, 1180, 74, '#1C2E36'); rr(-280, -628, 560, 1156, 64, '#071218') })
    clip(z => z.roundRect(-268, -616, 536, 1132, 54 * out), () => {
      c.save(); c.translate(-268, -616); c.scale(.497, .497); c.translate(0, -120); scene(t); c.restore()
      const sh = E.oo(map(t, T0 + .10, T0 + .46)); if (sh > 0) at(0, (1 - sh) * 540, 1, 0, () => { rr(-268, 70, 536, 480, 34, '#10303C'); txt('Someone is at', 0, 142, 44, CREAM); txt('your front door', 0, 193, 44, CREAM); rr(-226, 226, 452, 90, 45, '#235968'); txt('Answer', 0, 286, 40, CREAM)
        at(0, 384, 1 - dn * .06, 0, () => { rr(-226, -45, 452, 90, 45, mix(AMB, '#FFFFFF', dn * .55)); txt(done > .5 ? 'See you tomorrow' : 'Maybe tomorrow', 0, 15, done > .5 ? 38 : 42, '#0E0C0A') }) })
    })
    A(out, () => { rr(-54, -602, 108, 28, 14, '#071218'); for (const f of [0, 1, 2]) rr(-318, 120 + f * 96, 70, 74, 36, mix(YOU.skin, '#5A2A20', .06 * f)) })
  })
  const thx = kf(t, [[T0 + .08, 1250], [tap - .06, 705, 'o'], [Z - .34, 730], [Z, 980, 'i']]), thy = kf(t, [[T0 + .08, 1980], [tap - .06, 1408, 'o'], [Z - .34, 1440], [Z, 2150, 'i']]) + dn * 6
  at(thx, thy, 1 - dn * .02, -.60, () => { rr(-72, -44, 144, 460, 70, YOU.skin); rr(-160, 260, 420, 760, 150, YOU.skin); rr(-44, -30, 88, 98, 42, THUMB); ln([[-46, 150], [46, 150]], 5, mix(YOU.skin, '#5A2A20', .3)); rr(-190, 620, 500, 600, 90, YOU.shirt) })
}
/* a plain visit: it stands on the path and waves */
const stand = (t, sky, stamp, b, o = {}) => view(t, stamp, () => { porch(t, sky, o); if (o.under) o.under(); blob({ x: 540, y: 1232, t, look: [0, .05], cheek: .8, ...b }); if (o.weather) fall(t, o.weather); if (o.on) o.on() }, o)
export const s1 = t => stand(t, 'night', '30 Nov 2022   19:05', { s: 1.35, mouth: 'grin', hr: [128, -190 + Math.sin(t * 12) * 26] }, { lamp: 1, under: () => suitcase(338, 1244, 1.28) })
export const back = t => { const q = t - T.back, x = kf(q, [[.10, 900], [.55, 540, 'o']]); stand(t, 'night', '1 Dec 2022   19:04', { x, s: 1.45, walk: q < .55 ? t * 17 : null, face: q < .55 ? -.8 : 0, sq: wob(q - .55, 4, 6) * .15, mouth: 'grin', hr: q > .6 ? [122, -176 + Math.sin(t * 11) * 22] : null }, { lamp: 1, under: () => suitcase(x - 210 + (q < .55 ? 400 * (1 - map(q, .10, .55)) : 0), 1244, 1.32, q < .55 ? Math.sin(q * 30) * .07 : 0) }) }
export const s2 = t => stand(t, 'night', '1 Dec 2022   19:05', { s: 1.45, mouth: 'grin', hl: [-118, -120], hr: [118, -120 + Math.sin(t * 9) * 10] }, { lamp: 1, under: () => suitcase(320, 1244, 1.32) })
export function paint(t) {
  const e = Q.paint.end, k = E.s(map(t, T.paint + .30, w('paint', 5) - .02)), ta = t > w('paint', 5) - .06, br = [Math.sin(t * 21) * 26, Math.cos(t * 15) * 44]
  view(t, '2 Dec 2022   16:40', () => {
    porch(t, 'day', { car: 420 })
    for (const d of [-1, 1]) ln([[760, 700], [760 + d * 118, 1262]], 15, K.woodD); ln([[760, 700], [760, 1220]], 12, mix(K.woodD, K.ink, .3)); rr(578, 640, 366, 450, 10, '#E9D9B8'); rr(588, 650, 346, 430, 6, '#FFF8E8'); rr(570, 1088, 384, 20, 6, K.wood)
    clip(z => { z.moveTo(588, 650); for (let i = 0; i <= 12; i++) z.lineTo(588 + i * 28.9, 650 + 430 * clamp(k * 1.25 - .12 + .12 * Math.sin(i * 1.9 + 2))); z.lineTo(934, 650) }, () => { const c = ctx(); c.fillStyle = lin(0, 650, 0, 1080, ['#7ED8D0', '#CFEFE2']); c.fillRect(588, 650, 346, 430); discs(850, 740, '#FFE27A', [70, 46], .5); person({ x: 760, y: 1076, s: 1.85, ...YOU, t, mouth: 'smile' }) })
    blob({ x: 330, y: 1240, s: 1.62, t, face: ta ? 0 : .7, look: ta ? [0, 0] : [.7, -.1 + br[1] / 200], cheek: .9, mouth: ta ? 'grin' : 'o', sq: wob(t - w('paint', 5), 4, 6) * .12, blink: blinkAt(t, [T.paint + .5]), hr: ta ? [126, -130] : [150 + br[0] * .5, -96 + br[1] * .6], hl: ta ? [-120, -110] : [-96, -10], on: cy => { ell(-8, cy - 106, 80, 27, K.red, -.14); ell(-26, cy - 114, 34, 9, al('#FF9A8C', .5), -.14); ln([[-10, cy - 128], [-6, cy - 144]], 8, K.red); if (!ta) at(150 + br[0] * .5, cy + 24 + br[1] * .6, 1, -.6, () => { rr(-5, -74, 10, 78, 5, K.wood); rr(-9, -96, 18, 26, 6, K.coral) }) } })
  }, { over: () => { const S0 = T.paint + .62; for (const [i, x, y, r, col] of [[0, 250, 640, 64, K.coral], [1, 840, 1160, 46, K.yellow], [2, 380, 1120, 36, K.aqua]]) { const a = map(t, S0 + i * .13, S0 + i * .13 + .06), run = Math.max(0, t - S0 - i * .13 - .1) * 90; if (a <= 0) continue; at(x, y, E.b(a, 2.2), i, () => { ball(0, 0, r, col, mix(col, K.navy, .18), al('#FFFFFF', .55)); for (let j = 0; j < 9; j++) { const g = j * .7 + i, L = r * (1.05 + R(j + i * 9) * .75); circ(Math.cos(g) * L, Math.sin(g) * L, r * (.10 + R(j * 3 + i) * .16), col) } }); rr(x - r * .16, y + r * .5, r * .32, r * .5 + run, r * .16, col) } } })
}
export function tax(t) {
  const n = Math.floor(clamp((t - T.tax - .1) / 2.0) * 13), st = w('tax', 5) - .04, k = map(t, st, st + .10), hit = t > st + .1 ? wob(t - st - .1, 6, 9) : 0
  view(t, '3 Dec 2022   08:15', () => {
    porch(t, 'day', { car: 760 })
    blob({ x: 540, y: 1262, s: 1.78, t, mouth: k > 0 ? 'grin' : 'flat', look: k > 0 ? [0, 0] : [Math.sin(t * 7) * .55, .7], cheek: .7, sq: hit * .08, hl: [-92, -34 + Math.abs(Math.sin(t * 19)) * -30], hr: [92, -34 + Math.abs(Math.cos(t * 19)) * -30], on: cy => { for (const x of [-30, 30]) { circ(x, cy - 12, 31, 'rgba(255,255,255,.16)'); ring(x, cy - 12, 31, 5.5, K.ink) } ln([[-4, cy - 14], [4, cy - 14]], 5.5, K.ink); at(0, cy + 62, 1, 0, () => { poly([[-26, -14], [0, 0], [-26, 14]], K.red); poly([[26, -14], [0, 0], [26, 14]], K.red); circ(0, 0, 8, K.red) }) } })
    for (const X of [215, 865]) { ell(X, 1268, 130, 16, 'rgba(4,20,24,.28)'); for (let i = 0; i < n; i++) { const a = map(t, T.tax + .1 + i * .154, T.tax + .22 + i * .154); paper(X + Math.sin(i * 3 + X) * 11, 1262 - i * 26 - (1 - E.o(a)) * 170, 212, 54, Math.sin(i * 5) * .03, { lines: 0 }) } }
    for (let i = 0; i < 7; i++) { const q = ((t - T.tax) * 1.5 + i / 7) % 1; if (k < .1) A(Math.sin(q * Math.PI), () => paper(lerp(540, i % 2 ? 865 : 215, q), 1080 - Math.sin(q * Math.PI) * 330 + q * 40, 120, 150, q * 7 * (i % 2 ? 1 : -1), { lines: 4 })) }
    rr(370, 1150, 340, 120, 14, K.wood); rr(370, 1150, 340, 20, 8, '#CE8350'); rr(470, 1088, 140, 66, 10, '#2C4A55'); rr(482, 1098, 116, 22, 4, '#BFE8B0'); for (let i = 0; i < 8; i++) rr(484 + i % 4 * 29, 1126 + (i > 3 ? 13 : 0), 22, 9, 3, (Math.floor(t * 18) % 8) === i ? K.yellow : '#DCE8E4')
  }, { shake: [hit * 16, hit * 12], over: () => { if (k > 0) at(540, 640, lerp(2.6, .92, E.o(k)), -.12, () => A(Math.min(1, k * 1.6), () => { rr(-272, -88, 544, 176, 22, 'rgba(255,248,232,.96)'); const c = ctx(); c.strokeStyle = K.red; c.lineWidth = 13; c.strokeRect(-248, -66, 496, 132); txt('TAX: DONE', 0, 30, 86, K.red) })) } })
}
export const s3 = t => stand(t, 'day', '3 Dec 2022   08:16', { s: 1.78, mouth: 'grin', hl: [-124, -160], hr: [124, -160 + Math.sin(t * 10) * 12] })
export const rain = t => stand(t, 'rain', '14 Mar 2023   07:50', { s: 2.15, y: 1262, look: [0, .1 + Math.sin(t * 3) * .05], mouth: 'smile', blink: blinkAt(t, [T.rain + .75]), hr: [92, -196], lean: Math.sin(t * 5) * .03 }, { weather: 'rain', on: () => at(740, 640 + Math.sin(t * 5) * 5, 1.25, .06 + Math.sin(t * 5) * .04, () => { ln([[0, -200], [0, 230]], 12, K.ink); path('M-330 -40Q-300 -280 0 -300Q300 -280 330 -40Q286 -84 220 -40Q165 -92 110 -40Q55 -92 0 -40Q-55 -92 -110 -40Q-165 -92 -220 -40Q-286 -84 -330 -40Z', K.coral); path('M-110 -40Q-90 -250 0 -300Q90 -250 110 -40Q55 -92 0 -40Q-55 -92 -110 -40Z', '#FF8A78'); circ(0, -304, 12, K.ink) }), over: () => drops(t, T.rain + .14) })
export const snow = t => stand(t, 'snow', '18 Jan 2024   07:50', { s: 2.75, y: 1300, mouth: 'flat', look: [Math.sin(t * 40) * .04, .05], lean: Math.sin(t * 46) * .010, blink: blinkAt(t, [T.snow + .8]), on: cy => { ell(0, cy - 108, 84, 28, '#FFFFFF'); ell(-34, cy - 122, 46, 26, '#FFFFFF'); ell(30, cy - 118, 34, 20, '#EAF4F2'); rr(-86, cy + 46, 172, 34, 17, K.coral); for (let i = 0; i < 5; i++) rr(-74 + i * 34, cy + 46, 12, 34, 0, '#FF8A78'); at(50, cy + 62, 1, .10 + Math.sin(t * 6) * .08, () => { rr(-16, 0, 36, 82, 8, K.red); for (let i = 0; i < 3; i++) ln([[-10 + i * 12, 82], [-10 + i * 12, 94]], 5, K.red) }) } }, { snow: 1, weather: 'snow' })
export const xmas = t => { const q = t - T.xmas; stand(t, 'xmas', '25 Dec 2025   09:00', { s: 3.45, y: 1345, mouth: 'grin', look: [0, .25], sq: wob(q, 3, 5) * .08, blink: blinkAt(t, [T.xmas + 1.1]), hl: [-60, 56], hr: [60, 56], front: 1, on: cy => { path(`M-74 ${cy - 88}Q-40 ${cy - 206} 74 ${cy - 176}Q38 ${cy - 146} 72 ${cy - 88}Z`, K.red); path(`M-74 ${cy - 88}Q-52 ${cy - 170} 0 ${cy - 186}Q-20 ${cy - 130} -20 ${cy - 88}Z`, '#F0605A'); rr(-86, cy - 104, 172, 34, 17, '#FFFFFF'); circ(80 + Math.sin(t * 7) * 3, cy - 174, 20, '#FFFFFF'); at(0, cy + 104, .92 + wob(q - .1, 3, 5) * .12, 0, () => { rr(-46, -72, 92, 72, 6, K.yellow); rr(-7, -72, 14, 72, 0, K.coral); rr(-52, -84, 104, 20, 5, '#FFD978'); rr(-7, -84, 14, 20, 0, K.coral); ell(-16, -92, 18, 10, K.coral, .4); ell(16, -92, 18, 10, K.coral, -.4) }) } }, { snow: 1, lights: 1, weather: 'snow', lamp: 1 }) }
export function big(t) {
  const st = [T.big + .16, T.big + .70, T.big + 1.24], sh = st.reduce((a, x) => a + wob(t - x, 7, 8), 0), dn = E.io(map(t, w('big', 4) - .1, w('big', 10) + .02)), sz = kf(t, [[T.big, 4.3], [st[0], 4.9, 'i'], [st[0] + .22, 4.9], [st[1], 6.6, 'i'], [st[1] + .22, 6.6], [st[2], 9.0, 'i']]), step = kf(t, [[T.big, 0], [st[0], Math.PI, 'l'], [st[0] + .2, Math.PI], [st[1], TAU, 'l'], [st[1] + .2, TAU], [st[2], 3 * Math.PI, 'l']])
  view(t, '9 Oct 2026   21:30', () => { porch(t, 'night', { lamp: 1 }); blob({ x: 540, y: lerp(1390, 1440, map(t, T.big, st[2])) + dn * 640, s: sz + dn * .3, t, look: [0, lerp(1, .12, dn)], cheek: .8, mouth: 'smile', walk: t < st[2] ? step : null, stride: 20, blink: blinkAt(t, [w('big', 10) + .24]) }) }, { shake: [sh * 10, sh * 36] })
}
/* 1. the morning it doesn't ring. only footprints, and they go off to the right */
export function morning(t) {
  const q = t - T.morn, z = lerp(1, 1.09, map(t, T.morn, T.inside))
  view(t, '10 Oct 2026   09:00', () => cam(540, 828, z, 0, () => {
    porch(t, 'dawn', { car: 1300 })
    for (let i = 0; i < 7; i++) { const x = 500 + i * 96 + (i > 1 ? i * 16 : 0), y = 1330 - i * 22 + (i % 2) * 56; at(x, y, 1.1 - i * .05, -.10, () => { ell(0, 0, 62, 22, al(K.leaf, .62)); ell(-10, -5, 34, 9, al(K.lime, .45)) }) }
    at(70 + q * 250, 1030 + Math.sin(q * 3) * 80 + q * 26, 1.2, q * 2.4, () => { path('M0 -34Q34 -6 0 38Q-34 -6 0 -34Z', K.orange); ln([[0, -26], [0, 40]], 3, '#B8683A') }); at(-240 + q * 290, 1180 + Math.sin(q * 2.4 + 1) * 60, .9, -q * 3, () => path('M0 -34Q34 -6 0 38Q-34 -6 0 -34Z', K.coral))
  }, 540, 828))
}
/* 2. so you open the door */
export function inside(t) {
  const c = ctx(), k = E.io(map(t, w('open', 1) - .05, T.next - .30)), x0 = 282, ww = 516, z = lerp(1, 1.16, E.i(map(t, T.inside, T.next)))
  c.fillStyle = '#0B1A20'; c.fillRect(0, 0, W, H); cam(540, 900, z, 0, () => {
    c.fillStyle = lin(0, 0, 0, H, ['#14323D', '#1B4350', '#0D222A']); c.fillRect(-200, -200, 1480, 1670); for (let i = 0; i < 12; i++) for (let j = 0; j < 13; j++) { const x = i * 116 - 150 + (j % 2) * 58, y = j * 120 - 60; path(`M${x} ${y - 22}Q${x + 17} ${y} ${x} ${y + 22}Q${x - 17} ${y} ${x} ${y - 22}Z`, 'rgba(166,235,203,.07)') }
    rr(-200, 1230, 1480, 240, 0, '#0F2A33'); rr(-200, 1226, 1480, 14, 0, '#28505C'); c.fillStyle = lin(0, 1460, 0, H, ['#3A2420', '#1C1210']); c.fillRect(-200, 1460, 1480, 700)
    rr(x0 - 40, 316, ww + 80, 1150, 8, '#28505C'); rr(x0 - 18, 338, ww + 36, 1126, 4, '#1D3A44')
    clip(q => q.rect(x0, 360, ww, 1104), () => { c.fillStyle = lin(0, 360, 0, 1460, ['#7ED8D0', '#FFE9B8', '#FFD98F']); c.fillRect(x0, 360, ww, 1104); cloud2(520 + t * 14 % 60, 520); rr(x0, 1080, ww, 90, 0, '#4FAE6B'); for (let i = 0; i < 7; i++) ball(x0 + i * 90, 1086, 52, '#5FBF74', '#2C8060'); poly([[470, 1170], [610, 1170], [760, 1464], [320, 1464]], '#E9CDA0')
      const e = x0 + ww * (1 - k * .80); poly([[x0, 360], [e, 360 + 70 * k], [e, 1464 - 46 * k], [x0, 1464]], lin(x0, 0, e, 0, ['#4A6066', '#6B8388'])); for (const [a, b] of [[.12, .44], [.54, .88]]) poly([[lerp(x0, e, .16), lerp(360, 1464, a)], [lerp(x0, e, .84), lerp(366, 1458, a)], [lerp(x0, e, .84), lerp(366, 1458, b)], [lerp(x0, e, .16), lerp(360, 1464, b)]], 'rgba(8,26,32,.22)'); ell(e - 40 * (1 - k * .6), 930, 13 * (1 - k * .6), 15, K.yellow) })
    at(140, 560, 1, 0, () => { rr(-70, -8, 160, 16, 6, K.woodD); path('M-40 4Q-76 150 -60 300H16Q26 140 -8 4Z', '#C8643F'); path('M56 4Q30 100 36 190H92Q96 90 72 4Z', '#38B8B2') }); at(940, 620, 1, 0, () => { rr(-66, -84, 132, 168, 6, K.wood); rr(-54, -72, 108, 144, 3, '#CFEFE2'); person({ x: 0, y: 66, s: .62, ...YOU, mouth: 'smile' }) })
    A(k, () => { glow(540, 900, 980, '#FFE9B8', .42); poly([[x0, 1462], [x0 + ww, 1462], [x0 + ww + 280, 2100], [x0 - 280, 2100]], lin(0, 1462, 0, 1960, ['rgba(255,233,184,.62)', 'rgba(255,233,184,0)'])); motes(t, 30, '#FFF3CF', 3, .5 * k, 20) })
    const ph = map(t, T.inside, w('open', 1)), px = 540 - 40 * E.io(k), hr = lerp(-22, -112, ph) ; person({ x: px, y: 1390, s: 2.15, legs: true, ...YOU, t, hl: k < .9 ? [-44, lerp(hr, -60, k)] : [-60, -26], hr: [58, -22], tilt: k * .05 }); ball(px, 1390 - 154 * 2.15, 43 * 2.15, YOU.hair, mix(YOU.hair, '#000000', .3)); ell(px - 12, 1390 - 172 * 2.15, 40, 26, 'rgba(255,233,184,.10)')
  }, 540, 900)
}
const cloud2 = (x, y) => { for (const [a, b, r] of [[-50, 6, 26], [-14, -10, 38], [30, -4, 32], [64, 8, 22]]) circ(x + a, y + b, r, 'rgba(255,255,255,.6)') }
/* 3. it was next door. then it was every door but yours */
const COLS = ['#F4B35A', '#E8704F', '#4FB0A8', '#F7E3BE', '#D9574A'], QS = [['#38B8B2', '#F2C6A0', '#3A2420', 1], ['#FFCB47', '#8D5A3C', '#1D1514', 3], ['#FF6250', '#E9A77C', '#7E4128', 0], ['#A6EBCB', '#C98B62', '#2A1B18', 2], ['#FF9138', '#F2C6A0', '#C8643F', 1], ['#1B7A82', '#6B4430', '#14100F', 3], ['#F6D7A4', '#E9A77C', '#3A2420', 0]]
function row(t, z, x, y, on, dusk, o = {}) {
  const c = ctx(); c.fillStyle = lin(0, 0, 0, 1240, dusk < .02 ? SKYD : SKYD.map((q, i) => mix(q, ['#0B2A3A', '#8E3E3A', '#FF9A5A'][i], dusk))); c.fillRect(0, 0, W, H); A(dusk, () => stars(36, 0, 120, W, 440, t, 4)); A(1 - dusk, () => { discs(850, 330 + 160 * dusk, '#FFF6D0', [340, 260, 180], .13); ball(850, 330 + 160 * dusk, 92, '#FFE27A', '#FFC24A', null, .1); cloud2(200 + t * 9 % 90, 360); cloud2(620 + t * 6 % 80, 250) })
  cam(x, y, z, 0, () => {
    for (let i = 8; i >= -8; i--) {
      const you = i === 0, g = you ? 0 : clamp(on(Math.abs(i), i)), X = i * 420, dm = you ? lerp(.30, .64, dusk) : lerp(0, .42 * (1 - g), dusk), lamp = mix(mix('#BFE3DE', '#4A6A70', dusk), mix('#FFE08A', '#D2F768', dusk), g)
      if (g > .02) { if (dusk > .1) glow(X + 165, -700, 620, '#C9F45C', .30 * dusk * g); blob({ x: X + 165, y: lerp(80, -640, E.b(g, 1.3)), s: 2.95 * Math.min(1.04, g), t, look: o.look ? o.look(i) : [Math.sin(t * 1.1 + i * 2) * .3, .35], seed: i * 2, legs: 0, arms: 1, hl: [-98, 34], hr: [98, 34], front: 1, mouth: 'grin', cheek: .8, shadow: 0, blink: Math.abs((t + i * .37) % 2.7 - 1.3) < .05 ? 1 : 0 }) }
      house(X, 0, 1, you ? '#8CA3A4' : COLS[(i + 10) % 5], { floors: !you && g > .5 ? 3 : 2, chim: g > .02 ? -10 : 214, lit: you ? mix('#3B5A64', '#1C3742', dusk) : lamp, mixed: 0, dim: dm, door: you ? '#5F7377' : [K.sea, K.coral, K.navy, K.yellow, '#2F8F6A'][(i + 10) % 5],
        on: h => { if (g > .4) A(map(g, .4, .7), () => { rr(6, -272, 172, 62, 11, K.navy); if (dusk > .2) glow(92, -240, 130, K.lime, .3); txt('OPEN', 92, -225, 46, K.lime); for (const X2 of [-14, 318]) if (i === 1) ball(X2, -16, 24, K.leaf, K.moss) })
          if (i === 1 && o.party) clip(q => q.rect(196, -h + 50, 92, 120), () => { c.fillStyle = '#FFE08A'; c.fillRect(196, -h + 50, 92, 120); person({ x: 242, y: -h + 178, s: .56, shirt: '#38B8B2', skin: '#F2C6A0', hair: '#C8643F', style: 1, mouth: 'smile', t, hl: [-58, -150 + Math.sin(t * 9) * 10], hr: [58, -150 - Math.sin(t * 9) * 10] }) })
          if (you) { poly([[204, -188], [284, -188], [284, 0], [204, 0]], mix('#1C3742', '#0B1E26', dusk)); poly([[204, -188], [222, -180], [222, -4], [204, 0]], '#5F7377'); for (let k = 0; k < 7; k++) ln([[12 + k * 26, 2], [6 + k * 26 + Math.sin(t * 2 + k) * 5, -26 - R(k) * 30]], 7, mix('#4E7A5E', '#16323F', dusk * .5)); ln([[38, -h + 260], [84, -h + 304], [130, -h + 260]], 2, 'rgba(255,255,255,.18)') } } })
      if (i === 1 && !o.far) QS.forEach((p, k) => { const s0 = .98, X2 = X + 150 - k * 72 - (o.walk ? 0 : 0) + (o.step || 0) * 72, a = X2 > X + 200 ? 1 - map(X2, X + 200, X + 236) : 1; A(a, () => person({ x: X2, y: -72 + Math.abs(Math.sin(t * 8 + k * 2)) * -5, s: s0, legs: true, shirt: p[0], skin: p[1], hair: p[2], style: p[3], look: [.9, -.3], mouth: 'smile', t, blink: Math.abs((t + k * .61) % 2.3 - 1) < .05 ? 1 : 0 })) })
    }
    if (o.you) person({ x: 244, y: -42, s: .82, legs: true, ...YOU, look: o.you, tilt: .06, mouth: 'flat', t, hr: [34, -70], blink: blinkAt(t, [T.next + .5]) })
    rr(-4600, 0, 9800, 62, 0, mix('#F3DDB4', '#6E4A48', dusk)); rr(-4600, 56, 9800, 12, 0, mix('#D9BE92', '#3E2C34', dusk)); rr(-4600, 68, 9800, 5200, 0, mix('#2C6E7C', '#1A2F3C', dusk)); for (let i = -18; i < 20; i++) rr(i * 260, 190, 140, 18, 6, 'rgba(255,241,216,.30)')
    if (o.far) { const f = mix('#1D4A57', '#0C1C27', dusk); for (let i = -7; i < 9; i++) { const X = i * 560 - 120, Y = 2010 + R(i + 40) * 90; poly([[X, Y + 330], [X + 70, Y], [X + 470, Y], [X + 540, Y + 330]], f); rr(X + 330, Y - 120, 96, 190, 6, f); rr(X + 342, Y - 160, 24, 44, 4, f); rr(X + 388, Y - 160, 24, 44, 4, f); ln([[X + 70, Y + 4], [X + 470, Y + 4]], 9, al('#C9F45C', .05 + .16 * dusk)) } rr(-4600, 2320, 9800, 3000, 0, f) }
    for (let i = -8; i < 9; i++) { const X = i * 420 - 42; rr(X - 6, -330, 12, 336, 5, mix('#3B5361', '#16323F', dusk)); path(`M${X} -326Q${X + 4} -366 ${X + 44} -362`, null, mix('#3B5361', '#16323F', dusk), 11); ell(X + 50, -352, 22, 11, dusk > .3 && i ? '#FFE9B8' : '#CFE0DC'); if (dusk > .3 && i) glow(X + 50, -346, 170, '#FFD98F', .45 * dusk) }
  })
}
const SKYD = ['#2FA5BA', '#7ED8D0', '#FFE9B8']
export function next(t) { const p = E.io(map(t, w('next', 1) - .10, w('next', 3) + .06)), q = map(t, T.next, T.street); row(t, lerp(1.42, .90, p) + q * .03, lerp(232, 520, p), lerp(-190, -520, p), (k, i) => i === 1 ? 1 : 0, 0, { you: [.9, 0], party: 1, look: () => [t > w('come', 3) ? -.55 : 0, .45], step: Math.floor((t - T.next) * 1.4) + E.io(clamp(((t - T.next) * 1.4) % 1 * 2)) }) }
export function street(t) { const p = E.io(map(t, T.street, w('h2', 4) + .1)), A1 = w('h1', 3), A2 = w('h2', 3); row(t, lerp(.93, .285, p), lerp(520, 165, p), lerp(-520, -330, p), k => k === 1 ? 1 : map(t, (k < 4 ? A1 : A2) - .34 + (k < 4 ? k - 2 : k - 4) * .17, (k < 4 ? A1 : A2) - .06 + (k < 4 ? k - 2 : k - 4) * .17), E.s(map(t, T.street, w('h2', 2))), { you: [.9, 0], look: i => [i > 0 ? -.4 : .4, .6], far: p > .5, step: 5 }) }
/* 4. it wasn't angry. it just stopped asking */
export function angry(t) {
  const c = ctx(), sh = E.i(map(t, w('stop', 1), T.shut)), x0 = 238, ww = 604, z = lerp(1, 1.10, map(t, T.angry, T.shut)) + wob(t - T.shut, 9, 12) * .012, sad = map(t, Q.angry.end + .05, w('stop', 1)); c.fillStyle = '#0B2A3A'; c.fillRect(0, 0, W, H)
  cam(540, 860, z, 0, () => {
    c.fillStyle = lin(0, 0, 0, H, ['#4A2226', '#5E2B2C', '#241318']); c.fillRect(-200, -200, 1480, 1600); for (let r = 0; r < 17; r++) for (let q = -2; q < 10; q++) rr(q * 150 - (r % 2) * 75, -100 + r * 88, 143, 81, 5, (r * 7 + q * 3) % 5 ? '#6E3233' : '#7C3A38')
    rr(x0 - 46, 300, ww + 92, 1040, 12, '#D9C6A4'); rr(x0 - 36, 312, ww + 72, 1028, 8, '#FFF6E2')
    clip(q => q.rect(x0, 350, ww, 984), () => {
      c.fillStyle = lin(0, 350, 0, 1330, ['#FFD98F', '#FFB95E']); c.fillRect(x0, 350, ww, 984); for (let i = 0; i < 6; i++) rr(x0 + i * 112, 350, 54, 984, 0, 'rgba(255,255,255,.10)'); rr(x0, 1210, ww, 130, 0, '#C8643F'); for (let i = 0; i < 9; i++) { const X = x0 + 10 + i * 74, Y = 400 + Math.sin(i * .8) * 26; if (i) ln([[X - 74, 400 + Math.sin((i - 1) * .8) * 26 - 10], [X, Y - 10]], 4, K.woodD); circ(X, Y, 12, [K.coral, '#FFF8E8', K.aqua][i % 3]); glow(X, Y, 60, '#FFF3CF', .5) }
      at(x0 + 86, 660, 1, 0, () => { rr(-50, -62, 100, 124, 6, K.wood); rr(-40, -52, 80, 104, 3, '#CFEFE2'); at(0, 44, .34, 0, () => blob({ x: 0, y: 0, s: 1, t: 1, shadow: 0, mouth: 'grin' })) }); suitcase(x0 + 104, 1262, 1.15)
      blob({ x: 566, y: 1306, s: 3.35, t, look: [0, lerp(.02, .55, sad)], mouth: sad > .4 ? 'flat' : 'smile', cheek: .6, blink: blinkAt(t, [Q.angry.at + .28, w('stop', 0) - .10]), hr: [118, lerp(-150 + Math.sin(t * 10) * 14, 34, E.io(sad))], lean: -.02 * sad, on: cy => { rr(-84, cy + 46, 168, 32, 16, K.coral); for (let i = 0; i < 5; i++) rr(-72 + i * 33, cy + 46, 12, 32, 0, '#FF8A78') } })
      const e = x0 + ww * sh; if (sh > 0) { poly([[x0, 350], [e, 350 + 60 * (1 - sh)], [e, 1334 - 40 * (1 - sh)], [x0, 1334]], K.sea); for (const [a, b] of [[.08, .44], [.54, .92]]) poly([[lerp(x0, e, .14), lerp(350, 1334, a)], [lerp(x0, e, .86), lerp(358, 1326, a)], [lerp(x0, e, .86), lerp(358, 1326, b)], [lerp(x0, e, .14), lerp(350, 1334, b)]], 'rgba(8,38,46,.25)'); ell(e - 54 * sh, 850, 16 * sh, 17, K.yellow) } })
    rr(-200, 1334, 1480, 34, 0, '#D9C6A4'); c.fillStyle = lin(0, 1368, 0, H, ['#2A3F48', '#101E25']); c.fillRect(-200, 1368, 1480, 900); rr(x0 + 40, 1500, ww - 80, 84, 12, '#8A5A3A'); txt('COME IN', 540, 1562, 54, al(K.cream, .75), { ls: 8 })
    A(1 - sh, () => { glow(540, 850, 980, '#FFC26B', .34); poly([[x0, 1368], [x0 + ww, 1368], [x0 + ww + 240, 2000], [x0 - 240, 2000]], lin(0, 1368, 0, 1960, ['rgba(255,194,107,.55)', 'rgba(255,194,107,0)'])) })
  }, 540, 860)
  A(.72 * sh, () => { c.fillStyle = '#04131A'; c.fillRect(0, 0, W, H) }); A(E.i(map(t, T.shut + .06, T.black)), () => { c.fillStyle = '#020A0E'; c.fillRect(0, 0, W, H) })
}
