// One record: who or what it is and every property on the left, its story in
// the middle (the AI's read, the stage path, the composer and the timeline,
// or the conversation for a ticket), and everything linked to it, with the
// scores and their reasons, on the right.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import { companyHealth, dealHealth, duplicates, leadScore, scoreBand, slaState, triageTicket, winScore, type Reason } from '../../../src/shared/insights.ts';
import { COMPANY_TYPES, dealStage, DEAL_TYPES, FORECAST_LABELS, forecastOf, isOpen, OBJECT_LABELS, PRIORITY_LABELS, stagesOf, ticketStage } from '../../../src/shared/objects.ts';
import { lineValue, presetFor, QTY_LABEL } from '../../../src/shared/presets.ts';
import { daysBetween } from '../../../src/shared/random.ts';
import type { Company, Contact, Deal, LineItem, ObjectType, Ticket } from '../../../src/shared/types.ts';
import { create, enrol, mergeContacts, moveDeal, removeRecords, setEnrollment, update } from '../actions.ts';
import { aiInstead, aiOn, summarise, summariseByRule, useAi } from '../ai.ts';
import { useUi } from '../context.ts';
import { HEALTH_LABEL, HEALTH_TONE, LIFECYCLE_TONE, PRIORITY_TONE, StageBadge } from '../fields.tsx';
import { count, dayLabel, money, relDay, when } from '../format.ts';
import { aiErrorText } from '../platform.ts';
import { remember, tick } from '../prefs.ts';
import { hrefOf, recordIn, subOf, titleOf, type AnyRecord } from '../records.ts';
import { go } from '../router.ts';
import { byId, member, store, useSnap } from '../store.ts';
import { Avatar, Badge, Button, CompanyTile, Confirm, Empty, Icon, Menu, ScoreRing } from '../ui/kit.tsx';
import { PropertyPanel } from '../ui/props.tsx';
import { Bubbles, ReplyBox } from '../ui/thread.tsx';
import { Composer, Timeline, type ComposeTab } from '../ui/timeline.tsx';
import { LostReason } from './Index.tsx';

export function RecordPage({ object, id }: { object: ObjectType; id: string }) {
  const snap = useSnap();
  const ui = useUi();
  const rec = recordIn(snap, object, id);
  const [tab, setTab] = useState<ComposeTab>(object === 'tickets' ? 'note' : 'note');
  const [confirm, setConfirm] = useState(false);
  const composer = useRef<HTMLDivElement>(null);
  const labels = OBJECT_LABELS(snap.config)[object];
  useEffect(() => { if (rec) remember(object, id); }, [object, id, Boolean(rec)]);
  useEffect(() => { if (rec) ui.setContext(`the ${labels.one.toLowerCase()} "${titleOf(object, rec)}" (${object} id ${id})`); return () => ui.setContext(null); }, [object, id, Boolean(rec)]);
  if (!rec) return <Empty icon={object} title={`This ${labels.one.toLowerCase()} is not here`} action={<Button onClick={() => go(object)}>Back to {labels.many.toLowerCase()}</Button>}>It may have been deleted or merged. Undo brings back anything deleted by mistake.</Empty>;
  const compose = (t: ComposeTab) => { setTab(t); composer.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const title = titleOf(object, rec);

  return (
    <>
      <div className="grid g-record">
        <div className="col" style={{ gap: 'var(--gap)' }}>
          <section className="card">
            <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
              {object === 'contacts' ? <Avatar name={title} size={52} /> : object === 'tickets' ? <span className="logo-tile" style={{ width: 52, height: 52, borderRadius: 16, background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'grid', placeItems: 'center' }}><Icon name="tickets" size={24} /></span> : <CompanyTile name={object === 'deals' ? byId(snap.data.companies, (rec as Deal).company)?.name ?? title : title} size={52} />}
              <div className="grow" style={{ minWidth: 0 }}>
                <h1 style={{ fontSize: 21, lineHeight: 1.25 }}>{title}</h1>
                <div className="small muted mt-4">{subOf(object, rec, snap)}</div>
              </div>
              <Menu align="right" trigger={(open) => <Button kind="ghost" icon="more" title="More" onClick={open} />} items={[
                { label: 'Ask the Copilot about this', icon: 'spark', onClick: () => ui.copilot(`Tell me about ${title}: where it stands and what I should do next.`, `the ${labels.one.toLowerCase()} "${title}" (${object} id ${id})`) },
                { label: 'Copy link', icon: 'link', onClick: () => { void navigator.clipboard?.writeText(location.href); store().toast('Link copied', false); } },
                { kind: 'sep', label: '' },
                { label: `Delete this ${labels.one.toLowerCase()}`, icon: 'trash', danger: true, onClick: () => setConfirm(true) },
              ]} />
            </div>
            <HeadBadges object={object} rec={rec} />
            <div className="row mt-16" style={{ justifyContent: 'space-between' }}>
              {([['note', 'note', 'Note'], ['mail', 'email', 'Email'], ['phone', 'call', 'Call'], ['tasks', 'task', 'Task'], ['meetings', 'meeting', 'Meet']] as const).map(([icon, t, label]) => (
                <button key={t} className="qa" onClick={() => compose(t)}><span><Icon name={icon} size={16} /></span>{label}</button>
              ))}
            </div>
          </section>
          <section className="card"><PropertyPanel object={object} record={rec} title={`About this ${labels.one.toLowerCase()}`} /></section>
        </div>

        <div className="col" style={{ gap: 'var(--gap)', minWidth: 0 }}>
          {object === 'deals' && <StagePath deal={rec as Deal} />}
          {object === 'tickets' && <TicketPath ticket={rec as Ticket} />}
          <AiRead object={object} id={id} />
          {object === 'tickets' && <TicketThread ticket={rec as Ticket} />}
          <div ref={composer}><Composer object={object} id={id} tab={tab} onTab={setTab} /></div>
          <section className="card"><Timeline object={object} id={id} /></section>
        </div>

        <div className="col rec-side" style={{ gap: 'var(--gap)' }}>
          {object === 'deals' && <DealSide deal={rec as Deal} />}
          {object === 'contacts' && <ContactSide contact={rec as Contact} />}
          {object === 'companies' && <CompanySide company={rec as Company} />}
          {object === 'tickets' && <TicketSide ticket={rec as Ticket} />}
        </div>
      </div>
      {confirm && <Confirm title={`Delete ${title}?`} danger confirm="Delete" onClose={() => setConfirm(false)} onConfirm={() => { removeRecords(object, [id]); go(object); }}>It goes from the demo straight away. Undo brings it back.</Confirm>}
    </>
  );
}

function HeadBadges({ object, rec }: { object: ObjectType; rec: AnyRecord }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const owner = member(snap, (rec as { owner: string | null }).owner);
  const badges: ReactNode[] = [];
  if (object === 'contacts') {
    const c = rec as Contact;
    const s = leadScore(c, ctx);
    badges.push(<Badge key="l" tone={LIFECYCLE_TONE[c.lifecycle]}>{snap.config.lifecycle_labels[c.lifecycle]}</Badge>);
    badges.push(<Badge key="s" tone={scoreBand(s.score, snap.config) === 'hot' ? 'ok' : scoreBand(s.score, snap.config) === 'warm' ? 'warn' : 'plain'}>Score {s.score}</Badge>);
  }
  if (object === 'companies') {
    const c = rec as Company;
    badges.push(<Badge key="t" tone={c.type === 'customer' ? 'ok' : c.type === 'churned' ? 'danger' : 'plain'}>{COMPANY_TYPES[c.type]}</Badge>);
    if (c.type === 'customer') badges.push(<Badge key="a" tone="line">{money(c.arr)} a year</Badge>);
  }
  if (object === 'deals') {
    const d = rec as Deal;
    const s = dealStage(snap.config, d);
    if (s) badges.push(<StageBadge key="s" label={s.label} kind={s.kind} />);
    badges.push(<Badge key="t" tone="line">{DEAL_TYPES[d.type]}</Badge>);
  }
  if (object === 'tickets') {
    const t = rec as Ticket;
    badges.push(<Badge key="p" tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>);
    if (t.category) badges.push(<Badge key="c" tone="line">{t.category}</Badge>);
  }
  return (
    <div className="row wrap mt-12" style={{ gap: 6 }}>
      {badges}
      <span className="spacer" />
      {owner ? <span className="row small muted" style={{ gap: 6 }}><Avatar name={owner.name} colour={owner.colour} size={20} />{owner.name}</span> : <span className="small faint">No owner</span>}
    </div>
  );
}

// ── Middle column ───────────────────────────────────────────────────────

function StagePath({ deal }: { deal: Deal }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const [lost, setLost] = useState<string | null>(null);
  const stages = stagesOf(snap.config, deal.pipeline);
  const open = stages.filter((s) => s.kind === 'open');
  const current = dealStage(snap.config, deal);
  const idx = open.findIndex((s) => s.id === deal.stage);
  const won = stages.find((s) => s.kind === 'won');
  const lostStage = stages.find((s) => s.kind === 'lost');
  const w = winScore(deal, ctx);
  return (
    <section className="card" style={{ padding: 14 }}>
      {/* Equal steps when there is room; when there is not, the current stage keeps its whole name and the rest shorten. */}
      <div className="row" style={{ gap: 4 }}>
        {open.map((s, i) => {
          const on = s.id === deal.stage;
          const passed = current?.kind === 'won' || (idx >= 0 && i < idx);
          return (
            <button key={s.id} onClick={() => { moveDeal(deal.id, s.id); tick('board'); }} title={`${s.label} · ${s.probability}%`} style={{ flex: '1 1 0', minWidth: on ? 'max-content' : 0, height: 34, border: 0, cursor: 'pointer', fontSize: 12, fontWeight: on ? 700 : 550, borderRadius: i === 0 ? '10px 4px 4px 10px' : i === open.length - 1 ? '4px 10px 10px 4px' : 4, background: on ? 'var(--accent)' : passed ? 'var(--accent-soft)' : 'var(--hover)', color: on ? 'var(--on-accent)' : passed ? 'var(--accent-soft-ink)' : 'var(--ink-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 8px' }}>
              {passed && <span className="inline-icon"><Icon name="check" size={11} stroke={2.5} /></span>}{s.label}
            </button>
          );
        })}
      </div>
      <div className="row wrap mt-12" style={{ gap: 18 }}>
        <span className="small"><span className="faint">Value</span> <b className="num">{money(deal.value)}</b></span>
        <span className="small"><span className="faint">Closes</span> <b style={deal.close < snap.today && isOpen(snap.config, deal) ? { color: 'var(--danger)' } : undefined}>{dayLabel(deal.close, snap.today)}</b></span>
        <span className="small"><span className="faint">In stage</span> <b className="num">{daysBetween(deal.stage_since, snap.today)} days</b></span>
        <span className="small"><span className="faint">Forecast</span> <b>{FORECAST_LABELS[forecastOf(snap.config, deal)]}</b></span>
        {isOpen(snap.config, deal) && <span className="small"><span className="faint">Win score</span> <b className="num">{w.score}</b></span>}
        <span className="spacer" />
        {isOpen(snap.config, deal) ? (
          <>
            {won && <Button small kind="primary" icon="trophy" onClick={() => moveDeal(deal.id, won.id)}>Won</Button>}
            {lostStage && <Button small icon="close" onClick={() => setLost(lostStage.id)}>Lost</Button>}
          </>
        ) : (
          <Button small icon="undo" onClick={() => open[0] && moveDeal(deal.id, open[open.length - 1].id)}>Reopen</Button>
        )}
      </div>
      {deal.lost_reason && current?.kind === 'lost' && <p className="small mt-8" style={{ color: 'var(--danger)' }}>Lost: {deal.lost_reason}</p>}
      {lost && <LostReason deal={deal} onClose={() => setLost(null)} onPick={(r) => moveDeal(deal.id, lost, { lost_reason: r })} />}
    </section>
  );
}

function TicketPath({ ticket }: { ticket: Ticket }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const sla = slaState(ticket, ctx);
  const SLA: Record<string, [string, 'ok' | 'warn' | 'danger' | 'plain']> = { met: ['Replied on time', 'ok'], missed: ['Replied late', 'danger'], ok: [`First reply due ${relDay(ticket.sla_due, snap.today)} ${ticket.sla_due.slice(11, 16)}`, 'plain'], due_soon: [`First reply due soon (${ticket.sla_due.slice(11, 16)})`, 'warn'], breached: ['First reply overdue', 'danger'] };
  return (
    <section className="card" style={{ padding: 14 }}>
      <div className="row" style={{ gap: 4 }}>
        {snap.config.ticket_stages.map((s, i) => {
          const on = s.id === ticket.stage;
          return <button key={s.id} className="grow" onClick={() => update('tickets', ticket.id, { stage: s.id }, { toast: `Status: ${s.label}` })} style={{ height: 32, border: 0, cursor: 'pointer', fontSize: 12, fontWeight: on ? 700 : 550, borderRadius: i === 0 ? '10px 4px 4px 10px' : i === snap.config.ticket_stages.length - 1 ? '4px 10px 10px 4px' : 4, background: on ? 'var(--accent)' : 'var(--hover)', color: on ? 'var(--on-accent)' : 'var(--ink-2)' }}>{s.label}</button>;
        })}
      </div>
      <div className="row wrap mt-12" style={{ gap: 12 }}>
        <Badge tone={SLA[sla][1]} dot>{SLA[sla][0]}</Badge>
        <span className="small faint">Opened {when(ticket.created, snap.today)} by {ticket.channel}</span>
        {ticket.csat !== null && <Badge tone={ticket.csat >= 4 ? 'ok' : ticket.csat <= 2 ? 'danger' : 'warn'}>Rated {ticket.csat} of 5</Badge>}
      </div>
    </section>
  );
}

function AiRead({ object, id }: { object: ObjectType; id: string }) {
  const snap = useSnap();
  const ai = useAi();
  const ui = useUi();
  const [text, setText] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [err, setErr] = useState('');
  const rules = useMemo(() => summariseByRule(object, id), [snap.version, object, id]);
  const write = async () => {
    setStreaming(true);
    setErr('');
    try {
      const out = await summarise(object, id, (whole) => setText(whole));
      setText(out);
    } catch (e) {
      setErr(aiErrorText(e));
    } finally {
      setStreaming(false);
    }
  };
  return (
    <section className="ai-card">
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="ai-mark"><Icon name="spark" size={13} />{text ? 'AI summary' : 'At a glance'}</span>
        <span className="spacer" />
        {ai === 'on' && <Button small kind="ghost" icon={text ? 'refresh' : 'wand'} busy={streaming} onClick={write}>{text ? 'Again' : 'Summarise with AI'}</Button>}
        <Button small kind="ghost" icon="chat" onClick={() => ui.copilot()}>Ask</Button>
      </div>
      <div className={`ai-text${streaming ? ' streaming' : ''}`}>{text ?? rules}</div>
      {err && <p className="small faint mt-8">{err}</p>}
      {!aiOn() && !text && <p className="xsmall faint mt-8">From the CRM’s scores and their reasons. {aiInstead('writes this up')}</p>}
    </section>
  );
}

function TicketThread({ ticket }: { ticket: Ticket }) {
  const snap = useSnap();
  const contact = byId(snap.data.contacts, ticket.contact);
  const name = contact ? contactName(contact) : 'The customer';
  return (
    <section className="card col" style={{ gap: 14 }}>
      <div className="card-head" style={{ marginBottom: 0 }}><Icon name="chat" size={16} /><h3>Conversation</h3><span className="sub">{ticket.messages.length} messages</span></div>
      <Bubbles messages={ticket.messages} them={name} />
      <ReplyBox kind="tickets" id={ticket.id} first={contact?.first ?? 'them'} />
    </section>
  );
}

// ── Right column ────────────────────────────────────────────────────────

export function ScoreCard({ title, score, reasons, band, icon, foot }: { title: string; score: number; reasons: Reason[]; band?: ReactNode; icon: string; foot?: ReactNode }) {
  const [all, setAll] = useState(false);
  const list = [...reasons].sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  return (
    <section className="card">
      <div className="card-head"><Icon name={icon} size={16} /><h3>{title}</h3>{band}</div>
      <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <ScoreRing score={score} />
        <ul className="why grow" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {(all ? list : list.slice(0, 5)).map((r, i) => <li key={i}><span className={`pts ${r.points >= 0 ? 'plus' : 'minus'}`}>{r.points > 0 ? '+' : ''}{r.points}</span><span>{r.label}</span></li>)}
          {!list.length && <li className="faint">Nothing to go on yet.</li>}
        </ul>
      </div>
      {list.length > 5 && <button className="btn btn-ghost btn-sm mt-8" onClick={() => setAll(!all)}>{all ? 'Fewer' : `All ${list.length} reasons`}</button>}
      {foot}
    </section>
  );
}

function Assoc({ title, icon, children, action, countOf }: { title: string; icon: string; children: ReactNode; action?: ReactNode; countOf?: number }) {
  return (
    <section className="card">
      <div className="card-head"><Icon name={icon} size={16} /><h3>{title}</h3>{countOf !== undefined && <Badge tone="line">{countOf}</Badge>}<div className="row" style={{ marginLeft: 'auto' }}>{action}</div></div>
      <div className="col" style={{ gap: 0 }}>{children}</div>
    </section>
  );
}

function AssocRow({ href, icon, title, sub, right }: { href: string; icon: ReactNode; title: string; sub?: string; right?: ReactNode }) {
  return (
    <a className="assoc" href={href} style={{ color: 'inherit', textDecoration: 'none' }}>
      {icon}
      <span className="grow" style={{ minWidth: 0 }}><span className="ellipsis strong small" style={{ display: 'block' }}>{title}</span>{sub && <span className="ellipsis xsmall faint" style={{ display: 'block' }}>{sub}</span>}</span>
      {right}
    </a>
  );
}

function DealSide({ deal }: { deal: Deal }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const ui = useUi();
  const w = winScore(deal, ctx);
  const h = dealHealth(deal, ctx);
  const company = byId(snap.data.companies, deal.company);
  const quotes = snap.data.quotes.filter((q) => q.deal === deal.id);
  const people = snap.data.contacts.filter((c) => c.company === deal.company && !deal.buyers.some((b) => b.id === c.id));
  const ROLES = ['Decision maker', 'Champion', 'Influencer', 'Finance', 'User', 'Blocker'];
  // A firm's "buying group"; a couple, a landlord or a wedding party are just the people involved.
  const group = presetFor(snap.config.preset, snap.config.niche).private ? 'People involved' : 'Buying group';
  const setBuyers = (buyers: Deal['buyers']) => update('deals', deal.id, { buyers }, { toast: `${group} updated` });
  return (
    <>
      {isOpen(snap.config, deal) && <ScoreCard title="Win score" icon="target" score={w.score} reasons={w.reasons} band={<Badge tone={HEALTH_TONE[h.health]} dot>{HEALTH_LABEL[h.health]}</Badge>} foot={h.reasons.length ? <p className="small mt-8" style={{ color: h.health === 'risk' ? 'var(--danger)' : 'var(--ink-2)' }}><Icon name="alert" size={12} /> {h.reasons.join(' · ')}</p> : undefined} />}
      <Assoc title={group} icon="users" countOf={deal.buyers.length} action={people.length ? <Menu align="right" width={260} trigger={(open) => <Button small kind="ghost" icon="plus" onClick={open}>Add</Button>} items={people.map((c) => ({ label: contactName(c), hint: c.title, onClick: () => setBuyers([...deal.buyers, { id: c.id, role: 'Influencer' }]) }))} /> : undefined}>
        {deal.buyers.map((b) => {
          const c = byId(snap.data.contacts, b.id);
          if (!c) return null;
          return (
            <div key={b.id} className="assoc">
              <Avatar name={contactName(c)} size={30} />
              <a href={hrefOf('contacts', c.id)} className="grow" style={{ minWidth: 0, color: 'inherit' }}><span className="ellipsis strong small" style={{ display: 'block' }}>{contactName(c)}{c.id === deal.contact && <span className="faint" style={{ fontWeight: 450 }}> · main</span>}</span><span className="ellipsis xsmall faint" style={{ display: 'block' }}>{c.title}</span></a>
              <select className="select input-sm" style={{ width: 128, height: 28 }} value={b.role} onChange={(e) => setBuyers(deal.buyers.map((x) => (x.id === b.id ? { ...x, role: e.target.value } : x)))} aria-label="Role">{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
            </div>
          );
        })}
        {!deal.buyers.length && <p className="small faint">No one yet. Deals with two or more people close more often.</p>}
      </Assoc>
      <LineItems deal={deal} />
      {company && (
        <Assoc title={snap.config.terms.company} icon="companies">
          <AssocRow href={hrefOf('companies', company.id)} icon={<CompanyTile name={company.name} size={30} />} title={company.name} sub={[company.sector, company.private || !company.staff ? '' : `${company.staff} staff`, company.town].filter(Boolean).join(' · ')} right={company.type === 'customer' ? <Badge tone="ok">Customer</Badge> : undefined} />
        </Assoc>
      )}
      {snap.config.modules.quotes && (
        <Assoc title="Quotes" icon="quotes" countOf={quotes.length} action={<Button small kind="ghost" icon="plus" onClick={() => go(`quotes?new=1&deal=${deal.id}`)}>New</Button>}>
          {quotes.map((q) => <AssocRow key={q.id} href={`#/quotes?open=${q.id}`} icon={<Icon name="quotes" size={16} />} title={q.number} sub={`${q.title} · expires ${dayLabel(q.expires, snap.today)}`} right={<Badge tone={q.status === 'accepted' ? 'ok' : q.status === 'declined' || q.status === 'expired' ? 'danger' : q.status === 'viewed' ? 'info' : 'plain'}>{q.status}</Badge>} />)}
          {!quotes.length && <p className="small faint">No quote yet.</p>}
        </Assoc>
      )}
      {deal.competitors.length > 0 && (
        <Assoc title="Competing with" icon="flag">
          <div className="row wrap" style={{ gap: 6 }}>{deal.competitors.map((c) => <Badge key={c} tone="warn">{c}</Badge>)}</div>
          <Button small kind="ai" icon="spark" className="mt-12" onClick={() => ui.copilot(`How should we position against ${deal.competitors[0]} on ${deal.name}? Use what you know about our offer and policies.`)}>How to win against them</Button>
        </Assoc>
      )}
    </>
  );
}

function LineItems({ deal }: { deal: Deal }) {
  const snap = useSnap();
  const products = snap.config.products.filter((p) => p.active !== false);
  const total = deal.items.reduce((s, i) => s + lineValue(byId(snap.config.products, i.product) ?? { unit: null }, i.qty, i.price, i.discount), 0);
  const set = (items: LineItem[], toast = 'Products updated') => update('deals', deal.id, { items }, { toast });
  return (
    <Assoc title="Products" icon="products" countOf={deal.items.length} action={<Menu align="right" width={280} trigger={(open) => <Button small kind="ghost" icon="plus" onClick={open}>Add</Button>} items={products.map((p) => ({ label: p.name, hint: money(p.price), onClick: () => set([...deal.items, { product: p.id, qty: 1, price: p.price }], `${p.name} added`) }))} />}>
      {deal.items.map((it, i) => {
        const p = byId(snap.config.products, it.product);
        return (
          <div key={i} className="assoc" style={{ cursor: 'default', alignItems: 'center' }}>
            <span className="grow" style={{ minWidth: 0 }}><span className="ellipsis small strong" style={{ display: 'block' }}>{p?.name ?? 'Removed product'}</span><span className="xsmall faint">{money(it.price)}{it.discount ? ` less ${it.discount}%` : ''}</span></span>
            <input className="input input-sm num" style={{ width: 58, height: 28 }} type="number" min={1} value={it.qty} onChange={(e) => set(deal.items.map((x, j) => (j === i ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)))} aria-label={p?.unit ? QTY_LABEL[p.unit] : 'Quantity'} title={p?.unit ? QTY_LABEL[p.unit] : 'Quantity'} />
            <b className="small num" style={{ width: 70, textAlign: 'right' }}>{money(lineValue(p ?? { unit: null }, it.qty, it.price, it.discount), true)}</b>
            <button className="btn btn-ghost btn-sm btn-icon" title="Remove" onClick={() => set(deal.items.filter((_, j) => j !== i), 'Product removed')}><Icon name="close" size={12} /></button>
          </div>
        );
      })}
      {deal.items.length > 0 && (
        <div className="row mt-8">
          <span className="small muted grow">Total over the contract</span><b className="num">{money(total)}</b>
          {Math.round(total) !== Math.round(deal.value) && <Button small onClick={() => update('deals', deal.id, { value: Math.round(total) }, { toast: 'Value set from the products' })}>Use as value</Button>}
        </div>
      )}
      {!deal.items.length && <p className="small faint">Add what they are buying, priced from your website.</p>}
    </Assoc>
  );
}

function ContactSide({ contact }: { contact: Contact }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const s = leadScore(contact, ctx);
  const band = scoreBand(s.score, snap.config);
  const company = byId(snap.data.companies, contact.company);
  const deals = snap.data.deals.filter((d) => d.contact === contact.id || d.buyers.some((b) => b.id === contact.id));
  const tickets = snap.data.tickets.filter((t) => t.contact === contact.id);
  const enrolments = snap.data.enrollments.filter((e) => e.contact === contact.id);
  const twin = useMemo(() => duplicates(snap.data).find((t) => t.keep.id === contact.id || t.drop.id === contact.id), [snap.version, contact.id]);
  return (
    <>
      {twin && (
        <section className="card" style={{ borderColor: 'var(--warn)' }}>
          <div className="card-head"><Icon name="merge" size={16} /><h3>Looks like a duplicate</h3></div>
          <p className="small muted">{twin.why}: {contactName(twin.keep.id === contact.id ? twin.drop : twin.keep)}. Merging keeps the fuller record and moves everything across.</p>
          <Button small kind="primary" icon="merge" className="mt-8" onClick={() => { mergeContacts(twin.keep.id, twin.drop.id); if (twin.drop.id === contact.id) go(`contacts/${twin.keep.id}`); }}>Merge them</Button>
        </section>
      )}
      <ScoreCard title="Lead score" icon="target" score={s.score} reasons={s.reasons} band={<Badge tone={band === 'hot' ? 'ok' : band === 'warm' ? 'warn' : 'plain'}>{band}</Badge>} foot={<p className="xsmall faint mt-8">Fit {s.fit} + engagement {s.engagement}. The rules are in Settings, Lead scoring.</p>} />
      {company && <Assoc title={snap.config.terms.company} icon="companies"><AssocRow href={hrefOf('companies', company.id)} icon={<CompanyTile name={company.name} size={30} />} title={company.name} sub={`${company.sector} · ${company.town}`} /></Assoc>}
      <Assoc title={snap.config.terms.deals} icon="deals" countOf={deals.length}>
        {deals.map((d) => <AssocRow key={d.id} href={hrefOf('deals', d.id)} icon={<Icon name="deals" size={16} />} title={d.name} sub={`${money(d.value)} · ${dealStage(snap.config, d)?.label}`} />)}
        {!deals.length && <p className="small faint">None yet.</p>}
      </Assoc>
      {snap.config.modules.sequences && (
        <Assoc title="Sequences" icon="sequences" countOf={enrolments.length} action={<Menu align="right" trigger={(open) => <Button small kind="ghost" icon="plus" onClick={open}>Enrol</Button>} items={snap.data.sequences.map((q) => ({ label: q.name, hint: `${q.steps.length} steps`, onClick: () => enrol([contact.id], q.id) }))} />}>
          {enrolments.map((e) => {
            const q = byId(snap.data.sequences, e.sequence);
            return (
              <div key={e.id} className="assoc" style={{ cursor: 'default' }}>
                <Icon name="sequences" size={16} />
                <span className="grow" style={{ minWidth: 0 }}><span className="ellipsis small strong" style={{ display: 'block' }}>{q?.name}</span><span className="xsmall faint">Step {Math.min(e.step + 1, q?.steps.length ?? 1)} of {q?.steps.length} · {e.status}</span></span>
                {e.status === 'active' && <Button small kind="ghost" onClick={() => setEnrollment(e.id, 'paused')}>Pause</Button>}
                {e.status === 'paused' && <Button small kind="ghost" onClick={() => setEnrollment(e.id, 'active')}>Resume</Button>}
              </div>
            );
          })}
          {!enrolments.length && <p className="small faint">Not in a sequence.</p>}
        </Assoc>
      )}
      {snap.config.modules.service && tickets.length > 0 && (
        <Assoc title="Tickets" icon="tickets" countOf={tickets.length}>
          {tickets.map((t) => <AssocRow key={t.id} href={hrefOf('tickets', t.id)} icon={<Icon name="tickets" size={16} />} title={t.subject} sub={`#${t.number} · ${ticketStage(snap.config, t.stage)?.label}`} />)}
        </Assoc>
      )}
    </>
  );
}

function CompanySide({ company }: { company: Company }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const ui = useUi();
  const contacts = snap.data.contacts.filter((c) => c.company === company.id);
  const deals = snap.data.deals.filter((d) => d.company === company.id);
  const tickets = snap.data.tickets.filter((t) => t.company === company.id);
  const h = company.type === 'customer' ? companyHealth(company, ctx) : null;
  const renewalPipe = snap.config.pipelines.find((p) => p.kind === 'renewal');
  const hasRenewal = deals.some((d) => d.type === 'renewal' && isOpen(snap.config, d));
  return (
    <>
      {h && <ScoreCard title="Customer health" icon="activity" score={h.score} reasons={h.reasons} band={<Badge tone={HEALTH_TONE[h.band]}>{HEALTH_LABEL[h.band]}</Badge>} foot={company.renewal ? (
        <div className="row mt-12 small" style={{ gap: 8 }}>
          <Icon name="refresh" size={14} /><span className="grow">Renews {dayLabel(company.renewal, snap.today)} ({relDay(company.renewal, snap.today)})</span>
          {!hasRenewal && <Button small onClick={() => create<Deal>('deals', { name: `${company.name} renewal`, company: company.id, contact: contacts[0]?.id ?? '', value: company.arr, close: company.renewal!, type: 'renewal', pipeline: renewalPipe?.id ?? snap.config.pipelines[0].id, owner: company.owner ?? snap.config.me })}>Create renewal</Button>}
        </div>
      ) : undefined} />}
      <Assoc title={snap.config.terms.contacts} icon="contacts" countOf={contacts.length} action={<Button small kind="ghost" icon="plus" onClick={() => ui.create('contacts', { company: company.id })}>Add</Button>}>
        {contacts.slice(0, 8).map((c) => <AssocRow key={c.id} href={hrefOf('contacts', c.id)} icon={<Avatar name={contactName(c)} size={30} />} title={contactName(c)} sub={c.title} />)}
        {contacts.length > 8 && <a className="small" href={`#/contacts`}>All {contacts.length}</a>}
        {!contacts.length && <p className="small faint">No one yet.</p>}
      </Assoc>
      <Assoc title={snap.config.terms.deals} icon="deals" countOf={deals.length} action={<Button small kind="ghost" icon="plus" onClick={() => ui.create('deals', { company: company.id, contact: contacts[0]?.id ?? '' })}>Add</Button>}>
        {deals.map((d) => <AssocRow key={d.id} href={hrefOf('deals', d.id)} icon={<Icon name="deals" size={16} />} title={d.name} sub={`${money(d.value)} · ${dealStage(snap.config, d)?.label}`} />)}
        {!deals.length && <p className="small faint">None yet.</p>}
      </Assoc>
      {snap.config.modules.service && (
        <Assoc title="Tickets" icon="tickets" countOf={tickets.length}>
          {tickets.slice(0, 6).map((t) => <AssocRow key={t.id} href={hrefOf('tickets', t.id)} icon={<Icon name="tickets" size={16} />} title={t.subject} sub={`#${t.number} · ${ticketStage(snap.config, t.stage)?.label}`} right={<Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>} />)}
          {!tickets.length && <p className="small faint">No tickets.</p>}
        </Assoc>
      )}
    </>
  );
}

function TicketSide({ ticket }: { ticket: Ticket }) {
  const snap = useSnap();
  const ctx = store().ctx();
  const contact = byId(snap.data.contacts, ticket.contact);
  const company = byId(snap.data.companies, ticket.company);
  const tri = useMemo(() => triageTicket(ticket, ctx), [snap.version, ticket.id]);
  const differs = tri.category !== ticket.category || tri.priority !== ticket.priority;
  const others = snap.data.tickets.filter((t) => t.company === ticket.company && t.id !== ticket.id && ticket.company).slice(0, 4);
  return (
    <>
      <section className="ai-card">
        <div className="row" style={{ marginBottom: 8 }}><span className="ai-mark"><Icon name="spark" size={13} />Triage</span></div>
        <div className="col small" style={{ gap: 6 }}>
          <div className="row"><span className="faint grow">Category</span><b>{tri.category}</b></div>
          <div className="row"><span className="faint grow">Priority</span><Badge tone={PRIORITY_TONE[tri.priority]}>{PRIORITY_LABELS[tri.priority]}</Badge></div>
          <div className="row"><span className="faint grow">Sounds</span><span>{tri.sentiment}</span></div>
          {tri.reasons.length > 0 && <div className="faint xsmall">{tri.reasons.join(' · ')}</div>}
        </div>
        {differs && <Button small kind="primary" className="mt-12" icon="check" onClick={() => update('tickets', ticket.id, { category: tri.category, priority: tri.priority }, { by: 'agent:triage', toast: 'Triage applied', note: `Triage: ${tri.category}, ${tri.priority} priority` })}>Apply triage</Button>}
        {tri.article && <a className="assoc mt-8" href={`#/knowledge?open=${tri.article.id}`} style={{ color: 'inherit', textDecoration: 'none' }}><Icon name="knowledge" size={16} /><span className="grow small"><b>{tri.article.title}</b><span className="xsmall faint" style={{ display: 'block' }}>A help article that answers this</span></span></a>}
      </section>
      {contact && <Assoc title={snap.config.terms.contact} icon="contacts"><AssocRow href={hrefOf('contacts', contact.id)} icon={<Avatar name={contactName(contact)} size={30} />} title={contactName(contact)} sub={contact.email} /></Assoc>}
      {company && <Assoc title={snap.config.terms.company} icon="companies"><AssocRow href={hrefOf('companies', company.id)} icon={<CompanyTile name={company.name} size={30} />} title={company.name} sub={company.type === 'customer' ? `Customer · ${money(company.arr)} a year` : company.sector} /></Assoc>}
      {others.length > 0 && (
        <Assoc title="Their other tickets" icon="tickets" countOf={others.length}>
          {others.map((t) => <AssocRow key={t.id} href={hrefOf('tickets', t.id)} icon={<Icon name="tickets" size={16} />} title={t.subject} sub={`#${t.number} · ${ticketStage(snap.config, t.stage)?.label}`} />)}
        </Assoc>
      )}
      <p className="xsmall faint" style={{ padding: '0 6px' }}>{count(ticket.messages.length)} messages · last update {when(ticket.updated, snap.today)}</p>
    </>
  );
}
