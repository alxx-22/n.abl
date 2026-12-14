// The shared pieces every page is built from: buttons, badges, avatars,
// fields, tabs, menus, drawers and modals. Overlays render in a portal so a
// glass card never clips them.

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Source } from '../../../src/shared/types.ts';
import { tint } from '../brand.ts';
import { initials } from '../format.ts';
import { Icon } from './icons.tsx';

export { Icon };

type Kind = 'primary' | 'plain' | 'ghost' | 'danger' | 'ai';

export function Button({ children, kind = 'plain', icon, iconRight, onClick, disabled, title, type = 'button', small, round, block, busy, className }: {
  children?: ReactNode; kind?: Kind; icon?: string; iconRight?: string; onClick?: (e: React.MouseEvent) => void; disabled?: boolean; title?: string;
  type?: 'button' | 'submit'; small?: boolean; round?: boolean; block?: boolean; busy?: boolean; className?: string;
}) {
  const cls = ['btn', `btn-${kind}`, small && 'btn-sm', !children && 'btn-icon', round && 'btn-round', block && 'btn-block', className].filter(Boolean).join(' ');
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled || busy} title={title} aria-label={!children ? title : undefined}>
      {busy ? <span className="spinner" /> : icon && <Icon name={icon} size={small ? 14 : 16} />}
      {children}
      {iconRight && <Icon name={iconRight} size={small ? 14 : 16} />}
    </button>
  );
}

export type Tone = 'plain' | 'accent' | 'ok' | 'warn' | 'danger' | 'info' | 'line';

export function Badge({ children, tone = 'plain', dot, title }: { children: ReactNode; tone?: Tone; dot?: boolean; title?: string }) {
  return <span className={`badge badge-${tone}`} title={title}>{dot && <i className="dot" />}{children}</span>;
}

export function SourceChip({ source }: { source: Source }) {
  if (source === 'website') return <Badge tone="ok" title="Read from the business's own website">From your website</Badge>;
  if (source === 'guessed') return <Badge tone="warn" title="The website gave no price, so this one is an example">Example price</Badge>;
  if (source === 'edited') return <Badge tone="info">Edited</Badge>;
  return <Badge title="A starting example: change it in Settings">Example</Badge>;
}

export function Avatar({ name, colour, size = 28 }: { name: string; colour?: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: colour ?? tint(name), color: '#fff' }} title={name}>
      {initials(name)}
    </span>
  );
}

export function CompanyTile({ name, size = 32 }: { name: string; size?: number }) {
  return <span className="logo-tile" style={{ width: size, height: size, background: tint(name), fontSize: Math.round(size * 0.36), borderRadius: Math.round(size * 0.28) }} aria-hidden="true">{initials(name)}</span>;
}

export function Spinner() {
  return <span className="spinner" role="status" aria-label="Working" />;
}

export function Empty({ icon = 'spark', title, children, action }: { icon?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="icon-ring"><Icon name={icon} size={20} /></span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div className="mt-8">{action}</div>}
    </div>
  );
}

export function Card({ title, sub, actions, children, flush, className, icon }: { title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children?: ReactNode; flush?: boolean; className?: string; icon?: string }) {
  return (
    <section className={`card${flush ? ' flush' : ''}${className ? ` ${className}` : ''}`}>
      {(title || actions) && (
        <div className="card-head">
          {icon && <Icon name={icon} size={16} />}
          {title && <h3>{title}</h3>}
          {sub && <span className="sub">{sub}</span>}
          {actions && <div className="row" style={{ marginLeft: 'auto' }}>{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, lede, actions, children }: { title: ReactNode; lede?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="grow">
        <h1>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
        {children}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

export function Stat({ label, value, delta, hint, icon }: { label: ReactNode; value: ReactNode; delta?: { text: string; dir: 'up' | 'down' | 'flat'; good?: boolean } | null; hint?: ReactNode; icon?: string }) {
  return (
    <div className="stat">
      <span className="label">{icon && <Icon name={icon} size={14} />}{label}</span>
      <span className="value num">{value}</span>
      {(delta || hint) && (
        <span className="row small">
          {delta && <span className={`delta ${delta.dir === 'flat' ? 'flat' : (delta.good ?? delta.dir === 'up') ? 'up' : 'down'}`}><Icon name={delta.dir === 'down' ? 'down' : delta.dir === 'up' ? 'up' : 'stage'} size={12} stroke={2.2} />{delta.text}</span>}
          {hint && <span className="faint">{hint}</span>}
        </span>
      )}
    </div>
  );
}

export function Progress({ value, tone }: { value: number; tone?: 'ok' | 'warn' | 'danger' }) {
  return <div className={`progress${tone ? ` ${tone}` : ''}`} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

/** A 0 to 100 score as a ring, coloured by band, with the number inside. */
export function ScoreRing({ score, size = 56, label }: { score: number; size?: number; label?: string }) {
  const r = (size - 6) / 2;
  const len = 2 * Math.PI * r;
  const colour = score >= 70 ? 'var(--status-good)' : score >= 40 ? 'var(--status-warning)' : 'var(--status-critical)';
  return (
    <div className="score-ring" style={{ width: size, height: size }} title={label ?? `Score ${score} out of 100`}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--hover)" strokeWidth="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(len * score) / 100} ${len}`} />
      </svg>
      <b className="num" style={{ fontSize: size * 0.28 }}>{score}</b>
    </div>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className="toggle" title={label}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} aria-label={label} disabled={disabled} />
      <span />
    </label>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: ReactNode; icon?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>
          {o.icon && <Icon name={o.icon} size={14} />}{o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, tabs, onChange }: { value: T; tabs: { id: T; label: ReactNode; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>
          {t.label}{t.count !== undefined && <span className="tab-count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search', autoFocus }: { value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <div className="input-wrap" style={{ minWidth: 220 }}>
      <Icon name="search" size={15} />
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoFocus={autoFocus} />
    </div>
  );
}

// ── Overlays ────────────────────────────────────────────────────────────

/** Esc closes the topmost overlay only. */
const stack: (() => void)[] = [];
function useEscape(onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const fn = () => ref.current();
    stack.push(fn);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack[stack.length - 1] === fn) {
        e.stopPropagation();
        fn();
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      const i = stack.indexOf(fn);
      if (i >= 0) stack.splice(i, 1);
    };
  }, []);
}

export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}

export function Drawer({ title, sub, onClose, children, footer, wide, actions }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; actions?: ReactNode }) {
  useEscape(onClose);
  const id = useId();
  return (
    <Portal>
      <div className="scrim" onClick={onClose} />
      <aside className={`drawer${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <header className="drawer-head">
          <div className="grow">
            <h2 id={id}>{title}</h2>
            {sub && <div className="muted small mt-4">{sub}</div>}
          </div>
          {actions}
          <Button kind="ghost" icon="close" title="Close" onClick={onClose} />
        </header>
        <div className="drawer-body">{children}</div>
        {footer && <footer className="drawer-foot">{footer}</footer>}
      </aside>
    </Portal>
  );
}

export function Modal({ title, onClose, children, footer, wide, className }: { title?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; className?: string }) {
  useEscape(onClose);
  const id = useId();
  return (
    <Portal>
      <div className="scrim" onClick={onClose} />
      <div className={`modal${wide ? ' wide' : ''}${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined}>
        {title && (
          <header className="modal-head">
            <h2 id={id} className="grow">{title}</h2>
            <Button kind="ghost" icon="close" title="Close" onClick={onClose} />
          </header>
        )}
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </Portal>
  );
}

export function Confirm({ title, children, confirm = 'Confirm', danger, onConfirm, onClose }: { title: string; children: ReactNode; confirm?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose(); }}>{confirm}</Button></>}>
      <div className="muted">{children}</div>
    </Modal>
  );
}

export interface MenuItem {
  label: ReactNode;
  icon?: string;
  onClick?: () => void;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  /** A heading, or a line between groups. */
  kind?: 'label' | 'sep';
}

/** A button that opens a menu below it. */
export function Menu({ trigger, items, align = 'left', width }: { trigger: (open: () => void, isOpen: boolean) => ReactNode; items: MenuItem[] | (() => MenuItem[]); align?: 'left' | 'right'; width?: number }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const open = useCallback(() => setRect(anchor.current?.getBoundingClientRect() ?? null), []);
  const list = rect ? (typeof items === 'function' ? items() : items) : [];
  return (
    <>
      <span ref={anchor} style={{ display: 'inline-flex' }}>{trigger(open, Boolean(rect))}</span>
      {rect && (
        <Popover rect={rect} align={align} width={width} onClose={() => setRect(null)}>
          {list.map((it, i) => it.kind === 'sep' ? <div key={i} className="menu-sep" /> : it.kind === 'label' ? <div key={i} className="menu-label">{it.label}</div> : (
            <button key={i} className={`menu-item${it.danger ? ' danger' : ''}`} disabled={it.disabled} onClick={() => { setRect(null); it.onClick?.(); }}>
              {it.icon && <Icon name={it.icon} size={15} />}<span className="grow ellipsis">{it.label}</span>{it.hint && <small>{it.hint}</small>}
            </button>
          ))}
        </Popover>
      )}
    </>
  );
}

/** A floating glass panel under a rectangle, kept on screen. */
export function Popover({ rect, onClose, children, align = 'left', width }: { rect: DOMRect; onClose: () => void; children: ReactNode; align?: 'left' | 'right'; width?: number }) {
  useEscape(onClose);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: align === 'right' ? rect.right : rect.left, top: rect.bottom + 6 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    let left = align === 'right' ? rect.right - w : rect.left;
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    let top = rect.bottom + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, rect.top - h - 6);
    setPos({ left, top });
  }, [rect, align]);
  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const t = setTimeout(() => document.addEventListener('mousedown', down), 0);
    return () => { clearTimeout(t); document.removeEventListener('mousedown', down); };
  }, [onClose]);
  return (
    <Portal>
      <div ref={ref} className="pop" style={{ left: pos.left, top: pos.top, minWidth: width ?? Math.max(200, rect.width) }} role="menu">
        {children}
      </div>
    </Portal>
  );
}

/** A keyboard shortcut, ignored while typing in a field. */
export function useHotkey(key: string, fn: (e: KeyboardEvent) => void, opts: { meta?: boolean; allowInInput?: boolean } = {}) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (opts.meta && !(e.metaKey || e.ctrlKey)) return;
      if (!opts.meta && (e.metaKey || e.ctrlKey || e.altKey)) return;
      if (e.key.toLowerCase() !== key.toLowerCase()) return;
      const t = e.target as HTMLElement;
      if (!opts.allowInInput && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      ref.current(e);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [key, opts.meta, opts.allowInInput]);
}
