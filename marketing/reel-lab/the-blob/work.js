import { K, W, H, E, R, TAU, ctx, clamp, lerp, map, kf, mix, al, lin, rad, at, A, circ, ell, ring, rr, poly, path, ln, bez, clip, glow, blur, txt, cam, ball, coin, discs, motes, stars, ground, spring, wob, nz, blob, mini, person, sheet, tile } from './kit.js'
import { Q } from './clock.js'
import { smear } from './power.js'

/* a barrister's wig */
const wig = cy => { const a = '#F6EFDD', d = '#CDBF9F'; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ball(s * (76 + (i > 1 ? 3 : 0)), cy - 34 + i * 27, 19, a, d, '#fff', .2); for (let r = 0; r < 3; r++) { const n = 6 - r, y = cy - 66 - r * 20, w = 74 - r * 15; for (let i = 0; i < n; i++) ball(lerp(-w, w, n === 1 ? .5 : i / (n - 1)), y - Math.sin(i / (n - 1) * Math.PI) * 15, 17.5, a, d, '#fff', .2) } }
const T_STAMP = Q.law.w[4] + .02, GO = T_STAMP + .42
export function exam(t) {
  const c = ctx(), t0 = Q.law.at, slam = t > T_STAMP ? wob(t - T_STAMP, 8, 8) * 16 : 0
  cam(540, 820 + slam, kf(t, [[t0, 1.25], [t0 + .3, 1.06, 'o'], [T_STAMP, 1.1, 'l'], [T_STAMP + .06, 1.16, 'o'], [GO, 1.12, 's']]), 0, () => {
    c.fillStyle = lin(0, -200, 0, 1300, ['#0C4656', '#1F8388', '#8FD3C1']); c.fillRect(-300, -300, 1700, 2600)
    for (const x of [120, 540, 960]) { path(`M${x - 130} 760V250A130 130 0 0 1 ${x + 130} 250V760Z`, '#0B3847'); path(`M${x - 114} 748V252A114 114 0 0 1 ${x + 114} 252V748Z`, lin(0, 140, 0, 748, ['#FFE9A8', '#FFC66E'])); ln([[x, 138], [x, 748]], 9, '#0B3847'); for (const y of [330, 470, 610]) ln([[x - 114, y], [x + 114, y]], 8, '#0B3847') }
    A(.45, () => { c.globalCompositeOperation = 'screen'; for (const x of [120, 540, 960]) poly([[x - 110, 250], [x + 110, 250], [x - 60, 1300], [x - 420, 1300]], lin(0, 250, 0, 1300, ['rgba(255,226,150,.55)', 'rgba(255,226,150,0)'])) })
    at(540, 210, 1, 0, () => { circ(0, 0, 88, '#0B3847'); circ(0, 0, 76, K.cream); for (let i = 0; i < 12; i++) ln([[Math.cos(i * TAU / 12) * 64, Math.sin(i * TAU / 12) * 64], [Math.cos(i * TAU / 12) * 70, Math.sin(i * TAU / 12) * 70]], 5, K.ink); const h = (t - t0) * 5; ln([[0, 0], [Math.cos(h) * 54, Math.sin(h) * 54]], 6, K.ink); ln([[0, 0], [Math.cos(h / 9 - 1) * 36, Math.sin(h / 9 - 1) * 36]], 8, K.coral); circ(0, 0, 7, K.ink) })
    c.fillStyle = lin(0, 800, 0, 1300, ['#C97E46', '#8A4A2E']); c.fillRect(-300, 800, 1700, 1600)
    // everyone else, still on question one
    for (const [y, s, n, o] of [[930, .92, 5, 0], [1060, 1.2, 4, 1]]) for (let i = 0; i < n; i++) { const x = lerp(60, 1020, i / (n - 1)); if (Math.abs(x - 540) < 200 && o) continue; person({ x, y, s, shirt: [K.coral, K.sea, K.yellow, '#E9875A', K.aqua][(i + o * 2) % 5], skin: ['#F3C39C', '#8D5A3C', '#D79A6C', '#5E3B2A', '#E9A77C'][(i * 2 + o) % 5], hair: ['#1D1514', '#5A3522', '#C9782E', '#2B1D1A'][(i + o) % 4], style: (i + o) % 5 === 4 ? 0 : (i + o) % 5, look: t > T_STAMP ? [(540 - x) / 500, 0] : [0, .9], tilt: Math.sin(t * 2 + i) * .03, mouth: t > T_STAMP ? 'o' : 'flat', wideEyes: t > T_STAMP, hr: [30, -30 + Math.sin(t * 9 + i) * 5] }); rr(x - 92 * s, y - 24 * s, 184 * s, 20 * s, 5, '#F0B877'); rr(x - 84 * s, y - 5 * s, 168 * s, 130 * s, 4, '#A35D38') }
    // it, in a wig
    const up = map(t, T_STAMP - .34, T_STAMP - .16), sc = Math.sin(t * 46)
    blob({ x: 540, y: 1268, s: 2.05, t, face: 0, look: up ? [0, .15] : [Math.sin(t * 13) * .55, .75], net: .8 * (1 - up), mouth: t > T_STAMP ? 'grin' : up ? 'smile' : 'flat', cheek: up, brow: up ? 0 : .7, pupil: 14, sprout: .7, sq: wob(t - T_STAMP, 4, 6) * -.12, hl: up ? [-104, -20] : [-64, -26], hr: up ? [104, -20] : [44 + sc * 20, -30 + Math.cos(t * 31) * 7], on: cy => at(0, wob(t - T_STAMP, 4, 6) * -12, 1, 0, () => wig(cy)), front: true, shadow: 0 })
    // desk
    rr(90, 1232, 900, 44, 8, '#FFD08A'); rr(90, 1262, 900, 16, 6, '#D88F4E'); c.fillStyle = lin(0, 1278, 0, 1900, ['#B8683A', '#5E2F22']); c.fillRect(120, 1278, 840, 1200)
    if (up < 1) { sheet(560, 1222, 300, 26, 0, { lines: 0 }); for (let i = 0; i < 9; i++) { const q = (t * 2.6 + R(i)) % 1; A(1 - q, () => at(640 + (R(i + 3) - .3) * 300 * q, 1180 - q * 190, 1, i + q * 4, () => ln([[0, 0], [9 + R(i) * 12, 0]], 5, K.cream))) } ln([[662 + sc * 38, 1206], [708 + sc * 38, 1096]], 13, K.coral); ln([[662 + sc * 38, 1206], [667 + sc * 38, 1193]], 8, K.ink) }
    else at(540, lerp(1270, 1172, E.b(up)), 1, wob(t - T_STAMP, 5, 6) * .05, () => { rr(-208, -132, 424, 282, 12, 'rgba(6,30,36,.3)'); rr(-216, -140, 432, 282, 12, '#FFF8E8'); txt('LAW EXAM', -186, -84, 40, K.ink, { al: 'left' }); for (let i = 0; i < 5; i++) rr(-186, -52 + i * 34, 230 - R(i) * 60, 12, 6, '#A9C4BE'); for (const d of [-1, 1]) ball(d * 212, 26, 30, K.green, K.leaf, K.lime) })
    // the stamp
    if (t > T_STAMP - .22) { const p = map(t, T_STAMP - .22, T_STAMP), away = map(t, T_STAMP + .07, T_STAMP + .34); if (t > T_STAMP) at(628, 1128, 1, -.16, () => { ring(0, 0, 82, 10, K.red); ring(0, 0, 66, 4, K.red); rr(-104, -31, 208, 62, 8, '#FFF8E8'); rr(-104, -31, 208, 62, 8, K.red); txt('PASSED', 0, 17, 46, '#FFF8E8') }); at(628, lerp(-500, 1062, E.ii(p)) - E.i(away) * 1500, 1.25, -.1, () => { rr(-84, 24, 168, 40, 10, K.brick); rr(-70, -4, 140, 34, 12, K.wood); path('M-24 0Q-34 -70 -22 -100H22Q34 -70 24 0Z', K.woodD); ball(0, -124, 42, K.wood, K.woodD, '#E9A36B') }); if (t > T_STAMP) for (let i = 0; i < 12; i++) { const q = map(t, T_STAMP, T_STAMP + .4), a = i * TAU / 12; A(1 - q, () => ln([[628 + Math.cos(a) * (120 + q * 90), 1128 + Math.sin(a) * (90 + q * 70)], [628 + Math.cos(a) * (150 + q * 150), 1128 + Math.sin(a) * (110 + q * 120)]], 9, K.yellow)) } }
  })
  motes(t, 14, '#FFF3C4', 6, .4)
}
/* gold in maths */
const T_MED = Q.maths.w[2] - .04
export function medal(t) {
  const c = ctx(), t0 = GO, sp = spring(t - T_MED, 2.2, 5)
  cam(540, 820 + wob(t - T_MED, 8, 8) * 10, kf(t, [[t0, 1.3], [t0 + .5, 1, 'o'], [Q.maths.end + .4, 1.09, 's']]), 0, () => {
    c.fillStyle = rad(540, 780, 1300, ['#FFE27A', '#FFB23E', '#F0713A']); c.fillRect(-400, -400, 1900, 2800); c.save(); c.translate(540, 780); c.rotate(t * .22); for (let i = 0; i < 18; i++) { c.rotate(TAU / 18); c.beginPath(); c.moveTo(0, 0); c.lineTo(-140, -1700); c.lineTo(140, -1700); c.closePath(); c.fillStyle = 'rgba(255,246,200,.28)'; c.fill() } c.restore(); discs(540, 780, '#FFFBE0', [560, 420, 300], .13)
    const S = ['∫', '√', 'π', 'Σ', '∞', 'x²', '÷', '=', 'θ', '7', '∂', '+']; S.forEach((s, i) => { const a = i * TAU / 12 + t * .25, r = 430 + 70 * Math.sin(i * 2.3), x = 540 + Math.cos(a) * r, y = 640 + Math.sin(a) * r * .82; at(x, y, E.b(map(t, t0 + .1 + i * .03, t0 + .4 + i * .03)), Math.sin(t * 2 + i) * .16, () => { txt(s, 4, 32, 92, 'rgba(150,60,20,.28)', { f: 'Manjari, "DejaVu Sans"' }); txt(s, 0, 27, 92, i % 3 ? '#FFF8E0' : K.sea, { f: 'Manjari, "DejaVu Sans"' }) }) })
    // podium, and the two who came second and third
    const ph = (x, h, w, n, col, d) => { rr(x - w / 2, 1330 - h, w, h + 900, 10, col); rr(x - w / 2, 1330 - h, w, 24, 10, d); txt(n, x, 1330 - h + 124, 96, 'rgba(255,255,255,.92)') }, clap = Math.sin(t * 22) * 9
    ph(218, 70, 270, '2', K.sea, K.aqua); ph(862, 26, 270, '3', K.sea, K.aqua)
    for (const [x, y, sk, h, st, sh] of [[218, 1158, '#F3C39C', '#C9782E', 1, K.coral], [862, 1202, '#8D5A3C', '#1D1514', 0, K.cream]]) person({ x, y, s: 1.22, legs: true, skin: sk, hair: h, style: st, shirt: sh, glasses: x < 540, look: [x < 540 ? .9 : -.9, -.7], mouth: t > T_MED ? 'o' : 'flat', wideEyes: t > T_MED, tilt: x < 540 ? .06 : -.06, hl: [-16 - clap, -62], hr: [16 + clap, -62] })
    ph(540, 150, 400, '1', K.teal, K.sea)
    blob({ x: 540, y: 1184, s: 2.0, t, look: t < T_MED ? [0, -.8] : [Math.sin(t * 4) * .3, t < T_MED + .3 ? .8 : 0], mouth: t > T_MED ? 'grin' : 'open', cheek: 1, sq: wob(t - T_MED - .02, 3, 5) * -.22, sway: wob(t - T_MED, 3, 4), hl: [-128, lerp(-60, -205, map(t, T_MED + .1, T_MED + .3)) + Math.sin(t * 14) * 12], hr: [128, lerp(-60, -205, map(t, T_MED + .1, T_MED + .3)) + Math.cos(t * 14) * 12], on: cy => { const y = lerp(-700, 0, clamp(map(t, T_MED - .2, T_MED))) + (t > T_MED ? (sp - 1) * 20 : 0); at(0, y, 1, t > T_MED ? wob(t - T_MED, 2, 3) * .14 : 0, () => { ln([[-46, cy + 34], [0, cy + 92]], 17, K.coral); ln([[46, cy + 34], [0, cy + 92]], 17, K.red); ball(0, cy + 112, 36, '#FFD65A', '#D98A1F', '#FFF6C9'); ring(0, cy + 112, 25, 4, '#E39B28'); txt('1', 0, cy + 126, 38, '#B8661C') }) } })
    if (t > T_MED) for (let i = 0; i < 70; i++) { const q = t - T_MED, a = -Math.PI / 2 + (R(i) - .5) * 2.6, v = 900 + R(i + 7) * 900, x = 540 + Math.cos(a) * v * q * .8, y = 1050 + Math.sin(a) * v * q + 900 * q * q; at(x, y, 1, i + q * 9, () => rr(-11, -6, 22, 12, 3, [K.coral, K.cream, K.aqua, K.lime, K.teal][i % 5])) }
  })
}

/* ---------------------------------------------------------------- the office */
const DX = 820, DY = 1190
const sky = p => { const n = .5 - .5 * Math.cos(p * TAU); return [mix('#7FD9DC', '#06202E', n), mix('#FFE9B8', '#0F5566', n), n] }
function officeWall(x0, x1, p, t) {
  const c = ctx(), [a, b, n] = sky(p), wallA = mix('#1E8890', '#0B3546', n * .85), wallB = mix('#54B7AE', '#155260', n * .85); c.fillStyle = lin(0, -200, 0, DY, [wallA, wallB]); c.fillRect(x0, -900, x1 - x0, 2700)
  const i0 = Math.floor(x0 / 560) - 1; for (let i = i0; i * 560 < x1 + 300; i++) { const x = i * 560 + 60; rr(x - 14, 236, 448, 508, 18, mix('#F6E6C4', '#3C6B72', n)); clip(q => q.roundRect(x, 250, 420, 480, 10), () => { c.fillStyle = lin(0, 250, 0, 730, [a, b]); c.fillRect(x, 250, 420, 480); if (n > .3) A(map(n, .3, .8), () => stars(14, x, 250, 420, 280, t, i)); const an = p * TAU; ball(x + 150 + Math.sin(an) * 230, 700 - Math.cos(an) * 330, 46, '#FFE27A', '#FFB13E'); ball(x + 270 - Math.sin(an) * 230, 700 + Math.cos(an) * 330, 40, '#FBF2D6', '#D8CDA6'); for (let k = 0; k < 7; k++) { const h = 70 + R(i * 7 + k) * 150; rr(x + k * 62 - 6, 730 - h, 56, h, 0, mix('#3FA3A6', '#0A2E3D', n)); if (n > .5) for (let w = 0; w < 6; w++) if (R(i + k * 6 + w) > .4) rr(x + k * 62 + 6 + (w % 2) * 20, 742 - h + Math.floor(w / 2) * 26, 10, 14, 2, K.yellow) } }); ln([[x + 210, 250], [x + 210, 730]], 10, mix('#F6E6C4', '#3C6B72', n)) }
  c.fillStyle = mix('#E9B87C', '#1D4350', n * .92); c.fillRect(x0, DY + 130, x1 - x0, 1500); c.fillStyle = mix('#C48E58', '#1C3F4B', n * .8); c.fillRect(x0, DY + 130, x1 - x0, 14)
  return n
}
const PEOPLE = [['#F3C39C', '#C9782E', 1, K.coral], ['#8D5A3C', '#1D1514', 0, K.yellow], ['#D79A6C', '#3A2420', 4, '#E9875A'], ['#5E3B2A', '#1D1514', 3, K.cream], ['#E9A77C', '#5A3522', 2, K.coral], ['#F3C39C', '#1D1514', 0, K.yellow]]
function desk(x, n, on, i, t) {
  const top = mix('#FFD9A0', '#6E8A84', n * .5), side = mix('#D9905A', '#3D5E61', n * .6); rr(x - 330, DY, 660, 30, 8, top); rr(x - 330, DY + 20, 660, 12, 5, side); rr(x - 300, DY + 30, 26, 250, 4, side); rr(x + 274, DY + 30, 26, 250, 4, side); rr(x + 120, DY + 30, 150, 170, 6, mix('#C97A48', '#335356', n * .6)); rr(x + 168, DY + 62, 54, 8, 4, top); rr(x + 168, DY + 128, 54, 8, 4, top)
  if (n > .4) glow(x, DY - 90, 330, on ? '#C9F45C' : '#8FF0E0', .30 * n)
}
const laptop = (x, y, s, col, n) => at(x, y, s, 0, () => { rr(-92, -122, 184, 118, 12, '#0D3543'); rr(-92, -122, 184, 118, 12, lin(0, -122, 0, 0, ['#E9F3EA', '#BCD6CF'])); circ(0, -64, 15, col); rr(-112, -8, 224, 13, 6, '#8FB3AF') })
const plant = (x, y, s, t) => at(x, y, s, 0, () => { for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * .32 + Math.sin(t * 1.5 + i) * .03; bez([0, -50], [Math.cos(a) * 60, -50 + Math.sin(a) * 70], [Math.cos(a) * (110 + (i % 2) * 30), -40 + Math.sin(a) * 130], 17, i % 2 ? '#2F9E6B' : '#3DB37A') } path('M-38 -56H38L28 0H-28Z', K.coral); rr(-43, -64, 86, 15, 5, '#D94A3C') })
const T_LAN = Q.job.w[4] - .02, T_DESK = Q.fast.at - .16, SPREAD = [Q.desk.w[3], Q.next1.w[2] - .04, Q.next2.w[2] - .04]
export function job(t) {                                                       // an interview, a handshake, a lanyard
  const c = ctx(), t0 = Q.job.at - .32, sh = t > t0 + .5 && t < T_LAN ? Math.sin((t - t0 - .5) * 22) * 17 : 0, z = kf(t, [[t0, 1.12], [T_DESK - .1, 1.0, 's'], [T_DESK, 1.0]]), whip = E.i(map(t, T_DESK - .16, T_DESK))
  cam(540 + whip * 900, 820, z, 0, () => {
    officeWall(-400, 2300, .06, t); plant(70, DY + 140, 1.5, t); rr(372, 330, 340, 250, 12, 'rgba(6,40,50,.22)')
    at(540, 440, 1, 0, () => { rr(-176, -116, 352, 232, 12, K.cream); txt('NOW', 0, -18, 78, K.coral); txt('HIRING', 0, 62, 78, K.ink) })
    const arrive = E.o(map(t, t0, t0 + .4)), px = lerp(-200, 240, arrive), HX = 520, HY = 1000 + sh
    blob({ x: lerp(1300, 772, arrive), y: DY + 210, s: 2.0, t, face: -.75, look: t > T_LAN ? [0, .8] : [-.7, -.3], mouth: t > T_LAN ? 'grin' : 'smile', cheek: 1, walk: arrive < 1 ? t * 14 : null, hl: [(HX - 772) / 2.0, (HY - (DY + 210)) / 2.0 + 46], sq: wob(t - T_LAN, 3.4, 6) * -.18, on: cy => { const p = clamp(map(t, T_LAN - .18, T_LAN)), y = lerp(-800, 0, p); at(0, y, 1, t > T_LAN ? wob(t - T_LAN, 2.2, 3) * .2 : 0, () => { ln([[-50, cy + 28], [-6, cy + 80]], 11, K.red); ln([[46, cy + 28], [6, cy + 80]], 11, K.coral); rr(-34, cy + 76, 68, 84, 9, '#FFF8E8'); rr(-34, cy + 76, 68, 20, 9, K.coral); ball(0, cy + 118, 15, K.green, K.leaf, K.lime); rr(-20, cy + 142, 40, 7, 3, '#A9C4BE') }) } })
    person({ x: px, y: DY + 60, s: 2.0, legs: true, shirt: '#F4F1E6', coat: '#D9E7DE', tie: K.coral, skin: '#D79A6C', hair: '#3A2420', style: 0, look: [.9, .15], mouth: 'smile', hr: [(HX - px) / 2.0, (HY - DY - 60) / 2.0], hl: [-58, -26], t }); ball(HX, HY, 34, K.green, K.leaf, K.lime); circ(HX - 24, HY + 3, 25, '#D79A6C')
  }); motes(t, 14, '#FFF3C4', 6, .35)
}
export function office(t) {
  const c = ctx(), t0 = T_DESK, cheap = Q.cheap.w[2] - .02, sl0 = Q.slept.at - .06, sl1 = Q.slept.end + .22
  const p = t < sl0 ? .06 : lerp(.06, 2.06, E.s(map(t, sl0, sl1)))                 // two nights go by
  const CX = u => kf(u, [[t0, -900], [t0 + .2, 0, 'oo'], [Q.desk.w[2], 0], [SPREAD[0] + .12, DX, 'io'], [SPREAD[1] - .16, DX + 14, 'l'], [SPREAD[1] + .08, DX * 2, 'io'], [SPREAD[2] - .14, DX * 2 + 14, 'l'], [SPREAD[2] + .08, DX * 3, 'io'], [Q.biz.at, DX * 3.45, 's']]), camX = CX(t)
  cam(540 + camX, 830, kf(t, [[t0, 1], [sl0, 1.02, 's'], [sl1, 1.12, 's'], [Q.desk.at + .2, 1.04, 'io'], [SPREAD[2] + .14, .98, 's'], [Q.biz.at, .56, 'io']]), 0, () => {
    const n = officeWall(camX - 700, camX + 1800, p, t)
    for (let i = 0; i < 8; i++) { const x = 540 + i * DX; if (Math.abs(x - 540 - camX) > 1500) continue
      const hit = i === 0 ? 0 : SPREAD[i - 1] ?? SPREAD[2] + (i - 3) * .13, on = i === 0 || t > hit, P = PEOPLE[i % 6]; plant(x + 420, DY + 140, 1.25, t)
      if (i === 0) {
        const fast = map(t, Q.fast.at, Q.fast.at + .15) * (1 - map(t, Q.fast.end + .02, Q.cheap.at + .12)), look = t < Q.cheap.at ? [Math.sin(t * 19) * .8, .4] : t < cheap ? [.5, -.8] : t < sl0 ? [.55, .8] : [0, .15]
        if (fast > .05) A(fast * .8, () => { for (let a = 0; a < 6; a++) { const an = Math.sin(t * (26 + a * 3) + a * 2) * .5 + (a < 3 ? Math.PI + (a - 1) * .5 : (a - 4) * .5); bez([x + (a < 3 ? -110 : 110), DY - 150], [x + Math.cos(an) * 200, DY - 190 + Math.sin(an) * 160], [x + Math.cos(an) * 250, DY - 90 + Math.sin(an) * 190], 28, a % 2 ? K.leaf : K.green); ball(x + Math.cos(an) * 250, DY - 90 + Math.sin(an) * 190, 24, K.green, K.leaf, K.lime) } })
        blob({ x, y: DY + 26, s: 2.05, t, look, mouth: t < Q.cheap.at ? 'grin' : t < cheap ? 'o' : t < sl0 ? 'grin' : 'smile', cheek: 1 - n, pupil: t > sl0 && t < sl1 ? 9 : 13, hl: [-66, -32 + Math.sin(t * 34) * 9], hr: t > Q.cheap.at && t < sl0 ? [104, -46] : [66, -32 + Math.cos(t * 34) * 9], front: true, legs: 0, sq: Math.sin(t * 34) * .012 + wob(t - cheap, 4, 6) * -.1, shadow: 0, on: cy => { ln([[-50, cy + 28], [-6, cy + 80]], 11, K.red); ln([[46, cy + 28], [6, cy + 80]], 11, K.coral) } })
        desk(x, n, on, i, t); laptop(x, DY + 2, 1.05, K.coral, n)
        const st = (sx, k) => { for (let j = 0; j < k; j++) rr(sx - 62 + R(j) * 8, DY - 9 - j * 9, 124, 8, 2, j % 2 ? '#FFF8E8' : '#D9E3D6') }; st(x - 250, Math.round(24 - 22 * map(t, Q.fast.at, Q.fast.end))); st(x + 250, Math.round(2 + 24 * map(t, Q.fast.at, Q.fast.end)))
        if (fast > .02) for (let j = 0; j < 9; j++) { const q = (t * 2.3 + j / 9) % 1; A(fast, () => sheet(x + lerp(-250, 250, q), DY - 230 - Math.sin(q * Math.PI) * 480 - (j % 3) * 34, 104, 134, q * 7 + j, { seed: j })) }
        if (t > Q.cheap.at && t < sl0 + .1) { const q = map(t, Q.cheap.at, cheap), y = lerp(200, DY - 128, E.i(q)); coin(x + 206, t < cheap ? y : DY - 128 - Math.abs(wob(t - cheap, 3, 7)) * 50, 42, (1 - q) * 9, '1p') }
        if (n > .5) A(n, () => { const q = (t * .9) % 1; glow(x, DY - 180, 300, '#C9F45C', .35) })
      } else {
        // the person who had this desk, and what took it
        const q = t - hit, slide = q > 0 ? E.o(clamp(q / .5)) * 330 : 0, late = n > .45
        if (q < .9) at(slide, 0, 1, 0, () => { rr(x - 74, DY - 190, 148, 210, 26, mix('#0F4F5E', '#08303D', n)); person({ x, y: DY - 6, s: 1.75, skin: P[0], hair: P[1], style: P[2], shirt: P[3], look: q > -.2 ? [-.9, .3] : [0, .7], mouth: q > 0 ? 'o' : 'flat', wideEyes: q > -.12, sleep: late && q < -.6, tilt: late && q < -.6 ? .35 : q > 0 ? .14 : 0, hl: q > 0 ? [-88, -150] : [-34, -30], hr: q > 0 ? [92, -156] : [34, -30], t }); rr(x - 8, DY + 20, 16, 100, 6, K.ink); rr(x - 60, DY + 112, 120, 14, 7, K.ink) })
        if (q > 0) { const g = spring(q, 2.8, 6); blob({ x, y: DY + 26, s: 1.95 * g, t: t + i, legs: 0, look: [i % 2 ? .4 : -.3, .3], mouth: 'smile', cheek: .8, hl: [-66, -32 + Math.sin(t * 34 + i) * 9], hr: [66, -32 + Math.cos(t * 34 + i) * 9], front: true, sq: wob(q, 3.4, 6) * .22, shadow: 0, seed: i }); for (let k = 0; k < 9; k++) { const a = -Math.PI * (k + .5) / 9, r = 150 + E.o(clamp(q / .4)) * 170; A(1 - clamp(q / .4), () => circ(x + Math.cos(a) * r, DY - 60 + Math.sin(a) * r, 13 * (1 - q), K.lime)) } }
        desk(x, n, on, i, t); laptop(x, DY + 2, 1.05, on ? K.green : K.coral, n)
        // it creeps along the desks first
        const cr = map(t, hit - .5, hit); if (cr > 0) { const X0 = x - DX + 200, X1 = lerp(X0, x - 40, cr); for (let k = 0; k < 16; k++) { const X = X0 + k * 40; if (X < X1) ball(X, DY - 5 - 7 * Math.sin(k * 2 + t * 6), 15 + 9 * R(k + i), k % 2 ? K.green : K.leaf, K.moss, k % 3 ? null : K.lime) } }
      }
    }
  }); if (t > SPREAD[0] - .1) smear((CX(t) - CX(t - 1 / 30)) * 1.1, 0); motes(t, 14, '#FFF3C4', 6, .3)
}
export const CUT = { GO, JOB: Q.job.at - .32, DESK: T_DESK }
/* a circle that opens on the next scene */
export function iris(t, t0, t1, x, y, col, next) { const p = map(t, t0, t1), r = E.i(p) * 1500, r2 = E.i(map(p, .32, 1)) * 1650; if (p <= 0) return; circ(x, y, r, col); if (r2 > 2) clip(q => q.arc(x, y, r2, 0, TAU), next) }
