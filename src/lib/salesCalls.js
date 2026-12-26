import { blankRoi, workOut } from './roi.js'

/* ============================================================
   SALES CALLS — one prepared call per prospect.

   A call is what the deck (/crm/deck/<id>) and the calculator
   (/crm/calculator/<id>) are made from, and what the Sales calls view of
   the CRM edits. It holds who it is for, what they told us, which services
   to show, and the figures from the calculator.

   Kept on this device, in this browser, like the CRM's own offline copy of
   the leads. It is not in the database, so a call prepared on one computer
   is not on another. The pages show only the call they were opened for:
   a screen being shared never has another lead on it.

   Two open tabs stay in step (the storage event), so a service ticked in
   the CRM appears in the deck already on screen.
   ============================================================ */
const KEY = 'nabl.sales-calls.v1'

/* The parts of the deck that can be turned off, in deck order. */
export const PARTS = [
  { id: 'heard', label: 'What you told us', help: 'Shown once there is something in it' },
  { id: 'more', label: 'What else we do', help: 'The services not picked, by name only' },
  { id: 'onboarding', label: 'Onboarding, step by step' },
  { id: 'worth', label: 'What it could be worth', help: 'Shown once the calculator has their figures' },
  { id: 'care', label: 'Looked after every month' },
  { id: 'proof', label: 'Who builds it' },
  { id: 'next', label: 'What happens next' },
]

/* A starting set of services for the usual kinds of business. */
export const PRESETS = [
  { id: 'sales', label: 'Sales process', services: ['copilot', 'crm', 'office'] },
  { id: 'phones', label: 'Phones and bookings', services: ['voice', 'chat', 'crm'] },
  { id: 'admin', label: 'Admin and finance', services: ['documents', 'office', 'knowledge'] },
  { id: 'marketing', label: 'Marketing and leads', services: ['x-leads', 'x-ads', 'chat', 'crm'] },
]

/** The preset that suits a lead's industry, for a first pick a person can change. */
export function presetFor(industry = '') {
  const t = String(industry).toLowerCase()
  if (/restaurant|hotel|pub|caf|bar\b|hospitality|takeaway|salon|barber|spa|clinic|dent|vet|trade|plumb|electric|garage/.test(t)) return 'phones'
  if (/account|legal|solicit|law|insur|logist|manufactur|wholesale|construct|property|finance/.test(t)) return 'admin'
  return 'sales'
}

/* What we need from them, taken from the onboarding checklist
   (business/14-delivery/onboarding-checklist.md). */
export const DEFAULT_NEEDS = [
  'One person who can say yes to a decision',
  'The names of the people who will use it',
  'A login for us on the tools it touches, with the least access that works',
  'A few real examples, including the awkward ones',
]
export const DEFAULT_NEXT = [
  'We send the scope and a fixed price in writing',
  'You read it, and change anything that isn’t right',
  'We book the kickoff',
]

const uid = () => (crypto.randomUUID ? crypto.randomUUID().slice(0, 13) : Math.random().toString(36).slice(2, 14))

export function newCall(o = {}) {
  const now = new Date().toISOString()
  return {
    id: uid(), createdAt: now, updatedAt: now,
    company: '', contact: '', leadId: '',
    goal: '', heard: [],
    services: PRESETS[0].services,
    custom: [],
    parts: Object.fromEntries(PARTS.map((p) => [p.id, true])),
    timing: {},
    needs: DEFAULT_NEEDS,
    tier: '', showPrice: false,
    next: DEFAULT_NEXT,
    roi: blankRoi(),
    ...o,
  }
}

export const newCustom = () => ({ id: `c-${Math.random().toString(36).slice(2, 8)}`, title: '', body: '', points: [] })

/* A call saved by an older version is missing whatever was added since. */
const whole = (c) => {
  const base = newCall()
  return {
    ...base, ...c,
    parts: { ...base.parts, ...c.parts },
    roi: { ...base.roi, ...c.roi, on: { ...base.roi.on, ...c.roi?.on }, customer: { ...base.roi.customer, ...c.roi?.customer }, sales: { ...base.roi.sales, ...c.roi?.sales }, ads: { ...base.roi.ads, ...c.roi?.ads }, cost: { ...base.roi.cost, ...c.roi?.cost } },
  }
}

export function loadCalls() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(all) ? all.filter((c) => c && c.id).map(whole) : []
  } catch { return [] }
}
export const loadCall = (id) => loadCalls().find((c) => c.id === id) || null

/* Read, change and write in one go, so a second tab's edit to another call
   is never overwritten by this one's older copy. Returns false when the
   browser would not keep it (full, or private browsing). */
function write(change) {
  try {
    localStorage.setItem(KEY, JSON.stringify(change(loadCalls())))
    return true
  } catch { return false }
}
export const saveCall = (call) => write((all) => {
  const next = { ...call, updatedAt: new Date().toISOString() }
  return all.some((c) => c.id === call.id) ? all.map((c) => (c.id === call.id ? next : c)) : [next, ...all]
})
export const removeCall = (id) => write((all) => all.filter((c) => c.id !== id))

/** Calls `fn` when another tab changes the calls. */
export function onCallsChanged(fn) {
  const h = (e) => { if (e.key === KEY || e.key === null) fn() }
  window.addEventListener('storage', h)
  return () => window.removeEventListener('storage', h)
}

/** The picked services in order, custom ones included, dropping any that no longer exist. */
export const picked = (call, services) => call.services
  .map((id) => services.find((s) => s.id === id) || call.custom.find((c) => c.id === id && c.title.trim()))
  .filter(Boolean)

/** The calculator's answer, or null when there is nothing of theirs to show. */
export function worthOf(call) {
  if (call.roi.example) return null
  const w = workOut(call.roi)
  return w.any ? w : null
}
