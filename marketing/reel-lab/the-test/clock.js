import { CUES, LENGTH, START } from './cues.js'
export { CUES, LENGTH, START }
export const FPS = 30, Q = Object.fromEntries(CUES.map(q => [q.id, q])), w = (i, k) => Q[i].w[k]
/* where every shot starts */
export const T = { buses: Q.buses.at - .12, bikes: Q.bikes.at - .08, hyd: Q.hyd.at - .08, school: Q.school.at - .22, robot: w('school', 6) - .10, test: Q.test.at - .34, lesson: Q.lesson.at - .06, teacher: Q.teacher.at, books: Q.books.at - .22, word2: w('books', 7) + .16, doors: Q.doors.at - .16, d2: w('doors', 5) - .02, d3: w('doors', 7) - .10,
  every: Q.every.at - .14, b2: 26.22, b3: w('every', 4) - .05, k1: w('every', 5) - .05, k2: w('every', 6) + .28, x1: w('every', 7) - .05, x2: w('every', 8) + .28, millions: Q.millions.at - .12, hw: Q.hw.at - .10, free: Q.free.at - .02, gave: Q.gave.at - .30, auto: w('gave', 6) - .02, got: w('got', 2) - .02, still: Q.still.at - .22, cut: Q.still.end + .16,
  more: Q.more.at - .04, grid: START + 2.87, leave: w('left', 2), on: 56.22 }
/* the test's geometry. SQ(n, i) is square i of an n by n grid: x, y, side */
export const G = { x: 100, y: 510, s: 880 }
export const SQ = (n, i) => { const g = n === 4 ? 6 : 10, s = (G.s - (n - 1) * g) / n; return [G.x + (i % n) * (s + g), G.y + Math.floor(i / n) * (s + g), s] }
const mid = (n, i, dx = 0, dy = 0) => { const [x, y, s] = SQ(n, i); return [x + s * (.5 + dx), y + s * (.5 + dy)] }
/* the hand. every click is [time, grid, square, on or off]; the sound reads the same list */
export const CLICKS = [
  [.60, 4, 3, 1], [.92, 4, 7, 1], [1.22, 4, 10, 1], [1.52, 4, 8, 1], [3.50, 4, 11, 1], [3.98, 4, 11, 0], [4.34, 4, 11, 1], [4.66, 4, 11, 0],
  [T.buses + .22, 3, 1, 1], [T.buses + .42, 3, 3, 1], [T.buses + .62, 3, 8, 1],
  [T.bikes + .22, 3, 0, 1], [T.bikes + .44, 3, 8, 1], [T.bikes + .66, 3, 6, 1],
  [T.still + .62, 4, 15, 1], [T.still + .92, 4, 15, 0], [T.still + 1.18, 4, 15, 1], [T.still + 1.38, 4, 15, 0],
  [Q.adapt.w[0], 3, 8, 1] ]
const c = CLICKS, hit = (k, dx = .12, dy = .14) => [c[k][0], ...mid(c[k][1], c[k][2], dx, dy)]
export const HAND = [[0, 780, 1330], ...[0, 1, 2, 3].map(k => hit(k)), [2.55, ...mid(4, 10, .3, .2)], [3.02, ...mid(4, 11, .0, .1)], [3.25, ...mid(4, 11, -.25, .2)], hit(4, -.1), hit(5, -.1), [4.18, ...mid(4, 11, .1, .3)], hit(6, -.1), hit(7, -.1), [4.95, ...mid(4, 11, .2, .4)],
  hit(8), hit(9), hit(10), hit(11), hit(12), hit(13), [T.bikes + .84, ...mid(3, 4)],
  [T.hyd + .35, ...mid(3, 4, .1, .1)], [T.hyd + .75, ...mid(3, 1)], [T.hyd + 1.1, ...mid(3, 3)], [T.hyd + 1.55, ...mid(3, 8)], [T.hyd + 2.0, ...mid(3, 2)], [T.hyd + 2.5, ...mid(3, 7)], [T.hyd + 2.9, ...mid(3, 0)], [T.hyd + 3.4, ...mid(3, 5)], [w('never', 7) + .05, ...mid(3, 4)], [w('never', 9), 850, 1462], [11.15, 850, 1462],
  [T.robot, 850, 1300], [w('school', 11) - .02, 575, 900], [T.test, 590, 920]]
export const SKIP = w('never', 9) + .10, TICK = w('school', 11)
export const HAND2 = [[T.still - .02, 1010, 1560], [T.still + .5, ...mid(4, 15, .05, .1)], hit(14), hit(15), [T.still + 1.06, ...mid(4, 15, .2, .2)], hit(16), hit(17), [T.cut, ...mid(4, 15, .15, .2)]]
export const HAND3 = [[T.more, 540, 980], [T.grid, 540, 980], [T.grid + .9, 560, 1000], [START + 4.34, ...mid(3, 1, .1, .2)], [START + 4.9, ...mid(3, 1, .15, .1)], [START + 5.4, ...mid(3, 2, .0, .2)], [START + 5.75, ...mid(3, 2, .0, .15)], [w('driver', 2) - .05, ...mid(3, 0, .15, .2)], [w('driver', 2) + .85, ...mid(3, 0, .22, .16)], [w('cleaner', 1), ...mid(3, 4, .1, .22)], [w('cleaner', 2) + .7, ...mid(3, 4, .16, .2)], [w('striker', 1), ...mid(3, 7, .1, .2)], [w('striker', 2) + .6, ...mid(3, 7, .18, .18)], [w('there', 0) + .05, ...mid(3, 8, .02, .22)], [c[18][0], ...mid(3, 8, .02, .2)], [T.leave - .1, ...mid(3, 8, .04, .22)], [T.leave + .5, 1180, 1500]]
export const LAST = w('you', 2) + .06                                  // one last click: you, on the logo's square
export const KEYS = [['survive', 21.02, .115], ['adapted', T.word2 + .20, .105], ['42', T.doors + .26, .12], ['17', T.d2 + .22, .12], ['8', T.d3 + .22, .1]]
export const GRIDS = [T.school, .29, ['trees', 'houses', 'bus', 'roads', 'bike', 'trees', 'houses'], [11, 13, 15, 16, 18, 21, 24]]
export const LANDS = [...Array(9)].map((_, i) => T.grid + (i === 8 ? .42 : i * .035))
