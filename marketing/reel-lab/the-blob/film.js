import { sheet } from './scale.js'
import { W, H, use, ctx, K, A, txt, map, lerp } from './kit.js'
import { LENGTH, FPS, Q, HITS } from './clock.js'
import { lab } from './lab.js'
import { street } from './street.js'
import { exam, medal, job, office, iris, CUT } from './work.js'
import { empire, night, NT } from './power.js'
import { recap, station, bloom, REAL, BL } from './real.js'
import { words } from './words.js'
const cv = sheet(W, H, document.getElementById('film')), c = cv.getContext('2d', { alpha: false })
use(c)
window.LENGTH = LENGTH; window.FPS = FPS
window.seek = async t => {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H)
  if (t < Q.walk.at) lab(t)
  else if (t < Q.law.at) street(t)
  else if (t < CUT.GO + .3) { exam(t); iris(t, CUT.GO - .12, CUT.GO + .3, 630, 1130, K.yellow, () => medal(t)) }
  else if (t < CUT.JOB + .3) { medal(t); iris(t, CUT.JOB - .12, CUT.JOB + .3, 540, 1010, K.coral, () => job(t)) }
  else if (t < CUT.DESK) job(t)
  else if (t < Q.biz.at) office(t)
  else if (t < NT.T_IN) empire(t)
  else if (t < NT.BLACK) night(t)
  else if (t < REAL[0]) { c.fillStyle = '#020A0E'; c.fillRect(0, 0, W, H) }
  else if (t < REAL[1]) await recap(t)
  else if (t < BL.ON) await station(t)
  else await bloom(t)
  words(t); mark(t)
}
/* the name, small and faint, in the corner that no app covers. it steps back on black, and goes when the logo comes */
function mark(t) {
  const dim = Math.max(map(t, NT.OFF, NT.BLACK) * (1 - map(t, REAL[0] - .1, REAL[0])), 0), a = lerp(.30, .13, dim) * (1 - map(t, HITS.chord, HITS.chord + .4)); if (a <= .005) return
  A(a, () => { c.shadowColor = 'rgba(3,22,30,.9)'; c.shadowBlur = 5; txt('n.abl', 1016, 292, 27, '#FBF6EC', { w: 400, al: 'right' }) })
}
window.grab = q => cv.toDataURL('image/jpeg', q)
try {
  await Promise.all(['700 80px Manjari', '400 80px Manjari', '100 80px Manjari', 'italic 400 80px ISerif'].map(f => document.fonts.load(f))); window.READY = true
} catch (e) { window.ERROR = String(e.stack || e) }
