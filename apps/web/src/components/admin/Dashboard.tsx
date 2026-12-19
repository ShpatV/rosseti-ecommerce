'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { adminApi, type Operations } from '@/lib/admin-api';
import { SalesReport } from './SalesReport';
import admin from './admin.module.css';
import styles from './charts.module.css';

/** Today's work first (every staff member), then sales (admins). */
export function Dashboard() {
  const [ops, setOps] = useState<Operations>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    adminApi
      .operations()
      .then(setOps)
      .catch(() => setError('Could not load today’s numbers.'));
  }, []);

  const tile = (href: string | undefined, value: number, label: string) => {
    const body = (
      <>
        <span className={styles.tileValue}>{value}</span>
        <span className={styles.tileLabel}>{label}</span>
      </>
    );
    return href ? (
      <Link href={href} className={styles.tile}>
        {body}
      </Link>
    ) : (
      <div className={styles.tile}>{body}</div>
    );
  };

  return (
    <>
      {error && <p className={admin.error}>{error}</p>}
      {ops && (
        <div className={styles.tiles} aria-label="Today">
          {tile('/admin/orders', ops.toShip, 'to ship')}
          {tile(undefined, ops.ordersToday, 'orders today')}
          {tile('/admin/orders', ops.shipped, 'on the way')}
          {tile('/admin/inventory', ops.lowStock, 'low stock')}
          {tile('/admin/inventory', ops.outOfStock, 'sold out')}
        </div>
      )}
      <h2 style={{ fontSize: 'var(--text-md)', margin: 'var(--space-6) 0 var(--space-3)' }}>
        Sales
      </h2>
      <SalesReport initial="30d" />
    </>
  );
}
