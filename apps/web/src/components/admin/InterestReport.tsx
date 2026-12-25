'use client';

import { useState } from 'react';
import { Clock, Eye, FolderTree, Package } from 'lucide-react';
import { adminApi, type InterestData, type InterestRow } from '@/lib/admin-api';
import { adminKeys, useAdminQuery } from '@/lib/admin-query';
import { busiestTime, HOUR_COLUMNS, periodColumns, WEEKDAYS } from '@/lib/heat';
import { formatDay, presetRange, PRESETS, type Preset } from '@/lib/reports';
import { HeatGrid } from './HeatGrid';
import { StatTile } from './StatTile';
import admin from './admin.module.css';
import styles from './charts.module.css';

const toRows = (rows: InterestRow[]) =>
  rows.map((r) => ({ key: r.id ?? 'none', name: r.name, values: r.views }));

/** What shoppers look at most, and when (Kosovo time). Totals only, never who. */
export function InterestReport() {
  const [preset, setPreset] = useState<Preset>('30d');
  const range = presetRange(preset);
  const { data, error, isFetching, isPlaceholderData } = useAdminQuery<InterestData>(
    adminKeys.interest(preset),
    () => adminApi.interestReport(presetRange(preset)),
  );

  if (error) return <p className={admin.muted}>Could not load what shoppers view.</p>;

  return (
    <section aria-label="Most viewed">
      <div className={styles.salesHead}>
        <h2 className={styles.sectionTitle}>What shoppers look at</h2>
        <div
          className={`${admin.tabs} ${admin.segmented}`}
          role="tablist"
          aria-label="Period"
          style={{ margin: 0 }}
        >
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={preset === p.id}
              className={admin.tab}
              onClick={() => setPreset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <span className={admin.muted}>
          {formatDay(range.from)} – {formatDay(range.to)}
        </span>
      </div>

      {!data ? (
        <div className={styles.tiles} aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className={`${styles.tile} ${styles.tileLoading}`} />
          ))}
        </div>
      ) : (
        <div className={isFetching && isPlaceholderData ? admin.refreshing : undefined}>
          <div className={styles.tiles}>
            <StatTile
              icon={Eye}
              label="Product views"
              value={String(data.totalViews)}
              current={data.totalViews}
              previous={data.previousViews}
            />
            <StatTile
              icon={Package}
              tone="teal"
              label="Most viewed product"
              value={data.products[0]?.name ?? '–'}
            />
            <StatTile
              icon={FolderTree}
              tone="orange"
              label="Most viewed category"
              value={data.categories[0]?.name ?? '–'}
            />
            <StatTile
              icon={Clock}
              tone="sky"
              label="Busiest hour"
              value={busiestTime(data.hours) ?? '–'}
            />
          </div>

          {data.totalViews === 0 ? (
            <section className={admin.card}>
              <p className={admin.muted}>
                No views in this period yet. They appear here as shoppers open products.
              </p>
            </section>
          ) : (
            <>
              <section className={admin.card}>
                <h2>Top 15 products</h2>
                <HeatGrid
                  label="Views per product"
                  rows={toRows(data.products)}
                  columns={periodColumns(data.periods)}
                />
              </section>
              <section className={admin.card}>
                <h2>Categories</h2>
                <HeatGrid
                  label="Views per category"
                  rows={toRows(data.categories)}
                  columns={periodColumns(data.periods)}
                />
              </section>
              <section className={admin.card}>
                <h2>Day and hour</h2>
                <HeatGrid
                  label="Views per weekday and hour"
                  rows={data.hours.map((values, i) => ({
                    key: WEEKDAYS[i]!,
                    name: WEEKDAYS[i]!,
                    values,
                  }))}
                  columns={HOUR_COLUMNS}
                />
              </section>
            </>
          )}
          <p className={admin.muted}>
            Counts shoppers who allowed analytics in the cookie banner, once per product and visit,
            so the real number is higher.
          </p>
        </div>
      )}
    </section>
  );
}
