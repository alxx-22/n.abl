import { CUES, LENGTH } from './cues.js'
export { CUES, LENGTH }
export const FPS = 30, Q = Object.fromEntries(CUES.map(q => [q.id, q])), w = (i, k) => Q[i].w[k]
/* where every shot starts, and every hit inside it. The picture and the sound both read this */
export const T = { line: 0, kick: w('played', 2), flip: Q.lost.at - .12, sag: w('lost', 1), goal: Q.scored.at - .14, hit: w('scored', 2) + .10, p1: Q.post1.at + .10, conc: Q.conc.at - .14, hit2: w('conc', 2) + .16, p2: Q.post2.at + .10, same: Q.same.at - .14,
  toss: Q.left.at - .14, coin: w('toss', 2) + .10, wing: Q.wing.at - .14, spin: w('wing', 2), stop: Q.wing.end + .02, pass: w('nobody', 1) + .10, nobody: w('nobody', 4) + .02, cap: Q.cap.at - .14, cap2: Q.cap2.at - .16,
  half: Q.half.at - .14, sk1: w('sack', 2) + .02, sk2: w('sack', 3) + .04, swap: w('swap', 1) - .06, hired: w('swap', 5) + .06, full: Q.full.at - .14, eleven: w('had', 2) - .02, cup: w('won', 2) - .02, strk: Q.strk.at - .14, miss: w('strk', 2) + .10, fin: w('fin', 1) + .10, saudi: Q.saudi.at - .12, shades: w('saudi', 2) + .10,
  prob: Q.prob.at - .14, no1: w('cant', 1), no2: w('cant', 2) + .06, you: Q.night.at - .34, job: Q.job.at - .14, shot: w('job', 3) - .02, eve: Q.eve.at - .16, hrs: Q.hrs.at - .14, vs: Q.vs.at - .14, turn: w('vs', 1) + .02,
  ice: Q.build.at - .14, drop: w('build', 5) - .06, late: Q.late.at - .16, home: Q.home.at - .16, dark: Q.adapt.at - .42, shut: Q.behind.end - .20, still: Q.by.end + .04, logo: Q.by.end + .72, cta: Q.comment.at - .05 }
/* the logo's own clock. Same moves, order and easing as the website's opening (src/components/Opening.jsx, src/styles/home.css), a tenth slower */
export const SITE = 1.1
