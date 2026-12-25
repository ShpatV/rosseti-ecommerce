'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi, type InventoryRow } from '@/lib/admin-api';
import {
  adminKeys,
  adminQueryClient,
  invalidateAdmin,
  useAdminQuery,
  useDebounced,
} from '@/lib/admin-query';
import { TableSkeleton } from './TableSkeleton';
import { Message } from './Message';
import styles from './admin.module.css';

type Filter = 'all' | 'low' | 'out' | 'wanted';
type Data = { items: InventoryRow[]; total: number; counts: Record<Filter, number> };

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'low', label: 'Low stock' },
  { id: 'out', label: 'Sold out' },
  { id: 'wanted', label: 'Customers waiting' },
];

const REASONS = ['Restock', 'Recount', 'Damaged', 'Return'];

/** Every size and colour with its exact stock, lowest first. Staff only. */
export function InventoryTable() {
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const search = useDebounced(q.trim());
  const params = new URLSearchParams({ filter });
  if (search) params.set('q', search);
  const key = adminKeys.inventory(params.toString());
  const { data, isError, isFetching, isPlaceholderData } = useAdminQuery<Data>(key, () =>
    adminApi.listInventory(params),
  );
  const error = isError ? 'Could not load stock.' : undefined;

  // A stock change shows at once; the other lists (counts, products) refresh.
  const updateRow = (id: string, stockQty: number) => {
    adminQueryClient().setQueryData<Data>(key, (d) =>
      d ? { ...d, items: d.items.map((r) => (r.id === id ? { ...r, stockQty } : r)) } : d,
    );
    void invalidateAdmin('products', 'operations', 'alerts');
  };

  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label="Stock filter">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={styles.tab}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
            {data ? ` (${data.counts[f.id]})` : ''}
          </button>
        ))}
      </div>
      <div className={styles.toolbar}>
        <label className={styles.field}>
          <span>Search product or SKU</span>
          <input
            type="search"
            className={styles.input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>
      <Message>{error}</Message>
      {!data && !error && <TableSkeleton columns={5} />}
      {data && (
        <div
          className={`${styles.tableWrap} ${isFetching && isPlaceholderData ? styles.refreshing : ''}`}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Size / colour</th>
                <th>In stock</th>
                <th>Change stock</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <StockRow key={r.id} row={r} onChange={updateRow} />
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && <p className={styles.muted}>Nothing here.</p>}
        </div>
      )}
    </>
  );
}

function StockRow({
  row,
  onChange,
}: {
  row: InventoryRow;
  onChange: (id: string, stockQty: number) => void;
}) {
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState(REASONS[0]!);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const n = Number(delta);
  const valid = delta.trim() !== '' && Number.isInteger(n) && n !== 0;

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(undefined);
    try {
      const v = await adminApi.adjustStock(row.id, n, reason);
      onChange(row.id, v.stockQty);
      setDelta('');
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'OUT_OF_STOCK'
          ? 'Not enough stock to remove that many.'
          : 'Could not save.',
      );
    } finally {
      setBusy(false);
    }
  }

  const level = row.stockQty === 0 ? styles.badgeOut : row.stockQty <= 3 ? styles.badgeLow : '';
  return (
    <tr aria-label={`${row.productName} ${row.sku}`}>
      <td>
        <Link href={`/admin/products/${row.productId}`}>{row.productName}</Link>
      </td>
      <td>{row.sku}</td>
      <td>
        {row.size} · {row.color}
      </td>
      <td>
        <span className={`${styles.badge} ${level}`}>{row.stockQty}</span>
        {row.waiting > 0 && (
          <span
            className={styles.waiting}
            title="Customers who asked to be emailed when this size is back"
          >
            {row.waiting} waiting
          </span>
        )}
      </td>
      <td>
        <form className={styles.inlineForm} onSubmit={apply}>
          <input
            inputMode="numeric"
            aria-label={`Change for ${row.sku} (e.g. 5 or -2)`}
            placeholder="+5 / -2"
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
          />
          <select
            aria-label={`Reason for ${row.sku}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <button type="submit" className={styles.secondary} disabled={busy || !valid}>
            Apply
          </button>
          {error && (
            <span role="alert" className={styles.error}>
              {error}
            </span>
          )}
        </form>
      </td>
    </tr>
  );
}
