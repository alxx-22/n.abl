/* What the camera on the front door sees. The scene is drawn flat, then bent by a real lens in WebGL, with black-and-white night vision. */
import { W, H, K, E, R, TAU, use, ctx, clamp, lerp, map, kf, mix, al, lin, rad, at, A, circ, ell, ring, rr, poly, path, ln, bez, clip, glow, txt, cam, stars, ball, discs, spring, wob, blob, person, sheet as paper } from '../the-blob/kit.js'
import { S, sheet } from '../the-blob/scale.js'
import { Q, w, T } from './clock.js'
export const CREAM = '#FBF6EC', AMB = '#E9AC57', YOU = { shirt: '#E8694F', skin: '#B97A55', hair: '#2A1B18', style: 2 }
/* ---------------------------------------------------------------- the lens */
const P = sheet(W, H), pc = P.getContext('2d', { alpha: false }), G = Object.assign(document.createElement('canvas'), { width: W * S, height: H * S }), gl = G.getContext('webgl', { preserveDrawingBuffer: true, alpha: false, antialias: false })
const U = (() => {
  const mk = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o }, p = gl.createProgram()
  gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x+1.,1.-a.y)*.5;gl_Position=vec4(a,0.,1.);}'))
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D x;uniform float n,t;const vec2 Z=vec2(1080.,1920.),O=vec2(540.,828.);
  float h(vec2 p){return fract(sin(dot(floor(p*.5),vec2(12.9898,78.233))+t*7.)*43758.5453);}
  void main(){vec2 p=v*Z,d=p-O;float r=length(d)/640.;vec3 c=texture2D(x,(O+d*(.78+.34*r*r))/Z).rgb;
  float l=dot(c,vec3(.38,.50,.12));l=smoothstep(.02,.80,pow(l,.82))*(1.18-.42*r);vec3 g=l*vec3(.84,.95,.97)+(h(p)-.5)*.11;c=mix(c+(h(p)-.5)*.018,g,n);gl_FragColor=vec4(c,1.);}`))
  gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
  return { n: gl.getUniformLocation(p, 'n'), t: gl.getUniformLocation(p, 't') }
})()
/* fn draws the scene in ordinary film coordinates; it may use 400 more on every side */
export function view(t, stamp, fn, o = {}) {
  const m = ctx(), { night = 0, shake = [0, 0], over } = o
  use(pc); pc.setTransform(1, 0, 0, 1, 0, 0); pc.globalAlpha = 1; pc.globalCompositeOperation = 'source-over'; pc.save(); pc.translate(540 + shake[0], 828 + shake[1]); pc.scale(.78, .78); pc.translate(-540, -828); fn(); roll(t); pc.restore(); use(m)
  gl.viewport(0, 0, W * S, H * S); gl.uniform1f(U.n, night); gl.uniform1f(U.t, Math.floor(t * 30) % 97 / 97); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, P); gl.drawArrays(gl.TRIANGLES, 0, 3)
  m.drawImage(G, 0, 0, W, H); if (over) over()
  m.save(); m.beginPath(); m.rect(-2, -2, W + 4, H + 4); m.ellipse(540, 828, 628, 646, 0, 0, TAU, true); m.fillStyle = '#04090D'; m.fill('evenodd'); m.restore()
  m.fillStyle = rad(540, 828, 760, ['rgba(4,9,13,0)', [.60, 'rgba(4,9,13,0)'], [.82, 'rgba(4,9,13,.80)'], 'rgba(4,9,13,1)']); m.fillRect(-2, -2, W + 4, H + 4)
  A(.95, () => { if (t % 1.2 < .75) circ(84, 306, 11, '#FF5A36'); txt('Front door', 110, 320, 38, CREAM, { al: 'left' }); const q = ROLL.find(r => Math.abs(t - r) < .16), s = q ? stamp.replace(/\d/g, (_, i) => Math.floor(R(i * 7 + Math.floor(t * 30)) * 10)) : stamp; txt(s, 110, 366, 30, CREAM, { w: 400, al: 'left' }) })
}
/* a day goes by: the sun crosses the sky, and the next visit is behind it */
const ROLL = [T.back, T.paint, T.tax, T.rain, T.snow, T.xmas, T.big, T.morn]
function roll(t) { const r = ROLL.find(q => Math.abs(t - q) < .17); if (!r) return; const p = map(t, r - .17, r + .17), k = Math.sin(p * Math.PI), x = lerp(-420, 1500, p); A(k * .62, () => { ctx().fillStyle = lin(x - 700, 0, x + 700, 0, ['rgba(255,214,150,0)', '#FFE9B8', 'rgba(255,214,150,0)']); ctx().fillRect(-400, -400, 1880, 2700) }); glow(x, 420 - 220 * k, 520, '#FFF3CF', .95); circ(x, 420 - 220 * k, 88, '#FFF8E2') }
/* ---------------------------------------------------------------- the street outside */
const pane = (x, y, a, b, lit, f = K.cream) => { rr(x - 4, y - 4, a + 8, b + 8, 4, f); rr(x, y, a, b, 3, lit); poly([[x + a * .08, y + b], [x + a * .42, y], [x + a * .62, y], [x + a * .28, y + b]], 'rgba(255,255,255,.10)'); ln([[x + a / 2, y], [x + a / 2, y + b]], 3, f); ln([[x, y + b / 2], [x + a, y + b / 2]], 3, f) }
export function house(x, base, s, col, o = {}) {
  const { lit = '#FFE8A6', door = K.sea, floors = 2, roof = '#3B5361', dim = 0, chim = 214 } = o, q = v => mix(v, '#16323F', dim), h = floors * 210 + 60
  at(x, base, s, 0, () => {
    rr(chim, -h - 176, 62, 100, 4, q(mix(col, K.navy, .25))); rr(chim - 8, -h - 184, 78, 16, 4, q(K.navy)); rr(chim + 10, -h - 204, 14, 24, 3, q('#C8643F')); rr(chim + 36, -h - 204, 14, 24, 3, q('#C8643F'))
    rr(0, -h, 330, h, 0, q(col)); for (let i = 0; i < 26; i++) rr(R(i + col.length) * 290 + 8, -R(i * 3) * (h - 30) - 24, 26, 9, 2, al(K.navy, .07)); rr(262, -h, 68, h, 0, al(K.navy, .08)); rr(0, -h, 330, 16, 0, al(K.navy, .18)); poly([[-16, -h + 4], [26, -h - 116], [304, -h - 116], [346, -h + 4]], q(roof)); for (let i = 1; i < 5; i++) ln([[-16 + i * 9, -h + 4 - i * 24], [346 - i * 9, -h + 4 - i * 24]], 3, al(K.navy, .22))
    if (o.behind) o.behind(h)
    for (let f = 0; f < floors; f++) { const y = -h + 50 + f * 210, L = f % 2 ? lit : mix(lit, '#8FD0CC', o.mixed ?? .3); pane(38, y, 92, 120, L, q(K.cream)); rr(30, y + 124, 108, 11, 3, q('#FFF6E2')); if (f < floors - 1) { pane(196, y, 92, 120, lit, q(K.cream)); rr(188, y + 124, 108, 11, 3, q('#FFF6E2')) } }
    rr(192, -200, 104, 200, 6, q('#FFF6E2')); rr(204, -188, 80, 188, 5, q(door)); rr(218, -170, 52, 44, 4, mix(lit, door, .25)); circ(272, -88, 5, q(K.yellow)); rr(226, -78, 36, 7, 3, q(K.yellow)); rr(184, -8, 120, 10, 2, q('#D9C6A4')); if (o.on) o.on(h)
  })
}
const SKY = { night: ['#071C29', '#0E3F50', '#1D6A73'], rain: ['#24424E', '#3E6670', '#6F979A'], snow: ['#33596A', '#7FA9B2', '#D5E5E2'], xmas: ['#0A1E33', '#153E57', '#2C6E7C'], day: ['#2FA5BA', '#7ED8D0', '#FFE9B8'], dawn: ['#3C8FA3', '#F0B98A', '#FFE3B0'] }
const cloud = (x, y, s, col) => { for (const [a, b, r] of [[-70, 8, 34], [-26, -14, 48], [30, -8, 42], [76, 10, 30]]) circ(x + a * s, y + b * s, r * s, col); rr(x - 104 * s, y + 6 * s, 210 * s, 34 * s, 17 * s, col) }
export function porch(t, sky, o = {}) {
  const c = ctx(), dk = sky === 'night' || sky === 'xmas', wh = o.snow || sky === 'xmas', lit = dk ? '#FFDF8C' : '#CFE9E4', lawn = wh ? (dk ? ['#8FB4BC', '#5E8D9A'] : ['#EEF5F2', '#C6DAD9']) : dk ? ['#1A5A4C', '#0D3A38'] : sky === 'rain' ? ['#3E8A62', '#245E50'] : ['#4FAE6B', '#2C8060'], pth = wh ? (dk ? '#A9C6CB' : '#F6FAF6') : dk ? '#4B7F80' : sky === 'rain' ? '#A79C84' : '#E9CDA0', L = o.lamp || 0
  c.fillStyle = lin(0, -120, 0, 860, SKY[sky]); c.fillRect(-400, -400, 1880, 1400)
  if (dk) { stars(46, -380, -100, 1840, 560, t, 3); ball(850, 250, 62, '#F9F0D0', '#D9CFA8', null, .13); glow(850, 250, 260, '#F9F0D0', .25) } else if (sky === 'day' || sky === 'dawn') { discs(230, 260, '#FFF6D0', [210, 150], .16); ball(230, 260, 74, '#FFE27A', '#FFC24A', null, .1) }
  if (!dk) for (const [x, y, s, v] of [[120, 120, 1.1, 16], [760, 210, .9, 11], [1240, 90, 1.2, 14]]) cloud(x + t * v % 200, y, s, al('#FFFFFF', sky === 'day' || sky === 'dawn' ? .55 : .25))
  for (let i = -1; i < 6; i++) house(-80 + i * 250, 850, .74, ['#E8704F', '#F4B35A', '#4FB0A8', '#F7E3BE', '#D9574A'][(i + 5) % 5], { lit, dim: dk ? .5 : wh || sky === 'rain' ? .2 : 0, door: [K.sea, K.coral, K.navy, K.yellow, '#2F8F6A'][(i + 5) % 5], roof: wh ? '#E6F0EE' : undefined })
  rr(-420, 846, 1920, 74, 0, mix(pth, K.navy, .30)); rr(-420, 900, 1920, 22, 0, mix(pth, K.navy, .12))
  at(1060, 912, 1, 0, () => { rr(-34, -150, 68, 150, 8, mix(K.red, K.navy, dk ? .4 : 0)); rr(-40, -168, 80, 26, 12, mix(K.red, K.navy, dk ? .5 : .1)); rr(-22, -128, 44, 8, 3, K.ink); rr(-20, -108, 40, 34, 3, al(K.cream, dk ? .5 : .9)) })                                                       // the post box
  at(60 + (o.car || 0), 906, 1, 0, () => { path('M-150 -6V-52Q-146 -66 -118 -70L-84 -112Q-78 -120 -64 -120H44Q58 -120 68 -110L104 -72Q146 -68 150 -44V-6Z', mix(K.yellow, K.navy, dk ? .45 : .02)); path('M-76 -72L-54 -106H-4V-72Z', mix(lit, K.sea, .5)); path('M8 -72V-106H40L70 -72Z', mix(lit, K.sea, .5)); for (const x of [-88, 92]) { circ(x, -8, 27, K.ink); circ(x, -8, 12, '#9FB6B8') } })
  for (let i = 0; i < 26; i++) if (Math.abs(i * 72 - 380 - 540) > 92) ball(i * 72 - 380, 938, 50, mix(lawn[0], K.navy, .12), mix(lawn[1], K.navy, .2), wh ? '#FFFFFF' : null)
  c.fillStyle = lin(0, 940, 0, 1760, lawn); c.fillRect(-420, 946, 1920, 1300); for (const x of [440, 640]) { rr(x - 15, 850, 30, 112, 5, mix(K.cream, K.navy, dk ? .45 : .06)); ball(x, 846, 21, mix(K.cream, K.navy, dk ? .4 : 0), mix(K.sand, K.navy, .3)) }
  poly([[474, 946], [606, 946], [980, 1800], [100, 1800]], pth); for (let i = 0; i < 8; i++) { const q = i / 7, y = lerp(980, 1800, q * q), a = lerp(72, 430, q * q); ln([[540 - a, y], [540 + a, y]], 3 + q * 4, al(K.navy, .13)) }
  if (!wh) for (let i = 0; i < 26; i++) { const sd = i % 2 ? 1 : -1, y = 990 + R(i) * 560, x = 540 + sd * (140 + (y - 946) * .5 + R(i * 3) * 420); for (const d of [-8, 0, 8]) ln([[x + d * .5, y], [x + d + Math.sin(t * 2 + i) * 3, y - 20 - R(i + d) * 12]], 4, mix(lawn[0], K.lime, dk ? .1 : .25)); if (i % 4 === 0 && !dk) circ(x, y - 26, 8, [K.coral, K.yellow, '#FFFFFF'][i % 3]) }
  at(150, 1190, 1, 0, () => { ell(0, 4, 96, 16, 'rgba(4,20,24,.28)'); path('M-62 -164H62L52 0H-52Z', mix('#2E5A62', K.navy, dk ? .35 : 0)); rr(-70, -184, 140, 26, 9, mix('#3A6F78', K.navy, dk ? .35 : 0)); txt('22', 0, -62, 54, al(K.cream, .85)); if (wh) path('M-72 -182Q-50 -210 0 -208Q52 -210 72 -182Z', '#FFFFFF') })                                 // the bin
  at(950, 1210, 1, 0, () => { ell(0, 4, 84, 14, 'rgba(4,20,24,.28)'); path('M-54 -86H54L42 0H-42Z', mix('#C8643F', K.navy, dk ? .35 : 0)); rr(-62, -98, 124, 22, 7, mix('#D9774F', K.navy, dk ? .35 : 0)); for (let i = 0; i < 7; i++) { const a = -1.2 + i * .4; ell(Math.sin(a) * 62, -120 - Math.cos(a) * 58, 17, 48, mix(wh ? '#DDEBE8' : '#4FAE6B', K.navy, dk ? .4 : .05), a) } })
  if (o.lights) { for (const row of [0, 1]) for (let i = 0; i < 22; i++) { const x = i * 84 - 380, y = 110 + row * 70 + Math.abs(Math.sin(i * .42 + row)) * 44, col = [K.coral, K.yellow, K.aqua, K.lime][(i + row) % 4], b = .5 + .5 * Math.sin(t * 6 + i * 2.1); if (i) ln([[x - 84, 110 + row * 70 + Math.abs(Math.sin((i - 1) * .42 + row)) * 44 - 8], [x, y - 8]], 4, '#0B2329'); circ(x, y, 14, mix(col, K.navy, .35 * (1 - b))); glow(x, y, 80, col, .15 + .4 * b) } }
  if (L > 0) A(L, () => { c.save(); c.globalCompositeOperation = 'screen'; ell(540, 1270, 560, 330, rad(540, 1270, 560, ['rgba(255,205,120,.50)', [.5, 'rgba(255,190,100,.22)'], 'rgba(255,190,100,0)'])); c.restore() })
}
export const fall = (t, kind) => { if (kind === 'snow') for (let i = 0; i < 90; i++) circ(-360 + (R(i) * 1800 + Math.sin(t * 1.5 + i) * 50), -160 + (R(i * 3) * 2000 + t * (180 + R(i) * 240)) % 2000, 4 + R(i + 7) * 9, al('#FFFFFF', .6 + .4 * R(i))); if (kind === 'rain') for (let i = 0; i < 110; i++) { const x = -360 + R(i) * 1840, y = -160 + (R(i * 3) * 2000 + t * 2600) % 2000; ln([[x, y], [x - 14, y + 86]], 4, 'rgba(214,238,242,.42)') } }
export const suitcase = (x, y, s = 1, rot = 0) => at(x, y, s, rot, () => { ln([[-26, -84], [-26, -110], [26, -110], [26, -84]], 9, K.woodD); rr(-70, -88, 140, 88, 13, K.wood); rr(-70, -88, 140, 15, 8, '#CE8350'); for (const d of [-42, 30]) rr(d, -88, 12, 88, 0, K.woodD); at(-8, -44, 1, -.15, () => rr(-17, -13, 34, 26, 4, K.yellow)); circ(52, -30, 11, K.aqua); circ(-54, -26, 9, K.coral) })
export const star4 = (x, y, r, rot, col) => at(x, y, r / 26, rot, () => poly([[0, -26], [6, -6], [26, 0], [6, 6], [0, 26], [-6, 6], [-26, 0], [-6, -6]], col))
export const drops = (t, t0) => { for (let i = 0; i < 9; i++) { const a = map(t, t0 + i * .09, t0 + i * .09 + .08); if (a <= 0) continue; const x = 250 + R(i * 5 + 2) * 600, y = 470 + R(i * 9 + 1) * 640 + Math.max(0, t - t0 - i * .09 - .35) ** 2 * 260, r = (13 + R(i) * 22) * E.b(a); ell(x, y, r, r * 1.12, 'rgba(210,236,240,.30)'); ell(x - r * .25, y - r * .35, r * .3, r * .22, 'rgba(255,255,255,.75)', -.5); ring(x, y, r, 2, 'rgba(12,51,68,.25)') } }
/* a hand, right up at the glass, with as many fingers as asked for */
export function hand(n, t, t0, count) {
  const s = E.b(map(t, t0, t0 + .24), 1.7), W5 = n === 5
  at(570, 960, s, Math.sin((t - t0) * 9) * .12, () => {
    bez([0, 90], [-40, 420], [-260, 760], 156, K.leaf)
    for (let i = 0; i < n; i++) { const a = lerp(-1.28, 1.28, i / (n - 1)) * (W5 ? 1 : 1.13), L = (W5 && i === 0 ? 232 : 306) - Math.abs(a) * 26 + Math.sin(t * 11 + i * 1.3) * 9, x = Math.sin(a) * L, y = -Math.cos(a) * L; ln([[Math.sin(a) * 88, -Math.cos(a) * 80], [x, y]], W5 ? 88 : 74, K.green); ln([[Math.sin(a) * 110 - 12, -Math.cos(a) * 100 - 8], [x - 14, y - 6]], W5 ? 22 : 18, al(K.lime, .45)); ball(x, y, W5 ? 52 : 45, K.lime, K.green, '#F4FFC0') }
    ball(0, 0, 162, K.green, K.leaf, al('#F0FFB0', .6)); ell(34, 48, 64, 46, al(K.leaf, .35), -.5)
    for (let i = 0; i < n; i++) { const a = lerp(-1.28, 1.28, i / (n - 1)) * (W5 ? 1 : 1.13), L = W5 && i === 0 ? 232 : 306, k = map(t, count + i * .075, count + i * .075 + .1); if (k > 0) at(Math.sin(a) * (L - Math.abs(a) * 26), -Math.cos(a) * (L - Math.abs(a) * 26), E.b(k, 2.4), 0, () => txt(String(i + 1), 0, 17, 50, i > 4 ? K.red : K.pit)) }
  })
}
