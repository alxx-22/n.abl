import { K, W, H, E, R, TAU, ctx, clamp, lerp, map, kf, mix, al, lin, rad, at, A, circ, ell, ring, rr, poly, path, ln, bez, clip, glow, blur, txt, cam, ball, discs, motes, stars, ground, spring, wob, nz, blob, person } from './kit.js'
import { Q } from './clock.js'

/* glassware: (x, y) is the foot */
export function flask(x, y, s, kind, col, t, i = 0, fill = .55) {
  const c = ctx(), lite = mix(col, '#FFFFFF', .35), dark = mix(col, K.navy, .3)
  const S = { cone: 'M-16 -120V-74L-54 -12Q-60 0 -46 0H46Q60 0 54 -12L16 -74V-120Z', round: 'M-14 -132V-86A46 46 0 1 0 14 -86V-132Z', tube: 'M-15 -120V-14A15 15 0 0 0 15 -14V-120Z', jar: 'M-40 -96V-12Q-40 0 -28 0H28Q40 0 40 -12V-96Z' }[kind], top = { cone: 120, round: 132, tube: 120, jar: 96 }[kind], hw = { cone: 24, round: 22, tube: 22, jar: 46 }[kind]
  at(x, y, s, 0, () => {
    const p = new Path2D(S); c.fillStyle = 'rgba(190,240,236,.16)'; c.fill(p); c.save(); c.clip(p); const ly = -top * fill * .8
    c.beginPath(); c.moveTo(-70, 10); c.lineTo(-70, ly); for (let k = -70; k <= 70; k += 10) c.lineTo(k, ly + Math.sin(k * .07 + t * 3 + i) * 2.4); c.lineTo(70, 10); c.closePath(); c.fillStyle = lin(0, ly, 0, 0, [lite, col, dark]); c.fill()
    for (let k = 0; k < 6; k++) { const q = (t * (.35 + R(k + i) * .4) + R(k * 3 + i)) % 1; circ(Math.sin(k * 2.4 + i) * 26 * (1 - q * .3), lerp(-4, ly + 5, q), 2.5 + R(k + i * 5) * 4, 'rgba(255,255,255,.45)') }
    c.restore(); c.strokeStyle = 'rgba(214,250,246,.5)'; c.lineWidth = 3.5; c.stroke(p); rr(-hw, -top - 7, hw * 2, 11, 5, 'rgba(214,250,246,.75)')
    ln([[kind === 'cone' ? -33 : kind === 'round' ? -30 : -hw + 14, -24], [kind === 'cone' ? -20 : kind === 'round' ? -31 : -hw + 14, -58]], 6, 'rgba(255,255,255,.42)')
  })
}
export function wall(t) {
  const c = ctx(); c.fillStyle = lin(0, -900, 0, 1300, ['#0A3546', '#10596A', '#1C7F86']); c.fillRect(-900, -1200, 2900, 2600)
  discs(540, 900, K.mint, [980, 760, 560, 380], .055)
  // tiles
  c.save(); c.globalAlpha = .16; for (let i = -8; i < 20; i++) ln([[i * 110, -1100], [i * 110, 1240]], 2, K.navy); for (let j = -9; j < 12; j++) ln([[-900, j * 110], [2000, j * 110]], 2, K.navy); c.restore()
  // the round window
  at(905, 330, 1, 0, () => { circ(0, 0, 226, '#0C4152'); circ(0, 0, 206, '#F2D9A8'); clip(q => q.arc(0, 0, 184, 0, TAU), () => { c.fillStyle = lin(0, -184, 0, 184, ['#06202F', '#0D4257', '#2B7F86']); c.fillRect(-190, -190, 380, 380); stars(26, -184, -184, 368, 280, t, 3); glow(52, -40, 170, '#FFE9B0', .5); ball(52, -40, 54, '#FFEFC4', '#F2C878', null, .14); circ(34, -58, 8, 'rgba(230,180,100,.5)'); circ(70, -28, 12, 'rgba(230,180,100,.45)'); circ(56, -72, 5, 'rgba(230,180,100,.5)'); poly([[-190, 190], [-190, 96], [-150, 96], [-150, 60], [-112, 60], [-112, 110], [-60, 110], [-60, 76], [-26, 76], [-26, 126], [30, 126], [30, 92], [76, 92], [76, 118], [130, 118], [130, 84], [190, 84], [190, 190]], '#0A3040'); for (let i = 0; i < 22; i++) rr(-180 + R(i) * 350, 120 + R(i + 40) * 50, 7, 9, 1, al(K.yellow, .8)) }); ln([[0, -186], [0, 186]], 13, '#F2D9A8'); ln([[-186, 0], [186, 0]], 13, '#F2D9A8') })
  // shelves
  const shelf = (y, x0, x1, seed) => { rr(x0, y, x1 - x0, 24, 6, K.wood); rr(x0, y + 15, x1 - x0, 9, 4, K.woodD); for (let x = x0 + 60, i = 0; x < x1 - 40; x += 88 + R(i + seed) * 52, i++) { const k = R(i * 7 + seed); if (k < .22) { let bx = x - 30; for (let b = 0; b < 4; b++) { const bw = 17 + R(b + i + seed) * 12, bh = 92 + R(b * 3 + i + seed) * 46, col = [K.coral, K.yellow, K.sea, K.orange, K.cream][(b + i + seed) % 5]; rr(bx, y - bh, bw, bh, 3, col); rr(bx, y - bh * .78, bw, 7, 0, al(K.navy, .3)); bx += bw + 2 } x += 30 } else flask(x, y, .74 + R(i + seed * 3) * .4, ['cone', 'round', 'tube', 'jar'][Math.floor(R(i * 5 + seed) * 4)], [K.coral, K.yellow, K.orange, '#4FD1C5', '#F98E6B', '#FFD98A'][Math.floor(R(i * 11 + seed * 2) * 6)], t, i + seed, .35 + R(i + seed) * .4) } }
  shelf(320, -780, 590, 4); shelf(640, -700, 470, 11); shelf(640, 1180, 1900, 17); shelf(-60, -780, 1900, 23)
  // lamp and its cone of light
  ln([[540, -1200], [540, 262]], 8, '#0A2F3E'); A(.5, () => { c.globalCompositeOperation = 'screen'; poly([[452, 330], [628, 330], [1040, 1250], [40, 1250]], lin(0, 330, 0, 1250, ['rgba(255,236,170,.60)', 'rgba(255,236,170,.10)'])) })
  path('M430 336Q440 236 540 232Q640 236 650 336Z', K.coral); clip(q => q.rect(548, 220, 120, 130), () => path('M430 336Q440 236 540 232Q640 236 650 336Z', '#D94A3C')); ell(540, 336, 110, 17, '#FFF3C4'); glow(540, 345, 190, '#FFE9A8', .7)
}
export function bench(t) {
  const c = ctx(); c.fillStyle = lin(0, 1180, 0, 1330, ['#F6CF97', '#E0A765']); c.fillRect(-900, 1168, 2900, 122); c.fillStyle = '#FFE3B5'; c.fillRect(-900, 1168, 2900, 9)
  c.fillStyle = lin(0, 1290, 0, 2200, ['#0E4454', '#082B39']); c.fillRect(-900, 1290, 2900, 2600); c.fillStyle = 'rgba(4,22,30,.35)'; c.fillRect(-900, 1290, 2900, 26)
  for (let i = -2; i < 5; i++) { rr(i * 400 - 190, 1500, 376, 560, 18, 'rgba(255,255,255,.035)'); rr(i * 400 - 50, 1540, 96, 15, 8, 'rgba(255,220,160,.35)') }
}
export function microscope(x, y, s) { at(x, y, s, 0, () => { rr(-92, -22, 190, 24, 10, '#0B3342'); rr(-34, -110, 120, 14, 6, '#0B3342'); path('M60 -20Q130 -120 62 -226L34 -204Q84 -118 34 -20Z', '#EFE3CB'); clip(q => q.rect(74, -240, 60, 230), () => path('M60 -20Q130 -120 62 -226L34 -204Q84 -118 34 -20Z', '#CFBF9F')); at(16, -214, 1, -.45, () => { rr(-24, -88, 48, 150, 10, '#F7EDD8'); rr(4, -88, 20, 150, 8, '#D7C7A8'); rr(-17, 62, 34, 34, 5, '#0B3342'); rr(-18, -128, 36, 44, 8, '#0B3342'); rr(-24, -30, 48, 15, 0, K.coral) }); circ(74, -84, 19, K.coral); circ(74, -84, 8, '#C94536') }) }
/* the dish: back half, then (whatever lives in it), then the front of the glass */
export function dishBack(rx, k = 1) { const ry = rx * .25; ell(8, 14, rx * 1.05, ry * 1.12, 'rgba(90,50,20,.30)'); ell(0, 0, rx, ry, 'rgba(210,248,244,.42)'); ell(0, -4, rx * .955, ry * .94, lin(-rx, 0, rx, 0, ['#FFA04A', '#FFC46A', '#F0803A'])); ell(-rx * .2, -ry * .3, rx * .5, ry * .3, 'rgba(255,240,190,.35)'); const c = ctx(); c.beginPath(); c.ellipse(0, -58, rx, ry, 0, Math.PI, TAU); c.strokeStyle = 'rgba(224,252,248,.75)'; c.lineWidth = 6; c.stroke() }
export function dishFront(rx) { const c = ctx(), ry = rx * .25; c.beginPath(); c.ellipse(0, -58, rx, ry, 0, Math.PI, 0, true); c.lineTo(rx, 0); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI); c.closePath(); c.fillStyle = lin(-rx, 0, rx, 0, ['rgba(220,252,248,.50)', 'rgba(220,252,248,.12)', 'rgba(220,252,248,.10)', 'rgba(220,252,248,.40)']); c.fill(); c.beginPath(); c.ellipse(0, -58, rx, ry, 0, 0, Math.PI); c.strokeStyle = 'rgba(236,255,252,.92)'; c.lineWidth = 6; c.stroke(); c.beginPath(); c.ellipse(0, -2, rx, ry, 0, .08, Math.PI - .08); c.strokeStyle = 'rgba(236,255,252,.45)'; c.lineWidth = 5; c.stroke(); c.beginPath(); c.ellipse(0, -30, rx * .985, ry, 0, 2.1, 2.55); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 10; c.lineCap = 'round'; c.stroke() }

export function lab(t) {
  const c = ctx(), q = Q, eye = q.eyes.w[3] - .1, hand = q.hands.w[1] - .06, leg = q.legs.w[1] - .06, D = q.dish.at, W1 = D + .35, hop = D + 1.35, land = hop + .52, poke = q.cute.w[4] - .1
  const z = kf(t, [[0, 2.5], [.5, 2.32, 'o'], [q.lab.end, 1.86, 's'], [q.small.w[2] - .06, 1.8, 'l'], [q.small.w[2] + .22, .60, 'io'], [q.green.at, .585, 'l'], [q.green.w[2] + .12, 1.75, 'io'], [q.cute.end, 1.86, 'l'], [eye - .06, 2.05, 'io'], [eye + .22, 2.3, 'b'], [hand - .02, 2.2, 'l'], [hand + .2, 1.95, 'o'], [leg, 1.92, 'l'], [leg + .3, 1.5, 'b'], [D, 1.44, 'l'], [W1 + .5, 1.2, 'io'], [land, 1.08, 'io'], [q.walk.at, 1.05, 'o']])
  const cy = kf(t, [[0, 1168], [q.lab.end, 1140, 's'], [q.small.w[2] - .06, 1136, 'l'], [q.small.w[2] + .22, 860, 'io'], [q.green.at, 860, 'l'], [q.green.w[2] + .12, 1118, 'io'], [eye, 1100, 'io'], [leg, 1096, 'l'], [leg + .3, 1046, 'o'], [land, 985, 'io']])
  const cx = kf(t, [[0, 540], [hop, 540], [land + .1, 640, 'io'], [q.walk.at + .1, 860, 'i']]), kick = wob(t - eye, 7, 9) * 7 + wob(t - land, 9, 9) * 12
  cam(cx, cy + kick, z, nz(t * .4, 2) * .006, () => {
    wall(t); flask(-130, 1190, 1.5, 'cone', K.coral, t, 2, .5); flask(60, 1186, 1.05, 'round', K.yellow, t, 5, .6); flask(716, 1180, .92, 'round', K.coral, t, 31, .6); flask(790, 1178, .7, 'tube', K.yellow, t, 33, .7); flask(296, 1180, .8, 'cone', '#4FD1C5', t, 35, .5); microscope(-330, 1196, 1.7); flask(1215, 1192, 1.6, 'round', '#4FD1C5', t, 9, .55); flask(1370, 1188, 1.25, 'cone', K.yellow, t, 12, .45)
    // the scientist, leaning in
    const sc = map(t, q.small.at - .6, q.small.at) * (1 - map(t, D, D + .1)), jump = t > land ? 1 : 0
    person({ x: 985 + kf(t, [[eye, 0], [eye + .18, 46, 'o'], [leg, 60], [leg + .2, 110, 'o']]), y: 1420, s: 2.75, shirt: '#F4F1E6', coat: '#4FB7B4', skin: '#C98A5E', hair: '#2B1D1A', style: 3, t, look: [-.9, .55], tilt: -.10, glasses: true, wideEyes: t > eye, mouth: t > eye ? 'o' : 'smile', hr: [66, -30], hl: [-58, -40] })
    // calendar page
    at(388, 958, .66, Math.sin(t * 1.4) * .015, () => { rr(-80, -92, 160, 190, 10, 'rgba(4,30,40,.25)'); rr(-84, -100, 160, 190, 10, K.cream); rr(-84, -100, 160, 56, 10, K.coral); txt('NOV', -4, -60, 40, '#fff'); txt('2022', -4, 30, 62, K.ink); ring(-44, -104, 8, 5, K.ink); ring(36, -104, 8, 5, K.ink) })
    bench(t)
    // the dish and what grows in it
    const rk = t < W1 ? wob(t - poke, 4, 6) * .012 : t < hop ? Math.sin((t - W1) * 27) * .075 * map(t, W1, W1 + .5) : 0, tip = t > hop ? wob(t - hop, 2.4, 3) * .34 : 0
    const steps = [.02, .42, .9, 1.5, 2.05, 2.6], G = clamp(.16 + steps.reduce((s, a, i) => s + .14 * E.b(map(t, a, a + .34), 2.4), 0)), pulse = steps.reduce((s, a) => s + wob(t - a, 3.4, 7), 0)
    const S0 = kf(t, [[0, .60], [q.lab.end, .92, 's'], [q.dish.at, .96, 'l'], [land, 1.08, 'io']]), legs = t < leg ? 0 : spring(t - leg, 2.6, 6.5), arms = t < hand ? 0 : spring(t - hand, 3, 7)
    const eL = t < eye ? 0 : spring(t - eye, 3.2, 8), eR = t < eye + .13 ? 0 : spring(t - eye - .13, 3.2, 8)
    at(540, 1236, 1, rk + tip * .5, () => {
      dishBack(300)
      if (t < hop) {
        const lk = t < eye + .4 ? [0, 0] : [kf(t, [[eye + .4, 0], [eye + .52, -.8, 'o'], [eye + .72, -.8], [eye + .86, .85, 'o'], [hand - .02, .85], [hand + .12, -.7, 'o'], [hand + .34, .7, 'io'], [leg, .3], [leg + .1, 0, 'o'], [D + .3, 0], [D + .5, .9, 'o']]), kf(t, [[hand, 0], [hand + .12, .7, 'o'], [leg, .7], [leg + .12, .9, 'o'], [leg + .45, 0, 'io'], [D + .3, .1]])]
        const up = kf(t, [[hand, 0], [hand + .2, 1, 'o']]), wv = Math.sin(t * 15) * .5 * map(t, leg + .35, leg + .5) * (1 - map(t, D, D + .2)), bl = Math.max(1 - Math.abs(t - eye - .34) / .06, 1 - Math.abs(t - hand + .1) / .06, 1 - Math.abs(t - D + .12) / .06, 0)
        blob({ x: kf(t, [[W1, 0], [W1 + .3, -60, 'io'], [W1 + .6, 74, 'io'], [hop, -30, 'io']]), y: lerp(28, 2, clamp(legs)), s: S0, t, grow: G, eyes: [eL, eR], arms, legs, look: lk, blink: bl, sq: pulse * .10 + wob(t - q.green.w[2] + .04, 3, 5) * .16 + wob(t - poke, 3.6, 5) * -.24 + wob(t - eye, 4, 7) * .10 + (t > W1 ? Math.sin((t - W1) * 27) * .05 - kf(t, [[hop - .16, 0], [hop, .22, 'o']]) : 0), sway: wob(t - eye, 3, 4) + rk * 9, lean: rk * 2, mouth: t < eye ? '' : t < hand ? 'o' : t < leg ? 'smile' : t < D ? 'grin' : 'flat', cheek: map(t, eye + .4, eye + .8), hl: up ? [-120 - wv * 20, lerp(-60, -168 + wv * 50, map(t, hand + .1, hand + .25) * (1 - map(t, D, D + .2)))] : null, hr: up ? [122, lerp(-50, -150 - wv * 30, map(t, hand + .22, hand + .38) * (1 - map(t, D, D + .2)))] : null, shadow: .25 })
      }
      dishFront(300)
    })
    // out, and off
    if (t >= hop) {
      const p = map(t, hop, land), x = lerp(510, 860, p), y = 1238 + (p < 1 ? -4 * 230 * p * (1 - p) : 12 * map(t, land, land + .1)), go = t - land - .16, X = go > 0 ? x + go * 430 : x
      blob({ x: X, y, s: S0, t, face: map(t, hop, land), look: [.7, p < .5 ? -.4 : .1], sq: p < 1 ? .13 * Math.sin(p * Math.PI) : -wob(t - land + .03, 3, 7) * .30, walk: go > 0 ? go * 13 : null, legs: 1, mouth: p < 1 ? 'open' : 'smile', hl: p < 1 ? [-120, -190] : null, hr: p < 1 ? [126, -186] : null, cheek: 1, sway: wob(t - land, 3, 4) })
    }
    // a finger says hello
    if (t > q.cute.at - .1 && t < eye - .1) { const f = kf(t, [[q.cute.at + .1, 0], [poke, 1, 'io'], [poke + .16, .72, 'o'], [q.cute.end + .1, .72], [q.cute.end + .4, 0, 'i']]); at(lerp(1020, 676, f), 1080, 1, -.12, () => { bez([20, 10], [260, 20], [620, 260], 84, '#F4F1E6'); rr(70, -34, 90, 94, 20, '#4FB7B4'); ln([[0, 8], [70, 12]], 32, '#7FD6CF'); ln([[46, 34], [90, 36]], 56, '#7FD6CF'); ln([[4, 0], [40, 2]], 8, 'rgba(255,255,255,.55)') }) }
    if (t > poke && t < poke + 1) for (let i = 0; i < 3; i++) { const p = map(t, poke + i * .1, poke + .75 + i * .1); A(Math.sin(p * Math.PI), () => at(500 + i * 38 - 10, 1010 - p * 110 - i * 8, .5 + i * .14, Math.sin(t * 5 + i) * .2, () => path('M0 22C-34 -2 -24 -30 -8 -26Q0 -24 0 -14Q0 -24 8 -26C24 -30 34 -2 0 22Z', K.coral))) }
    // spores
    for (let i = 0; i < 16; i++) { const p = (t * .22 + R(i)) % 1; A(Math.sin(p * Math.PI) * clamp(G * 1.4 - .3), () => circ(540 + (R(i + 30) - .5) * 330 + Math.sin(t + i) * 16, 1160 - p * 330, 2.5 + R(i + 8) * 3.5, K.lime)) }
  })
  motes(t, 24, '#FFF3C4', 3, .35)
  // out-of-focus glass at the front
  const fg = (z - 1) * 120; blur(9, () => { A(.85, () => { flask(40 - fg * 1.3, 2010, 5.2, 'round', '#0E4C5C', 0, 1, .5); flask(1066 + fg * 1.3, 2060, 5, 'cone', '#0E4C5C', 0, 2, .5) }) })
  const v = rad(540, 860, 1250, ['rgba(4,24,34,0)', [.55, 'rgba(4,24,34,0)'], 'rgba(4,24,34,.55)']); c.fillStyle = v; c.fillRect(0, 0, W, H)
}
