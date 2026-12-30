/* When everything happens, in beats. The picture and the sound both read this. The song, Me And The Devil (Instrumental), runs at 88.95 beats a minute; every landing is on the first beat of a bar or halfway through one. */
export const BPM = 88.95, BT = 60 / BPM, FPS = 60
const B = {
  open: 0, for: .9, sales: 1.5, dive: 3.1,
  crm: 4, note: 5.6, lift: 6.9, won: 8, also: 8.75,
  chat: 10, ask: 10.3, type: 10.9, typed: 12.15, send: 12.5, thanks: 13,
  week: 14, one: 14.75, two: 15.5, three: 16.25,
  quiet: 18, flip: 18.9, yes1: 20.5, yes2: 21,
  all: 22, start: 22.35, any: 22.85, lit1: 23.5, lit2: 24, lit3: 24.5,
  logo: 26, url: 27.2, end: 29.6 }
export const T = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, v * BT])), LEN = T.end
