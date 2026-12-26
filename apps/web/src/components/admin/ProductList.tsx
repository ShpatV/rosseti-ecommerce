'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { adminApi, type AdminProduct, type ProductStatus } from '@/lib/admin-api';
import { adminKeys, useAdminQuery, useDebounced } from '@/lib/admin-query';
import { formatPrice } from '@/lib/money';
import { SearchField, Thumb } from './ListParts';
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

const STATUS: Record<ProductStatus, string> = {
  ACTIVE: 'Active',
  DRAFT: 'Draft',
  ARCHIVED: 'Archived',
};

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
      <div className={styles.listBar}>
        <SearchField label="Search name, slug or SKU" value={q} onChange={setQ} />
        <label>
          <span className={styles.visuallyHidden}>Status</span>
          <Select
            className={styles.input}
            value={status}
            onValueChange={setStatus}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'DRAFT', label: 'Draft' },
              { value: 'ARCHIVED', label: 'Archived' },
            ]}
          />
        </label>
        <label className={styles.checkbox}>
          <input type="checkbox" checked={onSale} onChange={(e) => setOnSale(e.target.checked)} />
          <span>With a sale price</span>
        </label>
        {data && <p className={styles.listCount}>{data.total} products</p>}
      </div>
      <Message>{error}</Message>
      {!data && !error && <TableSkeleton columns={5} />}
      {data && (
        <div
          className={`${styles.tableWrap} ${isFetching && isPlaceholderData ? styles.refreshing : ''}`}
        >
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Status</th>
                <th>Category</th>
                <th className={styles.num}>Price</th>
                <th className={styles.num}>Stock</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td data-label="Name">
                    <div className={styles.rowMain}>
                      <Thumb url={p.images[0]?.url} />
                      <Link href={`/admin/products/${p.id}`} className={styles.rowLink}>
                        {p.name}
                      </Link>
                    </div>
                  </td>
                  <td data-label="Status" className={styles.cornerCell}>
                    <span className={`${styles.badge} ${styles[`badge${p.status}`] ?? ''}`}>
                      {STATUS[p.status]}
                    </span>
                  </td>
                  <td data-label="Category">{p.category?.name ?? '—'}</td>
                  <td data-label="Price" className={styles.num}>
                    {p.salePriceCents === null ? (
                      formatPrice(p.priceCents)
                    ) : (
                      <>
                        {formatPrice(p.salePriceCents)}{' '}
                        <small className={styles.muted}>{saleNote(p)}</small>
                      </>
                    )}
                  </td>
                  <td data-label="Stock" className={styles.num}>
                    {p.totalStock > 0 ? (
                      p.totalStock
                    ) : (
                      <span className={`${styles.badge} ${styles.badgeOut}`}>Sold out</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && <p className={styles.muted}>No products found.</p>}
        </div>
      )}
    </>
  );
}
