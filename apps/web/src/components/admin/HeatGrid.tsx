'use client';

import { useRef, useState } from 'react';
import { heatLevel, HEAT_LEVELS, viewsText } from '@/lib/heat';
import styles from './HeatGrid.module.css';

export interface HeatRow {
  key: string;
  name: string;
  values: number[];
}

/** Up to this many columns the number fits inside the cell. */
const NUMBERS_UP_TO = 13;

/**
 * Heatmap as a real table: darker cell, more views. Every number is in the
 * table for screen readers; when cells are too small it shows on hover or tap.
 */
export function HeatGrid(props: {
  label: string;
  rows: HeatRow[];
  /** `short` heads the column (may be empty to thin the labels out), `full` names it. */
  columns: { short: string; full: string }[];
}) {
  const { label, rows, columns } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; value: number; text: string }>();
  const max = Math.max(0, ...rows.flatMap((r) => r.values));
  const showNumbers = columns.length <= NUMBERS_UP_TO;

  const point = (cell: HTMLElement, value: number, text: string) => {
    const box = wrap.current!.getBoundingClientRect();
    const c = cell.getBoundingClientRect();
    // Kept inside the card, so it is never cut off at the sides.
    const x = Math.min(Math.max(c.left - box.left + c.width / 2, 90), box.width - 90);
    setTip({ x, y: c.top - box.top, value, text });
  };

  return (
    <div ref={wrap} className={styles.wrap} onPointerLeave={() => setTip(undefined)}>
      <div className={styles.scroll} onScroll={() => setTip(undefined)}>
        <table className={styles.table} aria-label={label}>
          <thead>
            <tr>
              <td className={styles.name} />
              {columns.map((c) => (
                <th key={c.full} scope="col">
                  <span aria-hidden>{c.short}</span>
                  <span className="visually-hidden">{c.full}</span>
                </th>
              ))}
              <th scope="col" className={styles.total}>
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row" className={styles.name}>
                  {r.name}
                </th>
                {r.values.map((v, i) => {
                  const show = (e: React.PointerEvent<HTMLElement>) =>
                    point(e.currentTarget, v, `${r.name}, ${columns[i]!.full}`);
                  return (
                    <td
                      key={columns[i]!.full}
                      className={`${styles.cell} ${styles[`l${heatLevel(v, max)}`]}`}
                      onPointerEnter={show}
                      onPointerDown={show}
                    >
                      <span className={showNumbers ? undefined : 'visually-hidden'}>{v}</span>
                    </td>
                  );
                })}
                <td className={styles.total}>{r.values.reduce((a, b) => a + b, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tip && (
        <div className={styles.tooltip} style={{ left: tip.x, top: tip.y }} aria-hidden>
          <strong>{viewsText(tip.value)}</strong>
          <span>{tip.text}</span>
        </div>
      )}
      <p className={styles.legend} aria-hidden>
        <span>Fewer views</span>
        {Array.from({ length: HEAT_LEVELS + 1 }, (_, i) => (
          <i key={i} className={styles[`l${i}`]} />
        ))}
        <span>More</span>
      </p>
    </div>
  );
}
