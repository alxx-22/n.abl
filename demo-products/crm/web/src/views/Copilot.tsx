// The Copilot: a chat that can act. With Claude available it uses the CRM's
// own functions as tools (ai.ts), so "move Halden to negotiation and draft
// them a note" does both, logged and undoable, with the email left in
// Approvals. Without it, it answers from the agents' rules.

import { useEffect, useRef, useState } from 'react';
import { askCopilot, offlineAnswer, useAi, type ChatMessage } from '../ai.ts';
import { aiErrorText, isAiError } from '../platform.ts';
import { useSnap } from '../store.ts';
import { Button, Icon } from '../ui.tsx';

export function Copilot({ prompt, onClose }: { prompt?: string; onClose: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const [log, setLog] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const sentPrompt = useRef(false);

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [log]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', key);
    input.current?.focus();
    return () => {
      removeEventListener('keydown', key);
      abort.current?.abort();
    };
  }, [onClose]);

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText('');
    setError('');
    const history: ChatMessage[] = [...log, { role: 'user', content: question }];
    setLog([...history, { role: 'assistant', content: '' }]);
    if (ai !== 'on') {
      setLog([...history, { role: 'assistant', content: offlineAnswer(question) }]);
      return;
    }
    setBusy(true);
    abort.current = new AbortController();
    let streamed = '';
    try {
      const answer = await askCopilot(history, {
        signal: abort.current.signal,
        onText: (whole) => {
          streamed = whole;
          setLog([...history, { role: 'assistant', content: whole }]);
        },
      });
      setLog([...history, { role: 'assistant', content: answer || streamed || 'Done.' }]);
    } catch (e) {
      const partial = isAiError(e) && e.text ? e.text : streamed;
      if (isAiError(e) && e.code === 'cancelled') {
        setLog([...history, { role: 'assistant', content: partial ? `${partial}\n\n(Stopped.)` : 'Stopped.' }]);
        return;
      }
      setError(aiErrorText(e));
      setLog([...history, { role: 'assistant', content: partial || offlineAnswer(question) }]);
    } finally {
      setBusy(false);
    }
  };

  // A prompt from a button ("Ask why", "Find risks") is asked straight away, once AI state is known.
  useEffect(() => {
    if (prompt && !sentPrompt.current && ai !== 'checking') {
      sentPrompt.current = true;
      void send(prompt);
    }
  }, [prompt, ai]);

  const t = snap.config.terms;
  const chips = [
    'What should I focus on today?',
    `Which ${t.deals.toLowerCase()} have gone quiet?`,
    'How does this month look?',
    ai === 'on' ? `Draft a follow-up for my biggest ${t.deal.toLowerCase()}` : 'What tasks are due?',
  ];

  return (
    <aside className="copilot" role="dialog" aria-label="Copilot">
      <header className="copilot-head">
        <Icon name="spark" />
        <div className="grow">
          <b>Copilot</b>
          <div className="small" style={{ color: 'var(--on-side-2)' }}>{ai === 'on' ? 'Can look things up, update records and draft emails' : ai === 'off' ? 'AI is off in this view: answers from the agents\' rules' : 'Connecting…'}</div>
        </div>
        <Button kind="ghost" icon="close" title="Close" onClick={onClose} />
      </header>
      <div className="copilot-log">
        {log.length === 0 && (
          <div className="stack">
            <div className="msg msg-assistant">Hello. I know your pipeline and what {snap.ws.profile.name} sells. Ask me anything, or tell me to do something: move a {t.deal.toLowerCase()}, log a call, set a task or draft an email. Emails wait in Approvals; nothing is sent.</div>
            <div className="chips">{chips.map((c) => <button type="button" key={c} className="chip" onClick={() => send(c)}>{c}</button>)}</div>
          </div>
        )}
        {log.map((m, i) => (
          <div key={i} className={`msg msg-${m.role}`}>{m.content || (busy && i === log.length - 1 ? <span className="muted">Working…</span> : null)}</div>
        ))}
        {error && <div className="small" style={{ color: 'var(--danger)' }}>{error}</div>}
        <div ref={end} />
      </div>
      <form className="copilot-form" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder={ai === 'on' ? 'Ask or tell the Copilot' : 'Ask about quiet deals, the forecast or tasks'} aria-label="Message" />
        {busy ? <Button kind="plain" onClick={() => abort.current?.abort()}>Stop</Button> : <Button type="submit" kind="primary" icon="send" title="Send" disabled={!text.trim()} />}
      </form>
    </aside>
  );
}
