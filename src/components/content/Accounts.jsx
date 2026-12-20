import { useEffect, useState } from 'react'
import { teamClient } from '../../lib/supabase.js'
import { Loading } from '../ui/index.jsx'
import { PLATFORMS, PLATFORM_IDS } from '../../../supabase/functions/content-engine/platforms.mjs'
import { ROUTES, routesFor, ACCOUNT_HELP } from '../../../supabase/functions/content-engine/publish.mjs'

/* ============================================================
   ACCOUNTS: where pieces are posted, and how.

   Each platform is posted to directly (with a token from that network),
   through Buffer (one key for the channels connected there), or by hand.
   A token goes straight into Vault through content_account_set_token:
   it is never shown again, and nothing on this page can read it back.
   No password is ever asked for: Bluesky takes an app password, which
   can be revoked on its own.
   ============================================================ */

const STATUS = { not_connected: 'Not connected', connected: 'Connected', expired: 'Token expired', failing: 'Failing' }
const dateShort = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

function AccountRow({ platform, account, brandId, busy, run, bufferKey }) {
  const [form, setForm] = useState(null)
  const [token, setToken] = useState('')
  const [expires, setExpires] = useState('')
  const label = PLATFORMS[platform].label
  const help = ACCOUNT_HELP[platform]
  const edit = form ?? { label: account?.label ?? label, handle: account?.handle ?? '', route: account?.route ?? 'by_hand', external_id: account?.external_id ?? '' }
  const set = (k) => (e) => setForm({ ...edit, [k]: e.target.value })
  /* An id means something different on each route (a Threads user id is
     not a Buffer channel), so a new route starts with an empty one, and
     going back to the saved route brings the saved id back. */
  const setRoute = (e) => {
    const route = e.target.value
    setForm({ ...edit, route, external_id: route === (account?.route ?? 'by_hand') ? (account?.external_id ?? '') : '' })
  }
  const routes = routesFor(platform)
  // LinkedIn can find the member from the token; every other account needs its id.
  const needsId = edit.route === 'buffer' || (edit.route === 'direct' && platform !== 'linkedin')
  const save = async () => {
    const sb = teamClient()
    const row = { label: edit.label.trim() || label, handle: edit.handle.trim() || null, route: edit.route, external_id: edit.external_id.trim() || null }
    const ok = await run('Saving', () => (account
      ? sb.from('content_account').update(row).eq('id', account.id)
      : sb.from('content_account').insert({ ...row, brand_id: brandId, platform })), `${label} saved.`)
    if (ok) setForm(null)
  }
  const expiresAt = expires ? new Date(`${expires}T12:00:00`).toISOString() : null

  return (
    <div className={`ct-account ct-account--${account?.status ?? 'none'}`}>
      <div className="ct-post__head">
        <b>{label}</b>
        <span className={`ol-tag ct-atag--${account?.status ?? 'none'}`}>{account ? `${ROUTES[account.route]} · ${account.route === 'by_hand' ? 'you post it' : STATUS[account.status]}` : 'Posted by hand'}</span>
      </div>
      {account?.last_error && account.status !== 'connected' && <p className="lg-note lg-note--caution">{account.last_error}</p>}
      {account?.route === 'direct' && account.token_set_at && (
        <p className="ct-dim">Token handed over {dateShort(account.token_set_at)}{account.token_expires_at ? `, expires ${dateShort(account.token_expires_at)}` : ''}{account.last_ok_at ? `. Last posted ${dateShort(account.last_ok_at)}` : ''}.</p>
      )}
      {edit.route === 'buffer' && !bufferKey && <p className="ct-dim">Buffer needs its key as the function secret BUFFER_API_KEY first.</p>}

      <div className="lg-form ct-form">
        <div className="ct-grid3">
          <label><span>How it is posted</span>
            <select className="input" value={edit.route} onChange={setRoute}>
              {routes.map((r) => <option key={r} value={r}>{ROUTES[r]}</option>)}
            </select></label>
          <label><span>Name it</span><input className="input" maxLength={80} value={edit.label} onChange={set('label')} /></label>
          <label><span>Handle (optional)</span><input className="input" maxLength={120} value={edit.handle} onChange={set('handle')} placeholder="@nabl" /></label>
        </div>
        {edit.route !== 'by_hand' && (
          <label><span>{edit.route === 'buffer' ? 'Buffer channel id' : help.idLabel}</span>
            <input className="input" maxLength={200} value={edit.external_id} onChange={set('external_id')} placeholder={edit.route === 'buffer' ? 'from the channel’s page in Buffer' : help.idPlaceholder} />
          </label>
        )}
        <p className="ct-dim">{edit.route === 'buffer' ? 'Connect the channel in Buffer first, then paste its id here. Buffer’s free plan covers three channels.' : edit.route === 'direct' ? help.direct : routes.length === 1 ? help.direct : 'You post it yourself and record the link on the piece.'}</p>
        {(form || !account) && (
          <div className="ct-row"><button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || (needsId && !edit.external_id.trim())} onClick={save}>{account ? 'Save' : 'Add it'}</button>
            {form && <button type="button" className="btn btn--ghost btn--sm" onClick={() => setForm(null)}>Cancel</button>}</div>
        )}
      </div>

      {account?.route === 'direct' && !form && (
        <form className="ct-token" onSubmit={async (e) => {
          e.preventDefault()
          const ok = await run('Saving the token', () => teamClient().rpc('content_account_set_token', { p_account: account.id, p_token: token.trim(), p_expires_at: expiresAt }), `${label} is connected. The token is kept in the vault and is not shown again.`)
          setToken('')
          if (ok) setExpires('')
        }}>
          <div className="ct-row">
            <label className="ct-field ct-grow"><span>{help.tokenLabel}</span>
              <input className="input" type="password" autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} placeholder={account.token_set_at ? 'hand over a new one to replace it' : ''} /></label>
            {help.expires && <label className="ct-field"><span>Expires (optional)</span><input className="input" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /></label>}
          </div>
          <div className="ct-row">
            <button type="submit" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || token.trim().length < 8 || /\s/.test(token.trim())}>Save the token</button>
            {account.token_set_at && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)}
              onClick={() => run('Forgetting', () => teamClient().rpc('content_account_forget_token', { p_account: account.id }), `The token for ${label} is forgotten.`)}>Forget the token</button>}
          </div>
          <p className="ct-dim">{help.token}</p>
        </form>
      )}
    </div>
  )
}

export default function Accounts({ data, tick, busy, run }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    const sb = teamClient()
    Promise.all([
      sb.from('content_account').select('id, platform, label, handle, route, external_id, status, token_set_at, token_expires_at, last_error, last_ok_at, active').eq('active', true),
      sb.functions.invoke('content-engine', { body: { action: 'status' } }).catch(() => ({ data: null })),
    ]).then(([accounts, status]) => {
      if (!alive) return
      if (accounts.error) { setError(String(accounts.error.message)); return }
      setD({ accounts: accounts.data || [], bufferKey: Boolean(status?.data?.posting?.buffer_key) })
      setError('')
    })
    return () => { alive = false }
  }, [tick])

  if (error) return <p className="lg-note lg-note--caution">{/does not exist|could not find/i.test(error) ? 'Accounts need the content distribution migration, which has not been applied to this project yet.' : error}</p>
  if (!d) return <Loading label="Reading the accounts" />
  const connected = d.accounts.filter((a) => a.route !== 'by_hand' && a.status === 'connected').length
  return (
    <div className="ct-accounts">
      <section className="ol-panel" aria-label="Accounts">
        <div className="ol-panel__head"><h3>Where pieces are posted</h3><span className="ol-reach">{connected} of {PLATFORM_IDS.length} post by themselves</span></div>
        <p className="ct-dim">A piece posts by itself only after you approve and schedule it, and only on platforms connected here. Every other platform waits for you on the piece&rsquo;s Posting tab. Tokens go straight into the vault and are never shown again.</p>
        <div className="ct-stack">
          {PLATFORM_IDS.map((p) => (
            <AccountRow key={p} platform={p} account={d.accounts.find((a) => a.platform === p)} brandId={data.brand.id} busy={busy} run={run} bufferKey={d.bufferKey} />
          ))}
        </div>
      </section>
    </div>
  )
}
