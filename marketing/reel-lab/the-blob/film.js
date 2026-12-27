import { W, H, use, ctx, K } from './kit.js'
import { LENGTH, FPS, Q } from './clock.js'
import { lab } from './lab.js'
import { street } from './street.js'
import { exam, medal, job, office, iris, CUT } from './work.js'
import { empire, night, NT } from './power.js'
import { recap, patch, bloom, REAL, BL } from './real.js'
import { words } from './words.js'
const cv = document.getElementById('film'), c = cv.getContext('2d', { alpha: false })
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
  else if (t < BL.L0 - .1) await patch(t)
  else await bloom(t)
  words(t)
}
window.grab = q => cv.toDataURL('image/jpeg', q)
try {
  await Promise.all(['700 80px Manjari', '400 80px Manjari', '100 80px Manjari', 'italic 400 80px ISerif'].map(f => document.fonts.load(f))); window.READY = true
} catch (e) { window.ERROR = String(e.stack || e) }
