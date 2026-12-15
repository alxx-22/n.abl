/* ============================================================
   demo-keys, the logic: what each action does with a lead.

   Plain JavaScript so that Node can test it (scripts/check-demo-keys.mjs)
   and Deno can run it (index.ts). Everything outside this file, the demo
   server, the send gate and the database, comes in as `deps`, so the tests
   can stand in for each one.
   ============================================================ */

export const PRODUCTS = ['crm', 'reception']

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/

/* A refusal carries the HTTP status and a sentence for the person. The CRM
   shows the sentence as it is, so it says what to do, not what failed. */
export class Refusal extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/* The lead's demo as the CRM shows it. Null until a code has been sent. */
export function demoView(row, now = Date.now()) {
  if (!row?.demo_key_id) return null
  const summary = row.demo_summary ?? null
  const revoked = Boolean(summary?.revoked_at)
  const expires = row.demo_expires_at ? Date.parse(row.demo_expires_at) : 0
  return {
    products: String(row.demo_product ?? '').split(',').filter(Boolean),
    prefix: row.demo_key_prefix ?? '',
    sent_at: row.demo_sent_at ?? null,
    expires_at: row.demo_expires_at ?? null,
    first_opened_at: row.demo_first_opened_at ?? null,
    last_used_at: row.demo_last_used_at ?? null,
    summary,
    revoked,
    live: !revoked && expires > now,
  }
}

const count = (xs) => (Array.isArray(xs) ? xs.length : 0)

/* What the CRM keeps from the demo server's report: counts, and the
   business the demo was built for. Not the prospect's records, and not the
   names their team typed in: how many of them used it is the signal. */
export function summaryOf(report, now = new Date()) {
  const a = report?.activity ?? {}
  const crm = report?.crm ?? null
  const rec = report?.reception ?? null
  return {
    revoked_at: report?.key?.revoked_at ?? null,
    browsers: Number(a.browsers ?? 0),
    people: count(a.members),
    crm: crm ? {
      business: crm.name ?? null,
      industry: crm.industry ?? null,
      niche: crm.niche ?? null,
      set_up: Boolean(crm.setup && crm.setup !== 'todo'),
      changes: Number(crm.changes ?? 0),
      people: count(crm.people),
      last_change_at: crm.last_change_at ?? null,
    } : null,
    reception: rec ? {
      workspaces: Number(rec.workspaces ?? 0),
      started: Number(rec.started ?? 0),
      presets: Array.isArray(rec.presets) ? rec.presets.slice(0, 5) : [],
    } : null,
    checked_at: now.toISOString(),
  }
}

const latest = (...xs) => xs
  .map((x) => (x ? Date.parse(x) : NaN))
  .filter(Number.isFinite)
  .reduce((a, b) => Math.max(a, b), 0)

/* The lead's columns after a fresh report from the demo server. */
export function columnsFromReport(report, now = new Date()) {
  const last = latest(report?.key?.last_used_at, report?.activity?.last_opened_at, report?.crm?.last_change_at)
  return {
    demo_expires_at: report?.key?.expires_at ?? null,
    demo_first_opened_at: report?.activity?.first_opened_at ?? null,
    demo_last_used_at: last ? new Date(last).toISOString() : null,
    demo_summary: summaryOf(report, now),
  }
}

function productsOf(raw) {
  const list = Array.isArray(raw) ? raw : [raw]
  return PRODUCTS.filter((p) => list.includes(p))
}

const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })

/**
 * Runs one action for one lead.
 *
 *   input: { action, body, lead, user }  lead is the sales_leads row
 *   deps:  api(path, { method, body })   the demo server's admin API; throws Refusal
 *          gate(leadId, email)           public.marketing_send_allowed
 *          save(leadId, columns)         updates the lead, returns the row
 *          now()                         a Date
 */
export async function runAction({ action, body = {}, lead, user }, deps) {
  const now = deps.now ? deps.now() : new Date()
  const current = demoView(lead, now.getTime())

  if (action === 'status') {
    if (!lead.demo_key_id) return { demo: null }
    try {
      const report = await deps.api(`/keys/${lead.demo_key_id}/summary`)
      const row = await deps.save(lead.id, columnsFromReport(report, now))
      return { demo: demoView(row, now.getTime()) }
    } catch (err) {
      /* The demo server being down is not a reason to hide what we already
         know: show the last report and say it is not fresh. */
      if (!(err instanceof Refusal)) throw err
      return { demo: current, warning: `Could not check the demo just now: ${err.message}` }
    }
  }

  if (action === 'issue') {
    const products = productsOf(body.products)
    if (!products.length) throw new Refusal(400, 'Choose which demo to send.')
    const person = String(body.person_name ?? '').trim().slice(0, 80)
    if (!person) throw new Refusal(400, 'Who is the demo for? Give their name.')
    const email = String(body.email ?? '').trim().toLowerCase()
    if (!EMAIL.test(email)) throw new Refusal(400, 'Give an email address for the demo code.')
    if (current?.live && !body.replace) {
      throw new Refusal(409, `This lead already has a code (${current.prefix}…) that works until ${day(current.expires_at)}. Send a new one to replace it.`)
    }
    /* Asked before a code exists, so a lead the gate refuses never gets one.
       The CRM still records the email before it opens the draft, and that
       insert runs the gate again with the monthly ceiling. */
    if (!(await deps.gate(lead.id, email))) {
      throw new Refusal(403, `The send gate refuses email to ${email} for this lead. Its Compliance tab shows what is missing.`)
    }
    const days = Math.min(30, Math.max(1, Math.round(Number(body.days ?? 14)) || 14))
    const website = String(body.website ?? lead.website ?? '').trim().slice(0, 200)
    const issued = await deps.api('/keys', {
      method: 'POST',
      body: {
        person_name: person,
        company: lead.company,
        email,
        products,
        days,
        website: products.includes('crm') && website ? website : undefined,
        crm_lead_id: lead.id,
        issued_by: `crm: ${String(user?.email ?? 'team').slice(0, 50)}`,
        notes: 'Sent from the CRM',
      },
    })
    // The old code stops working when a new one replaces it, so only one is ever out.
    if (current?.live) await deps.api(`/keys/${lead.demo_key_id}/revoke`, { method: 'POST' }).catch(() => {})
    const row = await deps.save(lead.id, {
      demo_key_id: issued.record.id,
      demo_product: products.join(','),
      demo_key_prefix: issued.record.key_prefix,
      demo_sent_at: now.toISOString(),
      demo_expires_at: issued.record.expires_at,
      demo_first_opened_at: null,
      demo_last_used_at: null,
      demo_summary: null,
    })
    return {
      demo: demoView(row, now.getTime()),
      key: issued.key,
      links: issued.links,
      magic_link: issued.magic_link,
      email: issued.email,
      building: Boolean(issued.crm_building),
    }
  }

  if (action === 'extend' || action === 'revoke') {
    if (!lead.demo_key_id) throw new Refusal(404, 'This lead has no demo code.')
    if (action === 'extend') {
      const days = Math.min(30, Math.max(1, Math.round(Number(body.days ?? 7)) || 7))
      const res = await deps.api(`/keys/${lead.demo_key_id}/extend`, { method: 'POST', body: { days } })
      const row = await deps.save(lead.id, { demo_expires_at: res.key?.expires_at ?? lead.demo_expires_at })
      return { demo: demoView(row, now.getTime()) }
    }
    await deps.api(`/keys/${lead.demo_key_id}/revoke`, { method: 'POST' })
    const row = await deps.save(lead.id, {
      demo_summary: { ...(lead.demo_summary ?? {}), revoked_at: now.toISOString() },
    })
    return { demo: demoView(row, now.getTime()) }
  }

  throw new Refusal(400, 'Unknown action.')
}
