/* "Update available". One window everybody has clicked away, and what happens when you stop clicking it away.
   Nothing here plays: window.seek(t) draws the picture for second t, so any frame can be made on its own. */
import { FPS, LEN, T } from './clock.js'
import * as U from './ui.js'
import { clamp, lerp, seg, io, out, inn, spring, track, vis, typed, css, show } from './kit.js'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], cam = $('#cam'), hud = $('#hud'), caps = $('#caps'), FY = 990, CX = 540
const tf = (x, y, s = 1, r = 0) => `translate(${x.toFixed(3)}px,${y.toFixed(3)}px) scale(${s.toFixed(5)})${r ? ` rotate(${r.toFixed(3)}deg)` : ''}`
const put = (el, x, y, s, o = 1, blur = 0, r = 0) => show(el, o, blur, tf(x, y, s, r))

/* ---------------------------------------------------------------- the set */
const { d: desk, L: OLD } = U.desktop(); desk.style.cssText = `left:-540px;top:${-FY}px;width:1080px;height:1920px`
const crm = U.crm(); crm.style.left = '-600px'; crm.style.top = '-740px'; cam.append(desk, crm)
const ag = document.createElement('div'); ag.id = 'ag'; ag.innerHTML = '<i></i><b>n.abl</b>'; cam.append(ag)
const DL = [
  { a: T.n1, z: T.later1, x: 540, y: 690, t: 'Update available', b: 'A new version of your business is ready to install.' },
  { a: T.n2, z: T.later2, x: 540, y: 690, t: 'Update available', b: 'You said later.<br>It’s later.' },
  { a: T.n3, z: T.later3, x: 520, y: 520, t: 'Update available', b: 'Three more versions have come out since you last clicked that.' },
  { a: T.n4, z: T.later4, x: 566, y: 930, t: 'Update available', b: 'Again.' },
  { a: T.n5, z: T.later5, x: 510, y: 610, t: 'Update available', b: 'Still.' },
  { a: T.n6, z: T.later6, x: 570, y: 990, t: 'Update', b: 'Seriously.' },
  { a: T.n7, z: T.later7, x: 530, y: 740, t: 'Please', b: '' },
].map(o => ({ ...o, el: U.dialog('', o) }))
const RV = [[T.rival1, 'The place down the road', 'Updated last night'], [T.rival2, 'The new one everyone likes', 'Updated this morning'], [T.rival3, 'Your biggest competitor', 'Updated just now'], [T.rival4, 'Literally everyone', 'Updating…']].map(([a, w, x]) => ({ a, el: U.toast(w, x) }))
const last = U.dialog('', { t: 'You’re four versions behind.', b: 'What would you like to do?', no: 'Get left behind', yes: 'Adapt' }), prog = U.dialog('', { t: 'Updating your business', b: 'This might take a second.', prog: true }), done = U.dialog('dark', { t: 'You’re up to date.', b: 'For now.', no: 'OK', yes: '' })
hud.append(...DL.map(d => d.el), ...RV.map(r => r.el), last, prog)
const PK = U.packs(), WT = [T.w1, T.w2, T.w3, T.w4, T.w5, T.w6, T.w7]; hud.append(...PK, done)

/* ---------------------------------------------------------------- the words */
const CAPS = [
  [T.drop + .12, T.dive1 - .1, 'Your business,|_updated._'], [T.dive1 + .25, T.dive2 - .1, 'It fills|*itself in.*'], [T.dive2 + .25, T.press - .1, 'It writes|*back.*'], [T.press, T.dive3 - .1, 'You press|_send._'], [T.dive3 + .2, T.dive4 - .1, 'It moves|*things along.*'], [T.dive4 + .2, T.one - .12, 'Ask it|*anything.*'],
  [T.one, T.more - .1, 'Start with|_one._'], [T.more, T.w1 - .1, 'Then keep|*going.*'],
  ...[['Calls.', 'Answered.'], ['Messages.', 'Handled.'], ['Documents.', 'Read.'], ['Sales calls.', 'Coached.'], ['Questions.', 'Settled.'], ['Websites.', 'Built.'], ['Anything else?', 'Also built.']].map(([a, b], i) => [WT[i], (WT[i + 1] ?? T.all) - .15, `${a}|_${b}_`, .1]),
  [T.all, T.shut - .1, 'All talking|*to each other.*'],
].map(([a, z, s, gap = .045]) => { const el = document.createElement('div'); el.className = 'cap'; let i = 0; el.innerHTML = s.split('|').map(l => { const k = l[0] === '_' ? 'am' : l[0] === '*' ? 'b' : ''; return `<div>${l.replace(/[_*]/g, '').split(' ').map(w => `<span class="${k}" style="${k === 'b' ? 'font-weight:700' : ''}">${w} </span>`).join('')}</div>` }).join(''); caps.append(el); return { a, z, el, gap, w: $$('span', el) } })
const LN = [['AI', 'ai', T.line1], [' keeps', '', T.line1 + .06], [' changing.', '', T.line1 + .12], ['So', '', T.line2], [' can', '', T.line2 + .06], [' you', 'you', T.line2 + .12], ['.', '', T.line2 + .12]]
const line = (y, L) => { const d = document.createElement('div'); d.className = 'ln'; d.style.top = y + 'px'; d.innerHTML = L.map(([w, c]) => `<span class="${c}">${w}</span>`).join(''); $('#end').append(d); return $$('span', d).map((el, i) => ({ el, a: L[i][2] })) }
const ends = [...line(836, LN.slice(0, 3)), ...line(946, LN.slice(3))], pill = document.createElement('div'); pill.className = 'pill'; pill.textContent = 'Comment “update”'; $('#end').append(pill)
const subs = [['and tell us what', 1252], ['you’d install first.', 1318], ['nabl.agency', 1424]].map(([s, y], i) => { const d = document.createElement('div'); d.className = 'sub'; d.style.top = y + 'px'; if (i === 2) d.style.fontSize = '40px'; d.textContent = s; $('#end').append(d); return d })

/* ---------------------------------------------------------------- where things are (measured once, with the camera at rest) */
await Promise.all([document.fonts.load('100 90px Manjari'), document.fonts.load('400 90px Manjari'), document.fonts.load('700 90px Manjari'), document.fonts.load('italic 400 90px "Instrument Serif"'), document.fonts.load('400 20px Inter'), document.fonts.load('400 20px Carlito'), ...$$('img').map(i => i.decode())]); await document.fonts.ready
$('#dr').innerHTML = ''; const R = s => { const r = (typeof s === 'string' ? $(s) : s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, r: r.right, b: r.bottom } }
const P = { msg: R('#msg'), fl: R('.fl'), comp: R('#comp'), send: R('#sendb'), who: R('#who'), m: [1, 2, 3].map(k => { const r = $(`mark[data-m="${k}"]`).getClientRects()[0]; return { x: r.left, y: r.top, w: r.width, h: r.height } }), v: $$('.fl .v').map(R), kb: R('.kb'), kc: ['a', 'b', 'c', 'd'].map(k => R(`.kcol[data-c="${k}"] .kc`)), ask: R('#askp'), rh: R('#rh'), pan: R('#pan'), omni: R('.omni') }
const btn = (d, s) => { const b = $(s, d.el || d), o = R(d.el || d), r = R(b); return [r.cx - o.x - 430, r.cy - o.y] }, NO = DL.map(d => btn(d, '.no')), LNO = btn(last, '.no'), LYES = btn(last, '.yes'), OKB = btn(done, '.no'), SQH = R(done).h, SQD = (d => { const o = R(d), r = R($('.tile i', d)); return [r.cx - o.x - 430, r.cy - o.y, r.w] })(prog), SQE = (d => { const o = R(d), r = R($('.tile i', d)); return [r.cx - o.x - 430, r.cy - o.y, r.w] })(done)

/* ---------------------------------------------------------------- the camera */
const cx = track(0), cy = track(0), lz = track(0), go = (a, x, y, z, w = 9, s = 1) => { cx.to(a, x, w, s); cy.to(a, y, w, s); lz.to(a, Math.log(z), w, s) }
const HOME = [0, -262, .86]
go(T.stuck, 0, 0, 1.12, 2.2); go(T.drop, ...HOME, 11, .86)
go(T.dive1 - .1, P.pan.x + P.pan.w / 2, (P.msg.y + P.fl.b) / 2 - 24, 1.7, 9.5); go(T.dive2 - .1, P.pan.x + P.pan.w / 2, P.rh.y + 268, 1.7, 9)
go(T.dive3 - .05, (P.kc[1].x + P.kc[2].r) / 2, P.kc[1].y + 160, 1.96, 9); go(T.dive4 - .1, P.ask.cx, P.ask.y + 224, 1.45, 9.5)
go(T.one - .1, ...HOME, 9); go(T.more, 0, -190, .7, 7); go(T.all - .06, 0, 821, .28, 12)
const drift = t => 1 + .045 * io(seg(t, 0, T.go)) + .025 * seg(t, T.drop + .6, T.dive1) * (t < T.dive1 + 1 ? 1 - seg(t, T.dive1 - .1, T.dive1 + .5) : 0) + .03 * (seg(t, T.ask, T.one) * (1 - seg(t, T.one - .1, T.one + .4)))
const view = t => { const z = Math.exp(lz(t)) * drift(t); return { x: cx(t), y: cy(t), z } }, toF = (v, x, y) => [CX + (x - v.x) * v.z, FY + (y - v.y) * v.z]

/* ---------------------------------------------------------------- the two hands: yours, and the square that does the work */
const mx = track(800), my = track(1440), M = (a, x, y, w = 13) => { mx.to(a, x, w, 1); my.to(a, y, w, 1) }
const at = (d, o) => [d.x + o[0] + 8, d.y + o[1] + 6]
M(1.15, ...at(DL[0], NO[0]), 10); M(T.n3 - .06, ...at(DL[2], NO[2]), 15); M(T.n4 - .08, ...at(DL[3], NO[3]), 24); M(T.n5 - .08, ...at(DL[4], NO[4]), 24); M(T.n6 - .05, ...at(DL[5], NO[5]), 38); M(T.n7 - .05, ...at(DL[6], NO[6]), 42); M(T.later7 + .15, 840, 1330, 6)
const LAST = { x: 540, y: 700 }; M(T.behind + .2, ...at(LAST, LNO), 13); M(T.doubt + .3, ...at(LAST, LYES), 13); M(T.go + .3, 820, 1330, 6)
const sendAt = t => toF(view(t), P.send.cx + 14, P.send.cy + 6)
const CLICK = [...DL.map(d => d.z), T.go, T.send, T.ok], press = t => CLICK.reduce((s, c) => s + (t > c - .07 && t < c + .16 ? Math.sin(Math.PI * seg(t, c - .07, c + .16)) : 0), 0)
function cursor(t) {
  let x = mx(t), y = my(t), o = 1; if (t > T.stuck + .3 && t < T.drop) { x += 22 * Math.sin((t - T.stuck - .3) * 21) * (1 - seg(t, T.drop - .2, T.drop)); y += 8 * Math.sin((t - T.stuck) * 33) } if (t > T.doubt - .12 && t < T.doubt + .3) x += 7 * Math.sin((t - T.doubt) * 34)
  if (t >= T.drop - .04) { o = 0; const a = T.press - .35; if (t > a && t < T.dive3) { const [sx, sy] = sendAt(Math.max(t, T.press + .1)), q = spring(t - a, 10, 1); x = lerp(1010, sx, q); y = lerp(1560, sy, q); o = clamp((t - a) / .1) * (1 - seg(t, T.send + .45, T.send + .6)) } const b = T.fornow + .5; if (t > b && t < T.logo) { const q = spring(t - b, 9, 1); x = lerp(880, 540 + OKB[0] + 10, q); y = lerp(1420, 740 + OKB[1] + 6, q); o = clamp((t - b) / .1) * (1 - seg(t, T.ok + .15, T.ok + .27)) } }
  return { x, y, o, s: 1 - .15 * press(t) }
}
const gx = track(P.who.x - 60), gy = track(P.who.y - 60), G = (a, x, y, w = 19) => { gx.to(a, x, w, .92); gy.to(a, y, w, .92) }
G(T.dive1 + .1, P.who.x - 8, P.who.y + 20); const F = [T.f1, T.f2, T.f3, T.f4, T.f5]; F.forEach((f, i) => { if (i && i < 4) G(f - .27, P.m[i - 1].x + P.m[i - 1].w, P.m[i - 1].y + 28, 26); G(f - .1, P.v[i].x - 18, P.v[i].y + 16, 27) }); G(T.dive2, P.comp.x + 22, P.comp.y + 34, 10)

/* ---------------------------------------------------------------- each frame */
const DRAFT = 'Hi Priya! Yes, we can fit all 12 of you in on Saturday 13th. Shall I save it for you?', QUES = 'who have we forgotten about?'
const pcard = t => { const s = spring(t - T.move, 9, .84), lift = seg(t, T.move - .2, T.move) * (1 - spring(t - T.move - .3, 16, 1)); return { s, lift, x: P.kc[1].x - P.kb.x + lerp(0, P.kc[2].x - P.kc[1].x, s), y: P.kc[1].y - P.kb.y - 40 * Math.sin(Math.PI * clamp(s)) * .5 } }
const SPOTS = [[206, 640], [874, 640], [206, 880], [874, 880], [206, 1120], [874, 1120], [540, 1120]], PULSE = SPOTS.map((_, i) => ({ el: hud.appendChild(Object.assign(document.createElement('div'), { className: 'pulse' })), go: [0, 1, 2].map(k => T.all + .5 + k * .5 + (i * 3 % 7) * .035) })), HUB = [540, 760]
function cards(t) { // where each of the other windows is: arriving, pushed back by the next, then taking its place in the set
  const g = spring(t - T.all, 11, .86), shut = inn(seg(t, T.shut, T.shut + .34)), SPOT = SPOTS
  return WT.map((a, i) => { const e = spring(t - a, 13, .8), dep = WT.slice(i + 1).reduce((s, b) => s + spring(t - b, 13, 1), 0); let s = 1.08 * lerp(.86, 1, e) * (1 - .075 * dep), x = 540, y = 950 + 330 * (1 - e) - 52 * dep, o = clamp((t - a) / .045) * (1 - seg(dep, 2.6, 3.4)), dim = 1 - .24 * Math.min(3, dep); if (g > 0) { s = lerp(s, .345, g); x = lerp(x, SPOT[i][0], g); y = lerp(y, SPOT[i][1], g); o = lerp(o, 1, clamp(g * 3)); dim = lerp(dim, 1, clamp(g)) } if (shut) { s *= 1 - .93 * shut; x = lerp(x, 540, shut); y = lerp(y, 880, shut); o *= 1 - seg(shut, .9, 1) } return { x, y, s, o, dim } })
}
function square(t) { // the one amber square, while it is between windows
  const v = view(t)
  if (t >= T.drop - .12 && t < T.drop + .5) { const g = out(seg(t, T.drop - .02, T.drop + .2)), [wx, wy] = toF(v, 0, 0), s0 = SQD[2], a = seg(t, T.drop - .12, T.drop - .02); return { x: lerp(540 + SQD[0], wx, g), y: lerp(700 + SQD[1], wy, g), w: lerp(s0 * (1 + .5 * a), 1200 * v.z, g), h: lerp(s0 * (1 + .5 * a), 1480 * v.z, g), r: 16 * g * v.z, o: 1 - seg(t, T.drop + .13, T.drop + .34) } }
  if (t >= T.shut + .16 && t < T.uptodate + .22) { const k = out(seg(t, T.shut + .16, T.shut + .4)), g = io(seg(t, T.uptodate - .08, T.uptodate + .14)), e = spring(t - T.uptodate - .02, 16, .82), z = .88 + .12 * e, s = lerp(lerp(20, 100, k), SQE[2] * z, g); return { x: lerp(540, 540 + SQE[0] * z, g), y: lerp(880, 740 + 40 * (1 - e) + SQH / 2 + (SQE[1] - SQH / 2) * z, g), w: s, h: s, r: 0, o: 1 } }
  const b = T.ok + .05; if (t >= b && t < T.logo + .02) { const g = io(seg(t, b + .06, T.logo)), z = 5.2 * .34 * 100 / 100; return { x: lerp(540 + SQE[0], 540 + 25 * 5.2, g), y: lerp(740 + SQE[1], 690 + 25 * 5.2, g), w: lerp(SQE[2], 34 * 5.2, g), h: lerp(SQE[2], 34 * 5.2, g), r: 0, o: 1 } }
  return null
}
const bez = (x1, y1, x2, y2) => p => { if (p <= 0) return 0; if (p >= 1) return 1; let a = 0, b = 1, u = p; for (let i = 0; i < 24; i++) { u = (a + b) / 2; 3 * u * (1 - u) ** 2 * x1 + 3 * u * u * (1 - u) * x2 + u ** 3 < p ? a = u : b = u } return 3 * u * (1 - u) ** 2 * y1 + 3 * u * u * (1 - u) * y2 + u ** 3 }, OUTB = bez(.16, 1, .3, 1), EASE = bez(.22, 1, .36, 1), LAND = bez(.65, 0, .2, 1)
const olds = [[OLD.tabs, T.go + .35, .5], [OLD.a, T.go + .6, .5], [OLD.b, T.go + .72, .5], [OLD.c, T.go + .84, .5], [OLD.mail, T.go + 1.0, .5], [OLD.sheet, T.go + 1.25, .5]].map(([el, a]) => { const r = R(el); return { el, a, cx: r.cx + 0, cy: r.cy } })
const rows = $$('#rows .old'), side = $$('.side p, .side h6, .ws'), navs = $$('.side p[data-n]'), fv = $$('.fl .v'), fs = $$('.fl .sk'), marks = $$('#msg mark'), kcb = $$('.kcol[data-c="b"] .kc, .kcol[data-c="b"] .kadd'), kcc = $$('.kcol[data-c="c"] .kc, .kcol[data-c="c"] .kadd'), cnt = $$('.kcol h4 em'), waves = $$('.wave i')
const PROG = [[T.go, 3, 'Closing 47 tabs'], [T.go + .35, 22, 'Closing 47 tabs'], [T.go + .6, 41, 'Finding everyone you forgot'], [T.go + 1.0, 68, 'Reading every message'], [T.go + 1.25, 99, 'Learning how you work'], [T.stuck + .5, 99, 'So close']]
window.seek = t => {
  const v = view(t), act1 = t < T.drop, act3 = t >= T.more
  /* the light behind */
  const ice = spring(t - T.drop, 7, 1); css($('#wA'), { opacity: (1 - ice).toFixed(3), transform: `scale(${(1 + .05 * seg(t, 0, T.drop)).toFixed(4)})` }); css($('#wB'), { opacity: ice.toFixed(3), transform: `scale(${(1.22 - .22 * ice + .004 * (t - T.drop)).toFixed(4)}) translateY(${(-6 * Math.max(0, t - T.drop)).toFixed(2)}px)` })
  css(cam, { transform: `translate(${CX}px,${FY}px) scale(${v.z.toFixed(6)}) translate(${(-v.x).toFixed(3)}px,${(-v.y).toFixed(3)}px)` })
  /* the old desktop goes out of focus as the message arrives, then is swallowed by it */
  css(desk, { display: act1 ? 'block' : 'none' })
  if (act1) { const f = spring(t - T.n1, 9, 1), up = seg(t, T.go, T.go + .3); css(desk, { filter: f > .02 ? `blur(${(3.4 * f * (1 - .4 * up)).toFixed(2)}px)` : 'none' }); for (const o of olds) { const g = inn(seg(t, o.a - .24, o.a + .04)); show(o.el, 1 - seg(g, .8, 1), 0, `translate(${((0 - o.cx) * g).toFixed(2)}px,${((-60 - o.cy) * g).toFixed(2)}px) scale(${(1 - .94 * g).toFixed(4)}) rotate(var(--r,0deg))`) } }
  const veil = act1 ? .34 * spring(t - T.n1, 9, 1) + .2 * spring(t - T.behind, 9, 1) : .54 * (1 - ice) * .4 + (act3 ? .4 * spring(t - T.more, 7, 1) - .3 * spring(t - T.all, 9, 1) : 0) + .62 * io(seg(t, T.shut, T.uptodate)); css($('#veil'), { opacity: clamp(veil).toFixed(3) })
  css($('#glow'), { opacity: (act1 ? 0 : ice * (1 - .6 * spring(t - T.more, 7, 1)) * (1 - seg(t, T.shut, T.shut + .3))).toFixed(3), transform: `translate(${(30 * Math.sin(t * .7)).toFixed(2)}px,${(24 * Math.cos(t * .6)).toFixed(2)}px) scale(1.1)` })
  css($('#scrim'), { opacity: (act1 ? 0 : clamp(ice * 1.4) * (1 - seg(t, T.shut, T.shut + .3))).toFixed(3) })
  /* the message that keeps coming back */
  for (const d of DL) { const e = spring(t - d.a, 21, .78), x = seg(t, d.z + .02, d.z + .13); put(d.el, d.x, d.y + 46 * (1 - e), (.9 + .1 * e) * (1 - .06 * x), t < d.a ? 0 : clamp((t - d.a) / .06) * (1 - x)); css($('.no', d.el), { backgroundColor: t > d.z - .05 ? '#C6BFB0' : '#E2DDD2' }) }
  RV.forEach((r, i) => { const e = spring(t - r.a, 17, .84), down = RV.slice(i + 1).reduce((s, q) => s + spring(t - q.a, 17, .9), 0), x = seg(t, T.behind - .1, T.behind + .06); put(r.el, 60 * 0, 300 + 172 * down - 210 * (1 - e) - 60 * x, 1 - .04 * x, t < r.a ? 0 : clamp((t - r.a) / .07) * (1 - x), 8 * x) })
  { const e = spring(t - T.behind, 17, .8); put(last, 540, 700 + 50 * (1 - e), .9 + .1 * e, t < T.behind || t >= T.go + .05 ? 0 : clamp((t - T.behind) / .06)); const hov = t > T.behind + .5 && t < T.doubt + .42; css($('.no', last), { backgroundColor: hov ? '#D0C9BB' : '#E2DDD2' }); css($('.yes', last), { backgroundColor: t > T.go - .06 ? '#CF9240' : t > T.doubt + .5 ? '#F2C57E' : '#E9AC57' }) }
  { const on = t >= T.go + .05 && t < T.drop, sh = seg(t, T.drop - .12, T.drop), th = t > T.stuck ? Math.sin(t * 70) * 2.2 * seg(t, T.stuck + .3, T.drop) : 0; put(prog, 540 + th, 700, 1 - .1 * inn(sh), on ? 1 - seg(sh, .6, 1) : 0); let p = 0, s = ''; for (const [a, n, x] of PROG) if (t >= a) { p += (n - p) * spring(t - a, 16, 1); s = x } css($('.prog__t i'), { transform: `scaleX(${(p / 100).toFixed(4)})` }); $('.prog__s span').textContent = s; $('.prog__s b').textContent = Math.floor(p + .2) + '%'; css($('.tile i', prog), { transform: `scale(${(1 + .1 * Math.max(0, Math.sin((t - T.go) * Math.PI * 4)) * (t < T.stuck + .1 ? 1 : 0)).toFixed(3)})` }) }
  /* our app */
  const app = t >= T.drop + .1 && t < T.shut + .4, shut = inn(seg(t, T.shut, T.shut + .34)); show(crm, app ? 1 - seg(shut, .9, 1) : 0, 0, shut ? `translate(0,${(120 / .28 * shut).toFixed(1)}px) scale(${(1 - .93 * shut).toFixed(4)})` : ''); css(crm, { display: app ? 'flex' : 'none' })
  if (app) {
    side.forEach((el, i) => { const e = spring(t - T.drop - .16 - i * .022, 16, 1); show(el, e, 0, `translateX(${(-22 * (1 - e)).toFixed(2)}px)`) })
    const V = t < T.dive3 ? 0 : 1, nav = V ? 2 : 1; navs.forEach(el => el.classList.toggle('on', +el.dataset.n === nav))
    const sw = spring(t - T.dive3, 12, 1); show($('#vA'), V ? (1 - seg(t, T.dive3, T.dive3 + .16)) : 1, V ? 10 * seg(t, T.dive3, T.dive3 + .16) : 0, V ? `translateX(${(-130 * sw).toFixed(2)}px)` : ''); show($('#vC'), V ? clamp((t - T.dive3) / .1) : 0, V ? 9 * (1 - clamp(sw * 1.3)) : 0, `translateX(${(170 * (1 - sw)).toFixed(2)}px)`)
    const drop = spring(t - T.drop - .95, 13, .86); rows.forEach((el, i) => { const e = spring(t - T.drop - .2 - i * .04, 14, 1); show(el, e, 0, `translateY(${(34 * (1 - e) + 70 * drop).toFixed(2)}px)`) }); show($('#newrow'), clamp(drop * 1.6), 0, `translateY(${(-26 * (1 - drop)).toFixed(2)}px)`)
    const pe = spring(t - T.dive1 + .22, 11, 1); show($('#pan'), pe > .003 ? 1 : 0, 0, `translateX(${(600 * (1 - pe)).toFixed(2)}px)`)
    F.forEach((f, i) => { const e = spring(t - f, 24, .8); show(fv[i], clamp((t - f) / .06), 5 * (1 - clamp(e)), `translateX(${(-16 * (1 - e)).toFixed(2)}px)`); show(fs[i], t < f ? .6 + .4 * Math.sin(t * 7 - i) : 0) }); marks.forEach((m, i) => m.style.setProperty('--m', out(seg(t, F[i + 1] - .3, F[i + 1] - .08)).toFixed(3)))
    show($('#auto'), seg(t, T.f1 - .3, T.f1 - .15) * (1 - seg(t, T.f5 + .4, T.f5 + .55))); show($('#auto2'), seg(t, T.draft - .2, T.draft) * (1 - seg(t, T.press - .15, T.press)))
    const n = Math.min(DRAFT.length, Math.max(0, Math.floor((t - T.draft) / (T.press - T.draft - .15) * DRAFT.length))); $('#dr').innerHTML = DRAFT.slice(0, n) + (t > T.dive2 && t < T.press ? '<u></u>' : ''); css($('#sendb'), { transform: `scale(${(1 - .07 * (t > T.send - .1 ? press(t) : 0)).toFixed(3)})`, backgroundColor: t > T.press + .2 ? '#F2C57E' : '#E9AC57' })
    const se = spring(t - T.send - .03, 15, .84), re = spring(t - T.reply, 17, .8); show($('#comp'), 1 - seg(t, T.send, T.send + .1), 0, `scale(${(1 - .04 * seg(t, T.send, T.send + .1)).toFixed(3)})`); css($('#sent'), { top: P.comp.y + 740 - 56 + 'px' }); show($('#sent'), t < T.send + .03 ? 0 : clamp((t - T.send - .03) / .07), 0, `translateY(${(90 * (1 - se)).toFixed(2)}px)`); { const k = spring(t - T.reply - .3, 13, .9); css($('#day'), { top: P.comp.y + 740 - 56 + 318 + 'px' }); $('#slot').style.setProperty('--k', k.toFixed(3)); css($('#slot p'), { borderStyle: k > .3 ? 'solid' : 'dashed', transform: `scale(${(1 + .05 * Math.sin(Math.PI * clamp(k))).toFixed(4)})` }); $('#slot em').textContent = k > .3 ? 'Booked' : t > T.draft + .5 ? 'On hold' : 'Free'; $('#dcount').textContent = k > .3 ? '3 booked' : '2 booked' }
    css($('#back'), { top: P.comp.y + 740 - 56 + 210 + 'px', transformOrigin: '0 100%' }); show($('#back'), t < T.reply ? 0 : clamp((t - T.reply) / .06), 0, `translateY(${(30 * (1 - re)).toFixed(2)}px) scale(${(.8 + .2 * re).toFixed(4)})`)
    if (V) { const c = pcard(t), st = spring(t - T.step, 15, .84), gap = 138, hgt = 128 + 47 * st; css($('#pc'), { left: c.x + 'px', top: c.y + 'px', height: hgt + 'px', transform: `scale(${(1 + .06 * c.lift).toFixed(4)}) rotate(${(2.6 * c.lift).toFixed(3)}deg)`, boxShadow: `0 ${(30 * c.lift).toFixed(1)}px ${(50 * c.lift).toFixed(1)}px rgba(0,0,0,.6)` }); kcb.forEach(el => css(el, { transform: `translateY(${(gap * (1 - c.s)).toFixed(2)}px)` })); kcc.forEach(el => css(el, { transform: `translateY(${(gap * c.s + 47 * st).toFixed(2)}px)` })); show($('#knext'), st); cnt[1].textContent = t < T.move + .15 ? 4 : 3; cnt[2].textContent = t < T.move + .15 ? 3 : 4 }
    const ae = spring(t - T.dive4 - .04, 17, .86) * (1 - inn(seg(t, T.one - .14, T.one))); show($('#shade'), clamp(ae)); show($('#askp'), clamp(ae * 1.5), 0, `translateY(${(40 * (1 - ae)).toFixed(2)}px) scale(${(.95 + .05 * ae).toFixed(4)})`)
    if (t > T.dive4 - .1 && t < T.one + .1) { const q = typed(QUES, t, T.ask, 46); $('#q').innerHTML = q + '<u></u>'; const op = spring(t - T.answer, 12, 1), items = [...$('#ans').children]; css($('#ans'), { height: (446 * op).toFixed(1) + 'px', paddingTop: 24 * clamp(op * 2) + 'px', paddingBottom: 0, overflow: 'hidden' }); items.forEach((el, i) => { const e = spring(t - T.answer - .06 - [0, .16, .5, .75, 1.0][i], 16, .9); show(el, clamp(e * 1.3), 0, `translateY(${(24 * (1 - e)).toFixed(2)}px)`) }) }
  }
  { const on = t > T.dive1 + .05 && t < T.dive2 + .45 || t > T.dive3 + .25 && t < T.dive4 - .05; let x = gx(t), y = gy(t), o = seg(t, T.dive1 + .05, T.dive1 + .2); if (t > T.dive2 + .3) o = 1 - seg(t, T.dive2 + .3, T.dive2 + .45); if (t > T.dive3) { const c = pcard(t), w = Math.exp(-14 * Math.max(0, t - T.dive3 - .25)); x = P.kb.x + c.x + 178 + 130 * w; y = P.kb.y + c.y + 110 + 170 * w; o = seg(t, T.dive3 + .25, T.dive3 + .4) * (1 - seg(t, T.dive4 - .2, T.dive4 - .06)) } show(ag, on ? o : 0, 0, `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${(1.1 / Math.max(1, v.z) * 1.35).toFixed(4)})`) }
  /* everything else */
  const C = t >= T.w1 - .1 && t < T.uptodate ? cards(t) : null; PK.forEach((el, i) => { if (!C || C[i].o < .004) return css(el, { display: 'none' }); const c = C[i]; css(el, { display: 'flex', zIndex: i + 1, opacity: c.o.toFixed(3), visibility: 'visible', left: '-430px', top: '-320px', filter: c.dim < .985 ? `brightness(${c.dim.toFixed(3)})` : 'none', transform: tf(c.x, c.y, c.s) }) })
  if (C) { waves.forEach((w, i) => css(w, { transform: `scaleY(${(.12 + .88 * Math.abs(Math.sin(i * .9 + t * 9) * Math.sin(i * .37 - t * 5.2)) * (.35 + .65 * Math.sin(Math.PI * i / 55))).toFixed(3)})` })); $('.tm').textContent = '00:' + String(14 + Math.floor(t - T.w1)).padStart(2, '0'); $('#idea').textContent = typed('what if it could just…', t, T.w7 + .1, 34) }
  /* a word passed from the middle to every window, and each one lights up as it lands */
  PULSE.forEach((p, i) => { const g = p.go.findLast(a => t >= a), k = g === undefined ? 0 : io(seg(t, g, g + .3)), hit = g === undefined ? 0 : seg(t, g + .26, g + .32) * (1 - seg(t, g + .34, g + .7)), gone = 1 - seg(t, T.shut - .05, T.shut + .05); show(p.el, k > 0 && k < 1 ? gone : 0, 0, `translate(${(lerp(HUB[0], SPOTS[i][0], k) - 9).toFixed(2)}px,${(lerp(HUB[1], SPOTS[i][1], k) - 9).toFixed(2)}px)`); css(PK[i], { outline: hit * gone > .01 ? `6px solid rgba(233,172,87,${(hit * gone).toFixed(3)})` : 'none' }) })
  { const a = T.uptodate, b = T.ok + .05, e = spring(t - a - .02, 16, .82); done.style.zIndex = 30; put(done, 540, 740 + 40 * (1 - e), (.88 + .12 * e) * (1 - .08 * inn(seg(t, b, b + .12))), t < a + .02 ? 0 : clamp((t - a - .02) / .07) * (1 - seg(t, b, b + .12))); const p = $('p', done), q = spring(t - T.fornow, 16, .84); show(p, t < T.fornow ? 0 : clamp((t - T.fornow) / .06), 0, `translateY(${(18 * (1 - q)).toFixed(2)}px)`); css($('.no', done), { transform: `scale(${(1 - .06 * (t > T.fornow + .6 ? press(t) : 0)).toFixed(3)})` }) }
  /* words */
  for (const c of CAPS) { const on = t >= c.a && t < c.z + .14; css(c.el, { display: on ? 'block' : 'none' }); if (on) c.w.forEach((w, i) => { const q = vis(t, c.a + i * c.gap, c.z, 20); show(w, q.o, q.blur, `translateY(${(58 * q.y).toFixed(2)}px)`) }) }
  /* the square, between windows */
  const sq = square(t), S = $('#sq'); css($('.tile i', done), { opacity: sq ? '0' : '1' }); if (!sq) css(S, { display: 'none' }); else css(S, { display: 'block', width: sq.w.toFixed(2) + 'px', height: sq.h.toFixed(2) + 'px', borderRadius: sq.r.toFixed(1) + 'px', opacity: sq.o.toFixed(3), transform: `translate(${(sq.x - sq.w / 2).toFixed(2)}px,${(sq.y - sq.h / 2).toFixed(2)}px)` })
  const m = cursor(t); show($('#cur'), m.o, 0, tf(m.x - 13, m.y - 6.5, m.s * 1.25)); css($('#mark'), { opacity: (.3 * (1 - seg(t, T.logo - .4, T.logo))).toFixed(3) })
  /* home: the logo opens the way the website does */
  const E = $('#end'); css(E, { display: t >= T.logo ? 'block' : 'none' })
  if (t >= T.logo) { const s = (t - T.logo) / 1.2 + .1, sg = (a, d, f) => f(clamp((s - a) / d)), op = sg(.12, .5, OUTB), fold = sg(.62, .3, EASE), land = sg(.92, .62, LAND), sz = lerp(5.2, 3.7, land), y = lerp(690, 545, land), lit = io(seg(s, .8, 2)); css($('#wH'), { opacity: lit.toFixed(3), transform: `scale(${(1.16 - .16 * out(seg(s, .8, 3)) + .006 * (t - T.logo)).toFixed(4)})` }); css($('#leaf'), { transform: `translate(${(540 - 50 * sz).toFixed(2)}px,${(y - 50 * sz).toFixed(2)}px) scale(${sz.toFixed(4)})` }); $$('#leaf .l').forEach((l, i) => { const turn = [88, -88, 0][i], q = lerp(.82 * op, 1, fold); l.setAttribute('transform', `translate(75 75) rotate(${(turn * op * (1 - fold)).toFixed(3)}) scale(${Math.max(.0001, q).toFixed(5)}) translate(-75 -75)`); l.setAttribute('opacity', lerp([.7, .7, 1][i], 1, fold).toFixed(3)) }); $('#ov').setAttribute('opacity', clamp((s - .74) / .2).toFixed(3))
    for (const w of ends) { const q = vis(t, w.a, 1e9, 13); show(w.el, q.o, q.blur * 1.3, `translateY(${(40 * q.y).toFixed(2)}px)`) } const b = spring(t - T.cta, 17, .72); show(pill, t < T.cta ? 0 : clamp((t - T.cta) / .07), 0, `scale(${(.82 + .18 * b).toFixed(4)})`); subs.forEach((el, i) => { const q = vis(t, T.first + [0, .1, .5][i], 1e9, 13); show(el, q.o * (i === 2 ? .8 : 1), q.blur, `translateY(${(30 * q.y).toFixed(2)}px)`) }) }
}
/* how far anything big moves in half a frame: the renderer adds that much motion blur */
const probe = t => { const v = view(t), L = []; if (t >= T.drop + .1 && t < T.shut + .4) for (const [x, y] of [[-600, -740], [600, -740], [0, 740]]) L.push(toF(v, x, y).map((n, i) => clamp(n, -200, [1280, 2120][i]))); if (t > T.w1 - .1 && t < T.uptodate) for (const c of cards(t)) L.push(c.o > .05 ? [c.x + 430 * c.s, c.y + 320 * c.s] : [0, 0]); const s = square(t); L.push(s ? [s.x + s.w / 2, s.y + s.h / 2] : [0, 0]); const m = cursor(t); L.push(m.o > .2 ? [m.x * .6, m.y * .6] : [0, 0]); return L }
window.shutter = t => { const a = probe(t), b = probe(t + 1 / 240), m = a.length === b.length ? Math.max(...a.map((p, i) => { const d = Math.hypot(p[0] - b[i][0], p[1] - b[i][1]); return d > 260 ? 0 : d })) * 2 : 0; return m < 4 ? 1 : m < 14 ? 3 : m < 40 ? 5 : 8 }
window.LENGTH = LEN; window.FPS = FPS; window.CLICK = CLICK; window.seek(0); window.READY = true
