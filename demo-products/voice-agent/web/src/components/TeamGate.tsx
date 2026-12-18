import { useEffect, useState } from 'react';
import { PORTAL, onTeamNeeded } from '../api.ts';

// The board is for the n.abl team, who open it from the site's portal: the
// portal swaps their site login for this page's cookie on the way. Reached
// any other way (an old bookmark, the cookie's twelve hours up), this says
// where to go instead of asking for a password.
export function TeamGate() {
  const [status, setStatus] = useState<number | null>(null);
  useEffect(() => onTeamNeeded(setStatus), []);
  if (status === null) return null;
  return (
    <div className="overlay">
      <div className="panel signin" role="dialog" aria-labelledby="gate-title">
        <h2 id="gate-title">{status === 403 ? 'Not a team account' : 'Open this from the n.abl portal'}</h2>
        <p className="muted">
          {status === 403
            ? 'You are signed in to n.abl, but this account is not on the team. Ask Alex to add it.'
            : 'The team’s side of the demos is in the internal portal now, behind the site login. Open the business from Demos there.'}
        </p>
        <a className="button primary" href={PORTAL}>Open the portal</a>
      </div>
    </div>
  );
}
