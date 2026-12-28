/* The doorbell. One seek per frame; see clock.js for where each shot starts. */
import { W, H, use, ctx, A, txt, map } from '../the-blob/kit.js'
import { sheet } from '../the-blob/scale.js'
import { LENGTH, FPS, Q, T, CUES } from './clock.js'
import * as V from './visits.js'
import { recap, door, bloom } from './real.js'
import { words } from './words.js'
const cv = sheet(W, H, document.getElementById('film')), c = cv.getContext('2d', { alpha: false }); use(c); window.LENGTH = LENGTH; window.FPS = FPS; window.CUTS = T
const black = () => { c.fillStyle = '#020A0E'; c.fillRect(0, 0, W, H) }
const SC = [[0, V.first], [T.hand, t => V.fingers(t, 7)], [T.s1, t => V.sofa(t, 'mt1', V.s1)], [T.back, V.back], [T.fix, t => V.fingers(t, 5)], [T.s2, t => V.sofa(t, 'mt2', V.s2)], [T.paint, V.paint], [T.tax, V.tax], [T.s3, t => V.sofa(t, 'mt3', V.s3)], [T.rain, V.rain], [T.snow, V.snow], [T.xmas, V.xmas], [T.big, V.big], [T.morn, V.morning], [T.inside, V.inside], [T.next, V.next], [T.street, V.street], [T.angry, V.angry], [T.black, black], [T.r1, recap], [T.door, door], [T.line, bloom]]
/* the name, small and faint, in the corner no app covers */
const mark = t => { const a = .30 * (1 - map(t, T.shut, T.black) * (1 - map(t, T.r1 - .02, T.r1))) * (1 - map(t, T.line, T.line + .3)); A(a, () => { c.shadowColor = 'rgba(3,22,30,.9)'; c.shadowBlur = 5; txt('n.abl', 1016, 292, 27, '#FBF6EC', { w: 400, al: 'right' }) }) }
window.seek = async t => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); await SC.findLast(s => t >= s[0])[1](t); c.setTransform(1, 0, 0, 1, 0, 0); words(t); mark(t) }
window.grab = q => cv.toDataURL('image/jpeg', q)
try { await Promise.all(['700 80px Manjari', '400 80px Manjari', '100 80px Manjari', 'italic 400 80px ISerif'].map(f => document.fonts.load(f))); window.READY = true } catch (e) { window.ERROR = String(e.stack || e) }
