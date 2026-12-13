// Tasks: overdue first, then today, then what's coming. Agents add tasks
// too, and say so.

import { useState } from 'react';
import { addDays, day } from '../../../src/shared/random.ts';
import { useUi } from '../App.tsx';
import { createTask, toggleTask } from '../actions.ts';
import { byId, useSnap } from '../store.ts';
import { Avatar, Badge, Button, Empty, when } from '../ui.tsx';

export function Tasks() {
  const snap = useSnap();
  const ui = useUi();
  const [who, setWho] = useState<'me' | 'all'>('me');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(() => day(addDays(new Date(), 1)));
  const [deal, setDeal] = useState('');
  const mine = snap.data.tasks.filter((t) => who === 'all' || t.owner === snap.config.me);
  const groups: [string, typeof mine][] = [
    ['Overdue', mine.filter((t) => !t.done && t.due < snap.today)],
    ['Today', mine.filter((t) => !t.done && t.due === snap.today)],
    ['Coming up', mine.filter((t) => !t.done && t.due > snap.today)],
    ['Done', mine.filter((t) => t.done)],
  ];
  const openDeals = snap.data.deals.filter((d) => snap.config.stages.find((s) => s.id === d.stage)?.kind === 'open').sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <form className="card filters" style={{ padding: 12 }} onSubmit={(e) => { e.preventDefault(); if (title.trim()) { createTask({ title: title.trim(), due, deal: deal || null }); setTitle(''); } }}>
        <input className="grow" style={{ minWidth: 200 }} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" aria-label="New task" />
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due" />
        <select value={deal} onChange={(e) => setDeal(e.target.value)} aria-label={`For a ${snap.config.terms.deal.toLowerCase()}`}>
          <option value="">No {snap.config.terms.deal.toLowerCase()}</option>
          {openDeals.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <Button type="submit" kind="primary" icon="plus" disabled={!title.trim()}>Add</Button>
      </form>
      <div className="seg" role="group" aria-label="Whose tasks">
        <button type="button" aria-pressed={who === 'me'} onClick={() => setWho('me')}>Mine</button>
        <button type="button" aria-pressed={who === 'all'} onClick={() => setWho('all')}>Everyone's</button>
      </div>
      {groups.map(([label, list]) => list.length === 0 && label !== 'Today' ? null : (
        <section className="card" key={label}>
          <div className="card-head"><h2>{label} <span className="muted small">{list.length}</span></h2></div>
          <div className="card-body">
            {list.length === 0 ? <Empty>Nothing due today.</Empty> : (
              <div className="list">
                {list.slice(0, label === 'Done' ? 12 : 60).sort((a, b) => a.due.localeCompare(b.due)).map((t) => {
                  const d = byId(snap.data.deals, t.deal);
                  const owner = snap.config.team.find((m) => m.id === t.owner);
                  return (
                    <div className="list-item" key={t.id}>
                      <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} aria-label={`Done: ${t.title}`} style={{ width: 20, height: 20, marginTop: 2 }} />
                      <div className="grow">
                        <div style={t.done ? { textDecoration: 'line-through', color: 'var(--ink-3)' } : undefined}>{t.title}</div>
                        <div className="small muted row" style={{ gap: 6 }}>
                          {label === 'Overdue' ? <Badge tone="danger">{when(t.due, snap.today)}</Badge> : <span>{when(t.due, snap.today)}</span>}
                          {t.by_agent && <Badge tone="accent">{t.by_agent} agent</Badge>}
                          {d && <button type="button" className="linkish" onClick={() => ui.openRecord('deal', d.id)}>{d.name}</button>}
                        </div>
                      </div>
                      {who === 'all' && owner && <Avatar name={owner.name} colour={owner.colour} size={24} />}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      ))}
    </>
  );
}
