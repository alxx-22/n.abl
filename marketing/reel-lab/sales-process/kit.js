/* The maths of the movement. Everything is a function of time: ask for any second and you get the same picture. */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, seg = (t, a, b) => clamp((t - a) / (b - a))
export function bez(x1, y1, x2, y2) { // the same curve a designer draws in After Effects or CSS
  const X = u => 3 * u * (1 - u) ** 2 * x1 + 3 * u * u * (1 - u) * x2 + u ** 3, Y = u => 3 * u * (1 - u) ** 2 * y1 + 3 * u * u * (1 - u) * y2 + u ** 3
  return p => { if (p <= 0) return 0; if (p >= 1) return 1; let a = 0, b = 1; for (let i = 0; i < 26; i++) { const u = (a + b) / 2; X(u) < p ? a = u : b = u } return Y((a + b) / 2) } }
export const WHIP = bez(.72, 0, .10, 1), GLIDE = bez(.5, 0, .12, 1), LAND = bez(.12, .9, .2, 1), EASE = bez(.22, 1, .36, 1), POP = bez(.3, 1.55, .5, 1), DROP = bez(.6, 0, .9, .35), SOFT = bez(.4, 0, .4, 1), OUTB = bez(.16, 1, .3, 1), SETTLE = bez(.65, 0, .2, 1)
export const out = x => 1 - (1 - clamp(x)) ** 3, out4 = x => 1 - (1 - clamp(x)) ** 4, inn = x => clamp(x) ** 3, bump = x => x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x)
export const go = (t, a, d, e = EASE) => e(clamp((t - a) / d))
/* up quickly, down slowly: for a glow, or a press */
export const wave = (t, a, up = .08, down = .5) => t < a ? 0 : t < a + up ? out((t - a) / up) : 1 - SOFT(clamp((t - a - up) / down))
/* a ring that dies away: for something landing */
export const ring = (t, a, f = 6, z = 7) => t < a ? 0 : Math.exp(-z * (t - a)) * Math.sin((t - a) * f * 2 * Math.PI)
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mixc = (a, b, k) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',')})`
export const css = (el, o) => { for (const k in o) if (el['_' + k] !== o[k]) { el['_' + k] = o[k]; el.style[k] = o[k] } }
export const el = (h, p) => { const d = document.createElement('div'); d.innerHTML = h.trim(); const e = d.firstChild; p.append(e); return e }
/* put something somewhere in 3D. x and y are how far it is from where it lives */
export const pose = (e, { x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0, o = 1, b = 0 } = {}) => css(e, { opacity: o < .004 ? '0' : o.toFixed(3), visibility: o < .004 ? 'hidden' : 'visible', filter: b > .2 ? `blur(${b.toFixed(2)}px)` : 'none', transform: `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px)` + (rx ? ` rotateX(${rx.toFixed(3)}deg)` : '') + (ry ? ` rotateY(${ry.toFixed(3)}deg)` : '') + (rz ? ` rotate(${rz.toFixed(3)}deg)` : '') + (s !== 1 ? ` scale(${Math.max(.0001, s).toFixed(4)})` : '') })
