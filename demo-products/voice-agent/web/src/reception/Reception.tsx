// The prospect's side of the demo, under /demo/reception:
//
//   /demo/reception              the door (key entry), then their demos
//   /demo/reception/new          pick a kind of business, optionally a website
//   /demo/reception/build/<id>   the builder
//   /demo/reception/live/<id>    the workspace: the call, the back office, the phone

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, BASE, demoApi, onSessionEnded } from '../api.ts';
import { Toaster, toast } from '../components/Toaster.tsx';
import { Link, navigate } from '../router.tsx';
import { Builder } from './builder/Builder.tsx';
import { untitled } from './nouns.ts';
import { DISCLAIMER } from './disclaimer.ts';
import { Workspace } from './workspace/Workspace.tsx';
import type { Me, PresetInfo, WorkspacePayload, WorkspaceSummary } from './types.ts';
import { Logo } from '../components/Logo.tsx';
import { TopMenu } from './TopMenu.tsx';
import './reception.css';
// After reception.css, so a phone's adjustments win over the rules they adjust (phone.css says how it outweighs styles.css, which loads later).
import './phone.css';

export const R = `${BASE}/reception`;

const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** "in 42 min", "in 1 h 5 min", "now", for a shared demo's deletion time. */
export function minutesUntil(iso: string, now = Date.now()): string {
  const m = Math.ceil((new Date(iso).getTime() - now) / 60000);
  if (m <= 0) return 'now';
  return m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** What happens to a shared demo, in one line. */
export function expiryLine(w: { started_at: string | null; expires_at: string | null }, now = Date.now()): string | null {
  if (!w.expires_at) return null;
  return w.started_at
    ? `Deleted at ${clock(w.expires_at)} (${minutesUntil(w.expires_at, now)}), with everything in it.`
    : `A draft: deleted at ${clock(w.expires_at)} unless you press Start.`;
}

/** Re-renders every half minute, for countdowns. */
export function useNow(everyMs = 30000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

export function Reception({ path }: { path: string }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      setMe(await demoApi<Me>('/me'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setMe(null);
      else toast((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
    return onSessionEnded(() => setMe(null));
  }, [load]);

  useEffect(() => {
    document.title = 'Your demo · n.abl';
  }, []);

  // A code for the CRM alone belongs on the CRM's page; the session goes with it.
  const crmOnly = Boolean(me && me.products && !me.products.includes('reception'));
  useEffect(() => {
    if (crmOnly) location.replace(`${BASE}/crm/`);
  }, [crmOnly]);

  let page;
  if (me === undefined || crmOnly) page = <main className="rx-main"><p className="empty">Loading…</p></main>;
  else if (me === null) page = <Door onIn={setMe} />;
  else {
    const build = /^\/build\/([0-9a-f-]{36})$/.exec(path);
    const live = /^\/live\/([0-9a-f-]{36})$/.exec(path);
    if (build) page = <Builder key={build[1]} id={build[1]} me={me} />;
    else if (live) page = <Workspace key={live[1]} id={live[1]} me={me} onUsage={load} />;
    else if (path === '/new') page = <NewDemo me={me} />;
    else page = <Home me={me} onChange={load} />;
  }
  return (
    <div className="rx">
      {page}
      <Toaster />
    </div>
  );
}

/**
 * `keep`: what stays on the bar on a phone. Given it, the rest (`children`
 * and Sign out) goes behind a More button there; wider, nothing moves.
 */
export function RxTop({ me, children, keep }: { me: Me | null; children?: React.ReactNode; keep?: React.ReactNode }) {
  const out = async () => {
    await demoApi('/session', { method: 'DELETE' }).catch(() => {});
    location.assign(R);
  };
  const rest = (
    <>
      {children}
      <span className="spacer" />
      {me ? (
        <>
          {me.products?.includes('crm') ? <a className="small" href={`${BASE}/crm/`}>Your CRM demo</a> : null}
          <span className="muted small">
            {me.person_name}
            {me.company ? `, ${me.company}` : ''}
          </span>
          <button type="button" className="ghost small" onClick={out}>
            Sign out
          </button>
        </>
      ) : null}
    </>
  );
  return (
    <div className={`top rx-top${keep ? ' has-more' : ''}`}>
      <Link to={R} className="brand" aria-label="n.abl demo: home">
        <Logo /> <span className="product">Demo</span>
      </Link>
      {keep ? <>{keep}<TopMenu>{rest}</TopMenu></> : rest}
    </div>
  );
}

// ── The door ────────────────────────────────────────────────────────────

function Door({ onIn }: { onIn: (me: Me) => void }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enter = useCallback(
    async (k: string) => {
      setBusy(true);
      setError(null);
      try {
        const me = await demoApi<Me>('/session', { method: 'POST', json: { key: k } });
        onIn(me);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [onIn],
  );

  // The one-click link carries the key after the #, which no server ever sees. Use it once, then wipe it.
  useEffect(() => {
    const fromHash = () => {
      const m = /[#&]key=([^&]+)/.exec(location.hash);
      if (!m) return;
      const k = decodeURIComponent(m[1]);
      history.replaceState(null, '', location.pathname + location.search);
      setKey(k);
      void enter(k);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [enter]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void enter(key);
  };

  return (
    <>
      <RxTop me={null} />
      <main className="rx-main rx-door">
        <section className="door-hero enter">
          <p className="eyebrow">AI receptionist demo</p>
          <h1>Your private demo<span className="full-stop" aria-hidden="true" /></h1>
          <p className="lead">
            Build an AI receptionist for your own business in a few minutes, then ring it. Enter the key from our email to begin.
          </p>
        </section>
        <section className="panel door enter" style={{ '--enter-delay': '0.08s' } as React.CSSProperties}>
          <form onSubmit={submit}>
            <label htmlFor="demo-key">Demo key</label>
            <input
              id="demo-key" className="mono key-input" autoComplete="off" autoCapitalize="characters" spellCheck={false}
              placeholder="DEMO-XXXX-XXXX-XXXX" required value={key} onChange={(e) => setKey(e.target.value)} autoFocus
            />
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="primary" type="submit" disabled={busy}>
              {busy ? 'Checking…' : 'Open my demo'}
            </button>
          </form>
          <p className="hint">
            No key? This page is for people we have invited. Ask us at <a href="https://nabl.agency">nabl.agency</a>.
          </p>
        </section>
      </main>
    </>
  );
}

// ── Home: their demos ───────────────────────────────────────────────────

function Home({ me, onChange }: { me: Me; onChange: () => void }) {
  const workspaces = me.workspaces ?? [];
  const remove = async (w: WorkspaceSummary) => {
    if (!confirm(`Delete ${w.name || 'this demo'}? Its bookings, orders and calls go with it.`)) return;
    try {
      await demoApi(`/workspaces/${w.id}`, { method: 'DELETE' });
      onChange();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const first = me.person_name.split(/\s+/)[0];
  const now = useNow();
  const atLimit = workspaces.length >= me.limits.workspaces;
  return (
    <>
      <RxTop me={me} />
      <main className="rx-main">
        <section className="intro enter">
          <p className="eyebrow">{me.kind === 'shared' ? 'Shared demo' : 'Your private demo'}</p>
          {me.kind === 'shared' ? (
            <>
              <h1>Welcome.</h1>
              <p>
                Build an AI receptionist for your own business and ring it. This is a shared demo link: your demo is <b>private to this browser</b>, and
                everything in it (the setup, bookings, orders, calls and texts) is <b>deleted an hour after you press Start</b>.
              </p>
            </>
          ) : (
            <>
              <h1>Welcome, {first}.</h1>
              <p>
                Your private demo{me.company ? ` for ${me.company}` : ''}. Nothing you set up here is shared, and it stays until you reset it or start a
                different one. Your key works until <b>{longDate(me.expires_at)}</b>.
              </p>
            </>
          )}
          <p className="hint privacy">{DISCLAIMER}</p>
        </section>

        <div className="rx-usage">
          <span className="badge info">{Math.max(0, me.limits.call_minutes_per_day - me.used.call_minutes)} call minutes left today</span>
          <span className="badge">{me.used.workspaces} of {me.limits.workspaces} demos</span>
        </div>

        <div className="tenants">
          {workspaces.map((w, i) => (
            <article key={w.id} className="panel tenant-card lift enter" style={{ ...(w.accent ? { '--accent': w.accent } : {}), '--enter-delay': `${0.06 * i}s` } as React.CSSProperties}>
              <h3>{w.name || untitled(w.preset)}</h3>
              <p>{w.started_at ? 'Live: ring it, and watch the back office.' : 'Being set up. Finish the steps, then press Start.'}</p>
              {expiryLine(w, now) ? <p className="expiry">{expiryLine(w, now)}</p> : null}
              <div className="row">
                {w.started_at ? (
                  <Link to={`${R}/live/${w.id}`} className="button primary">Open</Link>
                ) : null}
                <Link to={`${R}/build/${w.id}`} className={`button ${w.started_at ? '' : 'primary'}`}>
                  {w.started_at ? 'Edit setup' : 'Continue setting up'}
                </Link>
                <span className="spacer" />
                <button type="button" className="ghost small" onClick={() => remove(w)} aria-label={`Delete ${w.name}`}>
                  Delete
                </button>
              </div>
            </article>
          ))}
          <Link to={`${R}/new`} className="panel tenant-card new-card lift enter" style={{ '--enter-delay': `${0.06 * workspaces.length}s` } as React.CSSProperties}>
            <span className="plus" aria-hidden="true">+</span>
            <h3>{atLimit ? 'Try a different demo' : 'Build a new demo'}</h3>
            <p>
              {atLimit
                ? `Starts afresh: it replaces ${workspaces.length === 1 ? 'your current demo' : 'one of yours'}, with its bookings, orders and calls.`
                : 'Pick your kind of business. Start from our defaults, or from your own website.'}
            </p>
          </Link>
        </div>
      </main>
    </>
  );
}

// ── New: pick a preset, optionally a website ────────────────────────────

function NewDemo({ me }: { me: Me }) {
  const [presets, setPresets] = useState<PresetInfo[] | null>(null);
  const [chosen, setChosen] = useState<PresetInfo | null>(null);
  const [name, setName] = useState(me.company ?? '');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  /** At the limit: which demo the new one replaces. */
  const [replaceable, setReplaceable] = useState<WorkspaceSummary[] | null>(null);
  const [replace, setReplace] = useState<string | null>(null);

  useEffect(() => {
    demoApi<{ presets: PresetInfo[] }>('/presets').then((r) => setPresets(r.presets)).catch((e: Error) => toast(e.message));
    // Already at the limit: say up front that a new demo replaces one.
    demoApi<{ workspaces: WorkspaceSummary[] }>('/workspaces')
      .then((r) => {
        if (r.workspaces.length < me.limits.workspaces) return;
        setReplaceable(r.workspaces);
        setReplace(r.workspaces[0]?.id ?? null);
      })
      .catch(() => undefined);
  }, [me.limits.workspaces]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!chosen) return;
    setBusy(true);
    try {
      const w = await demoApi<WorkspacePayload>('/workspaces', {
        method: 'POST', json: { preset: chosen.key, name, website: website.trim() || undefined, replace: replace ?? undefined },
      });
      navigate(`${R}/build/${w.id}${website.trim() ? '?scan=1' : ''}`);
    } catch (err) {
      // At the limit: say what would be replaced, and let them choose.
      if (err instanceof ApiError && err.data?.code === 'replace') {
        setReplaceable(err.data.workspaces);
        setReplace(err.data.workspaces[0]?.id ?? null);
      } else toast((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <RxTop me={me} />
      <main className="rx-main">
        <section className="intro enter">
          <p className="eyebrow">New demo</p>
          <h1>What kind of business?</h1>
          <p>Each one sets up the receptionist, the booking system and the back office the way that business works.</p>
        </section>
        <div className="presets" role="radiogroup" aria-label="Kind of business">
          {presets?.map((p, i) => (
            <button
              type="button" role="radio" aria-checked={chosen?.key === p.key} key={p.key} disabled={p.status !== 'live'}
              className={`panel preset enter ${p.status === 'live' ? 'lift' : ''} ${chosen?.key === p.key ? 'chosen' : ''}`} onClick={() => setChosen(p)}
              style={{ '--enter-delay': `${0.04 * i}s` } as React.CSSProperties}
            >
              <span className="preset-head">
                <b>{p.label}</b>
                {p.status === 'soon' ? <span className="badge">Coming soon</span> : <span className="badge ok">Ready</span>}
              </span>
              <span className="muted">{p.blurb}</span>
              <span className="covers">{p.covers.join(' · ')}</span>
            </button>
          ))}
        </div>

        {chosen ? (
          <form className="panel new-form enter" onSubmit={create}>
            <h2>Your {chosen.noun}</h2>
            <label htmlFor="new-name">Name</label>
            <input id="new-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Lucas Kitchen" />
            <label htmlFor="new-site">Your website <span className="muted">(optional)</span></label>
            <input id="new-site" type="url" inputMode="url" placeholder={chosen.example} value={website} onChange={(e) => setWebsite(e.target.value)} />
            <p className="hint">
              With a website, we read its public pages to fill in your menu, hours, colours and fonts, and mark everything we found so you can check it.
              Without one, you start from sensible defaults.
            </p>
            {replaceable ? (
              <fieldset className="replace-box" role="alert">
                <legend>This starts afresh</legend>
                <p className="small">
                  {me.kind === 'shared' ? 'You can have one demo at a time on this link.' : 'Your key has room for ' + me.limits.workspaces + ' demo' + (me.limits.workspaces > 1 ? 's' : '') + ' at a time.'}{' '}
                  The new one replaces {replaceable.length === 1 ? <b>{replaceable[0].name || 'your current demo'}</b> : 'the one you pick'}, and its setup, bookings, orders, calls and texts are deleted.
                </p>
                {replaceable.length > 1 ? replaceable.map((w) => (
                  <label key={w.id}>
                    <input type="radio" name="replace" checked={replace === w.id} onChange={() => setReplace(w.id)} /> {w.name || untitled(w.preset)}
                  </label>
                )) : null}
              </fieldset>
            ) : null}
            <div className="row">
              <button className="primary" type="submit" disabled={busy}>
                {busy ? 'Creating…' : replaceable ? 'Replace it and build' : website.trim() ? 'Build from my website' : 'Build from the preset'}
              </button>
              {replaceable ? <Link to={R} className="button">Keep my current demo</Link> : null}
            </div>
          </form>
        ) : null}
      </main>
    </>
  );
}
