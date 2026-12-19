/* ============================================================
   Summaries in the CRM: one lead, or the day's brief on the pipeline.

   The model is asked by supabase/functions/crm-summarise, which holds
   the key in a secret of its own (CRM_AI_API_KEY) and never sends it
   here. This file asks that function, and keeps each answer on this
   device, so a summary is paid for once rather than on every visit.

   Nothing asks a model by itself: a person presses Summarise. The one
   automatic call is status, which costs nothing (no model is asked).
   ============================================================ */

import { teamClient, friendlyError } from './supabase.js'

export const SECRET = 'CRM_AI_API_KEY'
const CACHE_KEY = 'nabl.crm-summary.v1'
const KEEP = 80

/* ---------- asking the function ---------- */

async function call(body) {
  try {
    const { data, error } = await teamClient().functions.invoke('crm-summarise', { body })
    if (!error) return { ok: true, data }
    let payload = null
    try { payload = await error.context?.json?.() } catch { /* not JSON */ }
    const status = error.context?.status
    if (payload?.off) return { ok: false, off: true, message: payload.error }
    /* Supabase's own 404, with no body of ours: the function was never
       deployed, which a retry will not fix. */
    if (!payload?.error && (status === 404 || /fetch|relay|send a request/i.test(String(error.message)))) {
      return { ok: false, undeployed: true, message: 'The summary function is not deployed yet.' }
    }
    return { ok: false, message: payload?.error || friendlyError(error, 'Summaries did not answer. Try again in a minute.') }
  } catch (err) {
    return { ok: false, message: friendlyError(err, 'Summaries did not answer. Try again in a minute.') }
  }
}

/* Status is asked once per page load and shared, so ten cards on a
   screen are one request. A failed answer is not kept: the next card to
   ask tries again. */
let statusOnce = null
export function summaryStatus() {
  if (!statusOnce) {
    statusOnce = call({ action: 'status' }).then((r) => {
      if (!r.ok) {
        if (!r.undeployed) statusOnce = null
        return r.undeployed ? { state: 'undeployed' } : { state: 'error', message: r.message }
      }
      return r.data.on
        ? { state: 'on', model: r.data.model, provider: r.data.provider }
        : { state: 'off', reason: r.data.reason }
    })
  }
  return statusOnce
}
export const resetSummaryStatus = () => { statusOnce = null }

export async function summariseLead(leadId) {
  const r = await call({ action: 'lead', lead_id: leadId })
  if (r.ok) remember(`lead:${leadId}`, r.data)
  if (r.off || r.undeployed) resetSummaryStatus()
  return r
}

export async function summarisePipeline() {
  const r = await call({ action: 'pipeline' })
  if (r.ok) remember('pipeline', r.data)
  if (r.off || r.undeployed) resetSummaryStatus()
  return r
}

/* ---------- kept on this device ---------- */

function readAll() {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY))
    return all && typeof all === 'object' ? all : {}
  } catch { return {} }
}

function remember(key, data) {
  try {
    const all = readAll()
    all[key] = { data, at: Date.now() }
    /* The oldest go first, so the cache cannot grow without end. */
    const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at)
    for (const k of keys.slice(KEEP)) delete all[k]
    localStorage.setItem(CACHE_KEY, JSON.stringify(all))
  } catch { /* quota or private mode: the summary still shows this once */ }
}

export function recalled(key) {
  const hit = readAll()[key]
  return hit?.data ? hit.data : null
}

/** Whether a lead has changed since its summary was written. */
export function staleFor(summary, lead) {
  if (!summary?.basis) return false
  const was = summary.basis.updated_at ? Date.parse(summary.basis.updated_at) : NaN
  const now = lead?.updatedAt ? Date.parse(lead.updatedAt) : NaN
  if (!Number.isFinite(was) || !Number.isFinite(now)) return false
  return now - was > 1000
}

/** "today at 09:12", "yesterday", "12 Dec". */
export function writtenAt(iso) {
  const t = Date.parse(iso || '')
  if (!Number.isFinite(t)) return ''
  const d = new Date(t)
  const today = new Date()
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === today.toDateString()) return `today at ${time}`
  const y = new Date(today)
  y.setDate(today.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return `yesterday at ${time}`
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export const isToday = (iso) => {
  const t = Date.parse(iso || '')
  return Number.isFinite(t) && new Date(t).toDateString() === new Date().toDateString()
}
