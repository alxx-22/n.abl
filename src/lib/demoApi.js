import { teamClient } from './supabase.js'

/* ============================================================
   THE DEMO SERVER'S TEAM API, from the internal portal.

   The demos (the AI receptionist and the CRM) run on the demo server
   (demo-products/voice-agent). Its team side, /demo/api/admin, used to sit
   behind a console password on the server's own address. Now the server
   checks the signed-in person's site session instead (its server/team.ts):
   the same login as everything else in here, and no other password.

   It is reached through the site's own address. The Worker forwards
   nabl.agency/demo/* to the demo server, so this is same-origin: no CORS,
   and the board's cookie lands on this site.
   ============================================================ */

export const DEMO_BASE = (import.meta.env.VITE_DEMO_BASE || '/demo').replace(/\/+$/, '')

export class DemoError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const SAID = {
  401: 'The demo server did not accept your sign-in. Sign out and in again.',
  403: 'The demo server says this account is not on the n.abl team.',
  502: 'The demo server is not answering. Try again in a minute.',
  503: 'The demo server is not switched on yet.',
}

async function session() {
  const { data } = await teamClient().auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw new DemoError(401, 'Your session has ended. Sign in again.')
  return token
}

/** A call to /demo/api/admin; the server's own sentence comes back on a refusal. */
export async function demoAdmin(path, { method = 'GET', body } = {}) {
  const token = await session()
  let res
  try {
    res = await fetch(`${DEMO_BASE}/api/admin${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    })
  } catch {
    throw new DemoError(0, SAID[502])
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new DemoError(res.status, data?.error || SAID[res.status] || `The demo server answered ${res.status}.`)
  return data ?? {}
}

/** Whether the demo server is up, and which version it runs. Needs no sign-in. */
export async function demoHealth() {
  try {
    const res = await fetch(`${DEMO_BASE}/healthz`, { cache: 'no-store' })
    const data = await res.json().catch(() => null)
    return res.ok && data ? data : { ok: false }
  } catch {
    return { ok: false }
  }
}

/* The server sends relative links unless it knows its public address; the
   prospect reaches the demo through this site, so they are made whole here. */
export const wholeLink = (link) => (link ? new URL(link, window.location.origin).href : '')

/** The invitation email with every link made whole: a draft for your own mail app, never sent from here. */
export function inviteDraft(issued) {
  let body = issued.email?.body || ''
  for (const link of Object.values(issued.links || {})) if (link && !/^https?:/.test(link)) body = body.split(link).join(wholeLink(link))
  const to = issued.record?.email || ''
  return {
    to,
    subject: issued.email?.subject || '',
    body,
    href: `mailto:${to ? encodeURIComponent(to) : ''}?subject=${encodeURIComponent(issued.email?.subject || '')}&body=${encodeURIComponent(body)}`,
  }
}

/**
 * Opens one of our own demo businesses on its board, in a new tab. A tab
 * opened after an await is blocked as a pop-up, so it opens blank at once,
 * then `before` runs (publishing a new business, say), then the site
 * session is swapped for the board's cookie (twelve hours; a WebSocket
 * cannot carry a header), then the tab goes to the board.
 */
export async function openBoard(slug, before) {
  const tab = window.open('about:blank', '_blank')
  try {
    if (before) await before()
    await demoAdmin('/session', { method: 'POST' })
    const url = `${DEMO_BASE}/admin/board/${encodeURIComponent(slug)}`
    if (tab) { tab.opener = null; tab.location.href = url } else window.location.href = url
  } catch (err) {
    tab?.close()
    throw err
  }
}
