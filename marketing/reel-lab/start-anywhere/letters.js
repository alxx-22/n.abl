/* Words that are really in the room. Every point of every letter goes through the same camera as the windows, so a line set on a window leans, turns and grows with it. The outlines are in type.json (made by ../sales-process/type.py). */
import { clamp, lerp } from '../sales-process/kit.js'
let D; export const load = async u => { D = await (await fetch(u)).json(); for (const g in D.glyphs) D.glyphs[g] = D.glyphs[g].map(c => c.map(m => Float32Array.from(m.flat()))) }
const at = (m, w) => w <= .5 ? [m[0], m[1], w * 2] : [m[1], m[2], w * 2 - 1]
/* where each letter of a line starts, for the weights it has now. In ems */
export function widths(s, ws) { const o = D.lines[s]; let x = 0; const r = []; for (let i = 0; i < s.length; i++) { const [a, b, k] = at(o, clamp(ws[i])); r.push(x); x += lerp(a[i + 1] - a[i], b[i + 1] - b[i], k) } r.push(x); return r }
/* one letter. x y: baseline and left edge on its own plane. P turns a point of that plane, and how far it stands off it, into a point on the screen; or null once it's behind the lens */
export function letter(c, ch, q, P) {
  const G = D.glyphs[ch]; if (!G || (q.o ?? 1) < .004) return
  const { x: X, y: Y, size, w = .2, dx = 0, dy = 0, dz = 0, s = 1, sx = 1, sy = 1, r = 0, rx = 0, ry = 0, o = 1, adv = .5 } = q, cx = adv / 2, cy = .27, cr = Math.cos(r), sr = Math.sin(r), cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry)
  c.beginPath()
  for (const m of G) { const [A, B, k] = at(m, clamp(w)); for (let i = 0; i < A.length; i += 2) {
    let x = (A[i] + (B[i] - A[i]) * k - cx) * s * sx, y = -(A[i + 1] + (B[i + 1] - A[i + 1]) * k - cy) * s * sy, z = 0, u
    u = y * cX; z = y * sX; y = u; u = x * cY + z * sY; z = -x * sY + z * cY; x = u; u = x * cr - y * sr; y = x * sr + y * cr; x = u
    const p = P(X + (cx + x) * size + dx, Y + (y - cy) * size + dy, z * size + dz); if (!p) return; i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]) } c.closePath() }
  c.globalAlpha = o; c.fillStyle = q.ink; c.fill(); c.globalAlpha = 1
}
