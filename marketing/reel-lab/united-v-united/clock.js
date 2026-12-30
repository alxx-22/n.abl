import { CUES, LENGTH } from './cues.js'
export { CUES, LENGTH }
export const FPS = 30, Q = Object.fromEntries(CUES.map(q => [q.id, q])), w = (i, k) => Q[i].w[k]
/* where every shot starts, and every hit inside it. The picture and the sound both read this */
export const T = { line: 0, form: w('mu', 3) - .06, rev: Q.so.at - .12, sag: w('lost', 1) + .04, twig: w('lost', 1) + .52,
  rb: Q.rb.at - .14, ball: w('rb', 5), up: Q.crowd.at - .04, shout: w('crowd', 3) - .04, shoot: Q.shoot.at - .02, boot: Q.did.end + .03, sky: Q.did.end + .32,
  bruno: Q.bruno.at - .16, arms: w('bruno', 2) - .06, twin: Q.about.at - .10, card: w('about', 2) + .30,
  sesko: Q.find.at - .16, post: w('find', 4) - .08, tall: w('strk', 1) - .04, six: w('six', 1) - .16, up: Q.six.end + .12, look: Q.six.end + .66, nope: Q.six.end + 1.30,
  half: Q.half.at - .14, chg: w('three', 2) - .02, mans: Q.mans.at - .08, same: w('same', 0) - .06,
  last: Q.last.at - .14, lift: w('mag', 3) - .16, both: Q.both.at - .14, hang: Q.then.at - .14, back: Q.down.at - .16, hit: w('down', 4) + .12, own: Q.own.at - .02,
  prob: Q.prob.at - .14, scored: w('score', 3) - .02, lose: w('lose', 1) - .02, you: Q.day.at - .34, self: Q.self.at - .14, team: Q.team.at - .14, notp: Q.notp.at - .14, sys: w('sys', 0) - .02,
  ice: Q.build.at - .14, drop: w('build', 5) - .06, one: w('one', 3) - .06, more: Q.more.at - .14, dark: Q.adapt.at - .68, shut: Q.behind.end - .20, still: Q.behind.end + .52, logo: Q.behind.end + 1.10, cta: Q.comment.at - .05 }
/* the logo's own clock. Same moves, order and easing as the website's opening (src/components/Opening.jsx, src/styles/home.css), a tenth slower */
export const SITE = 1.1
