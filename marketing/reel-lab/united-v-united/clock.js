import { CUES, LENGTH } from './cues.js'
export { CUES, LENGTH }
export const FPS = 30, Q = Object.fromEntries(CUES.map(q => [q.id, q])), w = (i, k) => Q[i].w[k]
/* where every shot starts, and every hit inside it. The picture and the sound both read this */
export const T = { line: 0, twirl: .34, rev: Q.mu.at - .12, sag: w('lost', 1) + .04, twig: w('lost', 1) + .52,
  wing: Q.wing.at - .16, spin: w('wing', 3) - .04, sink: Q.still.at - .05, rb: Q.rb.at - .14, ball: w('rb', 5), up: Q.crowd.at - .04, shout: w('crowd', 3) - .04, shoot: Q.shoot.at - .02, boot: Q.did.end + .03, sky: Q.did.end + .32,
  strk: Q.strk.at - .14, miss: w('strk', 4) + .10, inside: Q.inside.at - .06, half: Q.half.at - .14, sacked: w('sack', 1), trap: Q.sack.end + .08, rise: w('care', 1), full: Q.actual.at + .04, brill: Q.brill.at - .14, perm: w('gave', 5) - .02, terr: Q.terr.at - .10, slump: Q.terr.end - .16,
  sold: Q.sold.at - .14, land: w('sold', 1) + .06, open: Q.sold.end - .10, nod: w('unpack', 1) + .02, spot: w('unpack', 4) + .10, table: Q.bottom.at - .14, low: w('bottom', 3), heave: w('table', 3) - .02, over: w('table', 7) + .22, top: w('top', 2), parade: Q.parade.at - .16, tues: w('parade', 3),
  prob: Q.prob.at - .14, no1: w('cant', 1), no2: w('cant', 2) + .06, you: Q.night.at - .34, job: Q.job.at - .14, shot: w('job', 3) - .02, eve: Q.eve.at - .16, hrs: Q.hrs.at - .14, vs: Q.vs.at - .14, turn: w('vs', 1) + .02,
  ice: Q.build.at - .14, drop: w('build', 5) - .06, late: Q.late.at - .16, home: Q.home.at - .16, dark: Q.adapt.at - .68, shut: Q.behind.end - .20, still: Q.by.end + .04, logo: Q.by.end + .72, cta: Q.comment.at - .05 }
/* the logo's own clock. Same moves, order and easing as the website's opening (src/components/Opening.jsx, src/styles/home.css), a tenth slower */
export const SITE = 1.1
