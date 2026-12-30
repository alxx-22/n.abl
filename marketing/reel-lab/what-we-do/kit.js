/* The maths of the movement. Everything is a function of time: ask for any second and you get the same picture. */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, seg = (t, a, b) => clamp((t - a) / (b - a))
export const io = x => { x = clamp(x); return x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2 }, out = x => 1 - (1 - clamp(x)) ** 3, inn = x => clamp(x) ** 3
/* a damped spring, from 0 to 1. w is how fast, z is how settled: 1 never overshoots */
export function spring(t, w = 14, z = .86) {
  if (t <= 0) return 0
  if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t)
  const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + (z * w / d) * Math.sin(d * t))
}
/* a value that changes its mind: [[when, what, speed, settle], ...]. Each change springs from wherever the last one had got to */
export const track = (v0, ks = []) => { const f = t => { let v = v0, p = v0; for (const [a, to, w = 14, z = .9] of f.k) { if (t <= a) break; v += (to - p) * spring(t - a, w, z); p = to } return v }; f.k = ks; f.to = (a, to, w, z) => { f.k.push([a, to, w, z]); return f }; return f }
/* arrive soft and leave quick */
export const vis = (t, a, b = 1e9, w = 22) => { const e = spring(t - a, w, 1), x = clamp((t - b) / .13), q = x * x; return { o: e * (1 - q), blur: (1 - e) * 9 + q * 9, y: (1 - e) * 1 - q * .7, e } }
export const typed = (s, t, a, cps = 38) => s.slice(0, Math.max(0, Math.floor((t - a) * cps)))
export const css = (el, o) => { for (const k in o) if (el['_' + k] !== o[k]) { el['_' + k] = o[k]; el.style[k] = o[k] } }
export const show = (el, o, blur = 0, tr = '') => css(el, { opacity: o < .004 ? '0' : o.toFixed(3), visibility: o < .004 ? 'hidden' : 'visible', filter: blur > .15 ? `blur(${blur.toFixed(2)}px)` : 'none', transform: tr || 'none' })
