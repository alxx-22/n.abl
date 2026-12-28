import { K, W, H, E, R, TAU, ctx, clamp, lerp, map, kf, mix, al, lin, rad, at, A, circ, ell, ring, rr, poly, path, ln, bez, clip, glow, blur, txt, cam, ball, coin, discs, motes, stars, ground, spring, wob, nz, blob, mini } from './kit.js'
import { Q } from './clock.js'

/* one world: the business on the left, the bank on the right, and a river of money between them */
const BX = 540, KX = 2560, KY = 1330, T_SPIN = Q.biz.w[4] - .05, T_BANK = Q.bank.w[5] - .04, T_LEGS = Q.bank.w[10] - .04, T_EYE = Q.bank.end + .12, T_IN = Q.window.at - .04
const bigEye = (x, y, r, k, look, bl = 0, pr = .52) => { if (k < .02) return; ell(x + 5, y + 8, r * k + 6, r * 1.12 * k + 6, 'rgba(8,50,40,.45)'); const h = r * 1.12 * k * (1 - bl * .95); clip(q => q.ellipse(x, y, r * k, Math.max(3, h), 0, 0, TAU), () => { circ(x, y, r * 1.4, '#FFFDF3'); ell(x, y + h, r * 1.1, h * .6, 'rgba(120,180,140,.28)'); const p = r * pr * k, X = x + look[0] * (r - p) * .95, Y = y + look[1] * (h - p); circ(X, Y, p, '#0B2C2B'); circ(X - p * .32, Y - p * .36, p * .34, '#fff'); circ(X + p * .3, Y + p * .34, p * .15, 'rgba(255,255,255,.7)') }) }
const TOP = KY - 640 - 9 * 250
function hq(t) {
  const top = TOP, h = 250; for (let f = 0; f < 9; f++) { const y = top + 640 + f * h; rr(BX - 420, y, 840, h, 0, f % 2 ? '#114C5B' : '#0F4553'); rr(BX - 420, y, 840, 14, 0, '#1B7A82'); for (let q = 0; q < 4; q++) { const x = BX - 376 + q * 194, on = true; rr(x - 7, y + 39, 170, 172, 8, '#0A3340'); clip(k => k.rect(x, y + 46, 156, 158), () => { ctx().fillStyle = on ? lin(0, y + 46, 0, y + 204, ['#FFE9A0', '#FFC25E']) : '#1B5E69'; ctx().fillRect(x, y + 46, 156, 158); rr(x + 6, y + 168, 144, 11, 3, '#B8683A'); if (on) mini(x + 78, y + 172, 1.75, t, f * 4 + q, Math.sin(t * 3 + f + q)); rr(x + 50, y + 142, 56, 30, 4, '#DDEBE2') }) } }
  // the top floor
  rr(BX - 450, top, 900, 652, 10, '#0B3441'); clip(k => k.rect(BX - 424, top + 26, 848, 612), () => {
    const c = ctx(); c.fillStyle = lin(0, top, 0, top + 640, ['#D9573F', '#FF9A55', '#FFD48A']); c.fillRect(BX - 424, top + 26, 848, 612); discs(BX, top + 330, '#FFF3C4', [380, 280], .16)
    for (let k = 0; k < 11; k++) { const bh = 90 + R(k + 3) * 170; rr(BX - 430 + k * 80, top + 500 - bh, 68, bh + 60, 0, '#C94F3C') } for (const x of [-212, 0, 212]) rr(BX + x - 7, top + 26, 14, 500, 0, '#0B3441'); rr(BX - 424, top + 500, 848, 140, 0, '#7A3B2C'); rr(BX - 424, top + 500, 848, 14, 0, '#A5563C')
    for (let s = -1; s < 2; s += 2) for (let i = 0; i < 8; i++) ball(BX + s * (424 - 16 - R(i + 4) * 26), top + 620 - i * 66 * map(t, Q.biz.at, T_SPIN + .4), 28 + R(i) * 24, i % 2 ? K.green : K.leaf, K.moss, i % 3 ? null : K.lime)
  })
  // the chair turns round
  const p = map(t, T_SPIN - .16, T_SPIN + .16), k = Math.cos(p * Math.PI), sq = wob(t - T_SPIN - .1, 2.6, 5)
  const chair = () => { rr(-150, -430, 300, 430, 86, '#5E241F'); rr(-150, -430, 262, 420, 86, '#7E2F28'); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) circ(-74 + j * 62, -340 + i * 96, 8, '#5E241F'); rr(-12, -8, 24, 120, 6, K.ink) }
  at(BX, top + 600, 1, sq * .05, () => { ctx().scale(Math.max(.06, Math.abs(k)), 1); chair(); if (k < 0) at(0, 24, 1, 0, () => blob({ x: 0, y: 0, s: 1.75, t, legs: .9, look: [0, .05], brow: .8, mouth: 'smile', hl: [-104, -54], hr: [104, -54], shadow: 0, sq: sq * -.14, on: cy => { path(`M-10 ${cy + 62}H10L6 ${cy + 76}L15 ${cy + 128}L0 ${cy + 148}L-15 ${cy + 128}L-6 ${cy + 76}Z`, K.coral) } })) })
  rr(BX - 300, top + 552, 600, 34, 8, '#FFD08A'); rr(BX - 270, top + 586, 540, 70, 6, '#B8683A'); rr(BX - 78, top + 516, 156, 40, 6, K.cream); txt('BOSS', BX, top + 548, 32, K.ink)
  rr(BX - 470, top - 22, 940, 48, 10, '#1B7A82'); for (const x of [-250, 250]) rr(BX + x - 6, top - 90, 12, 80, 0, '#0B3441'); rr(BX - 330, top - 190, 660, 118, 16, '#0B3441'); txt('THE BUSINESS', BX, top - 108, 84, '#FFE79A'); glow(BX, top - 130, 420, '#FFD873', .3)
}
function bank(t) {
  const c = ctx(), g = map(t, T_BANK - .02, T_BANK + .42), up = spring(t - T_LEGS, 2.2, 5.5) * (t > T_LEGS ? 1 : 0), lift = up * 150, st = map(t, T_LEGS + .3, T_LEGS + .3), jig = t > T_BANK && t < T_BANK + .8 ? Math.sin(t * 60) * 6 * (1 - map(t, T_BANK, T_BANK + .8)) : 0, S1 = '#FFF0D2', S2 = '#E4C48F', S3 = '#B98B57'
  ground(KX, KY + 6, 620, .4)
  at(KX + jig, KY - lift, 1, wob(t - T_LEGS, 2.4, 3) * .035, () => {
    if (up > .02) for (const d of [-1, 1]) { bez([d * 190, -20], [d * 232, lift * .5], [d * 206, lift - 26], 78, d < 0 ? K.moss : K.leaf); ell(d * 226, lift - 22, 96, 40, d < 0 ? K.moss : K.leaf); ell(d * 210, lift - 34, 46, 13, al(K.lime, .4)) }
    // it swells out of the roof
    const CLB = [[-250, -640, 150], [250, -640, 150], [-130, -770, 165], [130, -780, 160], [0, -850, 170], [-330, -520, 110], [335, -510, 112], [-200, -900, 88], [210, -900, 92], [0, -990, 96]]
    CLB.forEach(([x, y, r], i) => { const k = E.b(clamp(g * 1.7 - i * .06), 1.3); if (k > .02) ball(x * lerp(.5, 1, k), lerp(-560, y, k), r * k * (1 + .03 * Math.sin(t * 5 + i)), mix(K.lime, K.green, .25 + (y + 990) / 600), mix(K.green, K.moss, .5), i % 2 ? al('#F0FFB0', .8) : null) })
    const ss = E.b(clamp(g * 1.6 - .5)); if (ss > .02) [[-90, -1080, 26], [60, -1110, 32], [170, -1040, 24]].forEach(([x, y, r], i) => { bez([x * .8, -960], [x, -1020], [x + Math.sin(t * 4 + i) * 14, lerp(-960, y, ss)], 15, K.leaf); ball(x + Math.sin(t * 4 + i) * 14, lerp(-960, y, ss), r * ss, K.lime, K.green, '#F4FFC0') })
    // steps, hall, columns, roof
    for (let i = 0; i < 3; i++) { rr(-430 + i * 26, -34 - i * 32, 860 - i * 52, 36, 5, i % 2 ? S2 : S1); rr(-430 + i * 26, -8 - i * 32, 860 - i * 52, 10, 0, S3) }
    rr(-350, -520, 700, 424, 0, '#0C3A47'); rr(-78, -390, 156, 294, 6, '#072733')
    clip(q => q.rect(-350, -520, 700, 424), () => { for (let r = 0; r < 5; r++) for (let i = 0; i < 8; i++) { const k = E.o(clamp(g * 2.4 - r * .28 - R(i + r) * .2)); ball(-330 + i * 94 + (r % 2) * 40, -118 - r * 92, 66 * k, i % 2 ? K.green : mix(K.green, K.lime, .4), K.leaf, i % 3 ? null : al(K.lime, .9)) } })
    for (let i = 0; i < 6; i++) { const x = -330 + i * 132; if (i === 0 || i === 5 || 1) { rr(x - 27, -500, 54, 390, 4, lin(x - 27, 0, x + 27, 0, [S1, '#FFF8E6', S2, S3])); for (const k of [-12, 2, 15]) ln([[x + k, -480], [x + k, -130]], 3, al(S3, .6)); rr(x - 38, -520, 76, 26, 5, S1); rr(x - 38, -116, 76, 24, 5, S2) } }
    rr(-410, -600, 820, 86, 6, S1); rr(-410, -530, 820, 16, 0, S3); txt('BANK', 0, -532, 84, '#8A5A33', { ls: 26 }); poly([[-430, -600], [0, -800], [430, -600]], S2); poly([[-350, -614], [0, -776], [350, -614]], S1); rr(-436, -612, 872, 20, 5, S3)
    // the bank wakes up
    const ek = t < T_BANK + .22 ? 0 : spring(t - T_BANK - .22, 2.8, 6), lk = t < T_LEGS ? [Math.sin((t - T_BANK) * 6) * .7, .5] : [0, .1 * (1 - map(t, T_EYE - .1, T_EYE))], bl = Math.max(0, 1 - Math.abs(t - T_LEGS + .1) / .07), PR = lerp(.52, .8, map(t, T_EYE - .15, T_EYE + .2))
    bigEye(-104, -706, 92, ek, lk, bl, PR); bigEye(104, -706, 92, ek, lk, bl, PR)
    for (const d of [-1, 1]) { const a = E.b(clamp(g * 1.8 - .7)); if (a > .02) { bez([d * 410, -420], [d * (470 + 60 * a), -330], [d * lerp(420, 332, a), -250], 74 * a, d < 0 ? K.moss : K.leaf); for (const f of [-44, 0, 44]) ln([[d * 350, -250 + f * .9], [d * 288, -250 + f]], 38 * a, K.green); ball(d * 356, -250, 56 * a, K.green, K.leaf, K.lime) } }
  })
}
/* a fast camera blurs along its own path. it looks right, and rows of bright windows stop strobing */
const sm = Object.assign(document.createElement('canvas'), { width: W, height: H }), sc = sm.getContext('2d')
export function smear(vx, vy) {
  const c = ctx(), n = Math.min(28, Math.ceil(Math.hypot(vx, vy) / 7)); if (n < 2) return; sc.drawImage(c.canvas, 0, 0); c.save(); c.setTransform(1, 0, 0, 1, 0, 0)
  for (let i = 0; i < n; i++) { const q = i / (n - 1) - .5, x = vx * q, y = vy * q; c.globalAlpha = 1 / (i + 1); c.drawImage(sm, x, y); if (x > 0) c.drawImage(sm, 0, 0, 1, H, 0, y, x, H); if (x < 0) c.drawImage(sm, W - 1, 0, 1, H, W + x, y, -x, H); if (y > 0) c.drawImage(sm, 0, 0, W, 1, x, 0, W, y); if (y < 0) c.drawImage(sm, 0, H - 1, W, 1, x, H + y, W, -y) } c.restore()
}
export function empire(t) {
  const c = ctx(), t0 = Q.biz.at, go = Q.bank.at - .10, ar = T_BANK - .14
  const X = u => kf(u, [[go, BX], [ar, KX, 'io']]), Y = u => kf(u, [[t0, TOP + 1020], [T_SPIN - .2, TOP + 372, 'io'], [go, TOP + 362], [ar, 800, 'io'], [T_LEGS, 770, 's'], [T_LEGS + .3, 720, 'io'], [T_EYE, 720], [T_IN, 474, 'i']]), x = X(t), y = Y(t), z = kf(t, [[t0, .9], [T_SPIN - .2, 1.0, 'io'], [go, 1.12, 's'], [lerp(go, ar, .5), .78, 'io'], [ar, .98, 'io'], [T_LEGS, .92, 's'], [T_LEGS + .3, .82, 'o'], [T_EYE, .84, 'l'], [T_IN, 26, 'ii']]), ex = kf(t, [[T_EYE, 0], [T_IN - .1, -104, 'io']]), shake = wob(t - T_BANK, 9, 6) * 18 + wob(t - T_LEGS, 8, 6) * 22
  c.fillStyle = lin(0, 0, 0, H, ['#0F6274', '#5CC0B8', '#FFDf9A', '#FF9D5C']); c.fillRect(0, 0, W, H)
  const dusk = map(t, T_BANK - .3, T_EYE); A(dusk, () => { c.fillStyle = lin(0, 0, 0, H, ['#4A1614', '#B23330', '#FF7A45', '#FFB95E']); c.fillRect(0, 0, W, H) }); discs(540, 760, '#FFF6D0', [640, 480, 330], .10)
  for (let i = -3; i < 18; i++) { const px = i * 170 - (x - BX) * .16, h = 260 + R(i + 60) * 420, col = mix('#3E9FA3', '#8E2B2B', dusk); rr(px, 1330 - h - (y - 700) * .16, 150, h + 1600, 4, col) }
  cam(x + ex, y + shake, z, 0, () => {
    c.fillStyle = lin(0, KY, 0, KY + 700, [mix('#E9B87C', '#8A3A2E', dusk), mix('#A5663F', '#3E1613', dusk)]); c.fillRect(-2000, KY, 7000, 2600); c.fillStyle = 'rgba(255,240,200,.25)'; c.fillRect(-2000, KY, 7000, 8)
    if (t < ar + .1) hq(t); if (t > go - .1) bank(t)
    // the loan, going the other way
    if (t > go - .3 && t < T_LEGS + .4) for (let i = 0; i < 44; i++) { const q = ((t * .85 + i / 44) % 1), X = lerp(KX, BX, q), Y = lerp(420, TOP + 300, q) - Math.sin(q * Math.PI) * 520 + Math.sin(i * 3) * 34, a = clamp((t - go + .3) * 5) * (1 - map(t, T_BANK + .1, T_BANK + .35)); A(a, () => coin(X, Y, 34 + R(i) * 14, t * 8 + i)) }
    if (t > T_BANK) for (let i = 0; i < 46; i++) { const b = T_BANK + .05 + R(i) * 1.5, q = t - b; if (q < 0 || q > 1.5 || b > T_EYE - .55) continue; const X = KX + (R(i + 3) - .5) * 260 + (R(i + 5) - .5) * 1100 * q, Y = 380 - (900 + R(i + 9) * 700) * q + 1500 * q * q; coin(X, Y, 30 + R(i) * 18, q * 12 + i) }
  }); if (t > t0 + .04 && t < T_BANK - .1) smear((X(t) - X(t - 1 / 30)) * z * 1.15, (Y(t) - Y(t - 1 / 30)) * z * 1.6); motes(t, 14, '#FFF3C4', 6, .35)
  A(E.ii(map(t, T_IN - .16, T_IN)), () => { c.fillStyle = '#04161C'; c.fillRect(0, 0, W, H) })
}

/* ---------------------------------------------------------------- it looks out of the window */
const TH = Q.else.at - .12, FULL = TH + .42, GREEN = Q.else.w[1] + .1, SNAP = Q.else.end + .42, OFF = SNAP + .46, BLACK = OFF + .42
const CITY = (() => { const L = []; for (let l = 0; l < 3; l++) { let x = -260, i = 0; while (x < 1360) { const w = [96, 132, 176][l] * (.8 + R(i + l * 31) * .5), h = [760, 610, 430][l] * (.62 + R(i * 3 + l * 17) * .62); L.push({ l, x, w, h, i, s: l * 100 + i }); x += w + [8, 16, 26][l]; i++ } } return L })()
function city(t, eyes) {
  const c = ctx(), base = 1560; c.fillStyle = lin(0, -200, 0, base, ['#03141C', '#0A3442', '#176270']); c.fillRect(-600, -700, 2300, 3200); stars(70, -300, -500, 1700, 1200, t, 5); discs(800, 330, '#CFF5E8', [330, 240, 170], .06); ball(800, 330, 92, '#F9F0D0', '#D9CFA8', null, .13)
  const gr = map(t, GREEN, GREEN + .75), snap = map(t, SNAP, SNAP + .10), bl = Math.max(0, 1 - Math.abs(t - SNAP - .27) / .07)
  for (const b of CITY) {
    const col = ['#0D4150', '#0A3240', '#072430'][b.l], top = base - b.h; rr(b.x, top, b.w, b.h + 900, 5, col); rr(b.x, top, b.w, 9, 3, mix(col, '#FFFFFF', .12)); if (b.i % 4 === 1) ln([[b.x + b.w / 2, top], [b.x + b.w / 2, top - 70]], 5, col)
    const cw = [30, 40, 54][b.l], ch = [44, 58, 76][b.l], n = Math.max(2, Math.floor(b.w / cw) - 1), px = (b.w - n * cw) / 2
    for (let r = 0; r < 14; r++) { const y = top + 26 + r * ch; if (y > base + 60) break; for (let q = 0; q < n; q++) {
      const s = b.s * 50 + r * 7 + q, X = b.x + px + q * cw + 5, w = cw - 11, h = ch - 18; if (R(s) < .30) { rr(X, y, w, h, 3, 'rgba(3,18,26,.55)'); continue }
      const d = Math.hypot(X - 540, y - 800) / 1100, g = clamp((gr * 1.5 - d) * 5), off = t > OFF + (1 - clamp(d)) * 0 + d * .34 ? 1 : 0; if (off) { rr(X, y, w, h, 3, 'rgba(3,18,26,.7)'); continue }
      rr(X, y, w, h, 4, mix(['#FFD766', '#FFE9A8', '#FFB45E'][s % 3 | 0] || '#FFD766', '#C9F45C', g)); if (g > .5 && b.l > 0) { const e = E.b(clamp((g - .5) * 2)), lk = snap ? 0 : Math.sin(t * 2 + b.i) * .9, R0 = Math.min(w, h) * .33 * e; ell(X + w / 2 + lk * w * .16, y + h / 2 + (snap ? 0 : -3), R0, R0 * (1 - bl), '#06222A'); if (bl > .4) rr(X, y, w, h, 4, K.moss) } } }
  }
  c.fillStyle = lin(0, base - 200, 0, base + 400, ['rgba(3,18,26,0)', '#03121A']); c.fillRect(-600, base - 200, 2300, 1600)
}
export function night(t) {
  const c = ctx(), t0 = T_IN, p = E.i(map(t, TH, FULL)), z = kf(t, [[t0, 1.02], [TH, 1.13, 's'], [FULL, 3.6, 'i']])
  // the city, seen through the glass and then from it
  const cz = kf(t, [[t0, .80], [TH, .86, 's'], [FULL + .1, 1.02, 'io'], [OFF, 1.14, 's']]); cam(540, 900, cz, 0, () => city(t))
  if (t < FULL) A(1 - map(t, FULL - .12, FULL), () => cam(540, 800, z, 0, () => {
    // its face in the glass
    A(.55 * map(t, t0 + .25, t0 + .9), () => { for (const d of [-1, 1]) { const X = 540 + d * 118, bl = Math.max(0, 1 - Math.abs(t - Q.window.w[5]) / .07); glow(X, 560, 190, '#C9F45C', .5); ell(X, 560, 74, 84 * (1 - bl * .95), 'rgba(220,255,190,.75)'); ell(X + Math.sin(t * 1.5) * 16, 566, 36, 42 * (1 - bl), 'rgba(4,30,36,.9)') } })
    // frame and room
    const F0 = '#06202A', F1 = '#0D3A47'; c.fillStyle = F0; c.beginPath(); c.rect(-900, -900, 2900, 3800); c.moveTo(110, 1300); c.lineTo(110, 560); c.arc(540, 560, 430, Math.PI, 0); c.lineTo(970, 1300); c.closePath(); c.fill('evenodd'); c.strokeStyle = F1; c.lineWidth = 26; c.stroke(); for (const x of [325, 540, 755]) ln([[x, 120], [x, 1300]], 15, F0, 'butt'); for (const y of [560, 930]) ln([[110, y], [970, y]], 15, F0, 'butt'); rr(60, 1290, 960, 46, 8, F1)
    c.fillStyle = lin(0, 1336, 0, 2300, ['#0A2E3A', '#041319']); c.fillRect(-900, 1336, 2900, 2000); A(.5, () => poly([[150, 1336], [930, 1336], [1240, 2100], [-160, 2100]], lin(0, 1336, 0, 2000, ['rgba(110,220,200,.28)', 'rgba(110,220,200,0)']))); poly([[-900, -900], [40, -900], [90, 1336], [-900, 1336]], '#082833'); poly([[1980, -900], [1040, -900], [990, 1336], [1980, 1336]], '#082833')
    glow(540, 1080, 520, '#8FF0C8', .16); blob({ x: 540, y: 1470, s: 2.75, t: t * .6, back: true, tone: .52, eyes: 0, hl: [-60, -36], hr: [60, -36], look: [0, 0], shadow: .5 })
  }))
  const v = rad(540, 860, 1300, ['rgba(2,14,20,0)', [.45, 'rgba(2,14,20,0)'], 'rgba(2,14,20,.8)']); c.fillStyle = v; c.fillRect(0, 0, W, H)
  if (t > OFF) A(map(t, OFF, OFF + .36), () => { c.fillStyle = '#020A0E'; c.fillRect(0, 0, W, H) })
  // the last two lights to go
  if (t > OFF + .1 && t < BLACK + .1) { const o = Math.max(map(t, BLACK, BLACK + .08), 0), k = map(t, OFF + .1, OFF + .22); for (const d of [-1, 1]) { glow(540 + d * 92, 800, 170, K.lime, .35 * k * (1 - o)); ell(540 + d * 92, 800, 52 * k, 62 * k * (1 - o), K.lime); ell(540 + d * 92, 800, 24 * k, 30 * k * (1 - o), '#06222A') } }
}
export const NT = { T_IN, OFF, BLACK: BLACK + .1, SNAP, GREEN, T_BANK, T_LEGS, T_SPIN, FULL }
