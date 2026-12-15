// The CRM around every page: the brand's glass over its own colours, the
// sidebar, the top bar with search (⌘K), create, the Copilot and what the
// agents have been doing, and the page for the hash.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AGENT_NAMES } from '../../src/shared/agents.ts';
import { aOrAn } from '../../src/shared/objects.ts';
import type { ObjectType } from '../../src/shared/types.ts';
import { setConfig } from './actions.ts';
import { useAi } from './ai.ts';
import { applyBrand, logoPlate, monogram, useViewerMode } from './brand.ts';
import { UiContext, type Ui } from './context.ts';
import { ago, firstName } from './format.ts';
import { HOSTED } from './hosted.ts';
import { getPrefs, setPrefs, usePrefs } from './prefs.ts';
import { hrefOf, OBJECT_ICON, recordIn, searchRecords, titleOf } from './records.ts';
import { go, useRoute } from './router.ts';
import { member, personName, store, useSnap, useToasts, type TeamState } from './store.ts';
import { Avatar, Badge, Button, Drawer, Icon, Menu, Modal, Popover, useHotkey } from './ui/kit.tsx';
import { Agents } from './views/Agents.tsx';
import { Approvals } from './views/Approvals.tsx';
import { Business } from './views/Business.tsx';
import { Campaigns } from './views/Campaigns.tsx';
import { Copilot } from './views/Copilot.tsx';
import { CreateRecord } from './views/Create.tsx';
import { Forecast } from './views/Forecast.tsx';
import { Forms } from './views/Forms.tsx';
import { Home } from './views/Home.tsx';
import { Inbox } from './views/Inbox.tsx';
import { ObjectIndex } from './views/Index.tsx';
import { Knowledge } from './views/Knowledge.tsx';
import { Lists } from './views/Lists.tsx';
import { Meetings } from './views/Meetings.tsx';
import { Products } from './views/Products.tsx';
import { Quotes } from './views/Quotes.tsx';
import { RecordPage } from './views/Record.tsx';
import { openSetup } from './views/Setup.tsx';
import { Reports } from './views/Reports.tsx';
import { Sequences } from './views/Sequences.tsx';
import { Settings } from './views/Settings.tsx';
import { Tasks } from './views/Tasks.tsx';
import { Workflows } from './views/Workflows.tsx';

interface NavItem { page: string; label: string; icon: string; count?: number; quiet?: boolean }

function useNav(): { label: string | null; items: NavItem[] }[] {
  const snap = useSnap();
  const { config, data, approvals, today } = snap;
  const t = config.terms;
  const m = config.modules;
  const pending = approvals.filter((a) => a.status === 'pending').length;
  const unread = data.conversations.filter((c) => c.status === 'open' && !c.read).length;
  const due = data.tasks.filter((x) => !x.done && x.owner === config.me && x.due <= today).length;
  const openTickets = data.tickets.filter((x) => config.ticket_stages.find((s) => s.id === x.stage)?.kind !== 'closed' && !x.owner).length;
  return [
    { label: null, items: [
      { page: 'home', label: 'Home', icon: 'home' },
      { page: 'inbox', label: 'Inbox', icon: 'inbox', count: unread },
      { page: 'approvals', label: 'Approvals', icon: 'approvals', count: pending },
      { page: 'tasks', label: 'Tasks', icon: 'tasks', count: due, quiet: true },
    ] },
    { label: 'CRM', items: [
      { page: 'contacts', label: t.contacts, icon: 'contacts' },
      { page: 'companies', label: t.companies, icon: 'companies' },
      { page: 'deals', label: t.deals, icon: 'deals' },
      ...(m.service ? [{ page: 'tickets', label: 'Tickets', icon: 'tickets', count: openTickets, quiet: true }] : []),
      { page: 'meetings', label: 'Meetings', icon: 'meetings' },
      ...(m.quotes ? [{ page: 'quotes', label: 'Quotes', icon: 'quotes' }] : []),
      { page: 'products', label: 'Products', icon: 'products' },
    ] },
    { label: 'AI and automation', items: [
      { page: 'agents', label: 'Agents', icon: 'agents' },
      { page: 'workflows', label: 'Workflows', icon: 'workflows' },
      ...(m.sequences ? [{ page: 'sequences', label: 'Sequences', icon: 'sequences' }] : []),
    ] },
    ...(m.marketing ? [{ label: 'Marketing', items: [
      { page: 'campaigns', label: 'Campaigns', icon: 'campaigns' },
      { page: 'forms', label: 'Forms', icon: 'forms' },
      { page: 'lists', label: 'Lists', icon: 'lists' },
    ] }] : [{ label: 'Marketing', items: [{ page: 'lists', label: 'Lists', icon: 'lists' }] }]),
    { label: 'Insights', items: [
      { page: 'reports', label: 'Dashboards', icon: 'reports' },
      { page: 'forecast', label: 'Forecast', icon: 'forecast' },
      ...(m.service ? [{ page: 'knowledge', label: 'Help centre', icon: 'knowledge' }] : []),
    ] },
  ];
}

const PAGE_TITLES: Record<string, string> = {
  home: 'Home', inbox: 'Inbox', approvals: 'Approvals', tasks: 'Tasks', meetings: 'Meetings', quotes: 'Quotes', products: 'Products', agents: 'Agents', workflows: 'Workflows',
  sequences: 'Sequences', campaigns: 'Campaigns', forms: 'Forms', lists: 'Lists', reports: 'Dashboards', forecast: 'Forecast', knowledge: 'Help centre', business: 'Your business', settings: 'Settings', tickets: 'Tickets',
};

export function Shell({ onLock }: { onLock: () => void }) {
  const snap = useSnap();
  const prefs = usePrefs();
  const viewer = useViewerMode();
  const route = useRoute();
  const nav = useNav();
  const { profile } = snap.ws;
  const brand = snap.config.brand;
  const [plate, setPlate] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [copilot, setCopilot] = useState<{ open: boolean; prompt?: string; n: number }>({ open: false, n: 0 });
  const [context, setContext] = useState<string | null>(null);
  const [create, setCreate] = useState<{ object: ObjectType; fields?: Record<string, unknown> } | null>(null);
  const [drill, setDrill] = useState<{ title: string; object: string; ids: string[] } | null>(null);

  useEffect(() => {
    const { mode, side } = applyBrand(profile.theme, brand, viewer);
    setPlate(logoPlate(profile.theme, side, mode));
  }, [profile.theme, brand, viewer]);
  useEffect(() => { document.title = `${profile.name} CRM · a demo by n.abl`; }, [profile.name]);
  useEffect(() => { setMenuOpen(false); }, [route.page, route.id]);

  const ui = useMemo<Ui>(() => ({
    copilot: (prompt, ctx) => { if (ctx) setContext(ctx); setCopilot((c) => ({ open: true, prompt, n: c.n + 1 })); },
    palette: () => setPalette(true),
    create: (object, fields) => setCreate({ object, fields }),
    drill: (title, object, ids) => setDrill({ title, object, ids }),
    setContext,
  }), []);

  useHotkey('k', (e) => { e.preventDefault(); setPalette(true); }, { meta: true, allowInInput: true });
  useHotkey('/', (e) => { e.preventDefault(); setPalette(true); });
  useHotkey('j', (e) => { e.preventDefault(); setCopilot((c) => ({ open: !c.open, n: c.n })); }, { meta: true, allowInInput: true });
  useHotkey('z', (e) => { e.preventDefault(); store().undo(); }, { meta: true });

  const logo = brand.show_logo ? profile.logo : null;
  const collapsed = prefs.collapsed;
  const me = member(snap, snap.config.me);
  const title = route.id && ['contacts', 'companies', 'deals', 'tickets'].includes(route.page)
    ? titleOf(route.page as ObjectType, recordIn(snap, route.page as ObjectType, route.id))
    : null;
  const section = PAGE_TITLES[route.page] ?? (['contacts', 'companies', 'deals'].includes(route.page) ? snap.config.terms[route.page as 'contacts' | 'companies' | 'deals'] : 'Home');

  return (
    <UiContext.Provider value={ui}>
      <div className="backdrop" />
      <div className={`app${collapsed ? ' collapsed' : ''}${menuOpen ? ' menu-open' : ''}`}>
        <aside className="side" aria-label="Main">
          <div className="side-brand">
            {logo && !collapsed && <img className={`side-logo${plate ? ' plate' : ''}`} src={logo} alt={profile.name} style={plate ? { background: plate } : undefined} />}
            {(!logo || collapsed) && <span className="side-mono">{monogram(profile.name)}</span>}
            {!logo && <span className="side-name">{profile.name}<small>CRM · demo</small></span>}
          </div>
          <nav className="side-nav">
            {nav.map((g, i) => (
              <div key={i} className="nav-group">
                {g.label && <span>{g.label}</span>}
                {g.items.map((it) => (
                  <a key={it.page} href={`#/${it.page}`} className={`nav-item${route.page === it.page ? ' on' : ''}`} title={collapsed ? it.label : undefined} aria-current={route.page === it.page ? 'page' : undefined}>
                    <Icon name={it.icon} size={17} /><span className="ellipsis">{it.label}</span>
                    {it.count ? <span className={`count${it.quiet ? ' quiet' : ''}`}>{it.count > 99 ? '99+' : it.count}</span> : null}
                  </a>
                ))}
              </div>
            ))}
          </nav>
          <div className="side-foot">
            <a href="#/business" className={`nav-item${route.page === 'business' ? ' on' : ''}`} title={collapsed ? 'Your business' : undefined}><Icon name="business" size={17} /><span>Your business</span></a>
            <a href="#/settings" className={`nav-item${route.page === 'settings' ? ' on' : ''}`} title={collapsed ? 'Settings' : undefined}><Icon name="settings" size={17} /><span>Settings</span></a>
            <button className="nav-item hide-sm" onClick={() => setPrefs({ collapsed: !collapsed })} title={collapsed ? 'Expand the sidebar' : 'Collapse the sidebar'}><Icon name={collapsed ? 'right' : 'left'} size={17} /><span>Collapse</span></button>
          </div>
        </aside>
        {menuOpen && <div className="scrim" style={{ zIndex: 57 }} onClick={() => setMenuOpen(false)} />}
        <div className="main">
          <header className="topbar">
            <Button kind="ghost" icon="menu" title="Menu" className="show-sm" onClick={() => setMenuOpen(true)} />
            <div className="crumbs hide-sm">
              {title ? <><a href={`#/${route.page}`}>{section}</a><Icon name="right" size={12} /><b className="ellipsis" style={{ maxWidth: 260 }}>{title}</b></> : <b>{section}</b>}
            </div>
            <div className="spacer" />
            <button className="search-btn" onClick={() => setPalette(true)} aria-label="Search and commands">
              <Icon name="search" size={15} /><span className="ellipsis">Search or jump to…</span><kbd>⌘K</kbd>
            </button>
            <div className="spacer" />
            {snap.team && <TeamLine team={snap.team} />}
            <CreateMenu onCreate={(o) => setCreate({ object: o })} />
            <AiButton onClick={() => setCopilot((c) => ({ open: !c.open, n: c.n }))} />
            <Notifications />
            <Menu align="right" width={260} trigger={(open) => (
              <button className="btn btn-ghost btn-round" style={{ padding: 2, height: 36, width: 36 }} onClick={open} aria-label="Your account">
                {me && <Avatar name={me.name} colour={me.colour} size={32} />}
              </button>
            )} items={() => [
              { kind: 'label', label: `Signed in as ${me?.name ?? ''}` },
              // On the demo service each browser is one person on the team, so this switches who you are, not just the view.
              ...snap.config.team.filter((m) => m.id !== snap.config.me).slice(0, 6).map((m) => ({ label: HOSTED ? `Switch to ${m.name}` : `View as ${m.name}`, icon: 'users', hint: m.role, onClick: () => setConfig((c) => ({ ...c, me: m.id }), HOSTED ? `You are ${m.name} now` : `Now viewing as ${m.name}`) })),
              { kind: 'sep', label: '' },
              { label: 'Re-run the setup wizard', icon: 'wand', onClick: openSetup },
              { label: 'Settings', icon: 'settings', onClick: () => go('settings') },
              { label: 'Close this demo', icon: 'logout', onClick: onLock, hint: 'Code needed again' },
            ]} />
          </header>
          <main className="page" id="page">
            <div className="page-inner">
              <Page />
            </div>
          </main>
        </div>
      </div>
      {palette && <CommandPalette onClose={() => setPalette(false)} onCopilot={(q) => { setPalette(false); setCopilot((c) => ({ open: true, prompt: q, n: c.n + 1 })); }} onCreate={(o) => { setPalette(false); setCreate({ object: o }); }} />}
      {copilot.open && <Copilot key={copilot.n} prompt={copilot.prompt} context={context} onClose={() => setCopilot((c) => ({ ...c, open: false, prompt: undefined }))} />}
      {create && <CreateRecord object={create.object} fields={create.fields} onClose={() => setCreate(null)} />}
      {drill && <DrillDrawer {...drill} onClose={() => setDrill(null)} />}
      <Toasts />
    </UiContext.Provider>
  );
}

function Page() {
  const route = useRoute();
  const { page, id } = route;
  let el: ReactNode;
  switch (page) {
    case 'home': el = <Home />; break;
    case 'inbox': el = <Inbox />; break;
    case 'approvals': el = <Approvals />; break;
    case 'tasks': el = <Tasks />; break;
    case 'contacts': case 'companies': case 'deals': case 'tickets':
      el = id ? <RecordPage key={`${page}/${id}`} object={page as ObjectType} id={id} /> : <ObjectIndex key={page} object={page as ObjectType} />;
      break;
    case 'meetings': el = <Meetings />; break;
    case 'quotes': el = <Quotes />; break;
    case 'products': el = <Products />; break;
    case 'agents': el = <Agents />; break;
    case 'workflows': el = <Workflows />; break;
    case 'sequences': el = <Sequences />; break;
    case 'campaigns': el = <Campaigns />; break;
    case 'forms': el = <Forms />; break;
    case 'lists': el = <Lists />; break;
    case 'reports': el = <Reports />; break;
    case 'forecast': el = <Forecast />; break;
    case 'knowledge': el = <Knowledge />; break;
    case 'business': el = <Business />; break;
    case 'settings': el = <Settings />; break;
    default: el = <Home />;
  }
  return <>{el}</>;
}

/** On the demo service: whether this page's changes have reached the team, and who else has it open. */
function TeamLine({ team }: { team: TeamState }) {
  const snap = useSnap();
  const faces = team.here.slice(0, 3).map((n) => snap.config.team.find((m) => m.name === n) ?? { name: n, colour: undefined });
  const text = team.status === 'offline' ? 'Offline' : team.status === 'saving' ? 'Saving' : 'Saved';
  const title = [
    team.status === 'offline' ? 'Not connected: your changes are kept on this page and saved when you are back.' : team.status === 'saving' ? 'Saving your changes for your team.' : 'Your changes are saved, and your team sees them within a few seconds.',
    team.here.length ? `Here now: ${team.here.join(', ')}.` : 'Nobody else has it open just now.',
  ].join(' ');
  return (
    <span className="team-line hide-sm" title={title} aria-label={title} role="status">
      <i className={`dot ${team.status}`} />
      {text}
      {faces.length > 0 && <span className="avatars">{faces.map((m) => <Avatar key={m.name} name={m.name} colour={m.colour} size={22} />)}</span>}
      {team.here.length > 3 && <span>+{team.here.length - 3}</span>}
    </span>
  );
}

function CreateMenu({ onCreate }: { onCreate: (o: ObjectType) => void }) {
  const snap = useSnap();
  const t = snap.config.terms;
  return (
    <Menu align="right" trigger={(open) => <Button kind="primary" icon="plus" onClick={open} className="btn-round"><span className="hide-sm">Create</span></Button>} items={[
      { label: t.contact, icon: 'contacts', onClick: () => onCreate('contacts') },
      { label: t.company, icon: 'companies', onClick: () => onCreate('companies') },
      { label: t.deal, icon: 'deals', onClick: () => onCreate('deals') },
      ...(snap.config.modules.service ? [{ label: 'Ticket', icon: 'tickets', onClick: () => onCreate('tickets') }] : []),
      { kind: 'sep', label: '' },
      { label: 'Task', icon: 'tasks', onClick: () => go('tasks?new=1') },
      { label: 'Meeting', icon: 'meetings', onClick: () => go('meetings?new=1') },
      ...(snap.config.modules.quotes ? [{ label: 'Quote', icon: 'quotes', onClick: () => go('quotes?new=1') }] : []),
      { label: 'Workflow', icon: 'workflows', onClick: () => go('workflows?new=1') },
    ]} />
  );
}

function AiButton({ onClick }: { onClick: () => void }) {
  const ai = useAi();
  return (
    <Button kind="ai" icon="spark" onClick={onClick} title={ai === 'on' ? 'Ask the Copilot (⌘J)' : 'The Copilot answers from the CRM’s rules here (⌘J)'} className="btn-round">
      <span className="hide-sm">Copilot</span>
    </Button>
  );
}

function Notifications() {
  const snap = useSnap();
  const prefs = usePrefs();
  const [rect, setRect] = useState<DOMRect | null>(null);
  const seen = prefs.seen;
  const logs = [...snap.data.logs].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 14);
  const fresh = logs.filter((l) => Date.parse(l.at) > seen).length;
  const pending = snap.approvals.filter((a) => a.status === 'pending');
  return (
    <>
      <button className="btn btn-ghost btn-icon btn-round" style={{ position: 'relative' }} title="What the agents and workflows did" onClick={(e) => { setRect((e.currentTarget as HTMLElement).getBoundingClientRect()); setPrefs({ seen: Date.now() }); }}>
        <Icon name="bell" size={17} />
        {fresh > 0 && <span style={{ position: 'absolute', top: 6, right: 7, width: 8, height: 8, borderRadius: 9, background: 'var(--danger)', boxShadow: '0 0 0 2px var(--ground)' }} />}
      </button>
      {rect && (
        <Popover rect={rect} align="right" width={360} onClose={() => setRect(null)}>
          <div style={{ padding: '10px 12px 6px' }} className="row"><b className="grow">Activity</b>{pending.length > 0 && <a href="#/approvals" onClick={() => setRect(null)} className="small">{pending.length} waiting for you</a>}</div>
          <div style={{ maxHeight: 420, overflow: 'auto', padding: '0 6px 6px' }}>
            {!logs.length && <p className="muted small" style={{ padding: 12 }}>Nothing yet. Agents and workflows log what they do here.</p>}
            {logs.map((l) => (
              <a key={l.id} className="menu-item" href={l.object && l.record && l.object !== 'conversations' ? hrefOf(l.object, l.record) : '#/agents'} onClick={() => setRect(null)} style={{ alignItems: 'flex-start', textDecoration: 'none', color: 'inherit' }}>
                <span className="icon-box" style={{ width: 28, height: 28, borderRadius: 8, display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', color: 'var(--accent-ink)', flex: 'none' }}><Icon name={l.actor.startsWith('workflow:') ? 'workflows' : 'spark'} size={14} /></span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="small strong" style={{ display: 'block' }}>{l.actor.startsWith('agent:') ? AGENT_NAMES[l.actor.slice(6)] ?? personName(snap, l.actor) : personName(snap, l.actor)} <span className="faint" style={{ fontWeight: 450 }}>{l.action}</span></span>
                  <span className="small muted" style={{ display: 'block', whiteSpace: 'normal' }}>{l.detail}</span>
                </span>
                <small>{ago(l.at)}</small>
              </a>
            ))}
          </div>
        </Popover>
      )}
    </>
  );
}

function Toasts() {
  const toasts = useToasts();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          {t.text}
          {t.undo && <button onClick={() => store().undo()}>Undo</button>}
        </div>
      ))}
    </div>
  );
}

// ── Command palette ──────────────────────────────────────────────────────

interface Cmd { id: string; label: string; sub?: string; icon: string; run: () => void; group: string }

function CommandPalette({ onClose, onCopilot, onCreate }: { onClose: () => void; onCopilot: (q: string) => void; onCreate: (o: ObjectType) => void }) {
  const snap = useSnap();
  const nav = useNav();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const items = useMemo<Cmd[]>(() => {
    const t = snap.config.terms;
    const pages: Cmd[] = [...nav.flatMap((g) => g.items), { page: 'business', label: 'Your business', icon: 'business' }, { page: 'settings', label: 'Settings', icon: 'settings' }]
      .map((it) => ({ id: `p:${it.page}`, label: it.label, icon: it.icon, group: 'Go to', run: () => go(it.page) }));
    const actions: Cmd[] = [
      { id: 'c:deal', label: `Create ${aOrAn(t.deal)} ${t.deal.toLowerCase()}`, icon: 'plus', group: 'Actions', run: () => onCreate('deals') },
      { id: 'c:contact', label: `Create ${aOrAn(t.contact)} ${t.contact.toLowerCase()}`, icon: 'plus', group: 'Actions', run: () => onCreate('contacts') },
      { id: 'c:company', label: `Create ${aOrAn(t.company)} ${t.company.toLowerCase()}`, icon: 'plus', group: 'Actions', run: () => onCreate('companies') },
      ...(snap.config.modules.service ? [{ id: 'c:ticket', label: 'Create a ticket', icon: 'plus', group: 'Actions', run: () => onCreate('tickets') }] : []),
      { id: 'a:report', label: 'Ask a question of your data', icon: 'reports', group: 'Actions', run: () => go('reports?ask=1') },
      { id: 'a:workflow', label: 'Describe a workflow for the AI to build', icon: 'wand', group: 'Actions', run: () => go('workflows?new=1') },
      { id: 'a:undo', label: 'Undo the last change', icon: 'undo', group: 'Actions', run: () => store().undo() },
      { id: 'a:theme', label: 'Branding and theme', icon: 'palette', group: 'Actions', run: () => go('settings/branding') },
      { id: 'a:reset', label: 'Reset the demo data', icon: 'refresh', group: 'Actions', run: () => go('settings/data') },
    ];
    if (!q.trim()) {
      const recent = getPrefs().recent.map((r) => {
        const rec = recordIn(snap, r.object as ObjectType, r.id);
        return rec ? { id: `r:${r.object}:${r.id}`, label: titleOf(r.object as ObjectType, rec), icon: OBJECT_ICON[r.object as ObjectType] ?? 'note', group: 'Recent', run: () => { location.hash = hrefOf(r.object, r.id); } } : null;
      }).filter((x): x is Cmd => Boolean(x)).slice(0, 5);
      return [...recent, ...actions.slice(0, 5), ...pages];
    }
    const lq = q.toLowerCase();
    const hits = searchRecords(snap, q, 10).map((h) => ({ id: `r:${h.object}:${h.id}`, label: h.title, sub: h.sub, icon: OBJECT_ICON[h.object], group: 'Records', run: () => { location.hash = hrefOf(h.object, h.id); } }));
    return [
      ...hits,
      ...pages.filter((p) => p.label.toLowerCase().includes(lq)),
      ...actions.filter((a) => a.label.toLowerCase().includes(lq)),
      { id: 'ai', label: `Ask the Copilot: “${q}”`, icon: 'spark', group: 'AI', run: () => onCopilot(q) },
    ];
  }, [q, snap.version]);
  useEffect(() => setActive(0), [q]);
  const runAt = useCallback((i: number) => {
    const it = items[i];
    if (!it) return;
    if (it.id !== 'ai') onClose();
    it.run();
  }, [items, onClose]);
  let lastGroup = '';
  return (
    <Modal onClose={onClose} className="palette">
      <div className="palette-input" style={{ margin: '-12px -20px 0' }}>
        <Icon name="search" size={18} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search records, pages and actions, or ask the Copilot" aria-label="Search" onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          if (e.key === 'Enter') { e.preventDefault(); runAt(active); }
        }} />
        <kbd>Esc</kbd>
      </div>
      <div className="palette-list" style={{ margin: '0 -14px', maxHeight: '52vh' }} role="listbox">
        {items.map((it, i) => {
          const head = it.group !== lastGroup ? <div className="menu-label" key={`g${i}`}>{it.group}</div> : null;
          lastGroup = it.group;
          return (
            <div key={it.id}>
              {head}
              <div className={`palette-item${i === active ? ' active' : ''}`} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => runAt(i)}>
                <span className="icon-box"><Icon name={it.icon} size={15} /></span>
                <span className="grow ellipsis"><span>{it.label}</span>{it.sub && <span className="faint small" style={{ marginLeft: 8 }}>{it.sub}</span>}</span>
                {i === active && <kbd>↵</kbd>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="palette-foot" style={{ margin: '0 -20px -18px' }}><span>↑↓ to move</span><span>↵ to open</span><span>⌘J for the Copilot</span><span className="spacer" /><span>{firstName(snap.config.team.find((m) => m.id === snap.config.me)?.name ?? '')}’s view</span></div>
    </Modal>
  );
}

// ── The records behind a number ─────────────────────────────────────────

function DrillDrawer({ title, object, ids, onClose }: { title: string; object: string; ids: string[]; onClose: () => void }) {
  const snap = useSnap();
  const crm = ['contacts', 'companies', 'deals', 'tickets'].includes(object);
  const rows = ids.slice(0, 200).map((id) => {
    if (crm) {
      const r = recordIn(snap, object as ObjectType, id);
      return r ? { id, title: titleOf(object as ObjectType, r), href: hrefOf(object, id) } : null;
    }
    if (object === 'activities') {
      const a = snap.data.activities.find((x) => x.id === id);
      return a ? { id, title: `${a.subject} · ${a.at.slice(0, 10)}`, href: a.deal ? hrefOf('deals', a.deal) : a.contact ? hrefOf('contacts', a.contact) : a.company ? hrefOf('companies', a.company) : null } : null;
    }
    if (object === 'meetings') {
      const m = snap.data.meetings.find((x) => x.id === id);
      return m ? { id, title: `${m.title} · ${m.start.slice(0, 10)}`, href: m.deal ? hrefOf('deals', m.deal) : null } : null;
    }
    return null;
  }).filter(Boolean) as { id: string; title: string; href: string | null }[];
  return (
    <Drawer title={title} sub={`${ids.length} record${ids.length === 1 ? '' : 's'}`} onClose={onClose}>
      <div className="list">
        {rows.map((r) => r.href ? <a key={r.id} className="list-item click" href={r.href} onClick={onClose} style={{ color: 'inherit', textDecoration: 'none' }}><span className="grow ellipsis">{r.title}</span><Icon name="right" size={14} /></a> : <div key={r.id} className="list-item"><span className="grow ellipsis">{r.title}</span></div>)}
        {!rows.length && <p className="muted">No records.</p>}
      </div>
      {ids.length > 200 && <p className="faint small mt-8">Showing the first 200.</p>}
      <Badge tone="line">Numbers and lists come from the same report rules</Badge>
    </Drawer>
  );
}
