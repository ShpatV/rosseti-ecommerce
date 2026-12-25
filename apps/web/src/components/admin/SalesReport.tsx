'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { adminKeys, useAdminQuery } from '@/lib/admin-query';
import { apiUrl, ApiError } from '@/lib/api';
import { adminApi, type SalesReportData } from '@/lib/admin-api';
import { PAYMENT_LABELS } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { formatDay, presetRange, PRESETS, type Preset } from '@/lib/reports';
import { RevenueChart } from './RevenueChart';
import { StatTile } from './StatTile';
import admin from './admin.module.css';
import styles from './charts.module.css';

/** Sales for a period (Kosovo time), compared with the period before it. */
export function SalesReport({ initial = '30d' }: { initial?: Preset }) {
  const [preset, setPreset] = useState<Preset>(initial);
  const range = presetRange(preset);
  const {
    data,
    error: failure,
    isFetching,
    isPlaceholderData,
  } = useAdminQuery<SalesReportData>(adminKeys.sales(preset), () =>
    adminApi.salesReport(presetRange(preset)),
  );
  const error = failure
    ? failure instanceof ApiError && failure.status === 403
      ? 'Only admins can see sales figures.'
      : 'Could not load the sales report.'
    : undefined;

  if (error) return <p className={admin.muted}>{error}</p>;

  const csv = apiUrl(`/v1/admin/reports/orders.csv?${new URLSearchParams(range)}`);
  const maxProduct = Math.max(1, ...(data?.topProducts.map((p) => p.revenueCents) ?? [1]));

  return (
    <section aria-label="Sales">
      <div className={styles.salesHead}>
        <h2 className={styles.sectionTitle}>Sales</h2>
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
        <a href={csv} className={admin.secondary} download>
          <Download size={16} aria-hidden />
          Download CSV
        </a>
      </div>

      {!data ? (
        <div className={styles.tiles} aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={`${styles.tile} ${styles.tileLoading}`} />
          ))}
        </div>
      ) : (
        <div
          className={`${admin.settled} ${isFetching && isPlaceholderData ? admin.refreshing : ''}`}
        >
          <div className={styles.tiles}>
            <StatTile
              label="Revenue"
              value={formatPrice(data.totals.revenueCents)}
              current={data.totals.revenueCents}
              previous={data.previous.revenueCents}
            />
            <StatTile
              label="Orders"
              value={String(data.totals.orders)}
              current={data.totals.orders}
              previous={data.previous.orders}
            />
            <StatTile label="Average order" value={formatPrice(data.totals.averageOrderCents)} />
            <StatTile label="Items sold" value={String(data.totals.units)} />
            <StatTile label="Discounts given" value={formatPrice(data.totals.discountCents)} />
            <StatTile label="Cancelled orders" value={String(data.totals.cancelledOrders)} />
          </div>

          <section className={admin.card}>
            <h2>Daily revenue</h2>
            <RevenueChart days={data.daily} />
          </section>

          <div className={admin.grid2}>
            <section className={admin.card}>
              <h2>Top products</h2>
              {data.topProducts.length === 0 ? (
                <p className={admin.muted}>No sales in this period.</p>
              ) : (
                <table className={styles.dataTable} aria-label="Top products">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th className={styles.hbarCell}>
                        <span className="visually-hidden">Share</span>
                      </th>
                      <th className={styles.num}>Revenue</th>
                      <th className={styles.num}>Sold</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProducts.map((p) => (
                      <tr key={p.productId}>
                        <td>{p.name}</td>
                        <td className={styles.hbarCell} aria-hidden>
                          <div
                            className={styles.hbar}
                            style={{ width: `${(p.revenueCents / maxProduct) * 100}%` }}
                          />
                        </td>
                        <td className={styles.num}>{formatPrice(p.revenueCents)}</td>
                        <td className={styles.num}>{p.units}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className={admin.card}>
              <h2>Payment and cities</h2>
              <table className={styles.dataTable} aria-label="Payment methods">
                <thead>
                  <tr>
                    <th>Payment</th>
                    <th className={styles.num}>Orders</th>
                    <th className={styles.num}>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byPayment.map((p) => (
                    <tr key={p.method}>
                      <td>{PAYMENT_LABELS[p.method]}</td>
                      <td className={styles.num}>{p.orders}</td>
                      <td className={styles.num}>{formatPrice(p.revenueCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className={styles.dataTable} aria-label="Top cities">
                <thead>
                  <tr>
                    <th>City</th>
                    <th className={styles.num}>Orders</th>
                    <th className={styles.num}>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byCity.map((c) => (
                    <tr key={c.city}>
                      <td>{c.city}</td>
                      <td className={styles.num}>{c.orders}</td>
                      <td className={styles.num}>{formatPrice(c.revenueCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </div>
      )}
    </section>
  );
}
