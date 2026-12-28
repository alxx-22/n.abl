import { CUES, LENGTH } from './cues.js'
export { CUES, LENGTH }
export const FPS = 30, Q = Object.fromEntries(CUES.map(q => [q.id, q])), w = (i, k) => Q[i].w[k]
/* where every shot starts */
export const T = { away: 3.30, land: Q.small.at - .16, lamp: w('green', 2) - .04, hand: w('seven', 0) - .12, s1: Q.said.at - .16, back: Q.back.at - .22, fix: w('fixed', 2) - .10, s2: Q.mt2.at - .30, paint: Q.paint.at - .20, tax: Q.tax.at - .10, s3: Q.mt3.at - .22, rain: Q.rain.at - .16, snow: Q.snow.at - .06, xmas: Q.xmas.at - .06, big: Q.big.at - .10,
  morn: Q.morn.at - .30, inside: Q.open.at - .16, next: Q.next.at - .20, street: Q.h1.at - .20, angry: Q.angry.at - .16, shut: w('stop', 3) + .10, black: Q.stop.end + .14,
  r1: Q.wrote.at - .06, r2: Q.drew.at - .06, r3: Q.spoke.at - .06, r4: Q.worked.at - .06, ys: Q.ys.at - .07, sun: Q.this.at - .06, door: Q.door.at - .06, left: Q.left.at - .05 }
T.line = T.left + 2.38; T.on = T.line + .09                                   // the door has shut to a line of light; the line becomes the amber dot
export const RINGS = [.04, Q.mt1.end + .24, Q.mt2.end + .22, Q.mt3.end + .06, Q.you.end + .30]
