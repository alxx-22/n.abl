/* Words drawn from the outlines in type.json. Any letter can be any weight (0 thin, .5 regular, 1 bold), stand anywhere, turn in depth, and stretch. A swelling letter pushes its neighbours along. */
import { clamp, lerp } from './kit.js'
let D; export const load = async u => { D = await (await fetch(u)).json(); for (const g in D.glyphs) D.glyphs[g] = D.glyphs[g].map(c => c.map(m => Float32Array.from(m.flat()))) }
const at = (m, w) => w <= .5 ? [m[0], m[1], w * 2] : [m[1], m[2], w * 2 - 1]
/* where each letter of a line starts, for the weights it has now. In ems */
export function widths(s, ws) { const o = D.lines[s]; let x = 0; const r = []; for (let i = 0; i < s.length; i++) { const w = clamp(ws[i]), [a, b, k] = at(o, w); r.push(x); x += lerp(a[i + 1] - a[i], b[i + 1] - b[i], k) } r.push(x); return r }
/* one letter. q: x y (baseline, left edge, in pixels), size, w weight, and if wanted: dx dy moves, s sx sy size, r rx ry turns in radians, o how solid, b blur, pull: stretch along y (points further up move further), wob: a bend */
export function letter(c, ch, q) {
  const G = D.glyphs[ch]; if (!G || (q.o ?? 1) < .004) return
  const { size, w = .2, dx = 0, dy = 0, s = 1, sx = 1, sy = 1, r = 0, rx = 0, ry = 0, o = 1, b = 0, pull = 0, adv = .5, bend = 0 } = q, cx = adv / 2, cy = .27, cr = Math.cos(r), sr = Math.sin(r), cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry), P = 5
  c.beginPath()
  for (const m of G) { const [A, B, k] = at(m, clamp(w)); for (let i = 0; i < A.length; i += 2) {
    let x = (A[i] + (B[i] - A[i]) * k - cx) * s * sx, y = (A[i + 1] + (B[i + 1] - A[i + 1]) * k - cy) * s * sy, z = 0, u; y += pull * (y + .3) * (y > -.3 ? 1 : 0); x += bend * y * y
    u = y * cX; z = y * sX; y = u; u = x * cY + z * sY; z = -x * sY + z * cY; x = u; const f = P / (P - z); x *= f; y *= f; u = x * cr + y * sr; y = -x * sr + y * cr; x = u
    const X = q.x + (cx + x) * size + dx, Y = q.y - (cy + y) * size + dy; i ? c.lineTo(X, Y) : c.moveTo(X, Y) } c.closePath() }
  c.globalAlpha = o; c.filter = b > .3 ? `blur(${b.toFixed(1)}px)` : 'none'; if (q.line) { c.lineWidth = q.line; c.strokeStyle = q.ink; c.stroke() } else { c.fillStyle = q.ink; c.fill() } c.filter = 'none'; c.globalAlpha = 1
}
/* the amber square full stop, with its own soft light */
export function stop(c, x, y, size, { o = 1, s = 1, r = 0, glow = 1, dx = 0, dy = 0 } = {}) { if (o < .01) return; const a = size * .2; c.save(); c.globalAlpha = o; c.translate(x + a / 2 + dx, y - a / 2 + dy); c.rotate(r); c.scale(s, s); c.shadowColor = `rgba(233,172,87,${(.55 * glow).toFixed(3)})`; c.shadowBlur = size * .35; c.fillStyle = '#E9AC57'; c.fillRect(-a / 2, -a / 2, a, a); c.restore() }
