// The CRM on n.abl's demo service (nabl.agency/demo/crm/). The code from the
// invitation opens a session, the same one the receptionist demo uses; the
// server then sends the CRM that belongs to the code, which everyone on the
// prospect's team shares. Each browser says which team member it is, so the
// team sees who changed what and who is here now. The set-up wizard runs
// until someone on the team finishes or skips it.

import { useEffect, useState } from 'react';
import { applyAuto } from './actions.ts';
import { applyBrand, logoPlate, useViewerMode } from './brand.ts';
import { Door } from './Door.tsx';
import { ApiError, api, browserId, lastWorkspace, pickedMember, pickMember, rememberWorkspace, whenSignedOut, type Picked, type ServerState } from './hosted.ts';
import { setHostedAi } from './platform.ts';
import { loadPrefs, usePrefs } from './prefs.ts';
import { Shell } from './Shell.tsx';
import { newId, setStore, store, Store, useSnap } from './store.ts';
import { Avatar, Badge, Button, Icon } from './ui/kit.tsx';
import { COLOURS } from './views/ConfigParts.tsx';
import { Setup } from './views/Setup.tsx';

type Phase =
  | { at: 'opening' }
  | { at: 'door'; code?: string; error?: string }
  | { at: 'product'; text: string; go: string }
  | { at: 'failed'; text: string }
  | { at: 'open'; id: string };

const RECEPTION = '/demo/reception';

export function HostedApp() {
  const [phase, setPhase] = useState<Phase>({ at: 'opening' });

  // The page stops asking the server about a CRM it is leaving.
  const close = () => {
    (store() as Store | null)?.close();
    setStore(null);
  };

  // The team's CRM for the code this browser has a session for.
  const load = async () => {
    try {
      const last = lastWorkspace();
      const name = (last && pickedMember(last)?.name) || '';
      const state = await api<ServerState>(`/crm/workspace?browser=${encodeURIComponent(browserId())}&member=${encodeURIComponent(name)}`);
      const id = state.workspace.id;
      rememberWorkspace(id);
      loadPrefs(id);
      setHostedAi(state.ai);
      close();
      const s = new Store(state.workspace.file, {
        state,
        who: () => pickedMember(id) ?? { id: null, name: null },
        pick: (m) => pickMember(id, m),
      });
      s.onAuto = applyAuto;
      setStore(s);
      setPhase({ at: 'open', id });
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) setPhase({ at: 'door' });
      else if (err.code === 'product') setPhase({ at: 'product', text: err.message, go: err.go ?? RECEPTION });
      else if (err.status === 410) setPhase({ at: 'door', error: err.message });
      else setPhase({ at: 'failed', text: err.message });
    }
  };

  const enter = async (code: string): Promise<string | null> => {
    try {
      const me = await api<{ products?: string[] }>('/session', { method: 'POST', body: { key: code } });
      if (me.products && !me.products.includes('crm')) {
        setPhase({ at: 'product', text: 'This code opens the AI receptionist demo, not the CRM.', go: RECEPTION });
        return null;
      }
      await load();
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  };

  useEffect(() => {
    whenSignedOut(() => {
      close();
      setPhase({ at: 'door', error: 'Your session has ended. Enter your code again.' });
    });
    // The one-click link carries the code after the #, which no server ever sees. Use it once, then wipe it.
    const m = /[#&]key=([^&]+)/.exec(location.hash);
    if (m) {
      const code = decodeURIComponent(m[1]);
      history.replaceState(null, '', location.pathname + location.search);
      void enter(code).then((error) => error && setPhase({ at: 'door', code, error }));
    } else void load();
    return () => {
      whenSignedOut(null);
    };
  }, []);

  const lock = async () => {
    close();
    await api('/session', { method: 'DELETE' }).catch(() => {});
    history.replaceState(null, '', location.pathname + location.search);
    setPhase({ at: 'door' });
  };

  if (phase.at === 'opening') return <><div className="backdrop" /><div className="hosted-wait"><span className="spinner" />Opening your demo…</div></>;
  if (phase.at === 'door') return <><div className="backdrop" /><Door enter={enter} code={phase.code} error={phase.error} /></>;
  if (phase.at === 'product') {
    return (
      <Notice icon="phone" title="This code is for the AI receptionist" text={`${phase.text} Your receptionist demo is a click away.`}>
        <a className="btn btn-primary" href={phase.go}><Icon name="right" size={16} />Open the receptionist demo</a>
        <Button kind="ghost" onClick={() => void lock()}>Use a different code</Button>
      </Notice>
    );
  }
  if (phase.at === 'failed') {
    return (
      <Notice icon="alert" title="Your demo did not open" text={phase.text}>
        <Button kind="primary" icon="refresh" onClick={() => { setPhase({ at: 'opening' }); void load(); }}>Try again</Button>
      </Notice>
    );
  }
  return <HostedWorkspace key={phase.id} onLock={() => void lock()} />;
}

function Notice({ icon, title, text, children }: { icon: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <>
      <div className="backdrop" />
      <div className="hosted-notice">
        <div className="glass-strong card col" style={{ gap: 14, padding: 32 }}>
          <span className="icon-tile"><Icon name={icon} size={20} /></span>
          <h1>{title}</h1>
          <p className="muted">{text}</p>
          <div className="row wrap" style={{ gap: 8 }}>{children}</div>
        </div>
      </div>
    </>
  );
}

/** Who is using this browser, then the set-up (until the team has done it), then the CRM. */
function HostedWorkspace({ onLock }: { onLock: () => void }) {
  const snap = useSnap();
  const prefs = usePrefs();
  const id = snap.ws.id;
  const [me, setMe] = useState<Picked | null>(() => pickedMember(id));
  const member = me ? snap.config.team.find((m) => m.id === me.id) : undefined;

  // Renamed in Settings: the team sees the new name from now on.
  useEffect(() => {
    if (member && me && member.name !== me.name) {
      const next = { id: member.id, name: member.name };
      pickMember(id, next);
      setMe(next);
    }
  }, [member?.name]);

  // A page that changes who it is elsewhere (the account menu, Settings, the wizard) is seen here too.
  useEffect(() => {
    const picked = pickedMember(id);
    if (picked?.id !== me?.id) setMe(picked);
  }, [snap.config.me]);

  if (!member) {
    return <WhoAreYou onPick={(m) => { pickMember(id, m); setMe(m); store().refresh(); }} />;
  }
  if (snap.team?.setup === 'todo' || prefs.rerun) return <Setup key={snap.team?.generation} />;
  return <Shell onLock={onLock} />;
}

/** "Who's using the CRM?": the team's people, those here now marked, and a way to join as someone new. */
function WhoAreYou({ onPick }: { onPick: (m: Picked) => void }) {
  const snap = useSnap();
  const viewer = useViewerMode();
  const p = snap.ws.profile;
  const here = new Set(snap.team?.here ?? []);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [plate, setPlate] = useState<string | null>(null);
  useEffect(() => {
    const { mode } = applyBrand(p.theme, snap.config.brand, viewer);
    setPlate(logoPlate(p.theme, '', mode));
  }, [snap.config.brand, viewer]);
  useEffect(() => { document.title = `${p.name} CRM · a demo by n.abl`; }, [p.name]);

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!/^[\p{L}' .-]{2,40}$/u.test(clean)) {
      setError('Letters only, please: a first name is enough.');
      return;
    }
    const same = snap.config.team.find((m) => m.name.toLowerCase() === clean.toLowerCase());
    if (same) return onPick({ id: same.id, name: same.name });
    const c = snap.config;
    const m = { id: newId('u'), name: clean, role: 'Team member', colour: COLOURS[c.team.length % COLOURS.length], team: c.teams[0] ?? 'Sales', permission: 'sales' as const, quota: 0 };
    // Picked first, so the store keeps this page as the new person when the settings change. Not undoable: that would leave the page with nobody.
    onPick({ id: m.id, name: m.name });
    store().setConfig({ ...c, team: [...c.team, m] });
    store().toast(`Welcome, ${m.name}. You are on the team now, so your changes show your name.`, false);
  };

  return (
    <>
      <div className="backdrop" />
      <div className="hosted-notice">
        <div className="glass-strong card col who" style={{ gap: 16, padding: 32 }}>
          <div className="row" style={{ gap: 10 }}>
            {p.logo && snap.config.brand.show_logo ? <img className={`side-logo${plate ? ' plate' : ''}`} src={p.logo} alt={p.name} style={plate ? { background: plate } : undefined} /> : <b style={{ fontSize: 18 }}>{p.name}</b>}
          </div>
          <div>
            <h1>Who is using the CRM?</h1>
            <p className="muted mt-8">Everyone with your code shares this CRM, so your team sees who changed what. Pick yourself; you can switch later.</p>
          </div>
          <div className="col" style={{ gap: 6 }} role="list">
            {snap.config.team.map((m) => (
              <button key={m.id} type="button" role="listitem" className="who-item" onClick={() => onPick({ id: m.id, name: m.name })}>
                <Avatar name={m.name} colour={m.colour} size={34} />
                <span className="col grow" style={{ gap: 2, textAlign: 'left' }}><b>{m.name}</b><span className="xsmall faint">{m.role}</span></span>
                {here.has(m.name) ? <Badge tone="ok" dot>Here now</Badge> : <Icon name="right" size={16} />}
              </button>
            ))}
          </div>
          <form className="col" style={{ gap: 8 }} onSubmit={join}>
            <label htmlFor="who-new" className="small" style={{ fontWeight: 600 }}>Not on the list?</label>
            <div className="row" style={{ gap: 8 }}>
              <input id="who-new" className="input grow" value={name} maxLength={40} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Your name" autoComplete="given-name" />
              <Button type="submit" kind="primary" disabled={!name.trim()}>Join</Button>
            </div>
            {error && <span className="xsmall" role="alert" style={{ color: 'var(--danger)' }}>{error}</span>}
            <span className="xsmall faint">It is only used inside this demo, for your team to see.</span>
          </form>
        </div>
      </div>
    </>
  );
}
