// Small hand-built SVG charts: single-series column chart, progress ring, meter.
import { useState } from 'react';

export interface Col { label: string; value: number; tip: string; muted?: boolean }

/** Single-series column chart with recessive axis and per-bar hover tooltip. */
export function Columns({ data, height = 140, max, ariaLabel, every = 1 }: { data: Col[]; height?: number; max?: number; ariaLabel: string; every?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = Math.max(max ?? 0, ...data.map((d) => d.value), 1);
  const W = 100 / data.length;
  return (
    <div className="columns" style={{ height: height + 28 }} role="img" aria-label={ariaLabel}>
      <div className="columns-plot" style={{ height }}>
        <div className="gridline" style={{ bottom: '50%' }} />
        <div className="gridline" style={{ bottom: '100%' }} />
        <span className="axis-max">{Math.round(top)}</span>
        {data.map((d, i) => {
          const h = (d.value / top) * 100;
          return (
            <div
              key={i}
              className={`col-hit${hover === i ? ' on' : ''}`}
              style={{ left: `${i * W}%`, width: `${W}%` }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div className={`col-bar${d.muted ? ' muted' : ''}`} style={{ height: d.value ? `max(${h}%, 3px)` : 0 }} />
            </div>
          );
        })}
        {hover != null && (
          <div className="tooltip" style={{ left: `${(hover + 0.5) * W}%` }}>
            <strong>{data[hover].label}</strong>
            <span>{data[hover].tip}</span>
          </div>
        )}
      </div>
      <div className="columns-x">
        {data.map((d, i) => (
          <span key={i} style={{ width: `${W}%` }}>{(i % every === 0 && data.length - 1 - i >= every / 2) || i === data.length - 1 ? d.label : ''}</span>
        ))}
      </div>
    </div>
  );
}

export function Ring({ value, size = 92, stroke = 8, children }: { value: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke} opacity={v > 0 ? 1 : 0}
          strokeDasharray={`${c * v} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray .5s ease' }}
        />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  );
}

/** Horizontal meter: seen share (track fill) with accuracy shown as text alongside. */
export function Meter({ value, tone = 'accent', label }: { value: number; tone?: 'accent' | 'good' | 'bad' | 'warn'; label?: string }) {
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label={label}>
      <div className={`meter-fill ${tone}`} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}
