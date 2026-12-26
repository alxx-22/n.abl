import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { teamClient } from '../lib/supabase.js'
import { loadCall, onCallsChanged, saveCall } from '../lib/salesCalls.js'
import { Loading, Logo } from '../components/ui/index.jsx'
import Deck from '../components/calls/Deck.jsx'
import Calculator from '../components/calls/Calculator.jsx'
import { SignIn } from './Team.jsx'
import '../styles/home.css'
import '../styles/products.css'
import '../styles/calls.css'

/* ============================================================
   WHAT GOES ON THE SHARED SCREEN — /crm/deck/:id, /crm/calculator/:id

   Behind the team's sign-in, but with nothing of the CRM on it: no leads,
   no search, no tabs. The call is prepared in the CRM's Sales calls view
   (components/calls/CallsView.jsx) and read from this device.
   ============================================================ */
export default function Present({ show }) {
  const sb = useMemo(() => teamClient(), [])
  const { id } = useParams()
  const [user, setUser] = useState(undefined)
  const [call, setCall] = useState(() => loadCall(id))

  useEffect(() => {
    let alive = true
    sb.auth.getSession()
      .then(({ data }) => { if (alive) setUser(data?.session?.user ?? null) })
      .catch(() => { if (alive) setUser(null) })
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') setUser(session?.user ?? null)
      else if (event === 'SIGNED_OUT') setUser(null)
    })
    return () => { alive = false; sub?.subscription?.unsubscribe?.() }
  }, [sb])

  useEffect(() => { setCall(loadCall(id)); return onCallsChanged(() => setCall(loadCall(id))) }, [id])
  /* the tab's name is on the shared screen too */
  useEffect(() => { document.title = call?.company ? `n.abl for ${call.company}` : 'n.abl' }, [call?.company])
  const save = useCallback((next) => { setCall(next); saveCall(next) }, [])

  if (user === undefined) return <div className="auth-wrap"><Loading label="Checking session" /></div>
  if (!user) return <SignIn sb={sb} />
  if (!call) {
    return (
      <div className="auth-wrap">
        <div className="auth-card">
          <Logo size={22} />
          <h1>That call isn’t on this device<span className="dot" /></h1>
          <p className="auth-card__sub">Calls are kept in the browser they were prepared in.</p>
          <Link className="btn btn--accent btn--block" to="/crm?view=calls">Go to Sales calls</Link>
        </div>
      </div>
    )
  }
  return show === 'deck' ? <Deck call={call} /> : <Calculator call={call} onSave={save} />
}
