// A conversation with a customer, as bubbles, and the box for answering it.
// Replies can be drafted from the business's own policies and help articles,
// by the AI inside claude.ai or by the rules elsewhere. Sending writes the
// reply on the record: nothing leaves the demo.

import { useEffect, useRef, useState } from 'react';
import { contactName } from '../../../src/shared/agents.ts';
import type { Message } from '../../../src/shared/types.ts';
import { reply, update } from '../actions.ts';
import { aiOn, aiReply, replyByRule, useAi } from '../ai.ts';
import { when } from '../format.ts';
import { aiErrorText } from '../platform.ts';
import { byId, member, useSnap } from '../store.ts';
import { Badge, Button, Icon, Menu, Segmented } from './kit.tsx';

export function Bubbles({ messages, them }: { messages: Message[]; them: string }) {
  const snap = useSnap();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);
  return (
    <div className="col" style={{ gap: 12 }}>
      {messages.map((m) => {
        const who = m.from === 'them' ? them : m.by.startsWith('agent:') ? 'Agent' : member(snap, m.by)?.name ?? (contactName(byId(snap.data.contacts, m.by)) || 'Us');
        return (
          <div key={m.id} className="col" style={{ gap: 2, alignItems: m.from === 'them' ? 'flex-start' : m.from === 'note' ? 'stretch' : 'flex-end' }}>
            <div className="bubble-meta">{m.from === 'note' ? 'Internal note · ' : ''}{who} · {when(m.at, snap.today)}{m.ai ? ' · drafted with AI' : ''}</div>
            <div className={`bubble ${m.from}`}>{m.body}</div>
            {m.demo && <span className="xsmall faint">Written in the demo: not sent</span>}
          </div>
        );
      })}
      <div ref={end} />
    </div>
  );
}

export function ReplyBox({ kind, id, first }: { kind: 'tickets' | 'conversations'; id: string; first: string }) {
  const snap = useSnap();
  const ai = useAi();
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [fromAi, setFromAi] = useState(false);
  const [then, setThen] = useState('');
  const articles = snap.data.articles.filter((a) => a.status === 'published');
  const draft = async () => {
    setBusy(true);
    setNote('');
    try {
      if (aiOn()) {
        const out = await aiReply(kind, id, (whole) => setText(whole));
        setText(out);
        setFromAi(true);
        setNote('Drafted by the AI from your policies and help articles. Check it before you send.');
      } else {
        const r = replyByRule(kind, id);
        setText(r.body);
        setFromAi(false);
        setNote(r.source ? `Drafted from a template, quoting: ${r.source}.` : 'Drafted from a template: the AI is not connected in this view.');
      }
    } catch (e) {
      const r = replyByRule(kind, id);
      setText(r.body);
      setNote(`${aiErrorText(e)} A template draft is in its place.`);
    } finally {
      setBusy(false);
    }
  };
  const send = () => {
    reply(kind, id, text, { note: mode === 'note', ai: fromAi });
    if (kind === 'tickets' && then) update('tickets', id, { stage: then }, { toast: false });
    setText('');
    setNote('');
    setFromAi(false);
  };
  return (
    <div className="inset col" style={{ gap: 8, background: mode === 'note' ? 'var(--warn-soft)' : undefined }}>
      <div className="row">
        <Segmented label="Reply or note" value={mode} onChange={setMode} options={[{ id: 'reply', label: `Reply to ${first}`, icon: 'send' }, { id: 'note', label: 'Internal note', icon: 'note' }]} />
        <span className="spacer" />
        {mode === 'reply' && <Button small kind="ai" icon="spark" busy={busy} onClick={draft}>{ai === 'on' ? 'Draft with AI' : 'Draft for me'}</Button>}
        {mode === 'reply' && articles.length > 0 && (
          <Menu align="right" width={300} trigger={(open) => <Button small icon="knowledge" onClick={open}>Article</Button>} items={articles.slice(0, 12).map((a) => ({ label: a.title, hint: a.category, onClick: () => setText((t) => `${t}${t ? '\n\n' : ''}This article covers it step by step: “${a.title}” in our help centre.`) }))} />
        )}
      </div>
      <textarea className="textarea" rows={5} value={text} onChange={(e) => { setText(e.target.value); setFromAi(false); }} placeholder={mode === 'note' ? 'Only your team sees this.' : `Write to ${first}…`} aria-label="Message" />
      {note && <p className="small faint">{note}</p>}
      <div className="row">
        {kind === 'tickets' && mode === 'reply' && (
          <select className="select input-sm" style={{ width: 200 }} value={then} onChange={(e) => setThen(e.target.value)} aria-label="Then set the status">
            <option value="">Keep the status</option>
            {snap.config.ticket_stages.map((s) => <option key={s.id} value={s.id}>Then set to {s.label}</option>)}
          </select>
        )}
        <span className="spacer" />
        {mode === 'reply' && <Badge tone="line"><Icon name="lock" size={11} />Nothing is sent from the demo</Badge>}
        <Button kind="primary" icon={mode === 'note' ? 'note' : 'send'} disabled={!text.trim()} onClick={send}>{mode === 'note' ? 'Add note' : 'Send (demo)'}</Button>
      </div>
    </div>
  );
}
