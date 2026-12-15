// The way in: a demo code. Inside claude.ai the page finds the workspace file
// the code names (App.tsx); on the demo service the server checks the code and
// opens a session (HostedApp.tsx). Either way the code is never kept.

import { useState } from 'react';
import { normaliseKey } from '../../src/shared/keys.ts';
import { HOSTED } from './hosted.ts';
import { Icon } from './ui/kit.tsx';

// ── The door ──────────────────────────────────────────────────────────────

/** `enter` opens the demo with a code, or says why it could not. */
export function Door({ enter, code: given = '', error: told = '' }: { enter: (code: string) => Promise<string | null>; code?: string; error?: string }) {
  const [key, setKey] = useState(given);
  const [error, setError] = useState(told);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!normaliseKey(key)) {
      setError('That does not look like a demo code. It is twelve letters and numbers, like DEMO-K7QX-M3RD-9WTF.');
      return;
    }
    setBusy(true);
    setError('');
    const why = await enter(key);
    setBusy(false);
    if (why) setError(why);
  };

  return (
    <div className="door">
      <section className="door-art glass">
        <div className="door-logo">n<span>.</span>abl</div>
        <div>
          <h1>Your CRM, already set up around your business.</h1>
          <p className="mt-16" style={{ color: 'var(--ink-2)', maxWidth: '56ch', fontSize: 'var(--fs-md)' }}>We read your website for your brand, what you sell, your prices and your policies, then built an agentic CRM around them and filled it with practice data. Change anything, break anything: it is yours to try.</p>
          <div className="door-shots" aria-hidden="true">
            <div className="door-shot glass-strong">
              <span className="k">Won this quarter</span>
              <span className="big num">£97,120</span>
              <div className="progress ok"><i style={{ width: '78%' }} /></div>
              <span className="small faint">78% of target · commit £41k more</span>
            </div>
            <div className="door-shot glass-strong">
              <span className="k">Agents</span>
              <span className="row small"><span className="ai-mark"><Icon name="spark" size={12} />Chaser</span></span>
              <span className="small">Linden Partners has gone quiet for 16 days. A follow-up is drafted.</span>
              <span className="row" style={{ gap: 6 }}><span className="btn btn-primary btn-sm">Approve</span><span className="btn btn-sm">Edit</span></span>
            </div>
          </div>
        </div>
        <div className="row wrap small faint" style={{ gap: 16 }}>
          <span className="row" style={{ gap: 6 }}><Icon name="shield" size={14} />Invented people and companies</span>
          <span className="row" style={{ gap: 6 }}><Icon name="lock" size={14} />Nothing is ever sent</span>
          {HOSTED
            ? <span className="row" style={{ gap: 6 }}><Icon name="users" size={14} />One code for your whole team</span>
            : <span className="row" style={{ gap: 6 }}><Icon name="spark" size={14} />AI inside claude.ai</span>}
        </div>
      </section>
      <form className="door-form glass-strong" onSubmit={submit}>
        <span className="icon-ring" style={{ width: 44, height: 44, borderRadius: 14, display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}><Icon name="key" size={20} /></span>
        <h2>Open your private demo</h2>
        <p className="muted">Enter the code from your email.</p>
        <label htmlFor="key" className="door-small">Demo code</label>
        <input id="key" className="input key-input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="DEMO-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} autoCapitalize="characters" autoFocus />
        <button type="submit" className="btn btn-primary btn-block" style={{ height: 46 }} disabled={busy || !key.trim()}>{busy ? <span className="spinner" /> : <Icon name="right" size={16} />}{busy ? 'Opening…' : 'Open my demo'}</button>
        {error && <div className="door-error" role="alert">{error}</div>}
        <p className="door-small">{HOSTED ? 'Every company and person inside is invented, and nothing you do here is sent to anyone. Anyone on your team can open it with the same code. ' : 'Every company and person inside is invented, and nothing you do here is sent anywhere. '}A demo by n.abl, an AI implementation studio for sales teams.</p>
      </form>
    </div>
  );
}
