/* Words that arrive one at a time, on the beat. Each letter comes in soft and in colour, sharpens, then cools to ink. A centred line slides to make room as it grows. */
import { clamp, lerp, out4, hex, mixc, css, el, SOFT, bez } from './kit.js'
const ROOM = bez(.12, .8, .2, 1)
export function line(parent, list, { x, y, size, al = 'l', ink = '#14110E', hot = '#C9381A', w = 700, out = 1e9, gap = .235, move = null, z = 0, step = .013, dur = .46 }) {
  const d = el(`<div class="ln" style="top:${y}px;font-size:${size}px;font-weight:${w};transform:translateZ(${z}px)"></div>`, parent), I = hex(ink), H = hex(hot)
  const W = list.map(([s, t, c]) => { const e = el(`<span class="wd ${c || ''}">${[...s].map(q => `<i>${q}</i>`).join('')}</span>`, d); return { e, t, s, c, L: [...e.children] } })
  const f = t => {
    let v = 0; const live = t > Math.min(...W.map(q => q.t)) - .02 && t < out + .4; css(d, { visibility: live ? 'visible' : 'hidden' }); if (!live) return
    const px = W.map(q => { const p = v, k = ROOM(clamp((t - q.t + .05) / .55)); v += (q.w + (q === W[W.length - 1] ? 0 : gap * size)) * (al === 'c' ? k : 1); return p })
    const x0 = al === 'c' ? x - v / 2 : x
    W.forEach((q, i) => { css(q.e, { left: (x0 + px[i]).toFixed(2) + 'px' }); q.L.forEach((e, j) => {
      const k = clamp((t - q.t - j * step) / dur), g = out4(k), l = clamp((t - out - (i * 3 + j) * .008) / .17), m = move ? move(q, i, j, t, k) : {}, o = clamp(k * 3.4) * (1 - l), b = (1 - g) * size * .11 + l * size * .07
      css(e, { opacity: o.toFixed(3), filter: b > .3 ? `blur(${b.toFixed(1)}px)` : 'none', transform: `translate(${(m.x || 0).toFixed(1)}px,${((1 - g) * size * .20 - l * size * .1 + (m.y || 0)).toFixed(1)}px)` + (m.r ? ` rotate(${m.r.toFixed(2)}deg)` : '') + (m.s ? ` scale(${m.s.toFixed(3)})` : '') }); if (!q.c) css(e, { color: mixc(m.hot ? hex(m.hot) : H, I, SOFT(clamp((k - .28 - (m.keep || 0)) / .72))) }) }) })
  }
  f.size = () => W.forEach(q => { q.w = q.e.getBoundingClientRect().width / (window.K || 1) }); f.W = W; f.d = d; f.end = () => out; return f
}
