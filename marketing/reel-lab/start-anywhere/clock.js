/* When everything happens, in seconds. The picture reads this. The effects are timed off the finished film, in ../sound-kit/films.py.
   The song is DREAM FUNK (Slowed) by LUMIX and Kxrsed: 120 beats a minute, so there's a beat every half second. It goes quiet for one beat and then drops, and the drop is at 3.0, when the first window lands. Heaviest beats: 3, 5, 7, 9 … and half a second before each of those.
   A unit is how long a move takes to breathe: b(1) in the other files. It isn't a beat. */
export const BPM = 120, UNIT = .625, BT = UNIT, FPS = 60
export const T = {
  open: 0, for: .6, sales: 1, dive: 2.44,
  crm: 3, note: 3.95, lift: 4.8, won: 5.5, also: 5.95,
  chat: 7, ask: 7.2, type: 7.5, typed: 8.3, send: 8.5, thanks: 8.8,
  week: 9.5, one: 10, two: 10.5, three: 11,
  quiet: 12, flip: 12.55, yes1: 13.5, yes2: 14,
  all: 14.5, start: 14.72, any: 15.03, lit1: 15.5, lit2: 15.75, lit3: 16,
  logo: 17, url: 17.75, end: 19.5 }
export const LEN = T.end
