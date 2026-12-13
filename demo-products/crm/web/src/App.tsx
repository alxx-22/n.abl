// The door and the shell. The door takes a key, turns it into the
// workspace's id (shared/keys.ts) and fetches w/<id>.json from beside the
// page. The shell is the CRM: sidebar, search, the page for the hash, the
// record drawer, the Copilot and the toasts.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ID_PATTERN, normaliseKey, workspaceId } from '../../src/shared/keys.ts';
import type { WorkspaceFile } from '../../src/shared/types.ts';
import { applyBrand, logoPlate, monogram, useViewerMode } from './brand.ts';
import { Store, byId, setStore, store, useSnap, useToasts } from './store.ts';
import { Button, Icon } from './ui.tsx';
import { Home } from './views/Home.tsx';
import { Pipeline } from './views/Pipeline.tsx';
import { Companies, Contacts, Deals } from './views/Records.tsx';
import { Tasks } from './views/Tasks.tsx';
import { Approvals } from './views/Approvals.tsx';
import { Reports } from './views/Reports.tsx';
import { Business } from './views/Business.tsx';
import { Setup } from './views/Setup.tsx';
import { RecordPanel } from './views/Panels.tsx';
import { Copilot } from './views/Copilot.tsx';

const REMEMBER = 'nabl-crm:open';

async function fetchWorkspace(id: string): Promise<WorkspaceFile | null> {
  if (!ID_PATTERN.test(id)) return null;
  try {
    const res = await fetch(`./w/${id}.json`, { cache: 'no-store' });
    if (!res.ok) return null;
    const ws = (await res.json()) as WorkspaceFile;
    return ws?.v === 1 && ws.id === id ? ws : null;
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
    setStore(new Store(w));
    setWs(w);
    try { localStorage.setItem(REMEMBER, w.id); } catch { /* no storage */ }
  };
  const lock = () => {
    try { localStorage.removeItem(REMEMBER); } catch { /* no storage */ }
    setStore(null);
    setWs(null);
    location.hash = '';
  };

  if (checking) return null;
  if (!ws) return <Door onOpen={open} />;
  return <Shell key={ws.id} onLock={lock} />;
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
      <section className="door-art">
        <div className="door-logo">n<span>.</span>abl</div>
        <div>
          <h1>Your CRM, already set up for how you sell.</h1>
          <div className="door-preview" aria-hidden="true">
            {[['Discovery', 'Northvale', '£18k'], ['Proposal', 'Linden', '£9k'], ['Negotiation', 'Halden', '£24k']].map(([c, n, v]) => (
              <div className="door-col" key={c}>
                <b>{c}</b>
                <div className="door-deal">{n}<em>{v}</em><i /></div>
                <div className="door-deal"><i /><i style={{ width: '60%' }} /></div>
              </div>
            ))}
          </div>
          <div className="door-ask" aria-hidden="true"><Icon name="agent" size={16} /> Linden has gone quiet. Send the drafted follow-up?<span>Approve</span></div>
        </div>
        <p>We read your website for your brand, what you sell and your policies, then set up an agentic CRM around them and filled it with practice data. Play with it as much as you like.</p>
      </section>
      <form className="door-form" onSubmit={submit}>
        <h2>Open your private demo</h2>
        <p>Enter the key from your invitation.</p>
        <label htmlFor="key" className="door-small">Demo key</label>
        <input id="key" value={key} onChange={(e) => setKey(e.target.value)} placeholder="DEMO-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} autoCapitalize="characters" />
        <button type="submit" disabled={busy || !key.trim()}>{busy ? 'Opening…' : 'Open my demo'}</button>
        <div className="door-error" role="alert">{error}</div>
        <p className="door-small">Every company and person inside is invented, and nothing you do here is sent anywhere. A demo by n.abl, an AI implementation studio for sales teams.</p>
      </form>
    </div>
  );
}

// ── The shell ─────────────────────────────────────────────────────────────

export type Page = 'home' | 'pipeline' | 'deals' | 'contacts' | 'companies' | 'tasks' | 'approvals' | 'reports' | 'business' | 'setup';
const PAGES: Page[] = ['home', 'pipeline', 'deals', 'contacts', 'companies', 'tasks', 'approvals', 'reports', 'business', 'setup'];

interface Ui {
  openRecord: (kind: 'deal' | 'contact' | 'company', id: string) => void;
  openCopilot: (prompt?: string) => void;
  go: (p: Page) => void;
}
const UiContext = createContext<Ui | null>(null);
export const useUi = () => useContext(UiContext)!;

const pageFromHash = (): Page => {
  const h = location.hash.slice(1) as Page;
  return PAGES.includes(h) ? h : 'home';
};

function Shell({ onLock }: { onLock: () => void }) {
  const snap = useSnap();
  const viewer = useViewerMode();
  const [page, setPage] = useState<Page>(pageFromHash);
  const [record, setRecord] = useState<{ kind: 'deal' | 'contact' | 'company'; id: string } | null>(null);
  const [copilot, setCopilot] = useState<{ open: boolean; prompt?: string; n: number }>({ open: false, n: 0 });
  const [menu, setMenu] = useState(false);
  const { profile } = snap.ws;
  const brand = snap.config.brand;

  const [plate, setPlate] = useState<string | null>(null);
  useEffect(() => {
    const { side } = applyBrand(profile.theme, brand, viewer);
    setPlate(logoPlate(profile.theme, side));
  }, [profile.theme, brand, viewer]);

  useEffect(() => {
    const on = () => {
      setPage(pageFromHash());
      setMenu(false);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    document.title = `${profile.name} CRM: a demo by n.abl`;
  }, [profile.name]);

  const ui = useMemo<Ui>(() => ({
    openRecord: (kind, id) => setRecord({ kind, id }),
    openCopilot: (prompt) => setCopilot((c) => ({ open: true, prompt, n: c.n + 1 })),
    go: (p) => { location.hash = p === 'home' ? '' : p; setPage(p); },
  }), []);

  const pending = snap.approvals.filter((a) => a.status === 'pending').length;
  const t = snap.config.terms;
  const nav: [Page, string, string, number?][] = [
    ['home', 'Today', 'home'],
    ['pipeline', 'Pipeline', 'pipeline'],
    ['deals', t.deals, 'deals'],
    ['contacts', t.contacts, 'contacts'],
    ['companies', t.companies, 'companies'],
    ['tasks', 'Tasks', 'tasks', snap.data.tasks.filter((x) => !x.done && x.due <= snap.today).length],
    ['approvals', 'Approvals', 'approvals', pending],
    ['reports', 'Reports', 'reports'],
    ['business', 'Your business', 'business'],
    ['setup', 'Settings', 'setup'],
  ];
  const title = nav.find(([p]) => p === page)?.[1] ?? 'Today';
  const logo = brand.show_logo ? profile.logo : null;

  return (
    <UiContext.Provider value={ui}>
      <div className="app">
        <aside className={`side${menu ? ' open' : ''}`} aria-label="Main">
          <div className="brand">
            {logo ? <img className={`brand-logo${plate ? ' brand-logo-plate' : ''}`} style={plate ? { background: plate } : undefined} src={logo} alt={profile.name} /> : <span className="brand-mark">{monogram(profile.name)}</span>}
            {!logo && <div><div className="brand-name">{profile.name}</div><div className="brand-sub">Sales CRM</div></div>}
          </div>
          <nav className="nav">
            {nav.map(([p, label, icon, count]) => (
              <a key={p} href={`#${p === 'home' ? '' : p}`} aria-current={page === p ? 'page' : undefined} onClick={(e) => { e.preventDefault(); ui.go(p); setMenu(false); }}>
                <Icon name={icon} /> {label}
                {count ? <span className="count">{count}</span> : null}
              </a>
            ))}
          </nav>
          <div className="side-foot">
            <div>A private demo by <b>n.abl</b>{snap.ws.for.name ? <> for <b>{snap.ws.for.name}</b></> : null}</div>
            <div>Key {snap.ws.key_prefix}-…{snap.ws.kind !== 'sample' ? <> · open until {new Date(snap.ws.expires).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</> : null}</div>
            <div>{snap.synced === 'account' ? 'Your changes are saved to your Claude account.' : snap.synced === 'local' ? 'Your changes are saved in this browser.' : 'Changes last for this visit.'}</div>
            <button type="button" onClick={onLock}><Icon name="lock" size={14} /> Lock demo</button>
          </div>
        </aside>
        {menu && <div className="drawer-wrap" style={{ zIndex: 54 }} onClick={() => setMenu(false)} />}
        <div className="main">
          <div className="demo-bar"><b>Demo</b> Set up for {profile.name} from {profile.site ? 'your website' : 'our examples'}. Every company and person here is invented, and nothing is sent.</div>
          <header className="top">
            <span className="menu-btn"><Button icon="menu" kind="ghost" title="Menu" onClick={() => setMenu(true)} /></span>
            <h1>{title}</h1>
            <Search />
            <Button kind="primary" icon="spark" onClick={() => ui.openCopilot()}>Ask</Button>
          </header>
          <main className="page">
            {page === 'home' && <Home />}
            {page === 'pipeline' && <Pipeline />}
            {page === 'deals' && <Deals />}
            {page === 'contacts' && <Contacts />}
            {page === 'companies' && <Companies />}
            {page === 'tasks' && <Tasks />}
            {page === 'approvals' && <Approvals />}
            {page === 'reports' && <Reports />}
            {page === 'business' && <Business />}
            {page === 'setup' && <Setup />}
          </main>
        </div>
      </div>
      <RecordPanel record={record} onClose={useCallback(() => setRecord(null), [])} />
      {copilot.open ? <Copilot key={copilot.n} prompt={copilot.prompt} onClose={() => setCopilot((c) => ({ ...c, open: false }))} /> : null}
      <Toasts />
    </UiContext.Provider>
  );
}

function Search() {
  const snap = useSnap();
  const ui = useUi();
  const [q, setQ] = useState('');
  const [show, setShow] = useState(false);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const out: { kind: 'deal' | 'contact' | 'company'; id: string; label: string; sub: string }[] = [];
    for (const d of snap.data.deals) if (d.name.toLowerCase().includes(t)) out.push({ kind: 'deal', id: d.id, label: d.name, sub: snap.config.terms.deal });
    for (const c of snap.data.companies) if (c.name.toLowerCase().includes(t)) out.push({ kind: 'company', id: c.id, label: c.name, sub: `${snap.config.terms.company} · ${c.town}` });
    for (const c of snap.data.contacts) if (`${c.first} ${c.last} ${c.email}`.toLowerCase().includes(t)) out.push({ kind: 'contact', id: c.id, label: `${c.first} ${c.last}`, sub: `${c.title}, ${byId(snap.data.companies, c.company)?.name ?? ''}` });
    return out.slice(0, 12);
  }, [q, snap]);
  return (
    <div className="search" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setShow(false)}>
      <Icon name="search" />
      <input type="search" placeholder="Search everything" value={q} onChange={(e) => { setQ(e.target.value); setShow(true); }} onFocus={() => setShow(true)} aria-label="Search" />
      {show && results.length > 0 && (
        <div className="search-results">
          {results.map((r) => (
            <button key={`${r.kind}${r.id}`} type="button" onClick={() => { ui.openRecord(r.kind, r.id); setShow(false); setQ(''); }}>
              <Icon name={r.kind === 'deal' ? 'deals' : r.kind === 'company' ? 'companies' : 'contacts'} />
              <span><div className="cell-main">{r.label}</div><div className="cell-sub">{r.sub}</div></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Toasts() {
  const toasts = useToasts();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <span>{t.text}</span>
          {t.undo && <button type="button" onClick={() => store().undo()}>Undo</button>}
        </div>
      ))}
    </div>
  );
}

export function Card({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card${className ? ` ${className}` : ''}`}>
      {(title || action) && <div className="card-head">{typeof title === 'string' ? <h2>{title}</h2> : title}{action}</div>}
      <div className="card-body">{children}</div>
    </section>
  );
}
