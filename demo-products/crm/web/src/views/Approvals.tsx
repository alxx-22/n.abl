// Everything the agents, the Copilot and workflows want to do, waiting for a
// person. Drafts can be edited or rewritten in the business's voice before
// approving. Approving an email logs it on the record: nothing is ever sent.

import { useMemo, useState } from 'react';
import { AGENT_NAMES, contactName } from '../../../src/shared/agents.ts';
import { getValue, propDef, stageOf } from '../../../src/shared/objects.ts';
import type { AgentName, Approval, ApprovalKind, Deal, ObjectType } from '../../../src/shared/types.ts';
import { approve, dismiss } from '../actions.ts';
import { aiInstead, aiRewrite, templateFollowUp, useAi } from '../ai.ts';
import { dayLabel, money, plural, when } from '../format.ts';
import { aiErrorText } from '../platform.ts';
import { tick } from '../prefs.ts';
import { hrefOf, recordIn, titleOf } from '../records.ts';
import { setQuery, useRoute } from '../router.ts';
import { byId, member, store, useSnap, type Snapshot } from '../store.ts';
import { Badge, Button, Card, Empty, Icon, PageHead, Segmented, Tabs } from '../ui/kit.tsx';

export const AGENT_ICON: Record<string, string> = {
  chaser: 'mail', hygiene: 'sliders', qualifier: 'target', triage: 'tickets', renewals: 'refresh', steward: 'database', coach: 'trophy',
  logger: 'note', prep: 'meetings', forecaster: 'forecast', copilot: 'spark', workflow: 'workflows',
};

const KIND_LABEL: Record<ApprovalKind, string> = { send_email: 'Email', reply: 'Reply', update: 'Update', create_task: 'Task', create_deal: 'New deal', merge: 'Merge', enrol: 'Sequence' };
const GROUPS: { id: string; label: string; kinds: ApprovalKind[] }[] = [
  { id: 'all', label: 'Everything', kinds: [] },
  { id: 'messages', label: 'Emails and replies', kinds: ['send_email', 'reply'] },
  { id: 'changes', label: 'Changes', kinds: ['update', 'merge', 'enrol'] },
  { id: 'work', label: 'Tasks and deals', kinds: ['create_task', 'create_deal'] },
];

export function Approvals() {
  const snap = useSnap();
  const route = useRoute();
  const agent = route.query.get('agent') ?? 'all';
  const [group, setGroup] = useState('all');
  const [tab, setTab] = useState<'pending' | 'done'>('pending');
  const pending = snap.approvals.filter((a) => a.status === 'pending');
  const agents = useMemo(() => [...new Set(pending.map((a) => a.agent))].sort((a, b) => (AGENT_NAMES[a] ?? a).localeCompare(AGENT_NAMES[b] ?? b)), [snap.version]);
  const kinds = GROUPS.find((g) => g.id === group)?.kinds ?? [];
  const pass = (a: Approval) => (agent === 'all' || a.agent === agent) && (!kinds.length || kinds.includes(a.kind));
  const shown = (tab === 'pending' ? pending : snap.approvals.filter((a) => a.status !== 'pending').sort((a, b) => b.created.localeCompare(a.created)).slice(0, 80)).filter(pass);
  const lowRisk = shown.filter((a) => a.status === 'pending' && a.risk === 'low');

  const approveMany = (list: Approval[]) => {
    store().batch(() => { for (const a of list) approve(a, undefined, { quiet: true }); }, `${plural(list.length, 'change')} approved`);
    tick('approve');
  };
  const dismissMany = (list: Approval[]) => store().batch(() => { for (const a of list) dismiss(a); }, `${plural(list.length, 'suggestion')} dismissed`);

  return (
    <div className="page-inner">
      <PageHead title="Approvals" lede="What the agents, the Copilot and your workflows want to do. Low-risk changes can be approved in one go; emails and replies always wait for you, and nothing is ever sent from the demo." actions={
        tab === 'pending' && shown.length > 0 ? (
          <>
            {lowRisk.length > 0 && <Button kind="primary" icon="check" onClick={() => approveMany(lowRisk)}>Approve {plural(lowRisk.length, 'safe change')}</Button>}
            <Button icon="close" onClick={() => dismissMany(shown)}>Dismiss all shown</Button>
          </>
        ) : undefined
      } />
      <div className="toolbar">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'pending', label: 'Waiting', count: pending.length }, { id: 'done', label: 'History' }]} />
        <span className="spacer" />
        <Segmented label="Kind" value={group} onChange={setGroup} options={GROUPS.map((g) => ({ id: g.id, label: g.label }))} />
      </div>
      <div className="row wrap mt-12" style={{ gap: 6 }}>
        <button className={`chip${agent === 'all' ? ' on' : ''}`} onClick={() => setQuery({ agent: null })}>All agents</button>
        {agents.map((id) => (
          <button key={id} className={`chip${agent === id ? ' on' : ''}`} onClick={() => setQuery({ agent: id })}>
            <Icon name={AGENT_ICON[id] ?? 'agent'} size={12} />{AGENT_NAMES[id] ?? id}<span className="faint">{pending.filter((a) => a.agent === id).length}</span>
          </button>
        ))}
      </div>
      <Card className="mt-16" flush>
        <div style={{ padding: '4px 18px' }}>
          {shown.map((a) => <ApprovalCard key={a.id} a={a} />)}
          {!shown.length && (
            <Empty icon="approvals" title={tab === 'pending' ? 'Nothing waiting' : 'Nothing yet'}>
              {tab === 'pending' ? 'The agents check the CRM as things change. New suggestions land here, and on Home.' : 'Approved and dismissed suggestions are listed here.'}
            </Empty>
          )}
        </div>
      </Card>
    </div>
  );
}

/** What an update would change, in words: "Close date: 3 Dec → 17 Dec". */
function changes(snap: Snapshot, a: Approval): string[] {
  const patch = (a.payload.patch ?? {}) as Record<string, unknown>;
  if (!a.object || a.object === 'conversations' || !a.record) return [];
  const rec = recordIn(snap, a.object, a.record);
  const show = (key: string, v: unknown): string => {
    if (v === null || v === undefined || v === '') return 'empty';
    if (key === 'owner') return member(snap, String(v))?.name ?? String(v);
    if (key === 'stage' && a.object === 'deals') return stageOf(snap.config, String(v), (rec as Deal | undefined)?.pipeline)?.label ?? String(v);
    if (key === 'lifecycle') return snap.config.lifecycle_labels[v as keyof typeof snap.config.lifecycle_labels] ?? String(v);
    if (typeof v === 'number' && /value|arr/.test(key)) return money(v);
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return dayLabel(v, snap.today);
    return String(v);
  };
  return Object.entries(patch).map(([k, v]) => {
    const def = propDef(a.object as ObjectType, snap.config, k);
    const before = rec && def ? getValue(rec, def) : undefined;
    return `${def?.label ?? k}: ${before !== undefined ? `${show(k, before)} → ` : ''}${show(k, v)}`;
  });
}

export function ApprovalCard({ a, compact }: { a: Approval; compact?: boolean }) {
  const snap = useSnap();
  const ai = useAi();
  const [edit, setEdit] = useState(false);
  const [subject, setSubject] = useState(String(a.payload.subject ?? ''));
  const [body, setBody] = useState(String(a.payload.body ?? ''));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [angle, setAngle] = useState(1);
  const message = a.kind === 'send_email' || a.kind === 'reply';
  const edited = message && (subject !== String(a.payload.subject ?? '') || body !== String(a.payload.body ?? ''));
  const pendingNow = a.status === 'pending';
  const target = a.object && a.object !== 'conversations' && a.record ? { href: hrefOf(a.object, a.record), label: titleOf(a.object, recordIn(snap, a.object, a.record)) }
    : a.object === 'conversations' && a.record ? { href: `#/inbox?open=${a.record}`, label: byId(snap.data.conversations, a.record)?.subject ?? 'Conversation' }
    : a.deal ? { href: hrefOf('deals', a.deal), label: byId(snap.data.deals, a.deal)?.name ?? '' }
    : a.contact ? { href: hrefOf('contacts', a.contact), label: contactName(byId(snap.data.contacts, a.contact)) } : null;

  const rewrite = async () => {
    setBusy(true);
    setNote('');
    try {
      if (ai === 'on') {
        const out = await aiRewrite({ ...a, payload: { ...a.payload, subject, body } });
        if (out.subject) setSubject(out.subject);
        setBody(out.body);
        setNote('Rewritten by the AI in your voice. Check it before approving.');
      } else if (a.kind === 'send_email' && a.deal) {
        const d = byId(snap.data.deals, a.deal);
        if (d) {
          const t = templateFollowUp(d, angle);
          setAngle(angle + 1);
          setSubject(t.subject);
          setBody(t.body);
          setNote(`A different angle from the templates. ${aiInstead('writes it in your voice')}`);
        }
      }
      setEdit(true);
    } catch (e) {
      setNote(aiErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const yes = () => {
    approve(a, message ? { subject, body } : undefined);
    tick('approve');
  };

  const details = a.kind === 'update' ? changes(snap, a)
    : a.kind === 'create_task' ? [`Task: ${a.payload.title}${a.payload.due ? `, due ${dayLabel(String(a.payload.due), snap.today)}` : ''}`]
    : a.kind === 'create_deal' ? [`${a.payload.name}: ${money(Number(a.payload.value ?? 0))}, closing ${dayLabel(String(a.payload.close ?? ''), snap.today)}`]
    : a.kind === 'merge' ? [`Keep ${contactName(byId(snap.data.contacts, String(a.payload.keep)))}; fold in ${contactName(byId(snap.data.contacts, String(a.payload.drop)))}`]
    : a.kind === 'enrol' ? [`Enrol ${contactName(byId(snap.data.contacts, a.contact))} in “${byId(snap.data.sequences, String(a.payload.sequence))?.name ?? 'a sequence'}”`]
    : [];

  return (
    <div className="approval">
      <span className="who" title={AGENT_NAMES[a.agent] ?? a.agent}><Icon name={AGENT_ICON[a.agent] ?? 'agent'} size={17} /></span>
      <div style={{ minWidth: 0 }}>
        <div className="row wrap" style={{ gap: 6 }}>
          <b className="small">{a.title}</b>
          <Badge tone={a.risk === 'low' ? 'line' : 'warn'}>{KIND_LABEL[a.kind]}</Badge>
          {a.ai && <Badge tone="accent">AI draft</Badge>}
          {!pendingNow && <Badge tone={a.status === 'approved' ? 'ok' : 'plain'}>{a.status}</Badge>}
        </div>
        <p className="small muted mt-4">{a.why}</p>
        <div className="row wrap xsmall faint mt-4" style={{ gap: 8 }}>
          <span>{AGENT_NAMES[a.agent] ?? a.agent}</span>
          <span>·</span>
          <span>{when(a.created, snap.today)}</span>
          {target && <><span>·</span><a href={target.href}>{target.label}</a></>}
        </div>
        {details.length > 0 && <ul className="small mt-8" style={{ margin: '8px 0 0', paddingLeft: 18 }}>{details.map((d) => <li key={d}>{d}</li>)}</ul>}
        {message && !compact && (
          edit && pendingNow ? (
            <div className="col mt-8" style={{ gap: 6 }}>
              {a.kind === 'send_email' && <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />}
              <textarea className="textarea" rows={Math.min(14, body.split('\n').length + 2)} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Message" />
            </div>
          ) : (
            <div className="draft">{a.kind === 'send_email' && <b style={{ display: 'block', marginBottom: 6 }}>{subject}</b>}{body}</div>
          )
        )}
        {message && compact && <p className="xsmall faint mt-4 ellipsis">{a.kind === 'send_email' ? `“${subject}”` : body.slice(0, 90)}</p>}
        {note && <p className="xsmall mt-4" style={{ color: 'var(--ink-2)' }}><Icon name="info" size={11} /> {note}</p>}
        {a.kind === 'send_email' && !compact && pendingNow && <p className="xsmall faint mt-4">To {String(a.payload.to ?? contactName(byId(snap.data.contacts, a.contact)))}. Approving logs it on the record; nothing is sent from the demo.</p>}
      </div>
      {pendingNow && (
        <div className="col" style={{ gap: 6, alignItems: 'stretch' }}>
          <Button small kind="primary" icon="check" onClick={yes}>{edited ? 'Approve edit' : 'Approve'}</Button>
          {message && !compact && !edit && <Button small icon="edit" onClick={() => setEdit(true)}>Edit</Button>}
          {message && !compact && (ai === 'on' || (a.kind === 'send_email' && a.deal)) && <Button small kind="ai" icon="wand" busy={busy} onClick={rewrite}>{ai === 'on' ? 'Rewrite' : 'New angle'}</Button>}
          <Button small kind="ghost" onClick={() => dismiss(a)}>Dismiss</Button>
        </div>
      )}
    </div>
  );
}

export const agentLabel = (a: AgentName | string) => AGENT_NAMES[a] ?? a;
