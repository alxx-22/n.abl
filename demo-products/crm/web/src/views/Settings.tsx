// Settings, in the sections a CRM admin expects. Every change saves straight
// away as one undo step, and the agents and workflows see it at once.

import { useState } from 'react';
import { blueprint, blueprintMarkdown } from '../../../src/shared/blueprint.ts';
import { OBJECT_LABELS } from '../../../src/shared/objects.ts';
import { presetLabel } from '../../../src/shared/presets.ts';
import type { CrmConfig, ObjectType } from '../../../src/shared/types.ts';
import { setConfig } from '../actions.ts';
import { dayLabel } from '../format.ts';
import { HOSTED } from '../hosted.ts';
import { tick } from '../prefs.ts';
import { go, setQuery, useRoute } from '../router.ts';
import { store, useSnap } from '../store.ts';
import { Badge, Button, Card, Confirm, Icon, PageHead, Segmented } from '../ui/kit.tsx';
import { download } from '../ui/table.tsx';
import { openSetup } from './Setup.tsx';
import { AgentsEditor, AiEditor, BrandEditor, ChipList, IntegrationsEditor, ModulesEditor, NotificationsEditor, PipelineEditor, ProductsEditor, PropertiesEditor, QuoteSettings, Row, ScoringEditor, ServiceEditor, TeamEditor, TermsEditor } from './ConfigParts.tsx';

const SECTIONS: { group: string; items: { id: string; label: string; icon: string }[] }[] = [
  { group: 'Your account', items: [
    { id: 'branding', label: 'Branding', icon: 'palette' },
    { id: 'team', label: 'Team and targets', icon: 'users' },
    { id: 'notifications', label: 'Notifications', icon: 'bell' },
  ] },
  { group: 'Your CRM', items: [
    { id: 'pipelines', label: 'Pipelines and words', icon: 'deals' },
    { id: 'properties', label: 'Fields', icon: 'columns' },
    { id: 'products', label: 'Products and quotes', icon: 'products' },
    { id: 'scoring', label: 'Lead scoring', icon: 'target' },
    { id: 'service', label: 'Service desk', icon: 'tickets' },
  ] },
  { group: 'AI and tools', items: [
    { id: 'ai', label: 'AI and agents', icon: 'spark' },
    { id: 'modules', label: 'Features', icon: 'grid' },
    { id: 'integrations', label: 'Integrations', icon: 'plug' },
  ] },
  { group: 'Demo', items: [{ id: 'data', label: 'Demo data and code', icon: 'database' }] },
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function Settings() {
  const snap = useSnap();
  const route = useRoute();
  const section = route.id && SECTIONS.some((g) => g.items.some((i) => i.id === route.id)) ? route.id : 'branding';
  const c = snap.config;
  const put = (next: CrmConfig, toast = 'Saved') => {
    setConfig(() => next, toast);
    if (section === 'branding') tick('brand');
  };
  const label = SECTIONS.flatMap((g) => g.items).find((i) => i.id === section)?.label ?? 'Settings';
  return (
    <div className="page-inner">
      <PageHead title="Settings" lede="Shape the CRM around how you work. Changes save as you make them, and undo (⌘Z) takes any of them back." />
      <div className="settings">
        <nav className="settings-nav glass card" aria-label="Settings sections">
          {SECTIONS.map((g) => (
            <div key={g.group} className="col" style={{ gap: 1, marginBottom: 6 }}>
              <div className="menu-label">{g.group}</div>
              {g.items.map((i) => <a key={i.id} href={`#/settings/${i.id}`} className={`nav-item${section === i.id ? ' on' : ''}`}><Icon name={i.icon} size={16} /><span>{i.label}</span></a>)}
            </div>
          ))}
        </nav>
        <div className="set-section">
          <h2 className="sr-only">{label}</h2>
          {section === 'branding' && <>
            <Card title="Your look" sub="Taken from your website. Everything here changes the CRM as you click." icon="palette">
              <BrandEditor c={c} put={(n) => put(n, 'Branding saved')} profile={snap.ws.profile} />
            </Card>
          </>}
          {section === 'team' && <>
            <Card title="Team" sub="Everyone in the demo is made up. Rename them to people you know to make it feel real." icon="users">
              <TeamEditor c={c} put={put} owned={(id) => snap.data.deals.filter((d) => d.owner === id).length + snap.data.contacts.filter((x) => x.owner === id).length + snap.data.companies.filter((x) => x.owner === id).length} />
            </Card>
            <Card title="Financial year">
              <Row title="Starts in" desc="Quarters in the forecast and reports follow it.">
                <select className="select input-sm" style={{ width: 160 }} value={c.fiscal_start} onChange={(e) => put({ ...c, fiscal_start: Number(e.target.value) })} aria-label="Financial year starts in">{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
              </Row>
            </Card>
          </>}
          {section === 'notifications' && <Card title="Tell me when" icon="bell"><NotificationsEditor c={c} put={put} /></Card>}
          {section === 'pipelines' && <>
            <Card title="Pipelines" sub="Stages, and how likely a deal in each is to close." icon="deals"><PipelineEditor c={c} put={put} used={(p, s) => snap.data.deals.filter((d) => d.pipeline === p && (!s || d.stage === s)).length} /></Card>
            <Card title="Your words" sub="What the CRM calls things, everywhere." icon="edit"><TermsEditor c={c} put={put} /></Card>
            <Card title="Lists people pick from" icon="layers">
              <Row title="Where leads come from"><ChipList label="Sources" items={c.sources} onChange={(sources) => sources.length && put({ ...c, sources })} /></Row>
              <Row title="Lead statuses"><ChipList label="Lead statuses" items={c.lead_statuses} onChange={(lead_statuses) => lead_statuses.length && put({ ...c, lead_statuses })} /></Row>
              <Row title="Why deals are lost"><ChipList label="Lost reasons" items={c.lost_reasons} onChange={(lost_reasons) => lost_reasons.length && put({ ...c, lost_reasons })} /></Row>
              <Row title="Competitors"><ChipList label="Competitors" items={c.competitors} onChange={(competitors) => put({ ...c, competitors })} /></Row>
            </Card>
          </>}
          {section === 'properties' && <PropertiesSection c={c} put={put} />}
          {section === 'products' && <>
            <Card title="Products and prices" sub={snap.ws.profile.pricing_url ? 'Prices marked “website” were read from your pricing page.' : undefined} icon="products"><ProductsEditor c={c} put={put} /></Card>
            <Card title="Quotes" icon="quotes"><QuoteSettings c={c} put={put} /></Card>
          </>}
          {section === 'scoring' && <Card title="Lead scoring" sub="Each contact gets a score out of 100 from these rules. Open a contact to see why it scored what it did." icon="target"><ScoringEditor c={c} put={put} /></Card>}
          {section === 'service' && <Card title="Service desk" icon="tickets"><ServiceEditor c={c} put={put} /></Card>}
          {section === 'ai' && <>
            <Card title="AI" icon="spark"><AiEditor c={c} put={put} /></Card>
            <Card title="Agents" sub="Suggest: every change waits in Approvals. Act: low-risk changes are made and logged, and anything that writes to a customer still waits." icon="agents" actions={<Button small kind="ghost" icon="right" onClick={() => go('agents')}>What they have done</Button>}>
              <AgentsEditor c={c} put={put} />
            </Card>
          </>}
          {section === 'modules' && <Card title="Features" sub="Switch off what you would not use; it leaves the menu." icon="grid"><ModulesEditor c={c} put={put} /></Card>}
          {section === 'integrations' && <Card title="Integrations" icon="plug"><IntegrationsEditor c={c} put={put} tools={snap.ws.profile.tools_seen} /></Card>}
          {section === 'data' && <DataSection />}
        </div>
      </div>
    </div>
  );
}

function PropertiesSection({ c, put }: { c: CrmConfig; put: (next: CrmConfig) => void }) {
  const route = useRoute();
  const object = (['contacts', 'companies', 'deals', 'tickets'] as ObjectType[]).find((o) => o === route.query.get('object')) ?? 'deals';
  const labels = OBJECT_LABELS(c);
  return (
    <Card title="Fields" sub="What each record holds. Custom ones show on the record, in tables, filters, lists, reports and workflows." icon="columns" actions={
      <Segmented label="Record type" value={object} onChange={(v) => setQuery({ object: v })} options={(['deals', 'contacts', 'companies', 'tickets'] as ObjectType[]).map((o) => ({ id: o, label: labels[o].many }))} />
    }>
      <PropertiesEditor key={object} c={c} put={put} object={object} />
    </Card>
  );
}

function DataSection() {
  const snap = useSnap();
  const ws = snap.ws;
  const c = snap.config;
  const [ask, setAsk] = useState<'reset' | 'fresh' | null>(null);
  const counts = [
    [snap.config.terms.companies, snap.data.companies.length], [snap.config.terms.contacts, snap.data.contacts.length], [snap.config.terms.deals, snap.data.deals.length],
    ['Tickets', snap.data.tickets.length], ['Activities', snap.data.activities.length], ['Meetings', snap.data.meetings.length],
  ] as const;
  const slug = ws.profile.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'crm';
  // Made when asked for, from the CRM as it is now, changes included.
  const plan = () => blueprint({ data: snap.data, config: snap.config, today: snap.today, profile: ws.profile }, { business: ws.profile.name });
  const saved = snap.synced === 'team' ? 'Saved on n.abl\u2019s demo service. Everyone with your code sees the same CRM, on any device.'
    : snap.synced === 'account' ? 'Saved to your Claude account, so it is the same on any device.' : snap.synced === 'local' ? 'Saved in this browser.' : 'Not saved: this browser blocks storage, so changes last until you close it.';
  const everyone = snap.synced === 'team' ? ' for everyone using your code' : '';
  return (
    <>
      <Card title="Practice data" icon="database" sub="Made-up companies and people, built around your products and process.">
        <div className="row wrap" style={{ gap: 18, marginBottom: 6 }}>{counts.map(([l, n]) => <div key={l}><div className="xsmall faint">{l}</div><b className="num">{n}</b></div>)}</div>
        <Row title="How busy" desc="How much history and pipeline there is. Takes effect when you rebuild.">
          <Segmented label="How busy" value={c.volume} onChange={(v) => setConfig((x) => ({ ...x, volume: v }), 'Saved: rebuild to see it')} options={[{ id: 'light', label: 'Quiet' }, { id: 'standard', label: 'Normal' }, { id: 'busy', label: 'Busy' }]} />
        </Row>
        <Row title="Start again" desc={`The same companies, as they were on day one, built from your current settings${everyone}. Your settings stay.`}>
          <Button icon="refresh" onClick={() => setAsk('reset')}>Reset the data</Button>
        </Row>
        <Row title="Different companies" desc={`A new set of practice companies, people and deals${everyone}.`}>
          <Button icon="wand" onClick={() => setAsk('fresh')}>Load new data</Button>
        </Row>
        <Row title="Take a copy" desc="Everything in the demo as a JSON file.">
          <Button icon="download" onClick={() => download(`${ws.profile.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}-crm-demo.json`, JSON.stringify({ config: snap.config, data: snap.data }, null, 2), 'application/json')}>Download</Button>
        </Row>
        <Row title="Run the setup again" desc="Walk through the setup steps from the start.">
          <Button icon="rocket" onClick={openSetup}>Open setup</Button>
        </Row>
      </Card>
      <Card title="Your build plan" icon="layers" sub="This set-up written down as the plan for a real CRM.">
        <Row title="Document" desc="The words, stages, fields, price list, forms, automation and agents, then the questions we would ask you first. To read or share with your team.">
          <Button icon="download" onClick={() => download(`${slug}-crm-blueprint.md`, blueprintMarkdown(plan()), 'text/markdown')}>Download</Button>
        </Row>
        <Row title="For other tools" desc="The same plan as JSON.">
          <Button icon="download" onClick={() => download(`${slug}-crm-blueprint.json`, JSON.stringify(plan(), null, 2), 'application/json')}>Download JSON</Button>
        </Row>
      </Card>
      <Card title="This demo" icon="key">
        <Row title="Made for">{ws.for.name || ws.for.company ? <span className="small">{[ws.for.name, ws.for.company].filter(Boolean).join(', ')}</span> : <span className="small faint">A sample</span>}</Row>
        <Row title="Code">{<span className="small num">{ws.key_prefix}-…</span>}</Row>
        <Row title="Set up as"><span className="small">{presetLabel(c.preset, c.niche)}</span></Row>
        <Row title="Opens until">{ws.kind === 'sample' ? <Badge tone="line">No end date</Badge> : <span className="small">{dayLabel(ws.expires.slice(0, 10))}</span>}</Row>
        <Row title="Your changes" desc={saved}><Badge tone={snap.synced === 'memory' ? 'warn' : 'ok'}>{snap.synced === 'team' ? 'Shared with your team' : snap.synced === 'account' ? 'Synced' : snap.synced === 'local' ? 'This browser' : 'Not saved'}</Badge></Row>
        {snap.team && <Row title="Here now" desc="Who else on your team has the CRM open.">{snap.team.here.length ? <span className="small">{snap.team.here.join(', ')}</span> : <span className="small faint">Just you</span>}</Row>}
      </Card>
      {ask && (
        <Confirm title={ask === 'reset' ? 'Reset the practice data?' : 'Load new practice data?'} confirm={ask === 'reset' ? 'Reset' : 'Load new data'} danger onClose={() => setAsk(null)}
          onConfirm={() => { void store().reset(ask === 'fresh'); setAsk(null); go('home'); }}>
          {HOSTED ? 'Everything your team added or changed in the data goes, for everyone using your code. Your settings stay. This cannot be undone.' : 'Everything you added or changed in the data goes. Your settings stay. This cannot be undone.'}
        </Confirm>
      )}
    </>
  );
}
