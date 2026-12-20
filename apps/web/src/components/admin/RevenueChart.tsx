'use client';

import { useEffect, useRef, useState } from 'react';
import { compactEuros, formatDay, niceTicks } from '@/lib/reports';
import { formatPrice } from '@/lib/money';
import styles from './charts.module.css';

type Day = { date: string; revenueCents: number; orders: number };

const HEIGHT = 240;
const PAD = { top: 12, right: 8, bottom: 28, left: 56 };

/** A 4px-rounded data end, square at the baseline. */
function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h, w / 2);
  if (h <= 0) return '';
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Daily revenue columns: one series, so no legend. Hover a day for its numbers;
 * the same numbers are in the table below the chart.
 */
export function RevenueChart({ days }: { days: Day[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number>();

  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ticks = niceTicks(Math.max(0, ...days.map((d) => d.revenueCents)));
  const top = ticks.at(-1)!;
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(1, days.length);
  const barW = Math.max(2, Math.min(24, slot * 0.7));
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const labelEvery = Math.ceil(days.length / Math.max(2, Math.floor(plotW / 64)));
  const total = days.reduce((s, d) => s + d.revenueCents, 0);
  const hovered = hover !== undefined ? days[hover] : undefined;

  return (
    <div ref={wrap} className={styles.chart}>
      <svg
        role="img"
        aria-label={`Daily revenue, ${days.length} days, ${formatPrice(total)} in total`}
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        onPointerLeave={() => setHover(undefined)}
      >
        <defs>
          <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8a6642" />
            <stop offset="100%" stopColor="#c9a37c" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(t)}
              y2={y(t)}
              className={styles.grid}
            />
            <text x={PAD.left - 8} y={y(t)} className={styles.tick} textAnchor="end" dy="0.32em">
              {compactEuros(t)}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const h = (d.revenueCents / top) * plotH;
          return (
            <g key={d.date}>
              <path
                d={columnPath(cx - barW / 2, PAD.top + plotH - h, barW, h)}
                className={hover === i ? `${styles.bar} ${styles.barActive}` : styles.bar}
                style={{ '--i': i } as React.CSSProperties}
              />
              {i % labelEvery === 0 && (
                <text x={cx} y={HEIGHT - 8} className={styles.tick} textAnchor="middle">
                  {formatDay(d.date)}
                </text>
              )}
              {/* Hit target: the whole day column, larger than the mark. */}
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={plotH}
                fill="transparent"
                onPointerEnter={() => setHover(i)}
              />
            </g>
          );
        })}
      </svg>
      {total === 0 && (
        <div className={styles.empty}>
          <span>No sales in this period yet</span>
        </div>
      )}
      {hovered && hover !== undefined && (
        <div
          className={styles.tooltip}
          style={{
            left: Math.min(width - 150, Math.max(0, PAD.left + slot * hover + slot / 2 - 70)),
          }}
          aria-hidden
        >
          <strong>{formatPrice(hovered.revenueCents)}</strong>
          <span>
            {formatDay(hovered.date)} · {hovered.orders} {hovered.orders === 1 ? 'order' : 'orders'}
          </span>
        </div>
      )}
      <details className={styles.tableToggle}>
        <summary>Show as table</summary>
        <table aria-label="Daily revenue" className={styles.dataTable}>
          <thead>
            <tr>
              <th>Day</th>
              <th>Revenue</th>
              <th>Orders</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <td>{formatDay(d.date)}</td>
                <td>{formatPrice(d.revenueCents)}</td>
                <td>{d.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
