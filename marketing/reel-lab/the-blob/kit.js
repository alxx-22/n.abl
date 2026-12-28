/* The drawing kit: flat shapes, two-tone shading, soft glows, springs. Colours avoid purple on purpose. */
export const W = 1080, H = 1920
export const K = { navy: '#0A2433', deep: '#0C3344', teal: '#0F4F5E', sea: '#1B7A82', aqua: '#38B8B2', mint: '#A6EBCB', cream: '#FFF1D8', sand: '#F6D7A4', yellow: '#FFCB47', orange: '#FF9138', coral: '#FF6250', red: '#DE3A3F', brick: '#A93A35', wood: '#B8683A', woodD: '#7E4128', ink: '#0B2329',
  lime: '#C9F45C', green: '#74D03F', leaf: '#35A44B', moss: '#1B7440', pit: '#0E4F33' }
let c; export const use = x => { c = x }; export const ctx = () => c
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, p) => a + (b - a) * p, map = (t, a, b) => clamp((t - a) / (b - a)), TAU = Math.PI * 2
export const E = { l: x => x, i: x => x * x * x, o: x => 1 - (1 - x) ** 3, io: x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, oo: x => 1 - (1 - x) ** 5, ii: x => x ** 5, b: (x, s = 1.9) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2, ib: (x, s = 1.6) => (s + 1) * x ** 3 - s * x * x, s: x => x * x * (3 - 2 * x) }
export const spring = (t, f = 2.6, d = 6) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(TAU * f * t)
export const wob = (t, f = 3, d = 5) => t <= 0 ? 0 : Math.exp(-d * t) * Math.sin(TAU * f * t)
export const R = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
export const nz = (t, s = 0) => Math.sin(t * 1.3 + s * 7.1) * .5 + Math.sin(t * 2.9 + s * 3.3) * .3 + Math.sin(t * 5.3 + s * 1.7) * .2
/* keyframes: [[time, value, ease into it], ...] */
export const kf = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return lerp(k[i - 1][1], k[i][1], E[k[i][2] || 'io']((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1] }
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
export const mix = (a, b, p) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(p))).toString(16).padStart(2, '0')).join('') }
export const al = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})` }
export const lin = (x0, y0, x1, y1, s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => Array.isArray(v) ? g.addColorStop(v[0], v[1]) : g.addColorStop(i / (s.length - 1), v)); return g }
export const rad = (x, y, r, s, r0 = 0) => { const g = c.createRadialGradient(x, y, r0, x, y, r); s.forEach((v, i) => Array.isArray(v) ? g.addColorStop(v[0], v[1]) : g.addColorStop(i / (s.length - 1), v)); return g }
export const at = (x, y, s, rot, fn, sy) => { c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (s !== 1 || sy) c.scale(s, sy ?? s); fn(); c.restore() }
export const A = (a, fn) => { if (a <= .003) return; c.save(); c.globalAlpha *= clamp(a); fn(); c.restore() }
export const circ = (x, y, r, f) => { if (r <= 0) return; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = f; c.fill() }
export const ell = (x, y, rx, ry, f, rot = 0) => { if (rx <= 0 || ry <= 0) return; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = f; c.fill() }
export const ring = (x, y, r, w, f) => { if (r <= 0) return; c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = f; c.lineWidth = w; c.stroke() }
export const rr = (x, y, w, h, r, f) => { if (w <= 0 || h <= 0) return; c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill() }
export const poly = (p, f, r = 0) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = f; c.fill(); if (r) { c.strokeStyle = f; c.lineJoin = 'round'; c.lineWidth = r; c.stroke() } }
export const path = (d, f, stroke, w) => { const p = new Path2D(d); if (f) { c.fillStyle = f; c.fill(p) } if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(p) } }
export const ln = (p, w, f, cap = 'round') => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = f; c.lineWidth = w; c.lineCap = cap; c.lineJoin = 'round'; c.stroke() }
export const bez = (a, b, d, w, f) => { c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...b, ...d); c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'round'; c.stroke() }
export const clip = (draw, fn) => { c.save(); c.beginPath(); draw(c); c.clip(); fn(); c.restore() }
export const glow = (x, y, r, col, a = .5) => { c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha *= a; circ(x, y, r, rad(x, y, r, [al(col, 1), al(col, .38), al(col, 0)])); c.restore() }
export const blur = (px, fn) => { c.save(); c.filter = `blur(${px}px)`; fn(); c.restore() }
export const F = (px, w = 700, f = 'Manjari') => `${w === 'i' ? 'italic 400' : w} ${px}px ${f}`
export const txt = (s, x, y, px, f, o = {}) => { c.save(); c.font = F(px, o.w ?? 700, o.f); c.textAlign = o.al || 'center'; c.textBaseline = o.bl || 'alphabetic'; if (o.ls) c.letterSpacing = o.ls + 'px'; if (o.st) { c.strokeStyle = o.st; c.lineWidth = o.sw || px * .18; c.lineJoin = 'round'; c.strokeText(s, x, y) } c.fillStyle = f; c.fillText(s, x, y); c.restore() }
export const cam = (x, y, z, rot, fn, fx = 540, fy = 820) => { c.save(); c.translate(fx, fy); c.rotate(rot || 0); c.scale(z, z); c.translate(-x, -y); fn(); c.restore() }
/* a ball: flat colour, a darker crescent, a soft light. The house look. */
export const ball = (x, y, r, a, dark, lite, k = .16) => { if (r <= .4) return; clip(q => q.arc(x, y, r, 0, TAU), () => { c.fillStyle = dark; c.fillRect(x - r, y - r, 2 * r, 2 * r); circ(x - r * k, y - r * k * 1.15, r * .97, a); if (lite) { c.globalAlpha *= .75; ell(x - r * .34, y - r * .42, r * .36, r * .24, lite, -.6) } }) }
/* big soft discs behind everything */
export const discs = (x, y, col, rs, a = .07) => rs.forEach(r => circ(x, y, r, al(col, a)))
export const motes = (t, n, col, seed = 0, a = .6, sp = 14) => { for (let i = 0; i < n; i++) { const r = 2 + R(i + seed) * 5, x = (R(i * 3 + seed) * 1200 + t * sp * (R(i + 9) - .3) * 2 + 1200) % 1200 - 60, y = ((R(i * 7 + seed) * 2000 - t * sp * (1 + R(i + 5) * 2)) % 2000 + 2000) % 2000 - 40; circ(x, y, r, al(col, a * (.3 + .7 * R(i + 77)) * (.6 + .4 * Math.sin(t * 2 + i)))) } }
export const stars = (n, x0, y0, w, h, t, seed = 1, col = '#FFF1D8') => { for (let i = 0; i < n; i++) circ(x0 + R(i + seed * 50) * w, y0 + R(i * 2.3 + seed * 90) * h, 1.2 + R(i + 4) * 2.6, al(col, .35 + .5 * Math.abs(Math.sin(t * 1.4 + i)))) }
export const ground = (x, y, w, a = .3) => { c.save(); c.globalAlpha *= a; ell(x, y, w, w * .17, rad(x, y, w, ['rgba(4,20,24,1)', 'rgba(4,20,24,.75)', 'rgba(4,20,24,0)'])); c.restore() }

/* ---------------------------------------------------------------- the blob
   Feet at (x, y). grow 0-1 brings the clumps in one by one; eyes, arms, legs 0-1 (over 1 = overshoot). */
const CL = [[-74, 26, 46], [76, 22, 44], [-54, -52, 46], [58, -56, 43], [2, -80, 47], [-88, -16, 34], [90, -20, 33], [-34, 58, 44], [40, 60, 43], [-28, -92, 27], [34, -94, 25], [84, 48, 25], [-82, 56, 26], [-66, -84, 20], [70, -86, 19]]
export function blob(o) {
  const { x, y, s = 1, t = 0, grow = 1, eyes = 1, legs = 1, arms = 1, look = [0, 0], face = 0, blink = 0, sq = 0, lean = 0, walk = null, mouth = 'smile', hl = null, hr = null, net = 0, sprout = 1, wide = 1, shadow = .32, on, back = false, tone = 0, stride = 34, seed = 0 } = o
  const legH = 46 * Math.max(0, legs), ph = walk ?? 0, bob = walk == null ? Math.sin(t * 3.1 + seed) * 2.2 : -Math.abs(Math.sin(ph)) * 11 + 4
  const br = walk == null ? Math.sin(t * 3.1 + seed) * .012 : Math.sin(ph * 2) * .03, sx = (1 - sq * .8 - br), sy = (1 + sq + br)
  const sh = (a) => mix(a, '#0A2A2C', tone), lime = sh(K.lime), green = sh(K.green), leaf = sh(K.leaf), moss = sh(K.moss)
  if (shadow) ground(x, y + 3, 150 * s, shadow)
  at(x, y, s, 0, () => {
    // legs
    if (legs > .02) for (const d of [-1, 1]) {
      const p = ph + (d < 0 ? Math.PI : 0), fx = walk == null ? d * 32 : Math.cos(p) * stride + 6, fy = walk == null ? 0 : -Math.max(0, Math.sin(p)) * 24, hx = walk == null ? d * 28 : d * 9, col = d < 0 ? moss : leaf
      bez([hx, -legH - 30], [(hx + fx) / 2 + (walk == null ? d * 7 : 12), -legH * .55 + fy * .5], [fx, fy - 9], 21, col); ell(fx + (walk == null ? d * 7 : 9), fy - 8, 25 * Math.min(1, legs), 12.5 * Math.min(1, legs), col); ell(fx + (walk == null ? d * 7 : 9) - 5, fy - 12, 12 * Math.min(1, legs), 4.5, al(lime, d < 0 ? .18 : .4))
    }
    at(0, -legH + bob, 1, lean, () => {
      c.scale(sx * wide, sy); const cy = -92
      const arm = (d, h) => { if (arms <= .02) return; const a = Math.min(1.15, arms), sx0 = d * 74, sy0 = cy + 24, H0 = h || [d * 124, cy + 62 + Math.sin(t * 3 + d) * 4], hx = lerp(sx0, H0[0], a), hy = lerp(sy0, H0[1], a), mx = (sx0 + hx) / 2 + d * 16, my = Math.max(sy0, hy) * .5 + (sy0 + hy) * .25 + 16, col = d < 0 && face > 0 ? moss : leaf
        bez([sx0 - d * 12, sy0], [mx, my], [hx, hy], 19, col); const an = Math.atan2(hy - my, hx - mx); for (const f of [-.75, 0, .75]) ln([[hx, hy], [hx + Math.cos(an + f) * 22 * a, hy + Math.sin(an + f) * 22 * a]], 11, green); ball(hx, hy, 15.5 * a, green, leaf, lime) }
      if (!o.front) { if (face > 0) arm(-1, hl); else if (face < 0) arm(1, hr); else { arm(-1, hl); arm(1, hr) } }
      // spore stalks
      const st = [[-40, -92, -26, 46, 12], [6, -118, 4, 58, 14], [48, -92, 30, 42, 11], [-74, -58, -44, 30, 9], [80, -56, 46, 28, 9]]
      st.forEach(([a, b, dx, len, r], i) => { const g = clamp(grow * 1.9 - .75 - i * .07) * sprout; if (g < .02) return; const sw = Math.sin(t * 2.6 + i * 1.7) * 6 + (o.sway || 0) * 26, tx = a + (dx + sw) * g, ty = cy + 6 + b - len * g; bez([a * .9, cy + b * .75], [a * .95 + dx * .2, ty + len * .5], [tx, ty], 7, leaf); ball(tx, ty, r * g, lime, green, '#F4FFC0') })
      // clumps, back to front
      CL.forEach(([a, b, r], i) => { const g = clamp(grow * 1.55 - i * .038); if (g <= 0) return; const k = E.b(clamp(g * 1.6), 1.2), q = 1 + .045 * Math.sin(t * 2.3 + i * 2.1 + seed), yy = (b + 100) / 170; ball(a * k + Math.sin(t * 1.7 + i) * 1.6, cy + b * k, r * k * q, mix(mix(lime, green, yy * 1.5), leaf, yy * .9), mix(green, moss, .35 + yy * .65), i % 3 === 0 ? al(sh('#F0FFB0'), .8) : null) })
      const M = 78 * E.b(clamp(grow * 3.2), 1.3)
      clip(q => q.arc(0, cy, M, 0, TAU), () => { c.fillStyle = lin(0, cy - M, 0, cy + M, [leaf, moss]); c.fillRect(-90, cy - 90, 180, 180); circ(-7, cy - 9, M * .985, lin(0, cy - M, 0, cy + M, [lime, green, mix(green, leaf, .7)])); if (!back) [[-44, 36, 9], [-30, 52, 6], [50, 34, 8], [38, 54, 5], [-52, -34, 7], [48, -46, 6], [0, -60, 8]].forEach(([a, b, r]) => ell(a, cy + b, r * grow, r * .8 * grow, al(leaf, .45))) })
      if (back) { [[-30, -20, 20], [26, -34, 16], [8, 26, 24], [-34, 34, 14], [44, 16, 13]].forEach(([a, b, r]) => ball(a, cy + b, r, green, leaf, al(lime, .6))) }
      if (net > .01) A(net, () => { const P = Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, r = 16 + 47 * Math.sqrt(i / 13); return [Math.cos(a) * r, cy + Math.sin(a) * r * .95 - 6] }); P.forEach((p, i) => P.forEach((q, j) => { if (j > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 42) ln([p, q], 2.4, al('#FFFBE6', .35 + .5 * Math.max(0, Math.sin(t * 9 + i * 1.3 + j)))) })); P.forEach((p, i) => circ(p[0], p[1], 3.6 + 2 * Math.max(0, Math.sin(t * 9 + i * 1.3)), '#FFFBE6')) })
      // face
      if ((Array.isArray(eyes) || eyes > .02) && !back) {
        const fx = face * 25, ew = 23, eh = 28
        for (const d of [-1, 1]) { const k = Array.isArray(eyes) ? eyes[d < 0 ? 0 : 1] : eyes; if (k < .02) continue; const X = fx + d * 30 * (1 - Math.abs(face) * .12), Y = cy - 14, w = ew * k * (1 - (face * d < 0 ? Math.abs(face) * .1 : 0)), h = eh * k * (1 - blink * .94) * (o.squint ? 1 - o.squint * .5 : 1)
          ell(X + 2, Y + 4, w + 3, h + 3, al(moss, .38)); clip(q => q.ellipse(X, Y, w, Math.max(1.5, h), 0, 0, TAU), () => { c.fillStyle = '#FFFDF3'; c.fillRect(X - 40, Y - 40, 80, 80); ell(X, Y + h * 1.1, w * 1.1, h * .7, 'rgba(120,180,140,.25)'); const pr = (o.pupil || 13) * k, px = X + look[0] * (w - pr * .8) + face * 3, py = Y + look[1] * (h - pr * .6); circ(px, py, pr, '#0B2C2B'); circ(px - pr * .32, py - pr * .36, pr * .36, '#fff'); circ(px + pr * .3, py + pr * .34, pr * .17, 'rgba(255,255,255,.7)') })
          if (o.brow) { const b = o.brow; ln([[X - 17, Y - eh - 7 + d * b * 7], [X + 17, Y - eh - 7 - d * b * 7]], 7, moss) } }
        const mx = fx * 1.12, my = cy + 27
        if (mouth === 'smile') { c.beginPath(); c.arc(mx, my - 9, 13, .35, Math.PI - .35); c.strokeStyle = K.pit; c.lineWidth = 5; c.lineCap = 'round'; c.stroke() }
        else if (mouth === 'open') { clip(q => q.ellipse(mx, my, 14, 12, 0, 0, TAU), () => { c.fillStyle = K.pit; c.fillRect(mx - 20, my - 20, 40, 40); ell(mx, my + 10, 11, 7, K.coral) }) }
        else if (mouth === 'grin') { clip(q => { q.moveTo(mx - 21, my - 8); q.quadraticCurveTo(mx, my - 2, mx + 21, my - 8); q.quadraticCurveTo(mx + 14, my + 17, mx, my + 17); q.quadraticCurveTo(mx - 14, my + 17, mx - 21, my - 8) }, () => { c.fillStyle = K.pit; c.fillRect(mx - 30, my - 20, 60, 50); ell(mx, my + 16, 13, 8, K.coral) }) }
        else if (mouth === 'o') ell(mx, my, 6.5, 8, K.pit)
        else if (mouth === 'flat') ln([[mx - 12, my], [mx + 12, my]], 5, K.pit)
        if (o.cheek) for (const d of [-1, 1]) ell(fx + d * 53, cy + 15, 11, 7, al(K.coral, .5 * o.cheek))
      }
      if (on) on(cy)
      if (o.front) { arm(-1, hl); arm(1, hr) } else if (face > 0) arm(1, hr); else if (face < 0) arm(-1, hl)
    })
  })
}
/* a tiny one, for crowds */
export const mini = (x, y, s, t, i = 0, look = 0) => at(x, y + Math.sin(t * 9 + i) * 1.5, s, 0, () => { [[-15, -12, 11], [15, -12, 11], [-9, -26, 11], [10, -27, 10], [0, -32, 9]].forEach(([a, b, r]) => ball(a, b, r, K.green, K.leaf)); ball(0, -17, 17, mix(K.lime, K.green, .5), K.leaf); for (const d of [-1, 1]) { ell(d * 6.5, -20, 5.2, 6.4, '#FFFDF3'); circ(d * 6.5 + look * 2, -19.5, 2.9, K.ink) } })

/* ---------------------------------------------------------------- people: round heads, plain shapes. (x, y) = the waist */
export function person(o) {
  const { x, y, s = 1, shirt = K.coral, skin = '#E9A77C', hair = '#3A2420', style = 0, look = [0, 0], tilt = 0, t = 0, mouth = 'flat', blink = 0, legs = false, hl, hr, coat, wide = 1, glasses, sleep } = o
  const sd = mix(skin, '#5A2A20', .25), cd = mix(shirt, '#0A2A38', .3)
  at(x, y, s, 0, () => {
    if (legs) for (const d of [-1, 1]) { ln([[d * 17, -8], [d * 18, 78]], 25, '#22485A'); rr(d * 18 - 13 + (d > 0 ? 0 : -6), 74, 34, 15, 7, K.ink) }
    const arm = (d, h) => { const H0 = h || [d * 58, -22]; bez([d * 40, -88], [d * 66 + (H0[0] - d * 40) * .25, (H0[1] - 88) / 2 + 26], H0, 23, d < 0 ? cd : mix(shirt, '#0A2A38', .14)); circ(H0[0], H0[1], 13, skin) }
    if (!o.armsFront) { arm(-1, hl); arm(1, hr) }
    path(`M-48 6V-72Q-48 -112 -12 -114H12Q48 -112 48 -72V6Z`, shirt); clip(q => q.rect(8, -116, 60, 130), () => path(`M-48 6V-72Q-48 -112 -12 -114H12Q48 -112 48 -72V6Z`, al('#0A2A38', .14)))
    if (coat) { path('M-14 -114L0 -78L14 -114Z', coat); ln([[0, -78], [0, 4]], 3, al('#0A2A38', .25)) } if (o.tie) { path('M-6 -112H6L4 -100L9 -58L0 -46L-9 -58L-4 -100Z', o.tie) }
    ln([[0, -112], [0, -124]], 22, sd)
    at(0, -150, 1, tilt, () => {
      if (style === 1) { path('M-44 4Q-52 -52 0 -52Q52 -52 44 4Q50 48 34 54H-34Q-50 48 -44 4Z', hair) } if (style === 3) ball(0, -52, 20, hair, mix(hair, '#000000', .25))
      circ(-37, 4, 8, sd); circ(37, 4, 8, skin); ball(0, 0, 38, skin, sd, null, .12)
      if (style === 0) path('M-39 -4Q-44 -44 0 -45Q44 -44 39 -4Q30 -22 6 -24Q-20 -24 -39 -4Z', hair); if (style === 1) path('M-40 0Q-42 -46 0 -46Q42 -46 40 0Q24 -28 -8 -27Q-30 -24 -40 0Z', hair); if (style === 2) { path('M-39 -6Q-48 -30 -30 -40Q-26 -56 -4 -50Q18 -60 30 -42Q46 -34 39 -6Q30 -26 0 -26Q-28 -24 -39 -6Z', hair) } if (style === 3) path('M-39 -2Q-42 -45 0 -45Q42 -45 39 -2Q26 -27 0 -28Q-26 -27 -39 -2Z', hair); if (style === 4) { path('M-38 8Q-34 40 0 42Q34 40 38 8Q28 22 0 20Q-28 22 -38 8Z', hair); path('M-39 -8Q-40 -30 -22 -36Q0 -44 22 -36Q40 -30 39 -8Q30 -22 0 -24Q-30 -22 -39 -8Z', hair) }
      const lx = look[0] * 8, ly = look[1] * 6
      for (const d of [-1, 1]) { if (sleep || blink > .5) { c.beginPath(); c.arc(d * 14 + lx, 0, 6, .2, Math.PI - .2); c.strokeStyle = K.ink; c.lineWidth = 3.4; c.stroke() } else if (o.wideEyes) { circ(d * 14 + lx * .5, ly, 9.5, '#fff'); circ(d * 14 + lx, ly, 4.4, K.ink) } else ell(d * 14 + lx, ly, 4.6, 6, K.ink); if (glasses) { ring(d * 15 + lx * .5, 1, 13, 3.4, K.ink) } }
      if (glasses) ln([[-3, 0], [3, 0]], 3, K.ink)
      if (o.brow != null) for (const d of [-1, 1]) ln([[d * 14 + lx - 7, -14 - o.brow * 5 - d * o.worry * 3 || -14], [d * 14 + lx + 7, -14 - o.brow * 5 + d * o.worry * 3 || -14]], 3.6, hair)
      if (mouth === 'smile') { c.beginPath(); c.arc(lx, 9, 10, .3, Math.PI - .3); c.strokeStyle = sd; c.lineWidth = 4; c.lineCap = 'round'; c.stroke() } else if (mouth === 'o') ell(lx, 19, 6, 8, '#6A2A26'); else ln([[lx - 7, 18], [lx + 7, 18]], 3.6, sd)
    })
    if (o.armsFront) { arm(-1, hl); arm(1, hr) }
  })
}
/* a sheet of paper, a coin, a sign tile */
export const sheet = (x, y, w, h, rot, o = {}) => at(x, y, 1, rot, () => { rr(-w / 2 + 5, -h / 2 + 7, w, h, 8, 'rgba(6,30,36,.22)'); rr(-w / 2, -h / 2, w, h, 8, o.bg || '#FFF8E8'); const n = o.lines ?? 5; for (let i = 0; i < n; i++) rr(-w * .36, -h * .3 + i * h * .13, w * (.72 - .22 * R(i + (o.seed || 0))), Math.max(3, h * .035), 3, o.ink || '#9DB9B4') })
export const coin = (x, y, r, spin = 0, s = '£') => { const k = Math.abs(Math.cos(spin)); at(x, y, 1, 0, () => { ell(3, 5, r * Math.max(.12, k), r, '#B8661C'); ell(0, 0, r * Math.max(.1, k), r, K.yellow); if (k > .25) { c.save(); c.scale(k, 1); ring(0, 0, r * .74, r * .1, '#E89B2A'); txt(s, 0, r * .38, r * 1.05, '#C8751C'); ell(-r * .35, -r * .5, r * .2, r * .1, 'rgba(255,255,255,.7)', -.6); c.restore() } }) }
export const tile = (s, x, y, px, rot, bg = K.cream, fg = K.ink, a = 1) => at(x, y, 1, rot, () => { c.font = F(px); const w = c.measureText(s).width + px * .8; A(a, () => { rr(-w / 2 + 3, -px * .78 + 5, w, px * 1.5, px * .3, 'rgba(6,30,36,.25)'); rr(-w / 2, -px * .78, w, px * 1.5, px * .3, bg); txt(s, 0, px * .36, px, fg) }) })
