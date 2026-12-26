'use client';

import { useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import { adminKeys, useAdminQuery, useDebounced } from '@/lib/admin-query';
import styles from './admin.module.css';

export interface LookItem {
  id: string;
  name: string;
  status?: string;
}
const MAX = 8;

/** "Complete the look": products to show together with this one. */
export function LookPicker({
  productId,
  items,
  onChange,
}: {
  productId?: string;
  items: LookItem[];
  onChange: (items: LookItem[]) => void;
}) {
  const [q, setQ] = useState('');
  const search = useDebounced(q.trim());
  const params = new URLSearchParams({ status: 'ACTIVE', pageSize: '8' });
  if (search) params.set('q', search);
  const { data } = useAdminQuery(adminKeys.products(params.toString()), () =>
    adminApi.listProducts(params),
  );
  const taken = new Set([productId, ...items.map((i) => i.id)]);
  const found = search ? (data?.items.filter((p) => !taken.has(p.id)) ?? []) : [];
  return (
    <fieldset className={styles.translation}>
      <legend>Complete the look</legend>
      <small className={styles.muted}>
        Up to {MAX} products that go with this one, such as a shirt and shoes for a suit. Shown on
        its page in this order.
      </small>
      {items.length > 0 && (
        <ul className={styles.lookList}>
          {items.map((i) => (
            <li key={i.id}>
              <span>
                {i.name}
                {i.status && i.status !== 'ACTIVE' && (
                  <small className={styles.muted}> (hidden in the shop)</small>
                )}
              </span>
              <button
                type="button"
                className={styles.secondary}
                aria-label={`Remove ${i.name}`}
                onClick={() => onChange(items.filter((x) => x.id !== i.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.length < MAX && (
        <label className={styles.field}>
          <span>Find a product to add</span>
          <input
            type="search"
            value={q}
            placeholder="Name or SKU"
            onChange={(e) => setQ(e.target.value)}
            // Enter would submit the whole product form.
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
        </label>
      )}
      {found.length > 0 && (
        <div className={styles.actions}>
          {found.map((p) => (
            <button
              key={p.id}
              type="button"
              className={styles.secondary}
              onClick={() => {
                onChange([...items, { id: p.id, name: p.name, status: p.status }]);
                setQ('');
              }}
            >
              + {p.name}
            </button>
          ))}
        </div>
      )}
      {search && data && found.length === 0 && (
        <small className={styles.muted}>No other live product matches.</small>
      )}
    </fieldset>
  );
}
