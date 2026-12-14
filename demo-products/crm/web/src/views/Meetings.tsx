// The week's meetings on a calendar, with what needs writing up. Each meeting
// carries the prep agent's brief (rewritten by the AI when it is on) and
// takes an outcome, which logs it on the deal's timeline.

import { useEffect, useMemo, useState } from 'react';
import { contactName, meetingBrief } from '../../../src/shared/agents.ts';
import { MEETING_TITLES } from '../../../src/shared/content.ts';
import { addDays, day, parseDay } from '../../../src/shared/random.ts';
import type { Meeting } from '../../../src/shared/types.ts';
import { createMeeting, meetingOutcome, updateMeeting } from '../actions.ts';
import { meetingPrep, useAi } from '../ai.ts';
import { dayLabel, plural, timeLabel, weekdayLabel } from '../format.ts';
import { aiErrorText } from '../platform.ts';
import { contactOptions, hrefOf } from '../records.ts';
import { setQuery, useRoute } from '../router.ts';
import { byId, member, store, useSnap } from '../store.ts';
import { Avatar, Badge, Button, Card, Drawer, Empty, Field, Icon, Modal, PageHead, Segmented, Stat } from '../ui/kit.tsx';

export const MEETING_KINDS: Record<Meeting['kind'], string> = { discovery: 'Discovery', demo: 'Demo', proposal: 'Proposal', review: 'Review', onboarding: 'Onboarding', qbr: 'Quarterly review', call: 'Call' };
const WHERE: Record<Meeting['where'], [string, string]> = { video: ['Video call', 'video'], phone: ['Phone', 'phone'], onsite: ['On site', 'companies'] };
const STATUS: Record<Meeting['status'], [string, 'plain' | 'ok' | 'danger' | 'line']> = { scheduled: ['Booked', 'line'], done: ['Done', 'ok'], no_show: ['No-show', 'danger'], cancelled: ['Cancelled', 'plain'] };
const HOURS = Array.from({ length: 11 }, (_, i) => 8 + i);
const ROW = 52;

const monday = (s: string) => {
  const d = parseDay(s);
  const back = (d.getDay() + 6) % 7;
  return day(addDays(d, -back));
};

export function Meetings() {
  const snap = useSnap();
  const route = useRoute();
  const [week, setWeek] = useState(() => monday(snap.today));
  const [view, setView] = useState<'week' | 'list'>('week');
  const [prep, setPrep] = useState<string | null>(null);
  const open = route.query.get('open');
  const creating = route.query.get('new') === '1';
  const days = Array.from({ length: 5 }, (_, i) => day(addDays(week, i)));
  const mine = snap.data.meetings.filter((m) => m.status !== 'cancelled');
  const inWeek = mine.filter((m) => m.start.slice(0, 10) >= days[0] && m.start.slice(0, 10) <= days[4]);
  const toWrite = mine.filter((m) => m.status === 'scheduled' && m.start.slice(0, 10) < snap.today).sort((a, b) => b.start.localeCompare(a.start));
  const next = mine.filter((m) => m.status === 'scheduled' && m.start.slice(0, 10) >= snap.today).sort((a, b) => a.start.localeCompare(b.start));
  const now = new Date();
  const nowTop = (now.getHours() - 8 + now.getMinutes() / 60) * ROW;

  return (
    <div className="page-inner">
      <PageHead title="Meetings" lede="Your calendar, with a brief before each meeting and a write-up after. Booking here adds it to the CRM only: no invites go out from the demo." actions={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[{ id: 'week', label: 'Week', icon: 'calendar' }, { id: 'list', label: 'List', icon: 'table' }]} />
          <Button kind="primary" icon="plus" onClick={() => setQuery({ new: '1' })}>Book a meeting</Button>
        </>
      } />
      <div className="grid g-4">
        <Card><Stat label="This week" value={inWeek.length} hint={plural(inWeek.filter((m) => m.status === 'done').length, 'done')} icon="calendar" /></Card>
        <Card><Stat label="Coming up" value={next.length} hint={next[0] ? `Next: ${dayLabel(next[0].start, snap.today)} ${timeLabel(next[0].start)}` : 'Nothing booked'} icon="clock" /></Card>
        <Card><Stat label="Need a write-up" value={toWrite.length} hint="Happened, no outcome yet" icon="note" /></Card>
        <Card><Stat label="No-shows, 90 days" value={mine.filter((m) => m.status === 'no_show' && m.start.slice(0, 10) >= day(addDays(snap.today, -90))).length} icon="frown" /></Card>
      </div>
      <div className="grid g-main mt-16">
        {view === 'week' ? (
          <Card flush>
            <div className="row" style={{ padding: '12px 16px', borderBottom: '1px solid var(--line)' }}>
              <Button small kind="ghost" icon="left" onClick={() => setWeek(day(addDays(week, -7)))} title="Previous week" />
              <Button small onClick={() => setWeek(monday(snap.today))}>This week</Button>
              <Button small kind="ghost" icon="right" onClick={() => setWeek(day(addDays(week, 7)))} title="Next week" />
              <b className="small">{dayLabel(days[0])} to {dayLabel(days[4])}</b>
            </div>
            <div style={{ maxHeight: 620, overflow: 'auto' }}>
              <div className="cal">
                <div className="cal-head" />
                {days.map((d) => <div key={d} className={`cal-head${d === snap.today ? ' today' : ''}`}>{weekdayLabel(d).slice(0, 3)} {parseDay(d).getDate()}</div>)}
                <div>{HOURS.map((h) => <div key={h} className="cal-hour">{String(h).padStart(2, '0')}:00</div>)}</div>
                {days.map((d) => (
                  <div key={d} className="cal-day" onDoubleClick={(e) => {
                    const y = e.clientY - (e.currentTarget as HTMLElement).getBoundingClientRect().top;
                    const h = Math.min(18, Math.max(8, 8 + Math.floor(y / ROW)));
                    setQuery({ new: '1', at: `${d}T${String(h).padStart(2, '0')}:00` });
                  }} title="Double-click to book">
                    {HOURS.map((h) => <div key={h} className="cal-slot" />)}
                    {d === snap.today && nowTop > 0 && nowTop < HOURS.length * ROW && <div className="cal-now" style={{ top: nowTop }} />}
                    {inWeek.filter((m) => m.start.slice(0, 10) === d).map((m) => {
                      const [hh, mm] = m.start.slice(11, 16).split(':').map(Number);
                      const top = (hh - 8 + mm / 60) * ROW;
                      const company = byId(snap.data.companies, m.company);
                      return (
                        <div key={m.id} className={`cal-ev${m.status !== 'scheduled' ? ' done' : ''}`} style={{ top: Math.max(0, top), height: Math.max(26, (m.minutes / 60) * ROW - 3) }} onClick={() => setQuery({ open: m.id })} title={`${m.title} · ${timeLabel(m.start)}`}>
                          <b className="ellipsis">{m.title}</b>
                          <span className="ellipsis" style={{ display: 'block' }}>{timeLabel(m.start)}{company ? ` · ${company.name}` : ''}</span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        ) : (
          <Card flush>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>When</th><th>Meeting</th><th>With</th><th>Owner</th><th>Status</th></tr></thead>
                <tbody>
                  {[...mine].sort((a, b) => b.start.localeCompare(a.start)).slice(0, 120).map((m) => {
                    const c = byId(snap.data.contacts, m.contact);
                    const o = member(snap, m.owner);
                    return (
                      <tr key={m.id} className="click" onClick={() => setQuery({ open: m.id })}>
                        <td>{dayLabel(m.start, snap.today)} <span className="faint">{timeLabel(m.start)}</span></td>
                        <td className="primary-cell">{m.title}<span className="sub">{MEETING_KINDS[m.kind]} · {m.minutes} min</span></td>
                        <td>{c ? contactName(c) : '—'}</td>
                        <td>{o?.name ?? '—'}</td>
                        <td><Badge tone={STATUS[m.status][1]}>{STATUS[m.status][0]}</Badge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
        <div className="col" style={{ gap: 'var(--gap)' }}>
          <Card title="Needs a write-up" icon="note" sub={toWrite.length ? `${toWrite.length}` : undefined}>
            {toWrite.slice(0, 6).map((m) => (
              <div key={m.id} className="list-item click" onClick={() => setQuery({ open: m.id })}>
                <span className="grow" style={{ minWidth: 0 }}><b className="small ellipsis" style={{ display: 'block' }}>{m.title}</b><span className="xsmall faint">{dayLabel(m.start, snap.today)} {timeLabel(m.start)}</span></span>
                <Badge tone="warn">Log it</Badge>
              </div>
            ))}
            {!toWrite.length && <p className="small faint">Every meeting that happened has an outcome.</p>}
          </Card>
          <Card title="Coming up" icon="clock">
            {next.slice(0, 6).map((m) => (
              <div key={m.id} className="list-item">
                <span className="grow click" style={{ minWidth: 0, cursor: 'pointer' }} onClick={() => setQuery({ open: m.id })}><b className="small ellipsis" style={{ display: 'block' }}>{m.title}</b><span className="xsmall faint">{dayLabel(m.start, snap.today)} {timeLabel(m.start)} · {WHERE[m.where][0]}</span></span>
                <Button small kind="ai" icon="spark" onClick={() => setPrep(m.id)}>Prep</Button>
              </div>
            ))}
            {!next.length && <Empty icon="calendar" title="Nothing booked">Book one from a deal or with the button above.</Empty>}
          </Card>
        </div>
      </div>
      {open && byId(snap.data.meetings, open) && <MeetingDrawer id={open} onClose={() => setQuery({ open: null })} onPrep={() => setPrep(open)} />}
      {creating && <NewMeeting onClose={() => setQuery({ new: null, at: null, deal: null })} deal={route.query.get('deal')} at={route.query.get('at')} />}
      {prep && <PrepModal meetingId={prep} onClose={() => setPrep(null)} />}
    </div>
  );
}

function MeetingDrawer({ id, onClose, onPrep }: { id: string; onClose: () => void; onPrep: () => void }) {
  const snap = useSnap();
  const m = byId(snap.data.meetings, id)!;
  const [outcome, setOutcome] = useState(m.outcome ?? '');
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState(m.start.slice(0, 10));
  const [time, setTime] = useState(m.start.slice(11, 16));
  const contact = byId(snap.data.contacts, m.contact);
  const company = byId(snap.data.companies, m.company);
  const deal = byId(snap.data.deals, m.deal);
  const owner = member(snap, m.owner);
  const brief = useMemo(() => meetingBrief(m.id, store().ctx()), [snap.version, m.id]);
  const past = m.start.slice(0, 10) <= snap.today;
  return (
    <Drawer title={m.title} sub={`${dayLabel(m.start, snap.today)} at ${timeLabel(m.start)} · ${m.minutes} minutes`} onClose={onClose} actions={<Badge tone={STATUS[m.status][1]}>{STATUS[m.status][0]}</Badge>} footer={
      m.status === 'scheduled' ? (
        <div className="row" style={{ width: '100%' }}>
          <Button kind="ghost" onClick={() => { updateMeeting(m.id, { status: 'cancelled' }, 'Meeting cancelled'); onClose(); }}>Cancel meeting</Button>
          <span className="spacer" />
          {past && <Button onClick={() => meetingOutcome(m.id, 'no_show', outcome || 'They did not join.')}>No-show</Button>}
          <Button kind="primary" icon="check" disabled={!outcome.trim()} onClick={() => meetingOutcome(m.id, 'done', outcome.trim())}>Log as done</Button>
        </div>
      ) : undefined
    }>
      <div className="col" style={{ gap: 16 }}>
        <div className="col" style={{ gap: 8 }}>
          <div className="row small"><Icon name={WHERE[m.where][1]} size={15} />{WHERE[m.where][0]} · {MEETING_KINDS[m.kind]}</div>
          {contact && <a className="row small" href={hrefOf('contacts', contact.id)}><Avatar name={contactName(contact)} size={22} />{contactName(contact)}<span className="faint">{contact.title}</span></a>}
          {company && <a className="row small" href={hrefOf('companies', company.id)}><Icon name="companies" size={15} />{company.name}</a>}
          {deal && <a className="row small" href={hrefOf('deals', deal.id)}><Icon name="deals" size={15} />{deal.name}</a>}
          {owner && <div className="row small faint"><Avatar name={owner.name} colour={owner.colour} size={22} />{owner.name}</div>}
        </div>
        {m.status === 'scheduled' && (
          moving ? (
            <div className="row" style={{ gap: 8 }}>
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
              <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time" style={{ width: 120 }} />
              <Button kind="primary" onClick={() => { updateMeeting(m.id, { start: `${date}T${time}` }, 'Meeting moved. No update was sent from the demo'); setMoving(false); }}>Move</Button>
            </div>
          ) : <Button small icon="calendar" onClick={() => setMoving(true)}>Reschedule</Button>
        )}
        <section className="ai-card">
          <div className="row" style={{ marginBottom: 8 }}><span className="ai-mark"><Icon name="spark" size={13} />Brief from the prep agent</span><span className="spacer" /><Button small kind="ghost" icon="wand" onClick={onPrep}>Full brief</Button></div>
          <div className="small"><b>Who:</b> {brief.who.join('; ') || 'not recorded'}</div>
          <ul className="small mt-8" style={{ margin: '8px 0 0', paddingLeft: 18 }}>{brief.context.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className="small mt-8"><b>Ask</b></div>
          <ul className="small" style={{ margin: '4px 0 0', paddingLeft: 18 }}>{brief.ask.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <Field label={m.status === 'scheduled' ? 'Outcome' : 'What happened'} hint={m.status === 'scheduled' ? 'Logging it adds a meeting to the timeline of the deal and the contact.' : undefined}>
          <textarea className="textarea" rows={4} value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="What was agreed, and what happens next" readOnly={m.status !== 'scheduled'} />
        </Field>
      </div>
    </Drawer>
  );
}

export function PrepModal({ meetingId, onClose }: { meetingId: string; onClose: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const m = byId(snap.data.meetings, meetingId);
  const [text, setText] = useState('');
  const [by, setBy] = useState<'ai' | 'rules' | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    meetingPrep(meetingId, (whole) => live && setText(whole))
      .then((r) => { if (live) { setText(r.text); setBy(r.by); } })
      .catch((e) => live && setErr(aiErrorText(e)))
      .finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [meetingId, ai]);
  if (!m) return null;
  return (
    <Modal title={`Prep: ${m.title}`} onClose={onClose} footer={<><span className="xsmall faint grow">{by === 'ai' ? 'Written by the AI from the CRM and your website' : by === 'rules' ? 'From the prep agent’s rules' : ''}</span><Button kind="primary" onClick={onClose}>Done</Button></>}>
      <p className="small muted">{dayLabel(m.start, snap.today)} at {timeLabel(m.start)} · {MEETING_KINDS[m.kind]} · {WHERE[m.where][0]}</p>
      <div className={`ai-text mt-12${busy ? ' streaming' : ''}`}>{text || (busy ? 'Reading the deal, the people and your website…' : '')}</div>
      {err && <p className="small faint mt-8">{err}</p>}
    </Modal>
  );
}

function NewMeeting({ onClose, deal: dealId, at }: { onClose: () => void; deal: string | null; at: string | null }) {
  const snap = useSnap();
  const deal = byId(snap.data.deals, dealId);
  const [kind, setKind] = useState<Meeting['kind']>('demo');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(at?.slice(0, 10) ?? day(addDays(snap.today, 1)));
  const [time, setTime] = useState(at?.slice(11, 16) ?? '10:00');
  const [minutes, setMinutes] = useState(30);
  const [where, setWhere] = useState<Meeting['where']>('video');
  const [dealPick, setDealPick] = useState(deal?.id ?? '');
  const d = byId(snap.data.deals, dealPick);
  const [contact, setContact] = useState(deal?.contact ?? '');
  const company = byId(snap.data.companies, d?.company ?? byId(snap.data.contacts, contact)?.company ?? null);
  const suggested = `${MEETING_TITLES[kind] ?? MEETING_KINDS[kind]}${company ? ` · ${company.name}` : ''}`;
  const book = () => {
    createMeeting({ title: title.trim() || suggested, start: `${date}T${time}`, minutes, kind, where, deal: dealPick || null, contact: contact || null, company: company?.id ?? null });
    onClose();
  };
  return (
    <Modal title="Book a meeting" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon="calendar" onClick={book}>Book</Button></>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label="Kind">
          <div className="row wrap" style={{ gap: 6 }}>{(Object.keys(MEETING_KINDS) as Meeting['kind'][]).map((k) => <button key={k} type="button" className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{MEETING_KINDS[k]}</button>)}</div>
        </Field>
        <Field label="Title"><input className="input" value={title} placeholder={suggested} onChange={(e) => setTitle(e.target.value)} /></Field>
        <div className="grid g-3" style={{ gap: 10 }}>
          <Field label="Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Time"><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          <Field label="Length"><select className="select" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[15, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} minutes</option>)}</select></Field>
        </div>
        <div className="grid g-2" style={{ gap: 10 }}>
          <Field label={snap.config.terms.deal}>
            <select className="select" value={dealPick} onChange={(e) => { setDealPick(e.target.value); const x = byId(snap.data.deals, e.target.value); if (x) setContact(x.contact); }}>
              <option value="">None</option>
              {snap.data.deals.filter((x) => x.stage && x.close >= snap.today).slice(0, 200).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="With">
            <select className="select" value={contact} onChange={(e) => setContact(e.target.value)}>
              <option value="">Choose…</option>
              {contactOptions(snap, d?.company).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        </div>
        <Segmented label="Where" value={where} onChange={setWhere} options={(Object.keys(WHERE) as Meeting['where'][]).map((w) => ({ id: w, label: WHERE[w][0], icon: WHERE[w][1] }))} />
      </div>
    </Modal>
  );
}
