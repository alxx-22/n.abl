// Campaigns with what they actually produced: contacts reached through them,
// the deals they started and the revenue those deals won, against what was
// spent. The AI writes a brief from the website's own offer.

import { useMemo, useState } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import { dealStage, isOpen, isWon } from '../../../src/shared/objects.ts';
import { addDays, day } from '../../../src/shared/random.ts';
import type { Campaign } from '../../../src/shared/types.ts';
import { campaignBrief, useAi } from '../ai.ts';
import { dayLabel, money, pct } from '../format.ts';
import { hrefOf } from '../records.ts';
import { member, newId, store, useSnap, type Snapshot } from '../store.ts';
import { Badge, Button, Card, Drawer, Field, Icon, Modal, PageHead, Progress, Stat } from '../ui/kit.tsx';

const CHANNELS = ['Email', 'LinkedIn', 'Google Ads', 'Events', 'Webinar', 'Content', 'Referral', 'Direct mail'];
const STATUS_TONE = { planned: 'line', live: 'ok', done: 'plain' } as const;

function results(snap: Snapshot, c: Campaign) {
  const contacts = snap.data.contacts.filter((x) => x.campaign === c.id);
  const deals = snap.data.deals.filter((d) => d.campaign === c.id);
  const won = deals.filter((d) => isWon(snap.config, d));
  const wonValue = won.reduce((s, d) => s + d.value, 0);
  const pipeline = deals.filter((d) => isOpen(snap.config, d)).reduce((s, d) => s + d.value, 0);
  return { contacts, deals, won, wonValue, pipeline, roi: c.spend ? wonValue / c.spend : null, ctr: c.reach ? (c.clicks / c.reach) * 100 : 0 };
}

export function Campaigns() {
  const snap = useSnap();
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const all = useMemo(() => snap.data.campaigns.map((c) => ({ c, r: results(snap, c) })), [snap.version]);
  const spend = all.reduce((s, x) => s + x.c.spend, 0);
  const won = all.reduce((s, x) => s + x.r.wonValue, 0);
  const best = [...all].filter((x) => x.r.roi !== null).sort((a, b) => (b.r.roi ?? 0) - (a.r.roi ?? 0))[0];
  return (
    <div className="page-inner">
      <PageHead title="Campaigns" lede="Every contact and deal remembers the campaign that brought it, so each campaign shows the pipeline and revenue it made against what it cost." actions={<Button kind="primary" icon="plus" onClick={() => setCreating(true)}>New campaign</Button>} />
      <div className="grid g-4">
        <Card><Stat label="Spent" value={money(spend, true)} icon="pound" hint={`${all.filter((x) => x.c.status === 'live').length} live now`} /></Card>
        <Card><Stat label="Revenue won from campaigns" value={money(won, true)} icon="trophy" /></Card>
        <Card><Stat label="Return" value={spend ? `${(won / spend).toFixed(1)}×` : '—'} icon="activity" hint="Won revenue for each £1 spent" /></Card>
        <Card><Stat label="Best return" value={<span style={{ fontSize: 19 }}>{best?.c.name ?? '—'}</span>} icon="star" hint={best?.r.roi ? `${best.r.roi.toFixed(1)}×` : undefined} /></Card>
      </div>
      <Card flush className="mt-16">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Campaign</th><th>Status</th><th>Dates</th><th>Budget used</th><th className="right">Reach</th><th className="right">Click rate</th><th className="right">Contacts</th><th className="right">Pipeline</th><th className="right">Won</th><th className="right">Return</th></tr></thead>
            <tbody>
              {all.map(({ c, r }) => (
                <tr key={c.id} className="click" onClick={() => setOpen(c.id)}>
                  <td className="primary-cell">{c.name}<span className="sub ellipsis">{c.channels.join(' · ')}</span></td>
                  <td><Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge></td>
                  <td className="small">{dayLabel(c.start)} to {dayLabel(c.end)}</td>
                  <td style={{ minWidth: 140 }}><div className="row" style={{ gap: 8 }}><div className="grow"><Progress value={c.budget ? Math.min(100, (c.spend / c.budget) * 100) : 0} tone={c.spend > c.budget ? 'danger' : undefined} /></div><span className="xsmall num">{money(c.spend, true)}</span></div></td>
                  <td className="right num">{c.reach.toLocaleString('en-GB')}</td>
                  <td className="right num">{pct(r.ctr)}</td>
                  <td className="right num">{r.contacts.length}</td>
                  <td className="right num">{money(r.pipeline, true)}</td>
                  <td className="right num">{money(r.wonValue, true)}</td>
                  <td className="right num" style={{ color: r.roi !== null && r.roi < 1 ? 'var(--danger)' : undefined }}>{r.roi === null ? '—' : `${r.roi.toFixed(1)}×`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {open && <CampaignDrawer id={open} onClose={() => setOpen(null)} />}
      {creating && <NewCampaign onClose={() => setCreating(false)} onMade={(id) => { setCreating(false); setOpen(id); }} />}
    </div>
  );
}

function CampaignDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const c = snap.data.campaigns.find((x) => x.id === id);
  const [brief, setBrief] = useState('');
  const [by, setBy] = useState<'ai' | 'rules' | null>(null);
  const [busy, setBusy] = useState(false);
  if (!c) return null;
  const r = results(snap, c);
  const write = async () => {
    setBusy(true);
    const out = await campaignBrief(c, (whole) => setBrief(whole));
    setBrief(out.text);
    setBy(out.by);
    setBusy(false);
  };
  const set = (patch: Partial<Campaign>, toast: string) => store().put('campaigns', { ...c, ...patch }, toast);
  return (
    <Drawer wide title={c.name} sub={`${c.goal} · ${member(snap, c.owner)?.name ?? ''}`} onClose={onClose} actions={
      <select className="select input-sm" style={{ width: 120 }} value={c.status} onChange={(e) => set({ status: e.target.value as Campaign['status'] }, 'Status changed')} aria-label="Status">
        <option value="planned">Planned</option><option value="live">Live</option><option value="done">Done</option>
      </select>
    }>
      <div className="col" style={{ gap: 16 }}>
        <div className="grid g-4" style={{ gap: 10 }}>
          <Stat label="Contacts" value={r.contacts.length} />
          <Stat label="Deals" value={r.deals.length} />
          <Stat label="Won" value={money(r.wonValue, true)} />
          <Stat label="Return" value={r.roi === null ? '—' : `${r.roi.toFixed(1)}×`} />
        </div>
        <p className="small muted"><b>Audience:</b> {c.audience} · <b>Channels:</b> {c.channels.join(', ')} · <b>Budget:</b> {money(c.budget)} ({money(c.spend)} spent)</p>
        <section className="ai-card">
          <div className="row" style={{ marginBottom: 8 }}><span className="ai-mark"><Icon name="spark" size={13} />Campaign brief</span><span className="spacer" /><Button small kind="ai" icon="wand" busy={busy} onClick={write}>{brief ? 'Again' : ai === 'on' ? 'Write it' : 'Draft it'}</Button></div>
          {brief ? <div className={`ai-text small${busy ? ' streaming' : ''}`}>{brief}</div> : <p className="small faint">The message, hooks and what to send on each channel, from what your website says you sell.</p>}
          {by && <p className="xsmall faint mt-8">{by === 'ai' ? 'Written by the AI from your website.' : 'From the template.'}</p>}
        </section>
        <div className="grid g-2" style={{ gap: 16 }}>
          <div>
            <b className="small">Deals it started</b>
            {r.deals.slice(0, 10).map((d) => <a key={d.id} className="list-item click" href={hrefOf('deals', d.id)} onClick={onClose} style={{ color: 'inherit' }}><span className="grow ellipsis small">{d.name}</span><Badge tone={isWon(snap.config, d) ? 'ok' : 'line'}>{dealStage(snap.config, d)?.label}</Badge><span className="small num">{money(d.value, true)}</span></a>)}
            {!r.deals.length && <p className="small faint mt-8">None yet.</p>}
          </div>
          <div>
            <b className="small">People it reached</b>
            {r.contacts.slice(0, 10).map((p) => <a key={p.id} className="list-item click" href={hrefOf('contacts', p.id)} onClick={onClose} style={{ color: 'inherit' }}><span className="grow ellipsis small">{contactName(p)}</span><span className="xsmall faint">{snap.config.lifecycle_labels[p.lifecycle]}</span></a>)}
            {!r.contacts.length && <p className="small faint mt-8">None yet.</p>}
          </div>
        </div>
      </div>
    </Drawer>
  );
}

function NewCampaign({ onClose, onMade }: { onClose: () => void; onMade: (id: string) => void }) {
  const snap = useSnap();
  const [c, setC] = useState<Campaign>({ id: newId('g'), name: '', status: 'planned', channels: ['Email'], start: day(addDays(snap.today, 7)), end: day(addDays(snap.today, 37)), budget: 2000, spend: 0, owner: snap.config.me, goal: 'Book first meetings', audience: snap.ws.profile.audience ?? '', reach: 0, clicks: 0 });
  const set = (patch: Partial<Campaign>) => setC((x) => ({ ...x, ...patch }));
  return (
    <Modal title="New campaign" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon="plus" disabled={!c.name.trim()} onClick={() => { store().put('campaigns', { ...c, name: c.name.trim() }, 'Campaign created'); onMade(c.id); }}>Create</Button></>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label="Name"><input className="input" autoFocus value={c.name} onChange={(e) => set({ name: e.target.value })} placeholder="Spring webinar" /></Field>
        <div className="grid g-2" style={{ gap: 10 }}>
          <Field label="Goal"><input className="input" value={c.goal} onChange={(e) => set({ goal: e.target.value })} /></Field>
          <Field label="Budget (£)"><input className="input num" type="number" min={0} value={c.budget} onChange={(e) => set({ budget: Math.max(0, Number(e.target.value)) })} /></Field>
        </div>
        <Field label="Who it is for"><input className="input" value={c.audience} onChange={(e) => set({ audience: e.target.value })} /></Field>
        <Field label="Channels"><div className="row wrap" style={{ gap: 6 }}>{CHANNELS.map((ch) => { const on = c.channels.includes(ch); return <button key={ch} type="button" className={`chip${on ? ' on' : ''}`} onClick={() => set({ channels: on ? c.channels.filter((x) => x !== ch) : [...c.channels, ch] })}>{ch}</button>; })}</div></Field>
        <div className="grid g-2" style={{ gap: 10 }}>
          <Field label="Starts"><input className="input" type="date" value={c.start} onChange={(e) => set({ start: e.target.value })} /></Field>
          <Field label="Ends"><input className="input" type="date" value={c.end} onChange={(e) => set({ end: e.target.value })} /></Field>
        </div>
      </div>
    </Modal>
  );
}
