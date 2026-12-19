'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { adminApi, type AdminProduct, type ProductStatus } from '@/lib/admin-api';
import { formatPrice } from '@/lib/money';
import styles from './admin.module.css';

export function ProductList() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<ProductStatus | ''>('');
  const [data, setData] = useState<{ items: AdminProduct[]; total: number }>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    // Debounced search so typing doesn't fire a request per keystroke.
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (status) params.set('status', status);
      adminApi
        .listProducts(params)
        .then((d) => {
          setData(d);
          setError(undefined);
        })
        .catch(() => setError('Could not load products.'));
    }, 250);
    return () => clearTimeout(t);
  }, [q, status]);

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
        <Link href="/admin/products/new" className={styles.primary}>
          New product
        </Link>
      </div>
      {error && <p className={styles.error}>{error}</p>}
      {data && (
        <div className={styles.tableWrap}>
          <p className={styles.muted}>{data.total} products</p>
          <table className={styles.table}>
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
                  <td>
                    <Link href={`/admin/products/${p.id}`}>{p.name}</Link>
                  </td>
                  <td>
                    <span className={`${styles.badge} ${styles[`badge${p.status}`] ?? ''}`}>
                      {p.status.toLowerCase()}
                    </span>
                  </td>
                  <td>{p.category?.name ?? '—'}</td>
                  <td>{formatPrice(p.priceCents)}</td>
                  <td>{p.totalStock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
