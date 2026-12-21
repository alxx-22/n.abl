import { useEffect, useState } from 'react'
import { teamClient } from '../../lib/supabase.js'
import { Loading } from '../ui/index.jsx'
import { PLATFORMS, NETWORK_IDS } from '../../../supabase/functions/content-engine/platforms.mjs'
import { ROUTES, routesFor, ACCOUNT_HELP, MEDIA_PLATFORMS } from '../../../supabase/functions/content-engine/publish.mjs'
import { providerFor, OTHER_WAYS, PROVIDERS } from '../../../supabase/functions/content-connect/oauth.mjs'

/* ============================================================
   ACCOUNTS: where each brand's pieces are posted, and how.

   Each brand has its own accounts: n.abl's are faceless, Alex's show
   Alex. An account is connected with the network's own sign-in (Connect:
   the content-connect function sends the person to the network, and the
   network sends them back), through Buffer, with a token pasted by hand,
   or not at all, and posted by hand.

   No password is ever asked for. A token goes straight into Vault, from
   the network through content-connect or from this page through
   content_account_set_token: it is never shown again, and nothing on this
   page can read it back. Disconnect overwrites it.
   ============================================================ */

const STATUS = { not_connected: 'Not connected', connected: 'Connected', expired: 'Token expired', failing: 'Failing' }
const MEDIA_NOTE = {
  instagram: 'Instagram takes only images and videos, which are not made as files yet.',
  tiktok: 'TikTok takes only videos, which are not made as files yet, and its API posts privately until TikTok audits the app.',
  youtube: 'YouTube takes only videos, which are not made as files yet, and its API uploads privately until Google audits the app.',
}
const dateShort = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const dateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
const soon = (d) => d && Date.parse(d) - Date.now() < 10 * 86_400_000

/* The content-connect function: { ok, data } or { ok: false, message }. */
async function connectFn(action, body = {}) {
  const { data, error } = await teamClient().functions.invoke('content-connect', { body: { action, ...body } })
  if (!error) return { ok: true, data }
  let message = ''
  try { message = (await error.context?.json?.())?.error || '' } catch { /* not JSON */ }
  if (!message && error.context?.status === 404) message = 'The Connect buttons need the content-connect function, which is not deployed yet.'
  return { ok: false, message: message || 'The sign-in could not be started. Try again in a minute.' }
}

/* Where the network sends the person back to: this page, this brand. */
const returnTo = (brand) => `${window.location.origin}/crm?view=content${brand.slug === 'nabl' ? '' : `&brand=${encodeURIComponent(brand.slug)}`}`

function ConnectPart({ platform, account, brand, provider, status, busy, setBusy, onSaid, run, reread }) {
  const p = PROVIDERS[provider]
  const set = status?.providers?.[provider]
  const ready = Boolean(set?.configured)
  const oauth = account?.auth_kind === 'oauth' && account.route === 'direct' && account.status !== 'not_connected'
  const label = PLATFORMS[platform].label
  // The site the person signs in on: LinkedIn, for the LinkedIn page too.
  const site = p.network ?? p.name

  const connect = async () => {
    setBusy(`Opening ${p.name}`)
    onSaid('')
    let id = account?.id
    if (!id) {
      // The account is made first, posted by hand until the sign-in is done.
      const { data: row, error } = await teamClient().from('content_account')
        .insert({ brand_id: brand.id, platform, label: `${brand.name} on ${label}`, route: 'by_hand' }).select('id').single()
      if (error) { setBusy(''); onSaid(`The account could not be added: ${error.message}`); return }
      id = row.id
    }
    const r = await connectFn('start', { account_id: id, return_to: returnTo(brand) })
    if (!r.ok) { setBusy(''); onSaid(r.message); reread(); return }
    // Off to the network; it sends the person back to this page.
    window.location.assign(r.data.url)
  }

  return (
    <div className="ct-connect">
      {oauth && (
        <p className="ct-connect__who">
          Connected{account.handle ? ` as ${account.handle}` : ''} with {site}&rsquo;s sign-in{account.token_set_at ? ` on ${dateShort(account.token_set_at)}` : ''}.
          {account.token_expires_at ? ` ${soon(account.token_expires_at) ? 'Reconnect soon: it runs out' : 'Reconnect by'} ${dateShort(account.token_expires_at)}.` : ''}
          {account.last_ok_at ? ` Last posted ${dateShort(account.last_ok_at)}.` : ''}
        </p>
      )}
      {!ready && status && (
        <p className="ct-dim">{p.name} is not set up yet: its app&rsquo;s id and secret go in as the function secrets {set?.secrets?.join(' and ') ?? `${p.id} and ${p.secret}`}.
          {platform === 'linkedin_page' ? ' It is a second LinkedIn app, new, with only the Community Management API on it: LinkedIn reviews that before the app works.' : ''} The set-up guide (business/19-content/README.md, &ldquo;Connecting accounts&rdquo;) says how.</p>
      )}
      <div className="ct-row">
        <button type="button" className="btn btn--sm" disabled={Boolean(busy) || !ready}
          onClick={connect}>{oauth || account?.status === 'expired' || account?.status === 'failing' ? `Reconnect ${p.name}` : `Connect ${p.name}`}</button>
        {account?.token_set_at && (
          <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)}
            onClick={() => run('Disconnecting', () => teamClient().rpc('content_account_forget_token', { p_account: account.id }),
              `${account.label} is disconnected: its token is overwritten. To take back n.abl's access on ${site}'s side too, remove the app in your ${site} settings.`)}>Disconnect</button>
        )}
      </div>
      {ready && !oauth && (
        <p className="ct-dim">You sign in on {site}&rsquo;s own page, as the account you mean{platform === 'linkedin' ? ' (your own: LinkedIn signs in people, not company pages)'
          : platform === 'linkedin_page' ? ' (your own, as one of the page\'s admins: LinkedIn signs in people, then lets n.abl post as the page)'
            : brand.profile?.camera === 'face' ? ' (your own)' : ` (${brand.name}'s)`}, and agree to what n.abl may do. No password comes here.
          {platform === 'instagram' ? ' It needs a professional (creator or business) account; if Instagram signs you in as the wrong one, switch account on its page first.' : ''}
          {platform === 'facebook' ? ' Tick the page when Facebook asks which pages to share.' : ''}</p>
      )}
    </div>
  )
}

function AccountRow({ platform, account, brand, busy, run, bufferKey, status, setBusy, onSaid, reread }) {
  const [form, setForm] = useState(null)
  const [token, setToken] = useState('')
  const [expires, setExpires] = useState('')
  const label = PLATFORMS[platform].label
  const help = ACCOUNT_HELP[platform]
  const provider = providerFor(platform)
  const edit = form ?? { label: account?.label ?? `${brand.name} on ${label}`, handle: account?.handle ?? '', route: account?.route ?? 'by_hand', external_id: account?.external_id ?? '' }
  const set = (k) => (e) => setForm({ ...edit, [k]: e.target.value })
  /* An id means something different on each route (a Threads user id is
     not a Buffer channel), so a new route starts with an empty one, and
     going back to the saved route brings the saved id back. */
  const setRoute = (e) => {
    const route = e.target.value
    setForm({ ...edit, route, external_id: route === (account?.route ?? 'by_hand') ? (account?.external_id ?? '') : '' })
  }
  // A network that only takes media is posted by hand for now, whatever
  // the account says; once connected it shows as connected.
  const routes = [...new Set([...routesFor(platform), ...(account?.route === 'direct' ? ['direct'] : [])])]
  // LinkedIn can find the member from the token; every other account needs its id.
  const needsId = edit.route === 'buffer' || (edit.route === 'direct' && platform !== 'linkedin' && account?.auth_kind !== 'oauth')
  const save = async () => {
    const sb = teamClient()
    const row = { label: edit.label.trim() || label, handle: edit.handle.trim() || null, route: edit.route, external_id: edit.external_id.trim() || null }
    const ok = await run('Saving', () => (account
      ? sb.from('content_account').update(row).eq('id', account.id)
      : sb.from('content_account').insert({ ...row, brand_id: brand.id, platform })), `${label} saved.`)
    if (ok) setForm(null)
  }
  const expiresAt = expires ? new Date(`${expires}T12:00:00`).toISOString() : null
  const oauth = account?.auth_kind === 'oauth'
  const tag = !account ? 'Posted by hand'
    : account.route === 'by_hand' ? `${ROUTES.by_hand} · you post it`
      : oauth ? `${account.status === 'expired' ? 'Reconnect needed' : STATUS[account.status]}${account.handle && account.status === 'connected' ? ` · ${account.handle}` : ''}`
        : `${ROUTES[account.route]} · ${STATUS[account.status]}`
  const mediaOnly = MEDIA_PLATFORMS.includes(platform)
  const otherWays = (
    <>
      <div className="lg-form ct-form">
        <div className="ct-grid3">
          <label><span>How it is posted</span>
            <select className="input" value={edit.route} onChange={setRoute}>
              {routes.map((r) => <option key={r} value={r}>{ROUTES[r]}</option>)}
            </select></label>
          <label><span>Name it</span><input className="input" maxLength={80} value={edit.label} onChange={set('label')} /></label>
          <label><span>Handle (optional)</span><input className="input" maxLength={120} value={edit.handle} onChange={set('handle')} placeholder={brand.profile?.camera === 'face' ? '@you' : '@nabl'} /></label>
        </div>
        {edit.route !== 'by_hand' && !(edit.route === 'direct' && oauth) && (
          <label><span>{edit.route === 'buffer' ? 'Buffer channel id' : help.idLabel}</span>
            <input className="input" maxLength={200} value={edit.external_id} onChange={set('external_id')} placeholder={edit.route === 'buffer' ? 'from the channel’s page in Buffer' : help.idPlaceholder} />
          </label>
        )}
        {(platform === 'facebook' || platform === 'linkedin_page') && provider && !oauth && (
          <p className="ct-dim">Managing more than one page? Put this page&rsquo;s id here{platform === 'linkedin_page' ? ' (the number in its admin address, linkedin.com/company/…/admin)' : ''} and save before you press Connect, so the right page is connected.</p>
        )}
        <p className="ct-dim">{edit.route === 'buffer' ? 'Connect the channel in Buffer first, then paste its id here. Buffer’s free plan covers three channels.' : edit.route === 'direct' ? help.direct : routes.length === 1 ? help.direct : 'You post it yourself and record the link on the piece.'}</p>
        {(form || !account) && (
          <div className="ct-row"><button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || (needsId && !edit.external_id.trim())} onClick={save}>{account ? 'Save' : 'Add it'}</button>
            {form && <button type="button" className="btn btn--ghost btn--sm" onClick={() => setForm(null)}>Cancel</button>}</div>
        )}
      </div>

      {account?.route === 'direct' && !form && !mediaOnly && help.tokenLabel && (
        <form className="ct-token" onSubmit={async (e) => {
          e.preventDefault()
          const ok = await run('Saving the token', () => teamClient().rpc('content_account_set_token', { p_account: account.id, p_token: token.trim(), p_expires_at: expiresAt }), `${label} is connected. The token is kept in the vault and is not shown again.`)
          setToken('')
          if (ok) setExpires('')
        }}>
          <div className="ct-row">
            <label className="ct-field ct-grow"><span>{help.tokenLabel}{provider ? ' (instead of Connect)' : ''}</span>
              <input className="input" type="password" autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} placeholder={account.token_set_at ? 'hand over a new one to replace it' : ''} /></label>
            {help.expires && <label className="ct-field"><span>Expires (optional)</span><input className="input" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /></label>}
          </div>
          <div className="ct-row">
            <button type="submit" className="btn btn--ghost btn--sm" disabled={Boolean(busy) || token.trim().length < 8 || /\s/.test(token.trim())}>Save the token</button>
            {account.token_set_at && !provider && <button type="button" className="btn btn--ghost btn--sm" disabled={Boolean(busy)}
              onClick={() => run('Forgetting', () => teamClient().rpc('content_account_forget_token', { p_account: account.id }), `The token for ${label} is forgotten.`)}>Forget the token</button>}
          </div>
          <p className="ct-dim">{help.token}</p>
        </form>
      )}
    </>
  )

  return (
    <div className={`ct-account ct-account--${account?.route === 'by_hand' ? 'none' : account?.status ?? 'none'}`}>
      <div className="ct-post__head">
        <b>{label}</b>
        <span className={`ol-tag ct-atag--${account?.route === 'by_hand' ? 'none' : account?.status ?? 'none'}`}>{tag}</span>
      </div>
      {account?.last_error && account.status !== 'connected' && <p className="lg-note lg-note--caution">{account.last_error}</p>}
      {/* Why the last Connect did not connect, kept by content-connect: the
          address the person came back to carries only a code. */}
      {account?.connect_note && (
        <p className="lg-note lg-note--caution ct-connect-note">Last Connect, {dateTime(account.connect_note_at)}: {account.connect_note}</p>
      )}
      {brand.profile?.camera === 'faceless' && platform === 'linkedin' && (
        <p className="ct-dim">This posts as a person. n.abl&rsquo;s own LinkedIn is its company page (LinkedIn page, below); posting as you belongs on your own accounts.</p>
      )}
      {account?.route === 'direct' && account.token_set_at && !oauth && (
        <p className="ct-dim">Token handed over {dateShort(account.token_set_at)}{account.token_expires_at ? `, expires ${dateShort(account.token_expires_at)}` : ''}{account.last_ok_at ? `. Last posted ${dateShort(account.last_ok_at)}` : ''}.</p>
      )}
      {edit.route === 'buffer' && !bufferKey && <p className="ct-dim">Buffer needs its key as the function secret BUFFER_API_KEY first.</p>}

      {/* No Connect button until content-connect answers (its migration
          applied and the function deployed): the other ways, as before. */}
      {provider && status ? (
        <>
          <ConnectPart platform={platform} account={account} brand={brand} provider={provider} status={status} busy={busy} setBusy={setBusy} onSaid={onSaid} run={run} reread={reread} />
          {mediaOnly && <p className="ct-dim">{MEDIA_NOTE[platform]} Connected now, the account is ready for when they are; until then its pieces wait for you on their Posting tab.</p>}
          <details className="ct-paste" open={Boolean(form)}>
            <summary>{mediaOnly ? 'Name and handle' : 'Other ways: Buffer, by hand, or a pasted token'}</summary>
            {otherWays}
          </details>
        </>
      ) : (
        <>
          {OTHER_WAYS[platform] && <p className="ct-dim">{OTHER_WAYS[platform]}</p>}
          {otherWays}
        </>
      )}
    </div>
  )
}

export default function Accounts({ data, tick, busy, run, onSaid }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [again, setAgain] = useState(0)
  const [opening, setOpening] = useState('')
  const [copied, setCopied] = useState(false)
  const brand = data.brand
  useEffect(() => {
    let alive = true
    const sb = teamClient()
    const columns = 'id, platform, label, handle, route, external_id, status, token_set_at, token_expires_at, last_error, last_ok_at, active'
    const accounts = async () => {
      // auth_kind and connect_note came with the connect migration: without
      // them the page works as before, with no Connect buttons.
      const r = await sb.from('content_account').select(`${columns}, auth_kind, connect_note, connect_note_at`).eq('brand_id', brand.id).eq('active', true)
      if (!r.error || !/auth_kind|connect_note/.test(String(r.error.message))) return { ...r, connect: !r.error }
      return { ...(await sb.from('content_account').select(columns).eq('brand_id', brand.id).eq('active', true)), connect: false }
    }
    Promise.all([
      accounts(),
      sb.functions.invoke('content-engine', { body: { action: 'status' } }).catch(() => ({ data: null })),
      connectFn('status'),
    ]).then(([rows, engine, connect]) => {
      if (!alive) return
      if (rows.error) { setError(String(rows.error.message)); return }
      setD({ accounts: rows.data || [], bufferKey: Boolean(engine?.data?.posting?.buffer_key), connect: rows.connect && connect.ok ? connect.data : null, connectNote: rows.connect ? (connect.ok ? '' : connect.message) : 'The Connect buttons need the content connect migration, which has not been applied to this project yet.' })
      setError('')
    })
    return () => { alive = false }
  }, [tick, again, brand.id])

  if (error) return <p className="lg-note lg-note--caution">{/does not exist|could not find/i.test(error) ? 'Accounts need the content distribution migration, which has not been applied to this project yet.' : error}</p>
  if (!d) return <Loading label="Reading the accounts" />
  const connected = d.accounts.filter((a) => a.route !== 'by_hand' && a.status === 'connected').length
  // A personal brand has no company page: n.abl's LinkedIn page is under
  // n.abl. Still shown if one was added here before.
  // Our own site has no account: the engine puts an article up on it.
  const shown = NETWORK_IDS.filter((p) => p !== 'linkedin_page' || brand.profile?.camera !== 'face' || d.accounts.some((a) => a.platform === p))
  const set = d.connect ? Object.values(d.connect.providers).filter((p) => p.configured).map((p) => p.name) : []
  return (
    <div className="ct-accounts">
      <section className="ol-panel" aria-label={`${brand.name}'s accounts`}>
        <div className="ol-panel__head"><h3>Where {brand.name}&rsquo;s pieces are posted</h3><span className="ol-reach">{connected} of {shown.length} connected</span></div>
        <p className="ct-dim">A piece posts by itself only after you approve and schedule it, and only on platforms connected here. Every other platform waits for you on the piece&rsquo;s Posting tab. {brand.profile?.camera === 'face' ? 'These are your own accounts; n.abl’s are under n.abl.' : 'These are n.abl’s own accounts; your personal ones are under your name.'} Tokens go straight into the vault and are never shown again. An article goes up on nabl.agency/insights by itself, so it needs no account here.</p>
        {d.connect ? (
          <details className="ct-paste ct-redirect">
            <summary>Setting up the Connect buttons{set.length ? ` (set up: ${set.join(', ')})` : ' (none set up yet)'}</summary>
            <p className="ct-dim">Each network needs a developer app of its own, made once, with this address registered as its redirect (OAuth redirect URI). Its id and secret then go in as function secrets; the guide in business/19-content/README.md, &ldquo;Connecting accounts&rdquo;, lists them.</p>
            <div className="ct-row">
              <code className="ct-link">{d.connect.redirect_uri}</code>
              <button type="button" className="btn btn--ghost btn--sm" onClick={async () => {
                try { await navigator.clipboard.writeText(d.connect.redirect_uri); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* no clipboard: the address is on the page */ }
              }}>{copied ? 'Copied' : 'Copy'}</button>
            </div>
          </details>
        ) : d.connectNote ? <p className="ct-dim">{d.connectNote}</p> : null}
        {opening && <p className="ct-said" role="status">{opening}…</p>}
        <div className="ct-stack">
          {shown.map((p) => (
            <AccountRow key={`${brand.id}-${p}`} platform={p} account={d.accounts.find((a) => a.platform === p)} brand={brand} busy={busy || opening} run={run}
              bufferKey={d.bufferKey} status={d.connect} setBusy={setOpening} onSaid={onSaid} reread={() => setAgain((n) => n + 1)} />
          ))}
        </div>
      </section>
    </div>
  )
}
