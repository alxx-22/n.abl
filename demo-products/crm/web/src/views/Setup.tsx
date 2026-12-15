// The first visit: a guided setup over what the scout found. Each step edits
// a draft; the look changes live as you click. "Build my CRM" saves the
// settings and makes the practice data from them, so the products, stages,
// team and volume chosen here are what the demo is full of.

import { useEffect, useMemo, useState } from 'react';
import { lowerFirst } from '../../../src/shared/agents.ts';
import { signalWords } from '../../../src/shared/compile.ts';
import { nicheOf, nichesOf } from '../../../src/shared/niches/index.ts';
import { defaultConfig, PRESET_IDS, PRESETS, presetLabel } from '../../../src/shared/presets.ts';
import type { CrmConfig, PresetId } from '../../../src/shared/types.ts';
import { applyBrand, logoPlate, useViewerMode } from '../brand.ts';
import { plural } from '../format.ts';
import { setPrefs } from '../prefs.ts';
import { go } from '../router.ts';
import { store, useSnap } from '../store.ts';
import { Badge, Button, Icon, Segmented, SourceChip } from '../ui/kit.tsx';
import { AgentsEditor, AiEditor, BrandEditor, ModulesEditor, PipelineEditor, ProductsEditor, TeamEditor, TermsEditor } from './ConfigParts.tsx';

const STEPS = [
  { id: 'found', label: 'What we found' },
  { id: 'look', label: 'Your look' },
  { id: 'sell', label: 'What you sell' },
  { id: 'process', label: 'How you sell' },
  { id: 'team', label: 'Your team' },
  { id: 'ai', label: 'AI and features' },
  { id: 'build', label: 'Build it' },
] as const;
type StepId = (typeof STEPS)[number]['id'];

export function Setup() {
  const snap = useSnap();
  const viewer = useViewerMode();
  const profile = snap.ws.profile;
  const [draft, setDraft] = useState<CrmConfig>(() => structuredClone(snap.config));
  const [step, setStep] = useState<StepId>('found');
  const [seen, setSeen] = useState<Set<StepId>>(new Set(['found']));
  const [building, setBuilding] = useState(false);
  const [myName, setMyName] = useState(() => draft.team.find((m) => m.id === draft.me)?.name ?? '');
  const at = STEPS.findIndex((s) => s.id === step);

  // The wizard has no shell around it, so it puts the brand on the page itself, live.
  const [plate, setPlate] = useState<string | null>(null);
  // The step list is a pale panel, never the sidebar, so the plate is worked out against that.
  useEffect(() => { const { mode } = applyBrand(profile.theme, draft.brand, viewer); setPlate(logoPlate(profile.theme, '', mode)); }, [draft.brand, viewer]);
  useEffect(() => { document.title = `Set up ${profile.name} CRM · a demo by n.abl`; }, [profile.name]);

  const goTo = (id: StepId) => {
    setStep(id);
    setSeen((s) => new Set([...s, id]));
    document.querySelector('.wiz-main')?.scrollTo({ top: 0 });
  };
  const next = () => goTo(STEPS[Math.min(STEPS.length - 1, at + 1)].id);
  const back = () => goTo(STEPS[Math.max(0, at - 1)].id);

  // Another kind of business, or another niche of this one: its process, words and examples, keeping the look, the
  // products from the site and the AI's voice. A new kind starts on the niche the website showed, if it is one of its.
  const choose = (preset: PresetId, niche: string | null = null) => {
    if (preset === draft.preset && (niche === null || niche === draft.niche)) return;
    const fromSite = draft.products.filter((p) => p.source === 'website');
    const base = defaultConfig(preset, fromSite.length ? fromSite : null, { name: myName }, profile, niche);
    setDraft({ ...base, brand: draft.brand, ai: { ...base.ai, voice: draft.ai.voice } });
  };
  const rename = (name: string) => {
    setMyName(name);
    const clean = name.trim();
    if (/^[A-Za-z' .-]{2,40}$/.test(clean)) setDraft((d) => ({ ...d, team: d.team.map((m) => (m.id === d.me ? { ...m, name: clean } : m)) }));
  };

  const build = async () => {
    setBuilding(true);
    const s = store();
    s.setConfig(draft);
    await s.reset(false);
    setPrefs({ setup: 'done' });
    go('home');
  };
  const skip = () => setPrefs({ setup: 'skipped' });

  return (
    <>
      <div className="backdrop" />
      <div className="wizard">
        <aside className="wiz-steps glass card">
          <div className="row" style={{ gap: 10, marginBottom: 18 }}>
            {profile.logo && draft.brand.show_logo ? <img className={`side-logo${plate ? ' plate' : ''}`} src={profile.logo} alt={profile.name} style={plate ? { background: plate } : undefined} /> : <b style={{ fontSize: 18 }}>{profile.name}</b>}
          </div>
          <p className="small muted" style={{ marginBottom: 14 }}>Set up your CRM. It takes about two minutes, and everything can be changed later in Settings.</p>
          {STEPS.map((s, i) => (
            <button key={s.id} type="button" className={`wiz-step${s.id === step ? ' on' : ''}${seen.has(s.id) && s.id !== step && i < at ? ' done' : ''}`} onClick={() => goTo(s.id)} aria-current={s.id === step ? 'step' : undefined}>
              <span className="n">{seen.has(s.id) && i < at ? <Icon name="check" size={12} stroke={3} /> : i + 1}</span>{s.label}
            </button>
          ))}
          <span className="spacer" />
          <button type="button" className="btn btn-ghost btn-sm mt-24" onClick={skip}>Skip setup and look around</button>
        </aside>

        <main className="wiz-main glass card">
          <div className="wiz-body" key={step}>
          {step === 'found' && <Found draft={draft} choose={choose} myName={myName} rename={rename} />}
          {step === 'look' && <>
            <Head title="Your look" text="Taken from your website. Click through the options: the whole page changes as you do." />
            <BrandEditor c={draft} put={setDraft} profile={profile} />
            <Preview />
          </>}
          {step === 'sell' && <>
            <Head title="What you sell" text={draft.products.some((p) => p.source === 'website') ? 'Read from your website. Fix any price we got wrong; quotes, deals and forecasts use these.' : 'Your website gave no prices we could read, so these are examples for your kind of business. Make them yours.'} />
            <ProductsEditor c={draft} put={setDraft} />
          </>}
          {step === 'process' && <>
            <Head title="How you sell" text="The stages a deal goes through, and what you call things. The pipeline board, forecast and agents all follow these." />
            <PipelineEditor c={draft} put={setDraft} />
            <div><h3 style={{ fontSize: 16, marginBottom: 10 }}>Your words</h3><TermsEditor c={draft} put={setDraft} /></div>
          </>}
          {step === 'team' && <>
            <Head title="Your team" text="A made-up team to share the work and the targets. Rename them to people you know to make it feel real." />
            <TeamEditor c={draft} put={setDraft} />
          </>}
          {step === 'ai' && <>
            <Head title="AI and features" text="Pick the parts of the CRM you want, then choose how much the agents may do on their own." />
            <ModulesEditor c={draft} put={setDraft} />
            <div><h3 style={{ fontSize: 16, marginBottom: 6 }}>AI</h3><AiEditor c={draft} put={setDraft} /></div>
            <div><h3 style={{ fontSize: 16, marginBottom: 6 }}>Agents</h3><AgentsEditor c={draft} put={setDraft} compact /></div>
          </>}
          {step === 'build' && <Build draft={draft} setDraft={setDraft} />}
          </div>

          <div className="wiz-foot">
            {at > 0 && <Button icon="left" onClick={back}>Back</Button>}
            {/* On a phone the step list, and the skip link in it, is hidden. */}
            <Button kind="ghost" className="show-sm" onClick={skip}>Skip</Button>
            <span className="spacer" />
            {step === 'build'
              ? <Button kind="primary" icon="rocket" busy={building} onClick={() => void build()}>Build my CRM</Button>
              : <Button kind="primary" iconRight="right" onClick={next}>Next</Button>}
          </div>
        </main>
      </div>
    </>
  );
}

/** What the scout guessed, in a sentence: "We guessed events and weddings, and venue styling and decor in particular, from words like …". */
function guessed(preset: PresetId, niche: string | null | undefined, kindWords: string[], nicheWords: string[]): string {
  const n = nicheOf(preset, niche);
  const special = n && n.id !== nichesOf(preset)[0]?.id ? n : null;
  const words = [...(special ? nicheWords : []), ...signalWords(kindWords)].filter((w, i, all) => all.indexOf(w) === i).slice(0, 3);
  // Only the first letter is lowered, so "Microsoft" and "MSP" keep theirs.
  return `We guessed ${lowerFirst(PRESETS[preset].label)}${special ? `, and ${lowerFirst(special.label)} in particular` : ''}${words.length ? `, from words like “${words.join('”, “')}”` : ''}.`;
}

function Head({ title, text }: { title: string; text: string }) {
  return <div><h1>{title}</h1><p className="muted mt-8" style={{ maxWidth: '64ch' }}>{text}</p></div>;
}

function Found({ draft, choose, myName, rename }: { draft: CrmConfig; choose: (p: PresetId, niche?: string | null) => void; myName: string; rename: (n: string) => void }) {
  const snap = useSnap();
  const p = snap.ws.profile;
  const fromWeb = draft.products.filter((x) => x.source === 'website').length;
  const facts = [
    { icon: 'palette', label: 'Your colours and fonts', ok: Boolean(p.theme?.accent || p.theme?.palette?.length) },
    { icon: 'products', label: fromWeb ? `${plural(fromWeb, 'product')} with prices` : 'No prices we could read', ok: fromWeb > 0 },
    { icon: 'shield', label: p.policies.length ? `${plural(p.policies.length, 'policy', 'policies')}: ${p.policies.slice(0, 3).map((x) => x.title).join(', ')}` : 'No policy pages', ok: p.policies.length > 0 },
    { icon: 'chat', label: p.faqs.length ? `${plural(p.faqs.length, 'question')} your site answers` : 'No FAQs', ok: p.faqs.length > 0 },
    { icon: 'wand', label: p.tone ? `How you write: ${p.tone}` : 'No clear writing style', ok: Boolean(p.tone) },
    { icon: 'contacts', label: p.audience ? `Who you sell to: ${p.audience}` : 'Who you sell to: not said', ok: Boolean(p.audience) },
  ];
  return (
    <>
      <div>
        <Badge tone="accent">{p.site ? `We read ${plural(p.pages_read.length, 'page')} of ${p.site}` : 'Set up from our examples'}</Badge>
        <h1 className="mt-12">Welcome to your CRM{myName ? `, ${myName.split(' ')[0]}` : ''}.</h1>
        <p className="muted mt-8" style={{ maxWidth: '64ch' }}>{p.description ?? p.tagline ?? `We built this around ${p.name}.`} Here is what we found, and what the CRM does with it.</p>
      </div>
      <div className="grid g-2" style={{ gap: 8 }}>
        {facts.map((f) => (
          <div key={f.label} className="inset row" style={{ gap: 10 }}>
            <Icon name={f.icon} size={16} />
            <span className="small grow">{f.label}</span>
            {f.ok ? <SourceChip source="website" /> : <SourceChip source="example" />}
          </div>
        ))}
      </div>
      <div>
        <h3 style={{ fontSize: 16 }}>What kind of business are you?</h3>
        <p className="small muted mt-4">{guessed(snap.config.preset, snap.config.niche, p.industry_signals, p.niche_signals ?? [])} It sets your stages, words and examples.</p>
        <div className="pick mt-12">
          {PRESET_IDS.map((id) => (
            <button key={id} type="button" className={`pick-item${draft.preset === id ? ' on' : ''}`} aria-pressed={draft.preset === id} onClick={() => choose(id)}>
              <b>{PRESETS[id].label}</b>
              <span>{nichesOf(id).map((n) => n.label).slice(0, 3).join(', ')}{nichesOf(id).length > 3 ? '…' : ''}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 style={{ fontSize: 16 }}>Which is closest to what you do?</h3>
        <p className="small muted mt-4">Each has its own stages, products, tickets and help articles, so the demo looks like your day.</p>
        <div className="pick mt-12" role="group" aria-label="Your niche">
          {nichesOf(draft.preset).map((n) => {
            const open = (n.shape?.stages ?? PRESETS[draft.preset].stages).filter((s) => s.kind === 'open').map((s) => s.label);
            return (
              <button key={n.id} type="button" className={`pick-item${(draft.niche ?? nichesOf(draft.preset)[0]?.id) === n.id ? ' on' : ''}`} aria-pressed={(draft.niche ?? nichesOf(draft.preset)[0]?.id) === n.id} onClick={() => choose(draft.preset, n.id)}>
                <b>{n.label}</b>
                <span>{n.blurb}</span>
                <span className="xsmall faint">{open.slice(0, 4).join(' → ')}</span>
              </button>
            );
          })}
        </div>
      </div>
      <label className="col" style={{ gap: 6, maxWidth: 360 }}>
        <span className="small" style={{ fontWeight: 600 }}>Your name, for the demo</span>
        <input className="input" value={myName} maxLength={40} onChange={(e) => rename(e.target.value)} placeholder="Your first and last name" />
        <span className="xsmall faint">It stays in this demo. Letters only.</span>
      </label>
    </>
  );
}

/** A slice of the CRM in the chosen look: the real components on the real glass. */
function Preview() {
  return (
    <div className="preview-mini" aria-hidden="true">
      <div style={{ position: 'absolute', inset: 0, background: 'var(--backdrop)' }} />
      <div style={{ position: 'absolute', inset: 16, display: 'grid', gridTemplateColumns: '150px 1fr', gap: 12 }}>
        <div className="glass card side-like" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--side)' }}>
          {['Home', 'Inbox', 'Deals', 'Agents'].map((x, i) => <span key={x} className={`nav-item${i === 2 ? ' on' : ''}`} style={{ height: 28 }}>{x}</span>)}
        </div>
        <div className="col" style={{ gap: 10 }}>
          <div className="glass card" style={{ padding: 14 }}>
            <span className="xsmall faint">Won this quarter</span>
            <div className="num" style={{ fontSize: 24, fontWeight: 650, fontFamily: 'var(--font-heading)' }}>£84,300</div>
            <div className="progress ok mt-8"><i style={{ width: '72%' }} /></div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <span className="btn btn-primary btn-sm">Approve</span><span className="btn btn-sm">Edit</span><span className="btn btn-ai btn-sm"><Icon name="spark" size={12} />Ask AI</span>
            <span className="badge badge-ok">Healthy</span><span className="badge badge-warn">Quiet 12 days</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Build({ draft, setDraft }: { draft: CrmConfig; setDraft: (c: CrmConfig) => void }) {
  const snap = useSnap();
  const p = snap.ws.profile;
  const on = Object.entries(draft.modules).filter(([, v]) => v).length;
  const agents = Object.values(draft.agents).filter((a) => a.on).length;
  const acting = Object.values(draft.agents).filter((a) => a.on && a.mode === 'auto').length;
  const summary = useMemo(() => [
    `${presetLabel(draft.preset, draft.niche)}, ${draft.brand.theme === 'site' ? 'light or dark as your site is' : draft.brand.theme}`,
    `${plural(draft.products.filter((x) => x.active !== false).length, 'product')} on sale`,
    `${draft.pipelines.length > 1 ? `${draft.pipelines.length} pipelines` : 'One pipeline'}, ${plural(draft.pipelines[0].stages.filter((s) => s.kind === 'open').length, 'open stage')}`,
    `${plural(draft.team.length, 'person', 'people')} in the team`,
    `${on} of 5 features, ${agents} agents${acting ? ` (${acting} acting on their own)` : ''}, AI ${draft.ai.on ? 'on' : 'off'}`,
  ], [draft]);
  return (
    <>
      <Head title="Build your CRM" text={`We will fill it with practice companies, people, ${draft.terms.deals.toLowerCase()}, emails, tickets and meetings, all made up, all built around what ${p.name} sells.`} />
      <div>
        <h3 style={{ fontSize: 16, marginBottom: 8 }}>How busy should it be?</h3>
        <Segmented label="How busy" value={draft.volume} onChange={(v) => setDraft({ ...draft, volume: v })} options={[{ id: 'light', label: 'Quiet' }, { id: 'standard', label: 'Normal' }, { id: 'busy', label: 'Busy' }]} />
        <p className="xsmall faint mt-8">{draft.volume === 'light' ? 'Fewer records: easy to find your way around.' : draft.volume === 'busy' ? 'A full pipeline and plenty of history: closer to a real team’s CRM.' : 'A healthy pipeline and a few months of history.'}</p>
      </div>
      <div className="inset">
        <b className="small">You chose</b>
        <ul className="why mt-8">{summary.map((s) => <li key={s}><Icon name="check" size={13} />{s}</li>)}</ul>
      </div>
      <p className="small muted"><Icon name="lock" size={13} /> Nothing in the demo is ever sent to anyone. Every email the AI writes waits for you, and you can reset the data whenever you like.</p>
    </>
  );
}
