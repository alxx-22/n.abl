// The door, then the CRM. The door takes a key, turns it into the
// workspace's id (shared/keys.ts) and fetches w/<id>.json from beside the
// page; the key itself is never stored. A first visit goes through the setup
// wizard, which tunes what the scout found; after that, the shell.

import { useEffect, useState } from 'react';
import { ID_PATTERN, normaliseKey, workspaceId } from '../../src/shared/keys.ts';
import type { WorkspaceFile } from '../../src/shared/types.ts';
import { applyAuto } from './actions.ts';
import { loadPrefs, usePrefs } from './prefs.ts';
import { Shell } from './Shell.tsx';
import { Store, setStore } from './store.ts';
import { Icon } from './ui/kit.tsx';
import { Setup } from './views/Setup.tsx';

const REMEMBER = 'nabl-crm2:open';

async function fetchWorkspace(id: string): Promise<WorkspaceFile | null> {
  if (!ID_PATTERN.test(id)) return null;
  try {
    const res = await fetch(`./w/${id}.json`, { cache: 'no-store' });
    if (!res.ok) return null;
    const ws = (await res.json()) as WorkspaceFile;
    return ws?.v === 2 && ws.id === id ? ws : null;
  } catch {
    return null;
  }
}

const expired = (ws: WorkspaceFile) => ws.kind !== 'sample' && Date.parse(ws.expires) < Date.now();

export function App() {
  const [ws, setWs] = useState<WorkspaceFile | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // A returning visitor: the workspace id (never the key) is remembered in this browser.
    let id: string | null = null;
    try { id = localStorage.getItem(REMEMBER); } catch { /* no storage */ }
    if (!id) {
      setChecking(false);
      return;
    }
    void fetchWorkspace(id).then((w) => {
      if (w && !expired(w)) open(w);
      setChecking(false);
    });
  }, []);

  const open = (w: WorkspaceFile) => {
    loadPrefs(w.id);
    const s = new Store(w);
    s.onAuto = applyAuto;
    setStore(s);
    setWs(w);
    try { localStorage.setItem(REMEMBER, w.id); } catch { /* no storage */ }
  };
  const lock = () => {
    try { localStorage.removeItem(REMEMBER); } catch { /* no storage */ }
    setStore(null);
    setWs(null);
    history.replaceState(null, '', location.pathname + location.search);
  };

  if (checking) return <div className="backdrop" />;
  if (!ws) return <><div className="backdrop" /><Door onOpen={open} /></>;
  return <Workspace key={ws.id} onLock={lock} />;
}

function Workspace({ onLock }: { onLock: () => void }) {
  const prefs = usePrefs();
  if (prefs.setup === 'todo') return <Setup />;
  return <Shell onLock={onLock} />;
}

// ── The door ──────────────────────────────────────────────────────────────

function Door({ onOpen }: { onOpen: (w: WorkspaceFile) => void }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = normaliseKey(key);
    if (!n) {
      setError('That does not look like a demo key. It is twelve letters and numbers, like DEMO-K7QX-M3RD-9WTF.');
      return;
    }
    setBusy(true);
    setError('');
    const w = await fetchWorkspace(await workspaceId(n));
    setBusy(false);
    if (!w) return setError('That key does not open a demo. Check it, or ask n.abl for a new one.');
    if (expired(w)) return setError(`This demo key expired on ${new Date(w.expires).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. Ask n.abl to extend it.`);
    onOpen(w);
  };

  return (
    <div className="door">
      <section className="door-art glass">
        <div className="door-logo">n<span>.</span>abl</div>
        <div>
          <h1>Your CRM, already set up around your business.</h1>
          <p className="mt-16" style={{ color: 'var(--ink-2)', maxWidth: '56ch', fontSize: 'var(--fs-md)' }}>We read your website for your brand, what you sell, your prices and your policies, then built an agentic CRM around them and filled it with practice data. Change anything, break anything: it is yours to try.</p>
          <div className="door-shots" aria-hidden="true">
            <div className="door-shot glass-strong">
              <span className="k">Won this quarter</span>
              <span className="big num">£97,120</span>
              <div className="progress ok"><i style={{ width: '78%' }} /></div>
              <span className="small faint">78% of target · commit £41k more</span>
            </div>
            <div className="door-shot glass-strong">
              <span className="k">Agents</span>
              <span className="row small"><span className="ai-mark"><Icon name="spark" size={12} />Chaser</span></span>
              <span className="small">Linden Partners has gone quiet for 16 days. A follow-up is drafted.</span>
              <span className="row" style={{ gap: 6 }}><span className="btn btn-primary btn-sm">Approve</span><span className="btn btn-sm">Edit</span></span>
            </div>
          </div>
        </div>
        <div className="row wrap small faint" style={{ gap: 16 }}>
          <span className="row" style={{ gap: 6 }}><Icon name="shield" size={14} />Invented people and companies</span>
          <span className="row" style={{ gap: 6 }}><Icon name="lock" size={14} />Nothing is ever sent</span>
          <span className="row" style={{ gap: 6 }}><Icon name="spark" size={14} />AI inside claude.ai</span>
        </div>
      </section>
      <form className="door-form glass-strong" onSubmit={submit}>
        <span className="icon-ring" style={{ width: 44, height: 44, borderRadius: 14, display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}><Icon name="key" size={20} /></span>
        <h2>Open your private demo</h2>
        <p className="muted">Enter the key from your invitation.</p>
        <label htmlFor="key" className="door-small">Demo key</label>
        <input id="key" className="input key-input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="DEMO-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} autoCapitalize="characters" autoFocus />
        <button type="submit" className="btn btn-primary btn-block" style={{ height: 46 }} disabled={busy || !key.trim()}>{busy ? <span className="spinner" /> : <Icon name="right" size={16} />}{busy ? 'Opening…' : 'Open my demo'}</button>
        {error && <div className="door-error" role="alert">{error}</div>}
        <p className="door-small">Every company and person inside is invented, and nothing you do here is sent anywhere. A demo by n.abl, an AI implementation studio for sales teams.</p>
      </form>
    </div>
  );
}
