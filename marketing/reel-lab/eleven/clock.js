import { CUES, LENGTH } from './cues.js'
export { CUES, LENGTH }
export const FPS = 30, Q = Object.fromEntries(CUES.map(q => [q.id, q])), w = (i, k) => Q[i].w[k]
/* where every shot starts, and every hit inside it. The picture and the sound both read this */
export const T = { line: 0, spin: w('rep', 4) + .10, cones: w('cones', 1), look: Q.nobody.at - .14, glance: w('nobody', 1) + .05, twig: w('half', 1), nil: Q.nil.at - .14, s1: w('nil', 2) + .02, s2: w('best', 2),
  shape: Q.shape.at - .14, ball: Q.ball.at - .14, motm: Q.motm.at - .14, cup: w('motm', 5) - .06, jet: Q.mon.at - .14, tag: w('sold', 3), pod: Q.pod.at - .14, crowd: Q.say.at - .14, jump: w('least', 4) - .03,
  you: Q.many.at - .30, wide: Q.small.at, in1: w('goal', 1) - .06, in2: Q.def.at - .06, in3: Q.mid.at - .06, in4: Q.up.at - .06, bench: Q.bench.at - .12, admin: Q.eleven.at - .16, p1: Q.inv.at + .12, p2: Q.chase.at + .12, p3: w('twice', 2), p4: w('twice', 5) + .06, board: Q.seven.at - .14, rows: w('seven', 1), won: w('won', 4) - .04,
  tired: Q.so.at - .16, sign: Q.sub.at - .12, ice: Q.build.at - .14, drop: w('build', 4) - .10, work: Q.paper.at - .20, front: Q.score.at - .16, shot: w('score', 5) + .02, dark: Q.adapt.at - .42, road: Q.behind.at - .06, pass: Q.by.at + .10, top: Q.by.end + .16, logo: Q.by.end + .86, cta: Q.comment.at - .05 }
