// Approvals: everything the agents want to do waits here for a person. Emails
// can be edited, rewritten by the AI in the business's voice, approved or
// dismissed. Approving an email in the demo logs it; nothing is sent.

import { useState } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import type { Approval } from '../../../src/shared/types.ts';
import { Card, useUi } from '../App.tsx';
import { aiRewrite, useAi } from '../ai.ts';
import { approve, dismiss } from '../actions.ts';
import { aiErrorText } from '../platform.ts';
import { byId, store, useSnap } from '../store.ts';
import { Badge, Button, Empty, Icon, when } from '../ui.tsx';

const AGENT_LABEL: Record<string, string> = { chaser: 'Chaser', hygiene: 'Hygiene', logger: 'Logger', copilot: 'Copilot', briefing: 'Briefing' };

export function Approvals() {
  const snap = useSnap();
  const [filter, setFilter] = useState<'all' | 'email' | 'changes'>('all');
  const pending = snap.approvals.filter((a) => a.status === 'pending').filter((a) => filter === 'all' || (filter === 'email') === (a.kind === 'send_email'));
  const history = snap.approvals.filter((a) => a.status !== 'pending').slice(0, 12);
  const changes = pending.filter((a) => a.kind !== 'send_email');

  return (
    <>
      <div className="card agent-strip">
        <Icon name="agent" />
        <div className="grow">
          <b>Your agents ask before they act.</b> The chaser drafts follow-ups for {snap.config.terms.deals.toLowerCase()} quiet for {snap.config.agents.chaser.quiet_days}+ days; hygiene fixes past close dates, stuck {snap.config.terms.deals.toLowerCase()} and missing next steps.
          <div className="small muted">In the live CRM an approved email goes from your own mailbox. In this demo nothing is sent.</div>
        </div>
      </div>
      <div className="spread">
        <div className="seg" role="group" aria-label="Show">
          <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</button>
          <button type="button" aria-pressed={filter === 'email'} onClick={() => setFilter('email')}>Emails</button>
          <button type="button" aria-pressed={filter === 'changes'} onClick={() => setFilter('changes')}>Record changes</button>
        </div>
        {changes.length > 1 && filter !== 'email' && <Button onClick={() => store().batch(() => changes.forEach((a) => approve(a)), `${changes.length} changes approved`)} icon="check">Approve all {changes.length} record changes</Button>}
      </div>
      {pending.length === 0 ? <Empty>Nothing waiting. When a {snap.config.terms.deal.toLowerCase()} goes quiet or a record needs tidying, the agents put it here.</Empty> : (
        <div className="card">
          {pending.map((a) => <Item key={a.id} a={a} />)}
        </div>
      )}
      {history.length > 0 && (
        <Card title="Recently decided">
          <div className="list">
            {history.map((a) => (
              <div className="list-item" key={a.id}>
                <span className="feed-icon"><Icon name={a.status === 'approved' ? 'check' : 'close'} size={15} /></span>
                <div className="grow">
                  <div>{a.title}</div>
                  <div className="small muted">{AGENT_LABEL[a.agent]} agent · {a.status === 'approved' ? 'approved' : 'dismissed'}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

function Item({ a }: { a: Approval }) {
  const snap = useSnap();
  const ui = useUi();
  const ai = useAi();
  const deal = byId(snap.data.deals, a.deal);
  const contact = byId(snap.data.contacts, a.contact);
  const [subject, setSubject] = useState(String(a.payload.subject ?? ''));
  const [body, setBody] = useState(String(a.payload.body ?? ''));
  const [ai_, setAi] = useState(Boolean(a.ai));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const edited = subject !== String(a.payload.subject ?? '') || body !== String(a.payload.body ?? '');

  const rewrite = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await aiRewrite({ ...a, payload: { ...a.payload, subject, body } });
      setSubject(r.subject);
      setBody(r.body);
      setAi(true);
    } catch (e) {
      setError(aiErrorText(e));
    }
    setBusy(false);
  };

  return (
    <div className="approval">
      <div className="spread">
        <div className="row">
          <Badge tone="accent">{AGENT_LABEL[a.agent]} agent</Badge>
          <b>{a.title}</b>
        </div>
        <span className="small muted">{when(a.created, snap.today)}</span>
      </div>
      <div className="small muted">{a.why}{deal ? <> · <button type="button" className="linkish" onClick={() => ui.openRecord('deal', deal.id)}>{deal.name}</button></> : null}</div>
      {a.kind === 'send_email' && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="small muted">To {contact ? `${contactName(contact)} <${String(a.payload.to || contact.email)}>` : String(a.payload.to)}{ai_ ? ' · written by the AI' : ' · from a template'}</div>
          <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />
          <textarea className="input" value={body} onChange={(e) => setBody(e.target.value)} aria-label="Body" rows={Math.min(12, body.split('\n').length + 1)} />
        </div>
      )}
      {error && <div className="small" style={{ color: 'var(--danger)' }}>{error}</div>}
      <div className="row">
        <Button kind="primary" icon="check" onClick={() => approve(a, a.kind === 'send_email' ? { subject, body } : undefined)}>{a.kind === 'send_email' ? 'Approve email' : 'Approve'}</Button>
        {a.kind === 'send_email' && ai === 'on' && <Button icon="spark" onClick={rewrite} disabled={busy}>{busy ? 'Rewriting…' : 'Rewrite in our voice'}</Button>}
        {edited && <span className="small muted">Edited</span>}
        <Button kind="ghost" onClick={() => dismiss(a)}>Dismiss</Button>
      </div>
    </div>
  );
}
