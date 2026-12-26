'use client';

import Link from 'next/link';
import { useState } from 'react';
import { adminApi, type AdminProduct, type ProductStatus } from '@/lib/admin-api';
import { adminKeys, useAdminQuery, useDebounced } from '@/lib/admin-query';
import { formatPrice } from '@/lib/money';
import { TableSkeleton } from './TableSkeleton';
import { Message } from './Message';
import styles from './admin.module.css';

/** What stands beside a sale price: the regular price, or why it is not live now. */
function saleNote(p: AdminProduct) {
  const was = `was ${formatPrice(p.priceCents)}`;
  if (p.saleEndsAt && new Date(p.saleEndsAt) <= new Date()) return `${was}, sale ended`;
  if (p.saleStartsAt && new Date(p.saleStartsAt) > new Date()) return `${was}, sale not started`;
  return was;
}

export function ProductList() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<ProductStatus | ''>('');
  const [onSale, setOnSale] = useState(false);
  const search = useDebounced(q.trim());
  const params = new URLSearchParams();
  if (search) params.set('q', search);
  if (status) params.set('status', status);
  if (onSale) params.set('sale', 'true');
  const { data, isError, isFetching, isPlaceholderData } = useAdminQuery(
    adminKeys.products(params.toString()),
    () => adminApi.listProducts(params),
  );
  const error = isError ? 'Could not load products.' : undefined;

  return (
    <>
      <div className={styles.toolbar}>
        <label className={styles.field}>
          <span>Search name, slug or SKU</span>
          <input className={styles.input} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as ProductStatus | '')}>
            <option value="">All</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
        <label className={styles.checkbox}>
          <input type="checkbox" checked={onSale} onChange={(e) => setOnSale(e.target.checked)} />
          <span>With a sale price</span>
        </label>
        <Link href="/admin/products/new" className={styles.primary}>
          New product
        </Link>
      </div>
      <Message>{error}</Message>
      {!data && !error && <TableSkeleton columns={5} />}
      {data && (
        <div
          className={`${styles.tableWrap} ${isFetching && isPlaceholderData ? styles.refreshing : ''}`}
        >
          <p className={styles.tableCount}>{data.total} products</p>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td data-label="Name">
                    <Link href={`/admin/products/${p.id}`}>{p.name}</Link>
                  </td>
                  <td data-label="Status">
                    <span className={`${styles.badge} ${styles[`badge${p.status}`] ?? ''}`}>
                      {p.status.toLowerCase()}
                    </span>
                  </td>
                  <td data-label="Category">{p.category?.name ?? '—'}</td>
                  <td data-label="Price">
                    {p.salePriceCents === null ? (
                      formatPrice(p.priceCents)
                    ) : (
                      <>
                        {formatPrice(p.salePriceCents)}{' '}
                        <small className={styles.muted}>{saleNote(p)}</small>
                      </>
                    )}
                  </td>
                  <td data-label="Stock">{p.totalStock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
