import { CUES, LENGTH, START } from './cues.js'
export { CUES, LENGTH, START }
export const FPS = 30, Q = Object.fromEntries(CUES.map(q => [q.id, q])), w = (i, k) => Q[i].w[k]
/* where every shot starts */
export const T = { buses: Q.buses.at - .12, bikes: Q.bikes.at - .08, hyd: Q.hyd.at - .08, school: Q.school.at - .22, robot: w('school', 6) - .10, test: Q.test.at - .30, lesson: Q.lesson.at - .06, books: Q.books.at - .22, word2: w('books', 7) + .16, doors: Q.doors.at - .16, d2: w('doors', 5) + .10, d3: w('doors', 6) + .10,
  every: Q.every.at - .14, b2: w('every', 3) + .28, k1: w('every', 4) - .05, x1: w('every', 5) - .05, millions: Q.millions.at - .12, free: Q.free.at - .10, took: Q.took.at - .30, auto: w('took', 5) - .02, got: w('got', 3) - .02, jobs: Q.job.at - .12, j1: w('job', 4) - .05, j2: w('job2', 2) - .10, j3: w('job3', 2) - .10, still: Q.still.at - .20, cut: Q.still.end + .16,
  last: Q.last.at - .04, grid: Q.click.at - .10, tag: Q.rec.end + .12, bed: w('here', 2) + .34, full: w('here', 2) + .86, dive: Q.watch.end + .04, land: w('learn', 1) - .10, spread: w('learn', 2) - .12, leave: w('left', 2), on: w('left', 2) + 1.18 }
export const HERE = w('here', 2), PICK = [['acc', 0], ['sales', 4], ['rec', 6]], TAG = id => w(id, 2) + .34
/* the bed clip runs in real time, and stops for the dive into the phone */
const B0 = 15.0 - w('bed', 1), HOLD = 17.6
export const BED = t => t < T.land ? Math.min(HOLD, t + B0) : HOLD - .28 * (1 - Math.cos((t - T.land) * 1.1))          // afterwards it drifts back and forth where the face and the phone can both be seen
/* the test's geometry. SQ(n, i) is square i of an n by n grid: x, y, side */
export const G = { x: 100, y: 510, s: 880 }
export const SQ = (n, i) => { const g = n === 4 ? 6 : 10, s = (G.s - (n - 1) * g) / n; return [G.x + (i % n) * (s + g), G.y + Math.floor(i / n) * (s + g), s] }
const mid = (n, i, dx = 0, dy = 0) => { const [x, y, s] = SQ(n, i); return [x + s * (.5 + dx), y + s * (.5 + dy)] }
/* the hand. every click is [time, grid, square, on or off]; the sound reads the same list */
export const CLICKS = [
  [.60, 4, 3, 1], [.92, 4, 7, 1], [1.22, 4, 10, 1], [1.52, 4, 8, 1], [3.50, 4, 11, 1], [3.98, 4, 11, 0], [4.34, 4, 11, 1], [4.66, 4, 11, 0],
  [T.buses + .22, 3, 1, 1], [T.buses + .42, 3, 3, 1], [T.buses + .62, 3, 8, 1],
  [T.bikes + .22, 3, 0, 1], [T.bikes + .44, 3, 8, 1], [T.bikes + .66, 3, 6, 1],
  [T.still + .86, 4, 15, 1], [T.still + 1.18, 4, 15, 0], [T.still + 1.50, 4, 15, 1], [T.still + 1.78, 4, 15, 0],
  [HERE, 3, 8, 1] ]
const c = CLICKS, hit = (k, dx = .12, dy = .14) => [c[k][0], ...mid(c[k][1], c[k][2], dx, dy)]
export const HAND = [[0, 780, 1330], ...[0, 1, 2, 3].map(k => hit(k)), [2.55, ...mid(4, 10, .3, .2)], [3.02, ...mid(4, 11, .0, .1)], [3.25, ...mid(4, 11, -.25, .2)], hit(4, -.1), hit(5, -.1), [4.18, ...mid(4, 11, .1, .3)], hit(6, -.1), hit(7, -.1), [4.95, ...mid(4, 11, .2, .4)],
  hit(8), hit(9), hit(10), hit(11), hit(12), hit(13), [T.bikes + .84, ...mid(3, 4)],
  [T.hyd + .35, ...mid(3, 4, .1, .1)], [T.hyd + .75, ...mid(3, 1)], [T.hyd + 1.1, ...mid(3, 3)], [T.hyd + 1.55, ...mid(3, 8)], [T.hyd + 2.0, ...mid(3, 2)], [T.hyd + 2.5, ...mid(3, 7)], [T.hyd + 2.9, ...mid(3, 0)], [T.hyd + 3.4, ...mid(3, 5)], [w('never', 7) + .05, ...mid(3, 4)], [w('never', 9), 850, 1462], [T.school - .1, 850, 1462],
  [T.robot, 850, 1300], [w('school', 11) - .02, 575, 900], [T.test, 590, 920]]
export const SKIP = w('never', 9) + .10, TICK = w('school', 11)
export const HAND2 = [[T.still - .02, 1010, 1560], [T.still + .7, ...mid(4, 15, .05, .1)], hit(14), hit(15), [T.still + 1.34, ...mid(4, 15, .2, .2)], hit(16), hit(17), [T.cut, ...mid(4, 15, .15, .2)]]
export const HAND3 = [[T.last, 540, 980], [T.grid, 540, 980], [T.grid + .5, 560, 1010], [Q.acc.at + .1, ...mid(3, 0, .2, .3)], [w('acc', 2) + .9, 520, 960], [Q.sales.at + .1, ...mid(3, 4, .1, .2)], [w('sales', 2) + .9, 660, 1090], [Q.rec.at + .1, ...mid(3, 6, .2, .1)], [w('rec', 2) + .8, 500, 1210], [HERE - .06, ...mid(3, 8, .02, .2)], [T.bed + .5, ...mid(3, 8, .02, .2)]]
export const HAND4 = [[T.land - 1.2, ...mid(3, 8, .02, .2)], [T.leave - .1, ...mid(3, 8, .04, .22)], [T.leave + .5, 1180, 1500]]
export const LAST = w('you', 2) + .06                                  // one last click: you, on the logo's square
export const KEYS = [['survive', T.books + .55, .115], ['adapted', T.word2 + .20, .105], ['42', T.doors + .26, .12], ['17', T.d2 + .22, .12], ['8', T.d3 + .22, .1]]
export const GRIDS = [T.school, .29, ['trees', 'houses', 'bus', 'roads', 'bike', 'trees', 'houses'], [11, 13, 15, 16, 18, 21, 24]]
export const LANDS = [...Array(9)].map((_, i) => T.grid + (i === 8 ? .42 : i * .035))
