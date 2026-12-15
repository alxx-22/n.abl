// The shared inbox: website forms, chat and email in one place. Each
// conversation is read as it arrives (sales, support, billing, spam), matched
// to the website's own policies and help articles, and can become a contact,
// a deal or a ticket in a click.

import { useEffect, useMemo, useState } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import { classify, leadScore, policyFor, scoreBand } from '../../../src/shared/insights.ts';
import { aOrAn, dealStage, isOpen } from '../../../src/shared/objects.ts';
import type { Conversation } from '../../../src/shared/types.ts';
import { conversationToContact, conversationToTicket, setConversation } from '../actions.ts';
import { useUi } from '../context.ts';
import { when } from '../format.ts';
import { hrefOf } from '../records.ts';
import { go, setQuery, useRoute } from '../router.ts';
import { byId, member, store, useSnap } from '../store.ts';
import { Avatar, Badge, Button, Empty, Icon, Menu, SearchInput } from '../ui/kit.tsx';
import { Bubbles, ReplyBox } from '../ui/thread.tsx';

const INTENT_TONE = { 'Sales enquiry': 'ok', Support: 'info', Billing: 'warn', Partnership: 'accent', Spam: 'danger', Other: 'plain' } as const;
const CHANNEL_ICON: Record<Conversation['channel'], string> = { email: 'mail', chat: 'chat', form: 'forms' };

export function Inbox() {
  const snap = useSnap();
  const route = useRoute();
  const [status, setStatus] = useState<'open' | 'snoozed' | 'closed' | 'all'>('open');
  const [scope, setScope] = useState<'all' | 'mine' | 'unassigned'>('all');
  const [q, setQ] = useState('');
  const ctx = store().ctx();
  const intents = useMemo(() => new Map(snap.data.conversations.map((c) => [c.id, classify(c, ctx)])), [snap.version]);
  const list = snap.data.conversations
    .filter((c) => status === 'all' || c.status === status)
    .filter((c) => scope === 'all' || (scope === 'mine' ? c.owner === snap.config.me : !c.owner))
    .filter((c) => !q || `${c.name} ${c.email} ${c.subject} ${c.messages.map((m) => m.body).join(' ')}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.updated.localeCompare(a.updated));
  const openId = route.query.get('open') ?? list[0]?.id ?? null;
  const conv = byId(snap.data.conversations, openId);
  useEffect(() => {
    if (conv && !conv.read) setConversation(conv.id, { read: true });
  }, [conv?.id]);
  const unread = snap.data.conversations.filter((c) => !c.read && c.status === 'open').length;

  return (
    <div className="page-inner" style={{ maxWidth: 'none' }}>
      <div className="inbox">
        <section className="card flush col" style={{ gap: 0, minHeight: 0 }}>
          <div className="col" style={{ padding: 14, gap: 10, borderBottom: '1px solid var(--line)' }}>
            <div className="row"><h2 style={{ fontSize: 18 }}>Inbox</h2>{unread > 0 && <Badge tone="accent">{unread} new</Badge>}</div>
            <SearchInput value={q} onChange={setQ} placeholder="Search conversations" />
            <div className="row" style={{ gap: 6 }}>
              <select className="select input-sm" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status" style={{ flex: 1 }}>
                <option value="open">Open</option><option value="snoozed">Snoozed</option><option value="closed">Closed</option><option value="all">All</option>
              </select>
              <select className="select input-sm" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)} aria-label="Whose" style={{ flex: 1 }}>
                <option value="all">Everyone’s</option><option value="mine">Mine</option><option value="unassigned">Unassigned</option>
              </select>
            </div>
          </div>
          <div style={{ overflow: 'auto', padding: 6, flex: 1 }}>
            {list.map((c) => {
              const it = intents.get(c.id);
              const last = c.messages[c.messages.length - 1];
              return (
                <div key={c.id} className={`conv${c.id === openId ? ' on' : ''}${c.read ? '' : ' unread'}`} onClick={() => setQuery({ open: c.id })} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setQuery({ open: c.id })}>
                  <div className="who"><Icon name={CHANNEL_ICON[c.channel]} size={13} /><span className="ellipsis">{c.name}</span><time>{when(c.updated, snap.today)}</time></div>
                  <div className="subj ellipsis">{c.subject}</div>
                  <div className="row" style={{ gap: 6 }}>
                    <span className="snip ellipsis grow">{last?.from === 'us' ? 'You: ' : ''}{last?.body}</span>
                    {it && <Badge tone={INTENT_TONE[it.intent]}>{it.intent}</Badge>}
                  </div>
                </div>
              );
            })}
            {!list.length && <Empty icon="inbox" title="Nothing here">{status === 'open' ? 'Every conversation has been dealt with.' : 'Try another filter.'}</Empty>}
          </div>
        </section>
        {conv ? <Thread conv={conv} /> : <section className="card"><Empty icon="inbox" title="Pick a conversation" /></section>}
        {conv ? <Side conv={conv} /> : <div />}
      </div>
    </div>
  );
}

function Thread({ conv }: { conv: Conversation }) {
  const snap = useSnap();
  const owner = member(snap, conv.owner);
  return (
    <section className="card col" style={{ gap: 14, minHeight: 0 }}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow" style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 18 }}>{conv.subject}</h2>
          <div className="small muted mt-4">{conv.name} · {conv.email} · by {conv.channel}</div>
        </div>
        <Menu align="right" width={220} trigger={(open) => <Button small icon="users" onClick={open}>{owner ? owner.name.split(' ')[0] : 'Assign'}</Button>} items={[
          { label: 'Unassigned', onClick: () => setConversation(conv.id, { owner: null }, 'Unassigned') },
          ...snap.config.team.map((m) => ({ label: m.name, hint: m.role, onClick: () => setConversation(conv.id, { owner: m.id }, `Assigned to ${m.name}`) })),
        ]} />
        {conv.status === 'open' ? (
          <>
            <Button small icon="clock" onClick={() => setConversation(conv.id, { status: 'snoozed' }, 'Snoozed until they reply')}>Snooze</Button>
            <Button small kind="primary" icon="check" onClick={() => setConversation(conv.id, { status: 'closed' }, 'Closed')}>Close</Button>
          </>
        ) : <Button small icon="undo" onClick={() => setConversation(conv.id, { status: 'open' }, 'Reopened')}>Reopen</Button>}
      </div>
      <div style={{ flex: 1, overflow: 'auto', minHeight: 200 }}><Bubbles messages={conv.messages} them={conv.name} /></div>
      {conv.status !== 'closed' && <ReplyBox kind="conversations" id={conv.id} first={conv.name.split(' ')[0]} />}
      {conv.ticket && <a className="chip" href={hrefOf('tickets', conv.ticket)} style={{ alignSelf: 'flex-start' }}><Icon name="tickets" size={12} />Now ticket #{byId(snap.data.tickets, conv.ticket)?.number}</a>}
    </section>
  );
}

function Side({ conv }: { conv: Conversation }) {
  const snap = useSnap();
  const ui = useUi();
  const ctx = store().ctx();
  const it = classify(conv, ctx);
  const text = `${conv.subject}. ${conv.messages.find((m) => m.from === 'them')?.body ?? ''}`;
  const policy = policyFor(text, snap.ws.profile);
  const contact = byId(snap.data.contacts, conv.contact);
  const company = byId(snap.data.companies, conv.company ?? contact?.company);
  const deals = contact ? snap.data.deals.filter((d) => (d.contact === contact.id || d.company === contact.company) && isOpen(snap.config, d)) : [];
  const score = contact ? leadScore(contact, ctx) : null;
  return (
    <div className="col" style={{ gap: 'var(--gap)', minWidth: 0 }}>
      <section className="ai-card">
        <div className="row" style={{ marginBottom: 10 }}><span className="ai-mark"><Icon name="spark" size={13} />What this is</span><span className="spacer" /><span className="xsmall faint">{Math.round(it.confidence * 100)}% sure</span></div>
        <div className="row wrap" style={{ gap: 6 }}><Badge tone={INTENT_TONE[it.intent]}>{it.intent}</Badge><span className="small faint">sounds {it.sentiment}</span></div>
        {it.reasons.length > 0 && <ul className="small muted mt-8" style={{ margin: '8px 0 0', paddingLeft: 18 }}>{it.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
        <div className="col mt-12" style={{ gap: 6 }}>
          {!contact && it.intent !== 'Spam' && <Button small kind="primary" icon="contacts" onClick={() => conversationToContact(conv.id)}>Add {conv.name.split(' ')[0]} as {aOrAn(snap.config.terms.contact)} {snap.config.terms.contact.toLowerCase()}</Button>}
          {it.intent === 'Sales enquiry' && contact && <Button small kind="primary" icon="deals" onClick={() => ui.create('deals', { contact: contact.id, company: contact.company ?? undefined, source: 'Inbound' })}>Open {aOrAn(snap.config.terms.deal)} {snap.config.terms.deal.toLowerCase()}</Button>}
          {(it.intent === 'Support' || it.intent === 'Billing') && !conv.ticket && <Button small kind={contact ? 'primary' : 'plain'} icon="tickets" onClick={() => { const t = conversationToTicket(conv.id); if (t) go(`tickets/${t.id}`); }}>Turn into a ticket</Button>}
          {it.intent === 'Spam' && conv.status !== 'closed' && <Button small icon="close" onClick={() => setConversation(conv.id, { status: 'closed' }, 'Closed as spam')}>Close as spam</Button>}
        </div>
      </section>
      {policy && (
        <section className="card">
          <div className="card-head"><Icon name="shield" size={16} /><h3>Your policy on this</h3></div>
          <b className="small">{policy.title}</b>
          {policy.summary && <p className="small muted mt-4">{policy.summary}</p>}
          {policy.url && <a className="xsmall" href={policy.url} target="_blank" rel="noreferrer">Read it on your website <Icon name="external" size={11} /></a>}
          <p className="xsmall faint mt-8">The reply draft quotes it.</p>
        </section>
      )}
      {it.article && (
        <section className="card">
          <div className="card-head"><Icon name="knowledge" size={16} /><h3>Help article</h3></div>
          <a className="small strong" href={`#/knowledge?open=${it.article.id}`}>{it.article.title}</a>
          <p className="xsmall faint mt-4">{it.article.helpful}% found it helpful</p>
        </section>
      )}
      <section className="card">
        <div className="card-head"><Icon name="contacts" size={16} /><h3>{contact ? 'Who it is' : 'Not in the CRM yet'}</h3></div>
        {contact ? (
          <div className="col" style={{ gap: 8 }}>
            <a className="row" href={hrefOf('contacts', contact.id)} style={{ color: 'inherit' }}><Avatar name={contactName(contact)} size={34} /><span className="grow"><b className="small" style={{ display: 'block' }}>{contactName(contact)}</b><span className="xsmall faint">{contact.title}{company ? ` · ${company.name}` : ''}</span></span></a>
            <div className="row wrap" style={{ gap: 6 }}>
              <Badge tone="line">{snap.config.lifecycle_labels[contact.lifecycle]}</Badge>
              {score && <Badge tone={scoreBand(score.score, snap.config) === 'hot' ? 'ok' : 'plain'}>Score {score.score}</Badge>}
              {company?.type === 'customer' && <Badge tone="ok">Customer</Badge>}
            </div>
            {deals.map((d) => <a key={d.id} className="small" href={hrefOf('deals', d.id)}><Icon name="deals" size={12} /> {d.name} · {dealStage(snap.config, d)?.label}</a>)}
          </div>
        ) : <p className="small muted">{conv.name} ({conv.email}) is new. Add them and the lead qualifier scores them and picks an owner.</p>}
      </section>
    </div>
  );
}

