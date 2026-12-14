// The Copilot: a chat panel that knows the CRM and, inside claude.ai, acts on
// it with the CRM's own functions. Each answer shows the steps it took. The
// thread survives closing the panel, for the session.

import { useEffect, useRef, useState } from 'react';
import { askCopilot, offlineAnswer, TOOL_WORDS, useAi, type ChatMessage } from '../ai.ts';
import { aiErrorText } from '../platform.ts';
import { tick } from '../prefs.ts';
import { hrefOf } from '../records.ts';
import { store, useSnap, type Snapshot } from '../store.ts';
import { Button, Icon, Portal, useHotkey } from '../ui/kit.tsx';

interface Turn extends ChatMessage {
  steps?: string[];
  by?: 'ai' | 'rules';
  error?: boolean;
}

let thread: Turn[] = [];

function mentions(snap: Snapshot, text: string): { href: string; label: string; icon: string }[] {
  const t = text.toLowerCase();
  const out: { href: string; label: string; icon: string }[] = [];
  for (const d of snap.data.deals) if (d.name.length > 5 && t.includes(d.name.toLowerCase())) out.push({ href: hrefOf('deals', d.id), label: d.name, icon: 'deals' });
  for (const c of snap.data.companies) if (c.name.length > 4 && t.includes(c.name.toLowerCase()) && !out.some((o) => o.label.toLowerCase().includes(c.name.toLowerCase()))) out.push({ href: hrefOf('companies', c.id), label: c.name, icon: 'companies' });
  for (const c of snap.data.contacts) {
    const n = `${c.first} ${c.last}`;
    if (t.includes(n.toLowerCase())) out.push({ href: hrefOf('contacts', c.id), label: n, icon: 'contacts' });
  }
  return out.slice(0, 6);
}

function suggestions(snap: Snapshot, context: string | null): string[] {
  if (context?.includes('deals id')) return ['What is the biggest risk on this deal?', 'Draft a follow-up for this deal', 'Who else should we involve?', 'Move this to the next stage'];
  if (context?.includes('contacts id')) return ['What do we know about them?', 'Is this a good lead, and why?', 'Draft a first email to them', 'Set me a task to call them tomorrow'];
  if (context?.includes('companies id')) return ['How healthy is this account?', 'Any upsell or renewal to work on?', 'Summarise everything we have done with them'];
  if (context?.includes('tickets id')) return ['What does the customer need?', 'What does our policy say about this?', 'Draft a reply'];
  const base = ['What needs me today?', 'Which deals have gone quiet?', 'How are we tracking against target this quarter?', `Win rate by source over the last 12 months`];
  if (snap.config.modules.service) base.push('Which tickets are about to breach their SLA?');
  if (snap.config.modules.renewals) base.push('Which customers renew in the next 90 days?');
  return base;
}

export function Copilot({ prompt, context, onClose }: { prompt?: string; context: string | null; onClose: () => void }) {
  const snap = useSnap();
  const ai = useAi();
  const [turns, setTurns] = useState<Turn[]>(thread);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const asked = useRef(false);
  useHotkey('Escape', onClose, { allowInInput: true });
  useEffect(() => { thread = turns; }, [turns]);
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns]);
  useEffect(() => {
    if (prompt && !asked.current) {
      asked.current = true;
      void send(prompt);
    } else input.current?.focus();
  }, []);

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setDraft('');
    tick('copilot');
    const history: Turn[] = [...thread, { role: 'user', content: question }];
    setTurns([...history, { role: 'assistant', content: '', steps: [] }]);
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => [...all.slice(0, -1), fn(all[all.length - 1])]);
    if (ai !== 'on') {
      await new Promise((r) => setTimeout(r, 280));
      patch(() => ({ role: 'assistant', content: offlineAnswer(question), by: 'rules' }));
      return;
    }
    setBusy(true);
    abort.current = new AbortController();
    try {
      const out = await askCopilot(history.map(({ role, content }) => ({ role, content })), {
        context: context ?? undefined,
        signal: abort.current.signal,
        onText: (whole) => patch((t) => ({ ...t, content: whole })),
        onTool: (name) => patch((t) => ({ ...t, steps: [...(t.steps ?? []), TOOL_WORDS[name] ?? name] })),
      });
      patch((t) => ({ ...t, content: out || t.content || 'Done.', by: 'ai' }));
    } catch (e) {
      const aborted = (e as { name?: string })?.name === 'AbortError' || abort.current?.signal.aborted;
      patch((t) => ({ ...t, content: t.content || (aborted ? 'Stopped.' : `${aiErrorText(e)}\n\nFrom the CRM's rules instead:\n${offlineAnswer(question)}`), error: !aborted && !t.content, by: aborted ? 'ai' : 'rules' }));
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };

  const clear = () => { setTurns([]); thread = []; };
  const sugg = suggestions(snap, context);

  return (
    <Portal>
      <aside className="copilot" role="dialog" aria-label="Copilot">
        <div className="row" style={{ padding: '14px 16px', borderBottom: '1px solid var(--line)', gap: 10 }}>
          <span className="ai-mark" style={{ fontSize: 13 }}><Icon name="spark" size={14} />Copilot</span>
          <span className="xsmall faint grow ellipsis">{ai === 'on' ? 'Can look things up and make changes you can undo' : ai === 'checking' ? 'Connecting…' : 'Answering from the CRM’s rules'}</span>
          {turns.length > 0 && <Button small kind="ghost" icon="refresh" onClick={clear} title="New conversation" />}
          <Button small kind="ghost" icon="close" onClick={onClose} title="Close (Esc)" />
        </div>
        <div className="msgs" ref={list}>
          {!turns.length && (
            <div className="col" style={{ gap: 14, margin: 'auto 0' }}>
              <div>
                <h3 style={{ fontSize: 18 }}>Ask about anything in {snap.ws.profile.name}’s CRM</h3>
                <p className="small muted mt-4">It reads your records, runs reports and, when you ask, updates deals, logs calls and sets tasks. Emails it writes wait in Approvals; nothing is ever sent from the demo.</p>
              </div>
              {context && <p className="xsmall faint"><Icon name="eye" size={12} /> It can see the record you have open.</p>}
              <div className="suggest">{sugg.map((s) => <button key={s} className="chip" onClick={() => void send(s)}>{s}</button>)}</div>
            </div>
          )}
          {turns.map((t, i) => (
            <div key={i} className="col" style={{ gap: 6, alignItems: t.role === 'user' ? 'flex-end' : 'flex-start' }}>
              {t.steps?.map((s, j) => <div key={j} className="msg tool"><Icon name="check" size={12} />{s}</div>)}
              <div className={`msg ${t.role === 'user' ? 'me' : 'ai'}`} style={t.error ? { borderColor: 'var(--warn)' } : undefined}>
                {t.content || (busy && i === turns.length - 1 ? <span className="row" style={{ gap: 8 }}><span className="spinner" />{t.steps?.length ? 'Working…' : 'Thinking…'}</span> : '')}
              </div>
              {t.role === 'assistant' && t.content && !busy && (
                <div className="row wrap" style={{ gap: 6 }}>
                  {mentions(snap, t.content).map((m) => <a key={m.href} className="chip" href={m.href}><Icon name={m.icon} size={12} />{m.label}</a>)}
                  {t.by === 'rules' && <span className="xsmall faint">Answered by the CRM’s rules</span>}
                </div>
              )}
            </div>
          ))}
          {turns.length > 0 && !busy && turns[turns.length - 1].role === 'assistant' && store().get().approvals.some((a) => a.status === 'pending' && a.agent === 'copilot') && (
            <a className="chip" href="#/approvals?agent=copilot" style={{ alignSelf: 'flex-start' }}><Icon name="approvals" size={12} />Drafts waiting in Approvals</a>
          )}
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
          <textarea ref={input} className="textarea grow" rows={1} value={draft} placeholder="Ask, or tell it what to do…" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(draft); } }} aria-label="Message" />
          {busy ? <Button kind="plain" icon="pause" onClick={() => abort.current?.abort()} title="Stop" /> : <Button kind="primary" icon="send" type="submit" disabled={!draft.trim()} title="Send (Enter)" />}
        </form>
      </aside>
    </Portal>
  );
}
