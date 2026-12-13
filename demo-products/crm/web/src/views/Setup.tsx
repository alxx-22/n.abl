// Settings: the prospect reshapes the CRM to fit. Branding, the pipeline and
// its words, products and prices, custom fields, the agents and the team.
// Every change is one undo step, and the agents re-run straight after.

import { useEffect, useRef, useState } from 'react';
import { PRESETS, UNIT_LABEL } from '../../../src/shared/presets.ts';
import type { AgentSettings, CrmConfig, CustomField, PriceUnit, Product, Stage } from '../../../src/shared/types.ts';
import { Card } from '../App.tsx';
import { newId, store, useSnap } from '../store.ts';
import { Button, Field, SourceChip } from '../ui.tsx';

type Tab = 'brand' | 'pipeline' | 'products' | 'fields' | 'agents' | 'team' | 'data';
const TABS: [Tab, string][] = [['brand', 'Branding'], ['pipeline', 'Pipeline'], ['products', 'Products'], ['fields', 'Fields'], ['agents', 'Agents'], ['team', 'Team'], ['data', 'Demo data']];

const save = (patch: Partial<CrmConfig>, toast = 'Settings saved') => store().setConfig({ ...store().get().config, ...patch }, toast);

export function Setup() {
  const [tab, setTab] = useState<Tab>('brand');
  return (
    <>
      <div className="tabs" role="tablist">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {tab === 'brand' && <Branding />}
      {tab === 'pipeline' && <Pipeline />}
      {tab === 'products' && <Products />}
      {tab === 'fields' && <Fields />}
      {tab === 'agents' && <Agents />}
      {tab === 'team' && <Team />}
      {tab === 'data' && <DemoData />}
    </>
  );
}

// ── Branding ──────────────────────────────────────────────────────────────

const FONTS = ['Inter', 'Manrope', 'DM Sans', 'Plus Jakarta Sans', 'Space Grotesk', 'Outfit', 'Source Serif 4', 'Fraunces', 'Playfair Display', 'Roboto Slab', 'Oswald'];

function Branding() {
  const snap = useSnap();
  const b = snap.config.brand;
  const t = snap.ws.profile.theme;
  const set = (patch: Partial<CrmConfig['brand']>, toast = 'Branding updated') => save({ brand: { ...b, ...patch } }, toast);
  // A colour picker fires while it is dragged: wait for it to settle so one choice is one undo step.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const colour = (key: 'accent' | 'primary', v: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => set({ [key]: v }), 300);
  };
  const siteFont = t?.font_heading ?? null;
  return (
    <div className="cols">
      <Card title="How strongly it looks like you">
        <div className="stack">
          <div className="seg" role="group" aria-label="Strength">
            {(['subtle', 'balanced', 'bold'] as const).map((s) => <button key={s} type="button" aria-pressed={b.strength === s} onClick={() => set({ strength: s })}>{s[0].toUpperCase() + s.slice(1)}</button>)}
          </div>
          <div className="small muted">Subtle keeps a neutral CRM with your accent. Bold puts your header colour on the sidebar too. Colours are always adjusted so text stays readable.</div>
          <Field label="Light or dark">
            <div className="seg" role="group" aria-label="Mode">
              {(['auto', 'light', 'dark'] as const).map((m) => <button key={m} type="button" aria-pressed={b.mode === m} onClick={() => set({ mode: m })}>{m === 'auto' ? 'Follow my device' : m[0].toUpperCase() + m.slice(1)}</button>)}
            </div>
          </Field>
          <label className="row"><input type="checkbox" checked={b.show_logo} onChange={(e) => set({ show_logo: e.target.checked })} style={{ width: 18, height: 18 }} /> Show the logo in the sidebar</label>
        </div>
      </Card>
      <Card title="Colours and font">
        <div className="stack">
          <ColourField label="Accent" hint="Buttons, highlights and charts" value={b.accent ?? t?.accent ?? '#0e7490'} site={t?.accent ?? null} custom={Boolean(b.accent)} onChange={(v) => colour('accent', v)} onReset={() => set({ accent: null }, 'Accent back to the website\'s')} />
          <ColourField label="Header" hint="The sidebar, when the strength is bold" value={b.primary ?? t?.primary ?? '#11202a'} site={t?.primary ?? null} custom={Boolean(b.primary)} onChange={(v) => colour('primary', v)} onReset={() => set({ primary: null }, 'Header back to the website\'s')} />
          <Field label="Heading font" hint={siteFont ? `Your website uses ${siteFont}${t?.heading_google ? '' : '; we show the nearest free font'}.` : undefined}>
            <select value={b.font_heading ?? ''} onChange={(e) => set({ font_heading: e.target.value || null })}>
              <option value="">{siteFont ? `Your website's (${siteFont})` : 'Our default'}</option>
              {FONTS.filter((f) => f !== siteFont).map((f) => <option key={f}>{f}</option>)}
            </select>
          </Field>
        </div>
      </Card>
    </div>
  );
}

function ColourField({ label, hint, value, site, custom, onChange, onReset }: { label: string; hint: string; value: string; site: string | null; custom: boolean; onChange: (v: string) => void; onReset: () => void }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="row">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(v) ? v : '#000000'} onChange={(e) => { setV(e.target.value); onChange(e.target.value); }} aria-label={label} style={{ width: 52, height: 38, padding: 2, border: '1px solid var(--line-strong)', borderRadius: 8, background: 'var(--panel)' }} />
        <span className="num small">{v}</span>
        {custom && site && <Button small kind="ghost" onClick={onReset}>Use the website's</Button>}
      </div>
      <span className="field-hint">{hint}{!site ? '. Not found on the website.' : ''}</span>
    </div>
  );
}

// ── Pipeline and words ────────────────────────────────────────────────────

function Pipeline() {
  const snap = useSnap();
  const [stages, setStages] = useState<Stage[]>(snap.config.stages);
  const [terms, setTerms] = useState(snap.config.terms);
  useEffect(() => { setStages(snap.config.stages); }, [snap.config.stages]);
  useEffect(() => { setTerms(snap.config.terms); }, [snap.config.terms]);
  const counts = (id: string) => snap.data.deals.filter((d) => d.stage === id).length;
  const dirty = JSON.stringify(stages) !== JSON.stringify(snap.config.stages);
  const valid = stages.some((s) => s.kind === 'open') && stages.some((s) => s.kind === 'won') && stages.some((s) => s.kind === 'lost') && stages.every((s) => s.label.trim());
  const move = (i: number, by: number) => {
    const next = [...stages];
    const [x] = next.splice(i, 1);
    next.splice(i + by, 0, x);
    setStages(next);
  };
  const edit = (i: number, patch: Partial<Stage>) => setStages(stages.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const preset = PRESETS[snap.config.preset];
  return (
    <div className="cols">
      <Card title="Stages" action={<Button small icon="plus" onClick={() => setStages([...stages.filter((s) => s.kind === 'open'), { id: newId('s'), label: 'New stage', probability: 50, kind: 'open' }, ...stages.filter((s) => s.kind !== 'open')])}>Add a stage</Button>}>
        <div className="stage-row small muted"><span>Name</span><span>Chance to win</span><span>Kind</span><span /></div>
        {stages.map((s, i) => (
          <div className="stage-row" key={s.id}>
            <input className="input" value={s.label} onChange={(e) => edit(i, { label: e.target.value })} aria-label="Stage name" />
            <label className="row" style={{ flexWrap: 'nowrap', gap: 4 }}><input className="input" inputMode="numeric" value={s.probability} disabled={s.kind !== 'open'} onChange={(e) => edit(i, { probability: Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0) })} aria-label="Chance to win" />%</label>
            <select className="input" value={s.kind} onChange={(e) => edit(i, { kind: e.target.value as Stage['kind'], probability: e.target.value === 'won' ? 100 : e.target.value === 'lost' ? 0 : s.probability })} aria-label="Kind">
              <option value="open">Open</option><option value="won">Won</option><option value="lost">Lost</option>
            </select>
            <span className="row" style={{ flexWrap: 'nowrap', gap: 2 }}>
              <Button small kind="ghost" icon="up" title="Move up" disabled={i === 0} onClick={() => move(i, -1)} />
              <Button small kind="ghost" icon="down" title="Move down" disabled={i === stages.length - 1} onClick={() => move(i, 1)} />
              <Button small kind="ghost" icon="trash" title={counts(s.id) ? `Remove (its ${counts(s.id)} move to the first stage)` : 'Remove'} onClick={() => setStages(stages.filter((_, j) => j !== i))} />
            </span>
          </div>
        ))}
        <div className="row" style={{ marginTop: 12 }}>
          <Button kind="primary" disabled={!dirty || !valid} onClick={() => save({ stages }, 'Pipeline saved')}>Save pipeline</Button>
          {dirty && <Button kind="ghost" onClick={() => setStages(snap.config.stages)}>Cancel</Button>}
          <Button kind="ghost" onClick={() => setStages(preset.stages.map((s) => ({ ...s })))}>Use our {preset.terms.deal.toLowerCase()} stages</Button>
        </div>
        {!valid && <div className="small" style={{ color: 'var(--danger)', marginTop: 6 }}>A pipeline needs at least one open stage, one won and one lost, each with a name.</div>}
        <div className="small muted" style={{ marginTop: 6 }}>{snap.config.terms.deals} in a removed stage move to the first open stage.</div>
      </Card>
      <Card title="Your words">
        <div className="stack">
          <div className="grid-2">
            <Field label="A deal is called"><input value={terms.deal} onChange={(e) => setTerms({ ...terms, deal: e.target.value })} /></Field>
            <Field label="Plural"><input value={terms.deals} onChange={(e) => setTerms({ ...terms, deals: e.target.value })} /></Field>
            <Field label="A company is called"><input value={terms.company} onChange={(e) => setTerms({ ...terms, company: e.target.value })} /></Field>
            <Field label="Plural"><input value={terms.companies} onChange={(e) => setTerms({ ...terms, companies: e.target.value })} /></Field>
            <Field label="A contact is called"><input value={terms.contact} onChange={(e) => setTerms({ ...terms, contact: e.target.value })} /></Field>
            <Field label="Plural"><input value={terms.contacts} onChange={(e) => setTerms({ ...terms, contacts: e.target.value })} /></Field>
            <Field label="Value is called"><input value={terms.value} onChange={(e) => setTerms({ ...terms, value: e.target.value })} /></Field>
          </div>
          <div className="row">
            <Button kind="primary" disabled={JSON.stringify(terms) === JSON.stringify(snap.config.terms) || Object.values(terms).some((x) => !x.trim())} onClick={() => save({ terms: Object.fromEntries(Object.entries(terms).map(([k, v]) => [k, v.trim()])) as CrmConfig['terms'] }, 'Words saved')}>Save words</Button>
          </div>
          <Field label="Lead sources" hint="One per line">
            <ListEditor value={snap.config.sources} onSave={(sources) => save({ sources }, 'Sources saved')} />
          </Field>
          <Field label="Reasons you lose" hint="One per line">
            <ListEditor value={snap.config.lost_reasons} onSave={(lost_reasons) => save({ lost_reasons }, 'Reasons saved')} />
          </Field>
        </div>
      </Card>
    </div>
  );
}

function ListEditor({ value, onSave }: { value: string[]; onSave: (v: string[]) => void }) {
  const [v, setV] = useState(value.join('\n'));
  useEffect(() => { setV(value.join('\n')); }, [value]);
  const commit = () => {
    const list = [...new Set(v.split('\n').map((x) => x.trim()).filter(Boolean))].slice(0, 20);
    if (list.length && list.join('\n') !== value.join('\n')) onSave(list);
  };
  return <textarea value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} rows={Math.min(8, value.length + 1)} />;
}

// ── Products ──────────────────────────────────────────────────────────────

const UNITS = Object.keys(UNIT_LABEL) as NonNullable<PriceUnit>[];

function Products() {
  const snap = useSnap();
  const [list, setList] = useState<Product[]>(snap.config.products);
  useEffect(() => { setList(snap.config.products); }, [snap.config.products]);
  const dirty = JSON.stringify(list) !== JSON.stringify(snap.config.products);
  const edit = (i: number, patch: Partial<Product>) => setList(list.map((p, j) => (j === i ? { ...p, ...patch, source: 'edited' } : p)));
  const guessed = snap.config.products.filter((p) => p.source === 'guessed' || p.source === 'example').length;
  return (
    <Card title="Products and prices" action={<Button small icon="plus" onClick={() => setList([...list, { id: newId('p'), name: 'New product', description: null, price: 100, unit: 'month', category: null, source: 'edited' }])}>Add</Button>}>
      {guessed > 0 && <div className="small" style={{ marginBottom: 10 }}>{guessed} {guessed === 1 ? 'price is' : 'prices are'} our example{guessed === 1 ? '' : 's'}, because your website did not list {guessed === 1 ? 'it' : 'them'}. Put in your real ones and the AI and the demo data use them.</div>}
      <div className="stack">
        {list.map((p, i) => (
          <div key={p.id} className="card" style={{ padding: 12, boxShadow: 'none' }}>
            <div className="spread" style={{ marginBottom: 8 }}><SourceChip source={p.source} /><Button small kind="ghost" icon="trash" title="Remove" disabled={list.length <= 1} onClick={() => setList(list.filter((_, j) => j !== i))} /></div>
            <div className="grid-2">
              <Field label="Name"><input value={p.name} onChange={(e) => edit(i, { name: e.target.value })} /></Field>
              <div className="grid-2">
                <Field label="Price (£)"><input inputMode="decimal" value={p.price} onChange={(e) => edit(i, { price: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} /></Field>
                <Field label="Per">
                  <select value={p.unit ?? 'one_off'} onChange={(e) => edit(i, { unit: e.target.value as PriceUnit })}>
                    {UNITS.map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}
                  </select>
                </Field>
              </div>
            </div>
            <div style={{ marginTop: 8 }}><Field label="Description"><input value={p.description ?? ''} onChange={(e) => edit(i, { description: e.target.value || null })} /></Field></div>
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <Button kind="primary" disabled={!dirty || list.some((p) => !p.name.trim())} onClick={() => save({ products: list.map((p) => ({ ...p, name: p.name.trim() })) }, 'Products saved')}>Save products</Button>
        {dirty && <Button kind="ghost" onClick={() => setList(snap.config.products)}>Cancel</Button>}
      </div>
      <div className="small muted" style={{ marginTop: 8 }}>New prices apply to products you add to {snap.config.terms.deals.toLowerCase()} from now on. To see them across the demo data, load new data in Demo data.</div>
    </Card>
  );
}

// ── Custom fields ─────────────────────────────────────────────────────────

function Fields() {
  const snap = useSnap();
  const [list, setList] = useState<CustomField[]>(snap.config.fields);
  useEffect(() => { setList(snap.config.fields); }, [snap.config.fields]);
  const dirty = JSON.stringify(list) !== JSON.stringify(snap.config.fields);
  const edit = (i: number, patch: Partial<CustomField>) => setList(list.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  return (
    <Card title="Custom fields" action={<Button small icon="plus" onClick={() => setList([...list, { id: newId('f'), label: 'New field', type: 'text', on: 'deal' }])}>Add a field</Button>}>
      <div className="small muted" style={{ marginBottom: 10 }}>The things your team needs on every {snap.config.terms.deal.toLowerCase()} or {snap.config.terms.contact.toLowerCase()}. They show in the record drawer.</div>
      <div className="stack">
        {list.map((f, i) => (
          <div className="grid-2" key={f.id} style={{ alignItems: 'end', borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
            <Field label="Name"><input value={f.label} onChange={(e) => edit(i, { label: e.target.value })} /></Field>
            <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'end' }}>
              <Field label="Type">
                <select value={f.type} onChange={(e) => edit(i, { type: e.target.value as CustomField['type'], options: e.target.value === 'select' ? f.options ?? ['Option 1', 'Option 2'] : undefined })}>
                  <option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="select">Choice</option>
                </select>
              </Field>
              <Field label="On">
                <select value={f.on} onChange={(e) => edit(i, { on: e.target.value as CustomField['on'] })}>
                  <option value="deal">{snap.config.terms.deals}</option><option value="contact">{snap.config.terms.contacts}</option>
                </select>
              </Field>
              <Button kind="ghost" icon="trash" title="Remove" onClick={() => setList(list.filter((_, j) => j !== i))} />
            </div>
            {f.type === 'select' && <Field label="Choices" hint="Separate with commas"><input value={(f.options ?? []).join(', ')} onChange={(e) => edit(i, { options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>}
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <Button kind="primary" disabled={!dirty || list.some((f) => !f.label.trim())} onClick={() => save({ fields: list }, 'Fields saved')}>Save fields</Button>
        {dirty && <Button kind="ghost" onClick={() => setList(snap.config.fields)}>Cancel</Button>}
      </div>
    </Card>
  );
}

// ── Agents ────────────────────────────────────────────────────────────────

function Agents() {
  const snap = useSnap();
  const a = snap.config.agents;
  const set = (patch: Partial<AgentSettings>) => save({ agents: { ...a, ...patch } }, 'Agents updated');
  const icp = snap.config.icp;
  const sectors = [...new Set(snap.data.companies.map((c) => c.sector))].sort();
  return (
    <div className="cols">
      <Card title="What your agents do">
        <div className="list">
          <AgentRow on={a.chaser.on} set={(on) => set({ chaser: { ...a.chaser, on } })} name="Chaser" what={`Drafts a follow-up when a ${snap.config.terms.deal.toLowerCase()} has had nothing logged for a while. Each draft takes a new angle and waits for your approval.`}>
            <label className="row small">After <input className="input" style={{ width: 64, minHeight: 32 }} inputMode="numeric" value={a.chaser.quiet_days} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); if (n >= 2 && n <= 90) set({ chaser: { ...a.chaser, quiet_days: n } }); }} /> quiet days</label>
          </AgentRow>
          <AgentRow on={a.hygiene.on} set={(on) => set({ hygiene: { ...a.hygiene, on } })} name="Hygiene" what="Moves close dates that have passed, flags deals stuck in one stage and suggests a next step where there is none.">
            <label className="row small">Stuck after <input className="input" style={{ width: 64, minHeight: 32 }} inputMode="numeric" value={a.hygiene.stuck_days} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); if (n >= 5 && n <= 180) set({ hygiene: { ...a.hygiene, stuck_days: n } }); }} /> days</label>
          </AgentRow>
          <AgentRow on={a.logger.on} set={(on) => set({ logger: { on } })} name="Logger" what="Turns call notes into a summary, the next step and tasks. In the live CRM it also logs calls and emails from your phone system and mailbox." />
          <AgentRow on={a.scorer.on} set={(on) => set({ scorer: { on } })} name="Scorer" what={`Scores every ${snap.config.terms.contact.toLowerCase()} 0 to 100 on fit to your ideal customer and how engaged they are.`} />
          <AgentRow on={a.briefing.on} set={(on) => set({ briefing: { on } })} name="Briefing" what="Picks the three deals most worth your time each morning, and says why." />
        </div>
      </Card>
      <Card title="Your ideal customer">
        <div className="stack">
          <div className="small muted">The scorer uses this for fit. We started it from what your website says you do.</div>
          <Field label="Sectors">
            <div className="chips">
              {sectors.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={icp.sectors.includes(s)} style={icp.sectors.includes(s) ? { background: 'var(--accent-soft)', color: 'var(--accent-soft-ink)', borderColor: 'var(--accent)' } : undefined}
                  onClick={() => save({ icp: { ...icp, sectors: icp.sectors.includes(s) ? icp.sectors.filter((x) => x !== s) : [...icp.sectors, s] } }, 'Ideal customer updated')}>{s}</button>
              ))}
            </div>
          </Field>
          <div className="grid-2">
            <Field label="Staff, from"><input inputMode="numeric" defaultValue={icp.min_staff} onBlur={(e) => { const n = Number(e.target.value) || 1; if (n !== icp.min_staff) save({ icp: { ...icp, min_staff: n } }, 'Ideal customer updated'); }} /></Field>
            <Field label="to"><input inputMode="numeric" defaultValue={icp.max_staff} onBlur={(e) => { const n = Number(e.target.value) || icp.max_staff; if (n !== icp.max_staff) save({ icp: { ...icp, max_staff: n } }, 'Ideal customer updated'); }} /></Field>
          </div>
        </div>
      </Card>
    </div>
  );
}

function AgentRow({ on, set, name, what, children }: { on: boolean; set: (on: boolean) => void; name: string; what: string; children?: React.ReactNode }) {
  return (
    <div className="list-item">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} aria-label={`${name} agent on`} style={{ width: 20, height: 20, marginTop: 2 }} />
      <div className="grow">
        <div>{name} agent</div>
        <div className="small muted">{what}</div>
        {on && children ? <div style={{ marginTop: 6 }}>{children}</div> : null}
      </div>
    </div>
  );
}

// ── Team ──────────────────────────────────────────────────────────────────

function Team() {
  const snap = useSnap();
  const [team, setTeam] = useState(snap.config.team);
  useEffect(() => { setTeam(snap.config.team); }, [snap.config.team]);
  const dirty = JSON.stringify(team) !== JSON.stringify(snap.config.team);
  return (
    <Card title="Your team">
      <div className="small muted" style={{ marginBottom: 10 }}>Rename the team to yours. Who you are decides whose tasks and briefing you see.</div>
      <div className="stack">
        {team.map((m, i) => (
          <div className="grid-2" key={m.id}>
            <Field label="Name"><input value={m.name} onChange={(e) => setTeam(team.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></Field>
            <Field label="Role"><input value={m.role} onChange={(e) => setTeam(team.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))} /></Field>
          </div>
        ))}
        <Field label="You are">
          <select value={snap.config.me} onChange={(e) => save({ me: e.target.value }, 'Switched user')}>
            {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <Button kind="primary" disabled={!dirty || team.some((m) => !m.name.trim())} onClick={() => save({ team: team.map((m) => ({ ...m, name: m.name.trim().slice(0, 40), role: m.role.trim().slice(0, 40) })) }, 'Team saved')}>Save team</Button>
        {dirty && <Button kind="ghost" onClick={() => setTeam(snap.config.team)}>Cancel</Button>}
      </div>
    </Card>
  );
}

// ── Demo data ─────────────────────────────────────────────────────────────

function DemoData() {
  const snap = useSnap();
  const [armed, setArmed] = useState<'' | 'reset' | 'fresh'>('');
  const go = (fresh: boolean) => {
    if (armed !== (fresh ? 'fresh' : 'reset')) return setArmed(fresh ? 'fresh' : 'reset');
    setArmed('');
    void store().reset(fresh);
  };
  return (
    <Card title="Demo data">
      <div className="stack">
        <div className="small">There are {snap.data.companies.length} {snap.config.terms.companies.toLowerCase()}, {snap.data.contacts.length} {snap.config.terms.contacts.toLowerCase()} and {snap.data.deals.length} {snap.config.terms.deals.toLowerCase()}, all invented. Their phone numbers are ones Ofcom keeps for drama and their emails are on .example addresses, so nothing reaches a real person.</div>
        <div className="small muted">{snap.synced === 'account' ? 'Your changes are saved to your Claude account, so they follow you between devices.' : snap.synced === 'local' ? 'Your changes are saved in this browser.' : 'Your changes last for this visit.'} Settings are kept when you reset the data.</div>
        <div className="row">
          <Button onClick={() => go(false)} kind={armed === 'reset' ? 'danger' : 'plain'}>{armed === 'reset' ? 'Click again: undo all my changes' : 'Reset to how it started'}</Button>
          <Button onClick={() => go(true)} kind={armed === 'fresh' ? 'danger' : 'plain'}>{armed === 'fresh' ? 'Click again: replace the data' : 'Load different companies'}</Button>
        </div>
      </div>
    </Card>
  );
}
