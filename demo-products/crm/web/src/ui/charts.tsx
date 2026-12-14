// Charts, drawn as plain SVG. One series wears the brand's own chart colour
// (--chart-1); several wear the fixed categorical order (--series-1…8), never
// cycled. Marks are thin with rounded data-ends on the baseline, the grid is
// recessive, there is only ever one axis, and every mark has a hover tooltip.
// Words and numbers wear the text inks, never a series colour.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { run, type ReportResult, type Unit } from '../../../src/shared/reports.ts';
import type { ReportSpec } from '../../../src/shared/types.ts';
import { inUnit, pct } from '../format.ts';
import { store, useSnap } from '../store.ts';
import { Icon } from './icons.tsx';

export const SERIES = (i: number) => `var(--series-${(i % 8) + 1})`;

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** A round top for the scale: 1, 2, 2.5 or 5 times a power of ten. */
export function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (v <= m * p) return m * p;
  return 10 * p;
}

/** A bar with rounded data-end, anchored square on the baseline. */
function colPath(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

interface Tip { x: number; y: number; title: string; lines: ReactNode[] }

function Tooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null;
  return (
    <div className="tip" style={{ left: tip.x, top: tip.y }}>
      <b>{tip.title}</b>
      {tip.lines.map((l, i) => <span key={i} style={{ display: 'block' }}>{l}</span>)}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; colour: string; value?: string }[] }) {
  return (
    <div className="legend" role="list">
      {items.map((it) => <span key={it.label} role="listitem"><i style={{ background: it.colour }} />{it.label}{it.value && <b className="num" style={{ marginLeft: 6, color: 'var(--ink)' }}>{it.value}</b>}</span>)}
    </div>
  );
}

export interface Point {
  label: string;
  full?: string;
  value: number;
  count?: number;
}

/** Columns over time or across a few categories. Several series stack, in fixed colour order. */
export function ColumnChart({ points, series, labels: seriesLabels, unit, height = 200, onPick, label }: {
  points?: Point[];
  series?: { name: string; values: number[] }[];
  /** With series: the labels along the bottom. */
  labels?: string[];
  unit: Unit;
  height?: number;
  onPick?: (i: number) => void;
  label: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hot, setHot] = useState<number | null>(null);
  const stacks = series ?? [{ name: label, values: (points ?? []).map((p) => p.value) }];
  const labels = series ? seriesLabels ?? [] : (points ?? []).map((p) => p.label);
  const n = Math.max(labels.length, stacks[0]?.values.length ?? 0);
  const totals = Array.from({ length: n }, (_, i) => stacks.reduce((s, x) => s + Math.max(0, x.values[i] ?? 0), 0));
  const top = niceMax(Math.max(...totals, 0));
  const padL = 46, padB = 24, padT = 8;
  const plotW = Math.max(10, width - padL - 4);
  const plotH = height - padB - padT;
  const band = plotW / Math.max(1, n);
  const bw = Math.min(36, Math.max(4, band * 0.62));
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / 56))));
  const y = (v: number) => padT + plotH - (v / top) * plotH;
  const tip: Tip | null = hot === null ? null : {
    x: padL + band * hot + band / 2,
    y: y(totals[hot]),
    title: series ? labels[hot] : points![hot].full ?? points![hot].label,
    lines: series
      ? stacks.map((s, i) => <><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: SERIES(i), marginRight: 6 }} />{s.name}: <b style={{ display: 'inline', color: 'var(--ink)' }}>{inUnit(s.values[hot] ?? 0, unit)}</b></>)
      : [<>{inUnit(points![hot].value, unit)}{points![hot].count !== undefined && unit !== 'count' ? ` · ${points![hot].count} records` : ''}</>],
  };
  return (
    <div className={`chart${hot !== null ? ' hovering' : ''}`} ref={ref} role="img" aria-label={label}>
      {width > 0 && (
        <svg height={height} onMouseLeave={() => setHot(null)}>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line className="gridline" x1={padL} x2={width - 4} y1={y(top * f)} y2={y(top * f)} strokeDasharray={f === 0 ? undefined : '2 4'} />
              <text x={padL - 8} y={y(top * f) + 4} textAnchor="end">{inUnit(top * f, unit, true)}</text>
            </g>
          ))}
          {Array.from({ length: n }, (_, i) => {
            let base = 0;
            return (
              <g key={i}>
                {stacks.map((s, si) => {
                  const v = Math.max(0, s.values[i] ?? 0);
                  const y0 = y(base);
                  base += v;
                  const y1 = y(base);
                  const isTop = stacks.slice(si + 1).every((x) => !(x.values[i] > 0));
                  const h = y0 - y1 - (si > 0 && v > 0 ? 2 : 0);
                  return v > 0 && h > 0 ? <path key={si} className={`mark${hot === i ? ' hot' : ''}`} d={isTop ? colPath(padL + band * i + (band - bw) / 2, y1, bw, h) : `M${padL + band * i + (band - bw) / 2},${y1}h${bw}v${h}h${-bw}Z`} fill={series ? SERIES(si) : 'var(--chart-1)'} /> : null;
                })}
                {i % every === 0 && <text x={padL + band * i + band / 2} y={height - 6} textAnchor="middle">{labels[i]}</text>}
                <rect className="hit" x={padL + band * i} y={padT} width={band} height={plotH} onMouseEnter={() => setHot(i)} onClick={() => onPick?.(i)} style={{ cursor: onPick ? 'pointer' : 'default' }} />
              </g>
            );
          })}
          <line className="axis" x1={padL} x2={width - 4} y1={y(0)} y2={y(0)} />
        </svg>
      )}
      <Tooltip tip={tip} />
      {series && series.length > 1 && <div className="mt-8"><Legend items={series.map((s, i) => ({ label: s.name, colour: SERIES(i) }))} /></div>}
    </div>
  );
}

/** Lines over time: a crosshair and one tooltip for every series at that point. */
export function LineChart({ labels, fulls, series, unit, height = 200, label, area = true }: { labels: string[]; fulls?: string[]; series: { name: string; values: number[] }[]; unit: Unit; height?: number; label: string; area?: boolean }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hot, setHot] = useState<number | null>(null);
  const n = labels.length;
  const top = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const padL = 46, padB = 24, padT = 10, padR = 10;
  const plotW = Math.max(10, width - padL - padR);
  const plotH = height - padB - padT;
  const x = (i: number) => padL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => padT + plotH - (v / top) * plotH;
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / 60))));
  const single = series.length === 1;
  const colour = (i: number) => (single ? 'var(--chart-1)' : SERIES(i));
  const gid = useMemo(() => `g${Math.random().toString(36).slice(2, 8)}`, []);
  const tip: Tip | null = hot === null ? null : {
    x: x(hot),
    y: y(Math.max(...series.map((s) => s.values[hot] ?? 0))),
    title: fulls?.[hot] ?? labels[hot],
    lines: series.map((s, i) => <>{!single && <i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: colour(i), marginRight: 6 }} />}{single ? '' : `${s.name}: `}<b style={{ display: 'inline', color: 'var(--ink)' }}>{inUnit(s.values[hot] ?? 0, unit)}</b></>),
  };
  return (
    <div className="chart" ref={ref} role="img" aria-label={label}>
      {width > 0 && (
        <svg height={height} onMouseLeave={() => setHot(null)} onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const i = n <= 1 ? 0 : Math.round(((e.clientX - r.left - padL) / plotW) * (n - 1));
          setHot(Math.max(0, Math.min(n - 1, i)));
        }}>
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--chart-1)" stopOpacity=".22" />
              <stop offset="1" stopColor="var(--chart-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line className="gridline" x1={padL} x2={width - padR} y1={y(top * f)} y2={y(top * f)} strokeDasharray={f === 0 ? undefined : '2 4'} />
              <text x={padL - 8} y={y(top * f) + 4} textAnchor="end">{inUnit(top * f, unit, true)}</text>
            </g>
          ))}
          {labels.map((l, i) => i % every === 0 && <text key={i} x={x(i)} y={height - 6} textAnchor="middle">{l}</text>)}
          {single && area && n > 1 && <path d={`M${x(0)},${y(0)}${series[0].values.map((v, i) => `L${x(i)},${y(v)}`).join('')}L${x(n - 1)},${y(0)}Z`} fill={`url(#${gid})`} />}
          {series.map((s, si) => <path key={si} d={s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')} fill="none" stroke={colour(si)} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
          {hot !== null && <line x1={x(hot)} x2={x(hot)} y1={padT} y2={padT + plotH} stroke="var(--line-strong)" />}
          {hot !== null && series.map((s, si) => <circle key={si} cx={x(hot)} cy={y(s.values[hot] ?? 0)} r="4.5" fill={colour(si)} stroke="var(--panel-solid)" strokeWidth="2" />)}
          <line className="axis" x1={padL} x2={width - padR} y1={y(0)} y2={y(0)} />
        </svg>
      )}
      <Tooltip tip={tip} />
      {!single && <div className="mt-8"><Legend items={series.map((s, i) => ({ label: s.name, colour: colour(i) }))} /></div>}
    </div>
  );
}

/** Horizontal bars for categories: the label, the bar and the value, all readable at once. */
export function BarList({ points, unit, onPick, max, colour }: { points: Point[]; unit: Unit; onPick?: (i: number) => void; max?: number; colour?: string }) {
  const top = max ?? Math.max(1, ...points.map((p) => p.value));
  return (
    <div className="col" style={{ gap: 2 }}>
      {points.map((p, i) => (
        <div key={p.label + i} className={`hbar${onPick ? ' click' : ''}`} onClick={() => onPick?.(i)} title={`${p.full ?? p.label}: ${inUnit(p.value, unit)}${p.count !== undefined && unit !== 'count' ? ` (${p.count})` : ''}`} role={onPick ? 'button' : undefined} tabIndex={onPick ? 0 : undefined} onKeyDown={(e) => e.key === 'Enter' && onPick?.(i)}>
          <span className="lbl">{p.label}</span>
          <span className="track"><i className="fill" style={{ width: `${(Math.max(0, p.value) / top) * 100}%`, background: colour }} /></span>
          <span className="v">{inUnit(p.value, unit, true)}</span>
        </div>
      ))}
    </div>
  );
}

/** Stages from first to last, each bar as wide as its share, with the step-to-step conversion between. */
export function Funnel({ points, unit, onPick }: { points: Point[]; unit: Unit; onPick?: (i: number) => void }) {
  const top = Math.max(1, ...points.map((p) => p.value));
  return (
    <div className="col" style={{ gap: 4 }}>
      {points.map((p, i) => (
        <div key={p.label}>
          {i > 0 && points[i - 1].value > 0 && <div className="funnel-row"><span /><span className="conv">↓ {pct((p.value / points[i - 1].value) * 100)}</span></div>}
          <div className="funnel-row" style={{ cursor: onPick ? 'pointer' : 'default' }} onClick={() => onPick?.(i)} title={`${p.full ?? p.label}: ${inUnit(p.value, unit)}`}>
            <span className="ellipsis muted">{p.label}</span>
            <span className="bar" style={{ width: `${Math.max(2, (p.value / top) * 100)}%`, background: 'var(--chart-1)', opacity: 1 - i * (0.5 / Math.max(1, points.length)) }} />
            <span className="num strong" style={{ textAlign: 'right' }}>{inUnit(p.value, unit, true)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/** One long bar in parts (won, commit, best case…) against a target marker. */
export function SegmentBar({ parts, target, unit, height = 14 }: { parts: { label: string; value: number }[]; target?: number; unit: Unit; height?: number }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  const scale = Math.max(total, target ?? 0, 1) * 1.04;
  const [hot, setHot] = useState<number | null>(null);
  return (
    <div className="col" style={{ gap: 10 }}>
      <div style={{ position: 'relative', height: height + 18 }}>
        <div style={{ display: 'flex', gap: 2, height, borderRadius: 6, overflow: 'hidden', background: 'var(--hover)', marginTop: 9 }} onMouseLeave={() => setHot(null)}>
          {parts.map((p, i) => p.value > 0 && <div key={p.label} className="mark" title={`${p.label}: ${inUnit(p.value, unit)}`} onMouseEnter={() => setHot(i)} style={{ width: `${(p.value / scale) * 100}%`, background: SERIES(i), opacity: hot === null || hot === i ? 1 : 0.45, transition: 'opacity .12s' }} />)}
        </div>
        {target ? (
          <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${(target / scale) * 100}%`, width: 2, background: 'var(--ink)', borderRadius: 2 }} title={`Target ${inUnit(target, unit)}`}>
            <span className="xsmall strong" style={{ position: 'absolute', top: -16, transform: 'translateX(-50%)', whiteSpace: 'nowrap', color: 'var(--ink-2)' }}>Target</span>
          </div>
        ) : null}
      </div>
      <Legend items={parts.map((p, i) => ({ label: p.label, colour: SERIES(i), value: inUnit(p.value, unit, true) }))} />
    </div>
  );
}

export function Sparkline({ values, width = 96, height = 28 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const top = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (width - 4) + 2},${height - 3 - (v / top) * (height - 6)}`);
  return (
    <svg width={width} height={height} aria-hidden="true" style={{ display: 'block' }}>
      <polyline points={pts.join(' ')} fill="none" stroke="var(--chart-1)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1].split(',')[0]} cy={pts[pts.length - 1].split(',')[1]} r="3" fill="var(--chart-1)" />
    </svg>
  );
}

export function Delta({ now, before, unit, goodWhenDown }: { now: number; before: number | null; unit: Unit; goodWhenDown?: boolean }) {
  if (before === null || before === undefined) return null;
  const diff = now - before;
  if (!before && !now) return null;
  const dir = Math.abs(diff) < 1e-9 ? 'flat' : diff > 0 ? 'up' : 'down';
  const good = dir === 'flat' ? undefined : (dir === 'up') !== Boolean(goodWhenDown);
  const text = before ? `${diff > 0 ? '+' : ''}${Math.round((diff / Math.abs(before)) * 100)}%` : `${diff > 0 ? '+' : ''}${inUnit(diff, unit, true)}`;
  return (
    <span className={`delta ${dir === 'flat' ? 'flat' : good ? 'up' : 'down'}`} title={`Previous period: ${inUnit(before, unit)}`}>
      <Icon name={dir === 'down' ? 'down' : dir === 'up' ? 'up' : 'stage'} size={12} stroke={2.2} />{text}
    </span>
  );
}

/** Any saved report, drawn as its chart. A row or bar can open the records behind it. */
export function ReportView({ spec, height = 200, onDrill, result }: { spec: ReportSpec; height?: number; onDrill?: (title: string, ids: string[]) => void; result?: ReportResult }) {
  const snap = useSnap();
  const res = useMemo(() => result ?? run(spec, store().ctx()), [snap.version, JSON.stringify(spec), result]);
  const rows = res.rows;
  const drill = (i: number) => onDrill?.(`${spec.title}: ${rows[i].full}`, rows[i].ids);
  if (spec.chart === 'number' || spec.group === 'none') {
    return (
      <div className="col" style={{ gap: 6, justifyContent: 'center', minHeight: Math.min(height, 120) }}>
        <div className="row" style={{ alignItems: 'baseline', gap: 10 }}>
          <span className="num" style={{ fontFamily: 'var(--font-heading)', fontSize: 34, fontWeight: 700, letterSpacing: '-.02em', cursor: onDrill ? 'pointer' : 'default' }} onClick={() => onDrill?.(spec.title, rows.flatMap((r) => r.ids))}>{inUnit(res.total, res.unit)}</span>
          <Delta now={res.total} before={res.previous} unit={res.unit} goodWhenDown={/hours|days|minutes/.test(res.unit) || spec.filter?.status === 'lost'} />
        </div>
        <span className="small faint">{res.scope}{res.previous !== null ? ' · against the period before' : ''}</span>
      </div>
    );
  }
  if (!rows.some((r) => r.value)) return <div className="empty" style={{ minHeight: height * 0.6 }}><p>No records match yet.</p></div>;
  const points: Point[] = rows.map((r) => ({ label: r.label, full: r.full, value: r.value, count: r.count }));
  if (spec.chart === 'line') return <LineChart labels={rows.map((r) => r.label)} fulls={rows.map((r) => r.full)} series={[{ name: spec.title, values: rows.map((r) => r.value) }]} unit={res.unit} height={height} label={spec.title} />;
  if (spec.chart === 'column') return <ColumnChart points={points} unit={res.unit} height={height} onPick={onDrill ? drill : undefined} label={spec.title} />;
  if (spec.chart === 'funnel') return <Funnel points={points} unit={res.unit} onPick={onDrill ? drill : undefined} />;
  if (spec.chart === 'table') {
    return (
      <div className="table-wrap" style={{ maxHeight: height + 40 }}>
        <table className="table">
          <thead><tr><th>{spec.group}</th><th className="right">Value</th><th className="right">Records</th></tr></thead>
          <tbody>{rows.filter((r) => r.count).map((r, i) => <tr key={r.key} className={onDrill ? 'click' : ''} onClick={() => drill(i)}><td>{r.full}</td><td className="right num">{inUnit(r.value, res.unit)}</td><td className="right num muted">{r.count}</td></tr>)}</tbody>
        </table>
      </div>
    );
  }
  return <BarList points={points.filter((p) => p.count !== 0 || p.value)} unit={res.unit} onPick={onDrill ? (i) => onDrill(`${spec.title}: ${points.filter((p) => p.count !== 0 || p.value)[i].full}`, rows.filter((r) => r.count !== 0 || r.value)[i].ids) : undefined} />;
}
