/* The film is drawn on a 1080 x 1920 sheet. ?s=2 draws the same sheet at 2160 x 3840: real detail, not a stretched copy.
   A canvas scales its shapes but not its blurs, its shadows or its copies of other canvases, so those are done here.
   At s=1 nothing is touched, and the picture is the approved one to the pixel. */
export const S = +new URLSearchParams(location.search).get('s') || 1
export const sheet = (w, h, cv = document.createElement('canvas')) => { cv.width = w * S; cv.height = h * S; cv.sheet = true; return cv }
if (S !== 1) {
  const P = CanvasRenderingContext2D.prototype, get = HTMLCanvasElement.prototype.getContext, set = P.setTransform, draw = P.drawImage, on = x => x.canvas.sheet
  HTMLCanvasElement.prototype.getContext = function (...a) { const x = get.apply(this, a); if (this.sheet && !this.begun) { this.begun = true; set.call(x, S, 0, 0, S, 0, 0); x.imageSmoothingQuality = 'high' } return x }
  P.setTransform = function (a, b, c, d, e, f) { return on(this) ? set.call(this, a * S, b * S, c * S, d * S, e * S, f * S) : set.call(this, a, b, c, d, e, f) }
  P.drawImage = function (i, ...a) {
    if (!i.sheet) return draw.call(this, i, ...a); const w = i.width / S, h = i.height / S
    if (a.length === 2) return draw.call(this, i, a[0], a[1], w, h); if (a.length === 4) return draw.call(this, i, ...a)
    return draw.call(this, i, a[0] * S, a[1] * S, a[2] * S, a[3] * S, a[4], a[5], a[6], a[7])
  }
  for (const k of ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']) { const d = Object.getOwnPropertyDescriptor(P, k); Object.defineProperty(P, k, { get() { return on(this) ? d.get.call(this) / S : d.get.call(this) }, set(v) { d.set.call(this, on(this) ? v * S : v) } }) }
  const f = Object.getOwnPropertyDescriptor(P, 'filter'); Object.defineProperty(P, 'filter', { get() { return f.get.call(this) }, set(v) { f.set.call(this, on(this) ? String(v).replace(/blur\(([\d.]+)px\)/g, (_, n) => `blur(${n * S}px)`) : v) } })
}
