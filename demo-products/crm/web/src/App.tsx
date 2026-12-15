// The door, then the CRM. Inside claude.ai the door takes a code, turns it
// into the workspace's id (shared/keys.ts) and fetches w/<id>.json from beside
// the page; the code itself is never stored. On n.abl's demo service the
// server does that instead (HostedApp.tsx). A first visit goes through the
// setup wizard, which tunes what the scout found; after that, the shell.

import { useEffect, useState } from 'react';
import { ID_PATTERN, normaliseKey, workspaceId } from '../../src/shared/keys.ts';
import type { WorkspaceFile } from '../../src/shared/types.ts';
import { applyAuto } from './actions.ts';
import { Door } from './Door.tsx';
import { HOSTED } from './hosted.ts';
import { HostedApp } from './HostedApp.tsx';
import { loadPrefs, usePrefs } from './prefs.ts';
import { Shell } from './Shell.tsx';
import { Store, setStore } from './store.ts';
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
  return HOSTED ? <HostedApp /> : <ArtifactApp />;
}

function ArtifactApp() {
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

  const enter = async (code: string) => {
    const n = normaliseKey(code);
    const w = n ? await fetchWorkspace(await workspaceId(n)) : null;
    if (!w) return 'That code does not open a demo. Check it, or ask n.abl for a new one.';
    if (expired(w)) return `This demo code expired on ${new Date(w.expires).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. Ask n.abl to extend it.`;
    open(w);
    return null;
  };

  if (checking) return <div className="backdrop" />;
  if (!ws) return <><div className="backdrop" /><Door enter={enter} /></>;
  return <Workspace key={ws.id} onLock={lock} />;
}

function Workspace({ onLock }: { onLock: () => void }) {
  const prefs = usePrefs();
  if (prefs.setup === 'todo') return <Setup />;
  return <Shell onLock={onLock} />;
}
