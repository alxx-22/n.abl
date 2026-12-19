/* Time in the CRM, said the way a person would say it. */

const DAY = 86_400_000

/** "today", "yesterday", "3 days ago", "5 weeks ago", "4 months ago". */
export function ago(iso, now = Date.now()) {
  const t = Date.parse(iso || '')
  if (!Number.isFinite(t)) return ''
  const days = Math.floor((now - t) / DAY)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  if (days < 60) return `${Math.round(days / 7)} weeks ago`
  if (days < 730) return `${Math.round(days / 30)} months ago`
  return `${Math.round(days / 365)} years ago`
}

/** When a lead was last touched: its newest activity, or its last save. */
export function lastTouched(lead) {
  const times = [lead?.updatedAt, ...(lead?.activities || []).slice(0, 3).map((a) => a.at)]
    .map((v) => Date.parse(v || ''))
    .filter(Number.isFinite)
  return times.length ? new Date(Math.max(...times)).toISOString() : ''
}

export const daysSince = (iso, now = Date.now()) => {
  const t = Date.parse(iso || '')
  return Number.isFinite(t) ? Math.floor((now - t) / DAY) : Infinity
}

/** "Good morning" until noon, "Good afternoon" until six, then evening. */
export function greeting(date = new Date()) {
  const h = date.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}
