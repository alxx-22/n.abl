/* The script and its clock. `src` is where the line sits in the voice take,
   `at` is where it lands in the film. Everything else hangs off these. */

export const FPS = 30, LENGTH = 45.6

/* Days since ChatGPT opened to the public on 30 November 2022.
   CHANGE THIS to the day the reel goes out. */
export const TODAY = 1488

export const LINES = [
  { at: 0.12, src: [0.10, 1.02], say: 'Day one.', cap: null },
  { at: 1.15, src: [1.52, 2.46], say: 'It could talk.', hold: 2.95 },
  { at: 2.65, src: [3.16, 4.94], say: 'Day one hundred and four.', cap: null },
  { at: 4.50, src: [5.65, 7.22], say: 'It passed a law exam.' },
  { at: 6.50, src: [8.44, 9.43], say: 'Nobody worried.' },
  { at: 7.65, src: [10.02, 11.47], say: 'It was only in a dish.', hold: 9.9 },
  { at: 10.50, src: [12.92, 14.07], say: 'This next part is real.', len: 1.62, hold: 12.86 },
  { at: 11.70, src: [14.20, 14.90], say: 'real.', cap: null },
  { at: 12.90, src: [15.82, 16.80], say: 'It grew legs.', big: 1 },
  { at: 14.75, src: [17.32, 18.48], say: 'It left the lab.', big: 1 },
  { at: 16.50, src: [19.23, 20.13], say: 'It got a job.', big: 1 },
  { at: 18.50, src: [20.99, 22.23], say: 'It got a place of its own.', big: 1 },
  { at: 20.45, src: [23.21, 24.81], say: 'It moved into the business.', big: 1 },
  { at: 22.60, src: [25.48, 26.40], say: 'Then the bank', big: 1 },
  { at: 23.60, src: [26.49, 28.05], say: 'that lent the business the money.', big: 1, hold: 25.3 },
  { at: 25.95, src: [29.48, 31.00], say: 'The world is changing.', big: 1, y: 960, hold: 27.8 },
  { at: 27.90, src: [31.92, 33.25], say: '2027 is', cap: null },
  { at: 29.40, src: [33.64, 35.20], say: 'the new 2050.', cap: null },
  { at: 31.90, src: [36.18, 37.16], say: 'Same soil.' },
  { at: 33.10, src: [37.64, 38.50], say: 'Same sun.' },
  { at: 34.60, src: [39.82, 40.90], say: 'Then the light moved.' },
  { at: 36.60, src: [41.65, 42.48], say: 'And some of them' },
  { at: 37.50, src: [42.72, 43.46], say: 'moved with it.' },
  { at: 39.20, src: [44.69, 45.32], say: 'Adapt.', big: 1 },
  { at: 40.30, src: [46.00, 47.20], say: 'Or get left behind.', big: 1, px: 96, hold: 41.6 },
]

/* What is on screen once the signal breaks: [from, clip, first frame, speed, push from, push to, focus x, focus y] */
export const CUTS = [
  [11.86, 'h2_stare', 0, 1, 2.6, 2.6, .50, .10],
  [12.32, 'h2_stare', 14, 1, 1.0, 1.05, .5, .3],
  [12.90, 'h2_march', 0, 1, 1.9, 1.0, .5, .86],
  [14.60, 'g1_wild', 6, 1, 1.0, 1.18, .5, .6],
  [16.35, 'g1_cart', 96, 1.3, 1.12, 1.18, .5, .25],
  [17.25, 'pov', 34, 1.4, 1.0, 1.05, .5, .5],
  [18.32, 'hall', 0, 3, 1.0, 1.35, .5, .5],
  [20.30, 'office', 0, 1, 1.0, 1.12, .5, .6],
  [21.42, 'eyes', 30, 1, 1.0, 1.12, .5, .4],
  [22.50, 'b_vault', 0, 1.2, 1, 1.08, .5, .5],
  [22.98, 'b_bas', 0, 1, 1.85, 1.95, 1, .35],
  [23.34, 'b_count', 0, 1, 1, 1.05, .5, .5],
  [23.66, 'b_cw', 0, 1, 1.22, 1.32, .5, .1],
  [23.94, 'b_chart', 0, 1, 1, 1.1, .5, .5],
  [24.18, 'b_hou', 0, 1, 1, 1.1, .5, .4],
  [24.40, 'b_euro', 0, 1, 1, 1.1, .5, .5],
  [24.60, 'b_nyc', 0, 1, 1, 1.1, .5, .5],
  [24.78, 'b_coins', 0, 1, 1, 1.1, .5, .5],
  [24.94, 'b_phone', 0, 1, 1, 1.1, .5, .5],
  [25.10, 'b_usd', 0, 1, 1, 1.1, .5, .5],
  [25.30, null],
]

/* Small print over the footage: what you are really looking at. */
export const LABELS = [
  [12.32, 14.6, 'Humanoid robot.\nNot a render.'],
  [14.6, 16.35, 'Out for a walk.'],
  [16.35, 17.25, 'Learning to stack\nshelves.'],
  [17.25, 18.32, 'The robot\u2019s own eyes,\nlearning to pour coffee.'],
]
