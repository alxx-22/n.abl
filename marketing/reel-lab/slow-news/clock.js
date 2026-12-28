import { CUES, LENGTH } from './cues.js'
export { CUES, LENGTH }
export const FPS = 30, Q = Object.fromEntries(CUES.map(q => [q.id, q])), w = (i, k) => Q[i].w[k]
/* where every shot starts. The picture and the sound both read this */
export const T = { chase: 0, card: Q.archie.at - .12, map: Q.left.at - .16, go: Q.left.end + .02, arrive: w('brum', 3) + .20, look: Q.look.at, back: Q.look.end + .06, home: w('home', 2) + .42, off: Q.again.at + .30, here: Q.again.end, board: Q.meant.at - .22, flip: w('now', 2) - .06, best: Q.best.at - .02,
  karen: Q.under.at - .22, deep: w('under', 5) - .1, name: w('under', 9) - .06, stop: w('xmas', 3) - .02, hat: w('xmas', 4) - .04, sign: Q.xmas.end + .10, you: Q.did.at - .06, you2: Q.you.at - .04, inv: Q.inv.at - .10, call: Q.chase.at - .10, type: Q.twice.at - .10, again2: w('twice', 5) - .04,
  build: Q.build.at - .34, cut: w('build', 3) - .10, done: Q.paper.at - .05, hit1: Q.paper.end + .10, hit2: Q.adapt.end + .08, crawl: Q.behind.at + .10, hit3: Q.snail.end + .26, cta: Q.comment.at - .05 }
/* London is 0, Birmingham is 1. A record snail takes 946 days to do it once */
export const DAYS = 946, START = Date.UTC(2020, 8, 4)
