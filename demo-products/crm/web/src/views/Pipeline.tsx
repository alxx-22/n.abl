// The pipeline as a board: drag a card to move it on (or onto Won or Lost).
// On a phone, where dragging is awkward, a card opens and its stage is a menu.

import { useState } from 'react';
import { dealHealth, stageOf } from '../../../src/shared/agents.ts';
import { useUi } from '../App.tsx';
import { moveDeal } from '../actions.ts';
import { byId, store, useSnap } from '../store.ts';
import { Avatar, Button, Health, money, when } from '../ui.tsx';
import { NewDeal } from './Panels.tsx';

export function Pipeline() {
  const snap = useSnap();
  const ui = useUi();
  const [over, setOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [owner, setOwner] = useState('all');
  const [adding, setAdding] = useState(false);
  const ctx = store().ctx();
  const open = snap.config.stages.filter((s) => s.kind === 'open');
  const won = snap.config.stages.find((s) => s.kind === 'won');
  const lost = snap.config.stages.find((s) => s.kind === 'lost');
  const deals = snap.data.deals.filter((d) => owner === 'all' || d.owner === owner);

  const drop = (stage: string) => (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    setOver(null);
    setDragging(null);
    if (id) moveDeal(id, stage);
  };
  const zone = (stage: string) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(stage); },
    onDragLeave: () => setOver((o) => (o === stage ? null : o)),
    onDrop: drop(stage),
  });

  return (
    <>
      <div className="spread">
        <div className="filters">
          <select value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Owner">
            <option value="all">Everyone's {snap.config.terms.deals.toLowerCase()}</option>
            {snap.config.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <span className="small muted">Drag a card to move it on. Each move is logged and can be undone.</span>
        </div>
        <div className="row">
          <Button icon="spark" onClick={() => ui.openCopilot('Which deals on the board are at risk, and what should I do about each?')}>Find risks</Button>
          <Button kind="primary" icon="plus" onClick={() => setAdding(true)}>New {snap.config.terms.deal.toLowerCase()}</Button>
        </div>
      </div>
      <div className="board">
        {open.map((s) => {
          const list = deals.filter((d) => d.stage === s.id).sort((a, b) => b.value - a.value);
          return (
            <section key={s.id} className={`column${over === s.id ? ' over' : ''}`} {...zone(s.id)} aria-label={s.label}>
              <div className="column-head">
                <b>{s.label} <span className="muted small">{list.length}</span></b>
                <span className="column-sum">{money(list.reduce((n, d) => n + d.value, 0), true)} · {s.probability}%</span>
              </div>
              {list.map((d) => {
                const company = byId(snap.data.companies, d.company);
                const member = snap.config.team.find((m) => m.id === d.owner);
                const h = dealHealth(d, ctx);
                return (
                  <button
                    type="button"
                    key={d.id}
                    className={`deal-card${dragging === d.id ? ' dragging' : ''}`}
                    draggable
                    onDragStart={(e) => { e.dataTransfer.setData('text/plain', d.id); e.dataTransfer.effectAllowed = 'move'; setDragging(d.id); }}
                    onDragEnd={() => { setDragging(null); setOver(null); }}
                    onClick={() => ui.openRecord('deal', d.id)}
                  >
                    <div className="name">{company?.name}</div>
                    <div className="small muted">{d.name.replace(`${company?.name}: `, '')}</div>
                    <div className="meta"><span className="value">{money(d.value)}</span><Health health={h.health} reasons={h.reasons} /></div>
                    {d.next_step ? <div className="step">Next: {d.next_step}{d.next_date ? `, ${when(d.next_date, snap.today).toLowerCase()}` : ''}</div> : <div className="step" style={{ color: 'var(--warn)' }}>No next step</div>}
                    <div className="meta"><span>Closes {when(d.close, snap.today).toLowerCase()}</span>{member && <Avatar name={member.name} colour={member.colour} size={22} />}</div>
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
      <div className="closed-zones">
        {won && <div className={`zone${over === won.id ? ' over' : ''}`} {...zone(won.id)}>Drop here: {won.label} ({deals.filter((d) => d.stage === won.id).length})</div>}
        {lost && <div className={`zone${over === lost.id ? ' over' : ''}`} {...zone(lost.id)}>Drop here: {lost.label} ({deals.filter((d) => d.stage === lost.id).length})</div>}
      </div>
      <NewDeal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

export function stageLabel(id: string) {
  return stageOf(store().get().config, id)?.label ?? id;
}
