'use client';

import { useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi } from '@/lib/admin-api';
import { adminKeys, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { AdminForm } from './AdminForm';
import { ConfirmButton } from './ConfirmButton';
import { FormFooter } from './Message';
import styles from './admin.module.css';

const products = (n: number) => (n === 1 ? '1 product' : `${n} products`);
const failure = (err: unknown) =>
  err instanceof ApiError
    ? err.status === 403
      ? 'Only admins can start or end a sale.'
      : err.message
    : 'Something went wrong.';

/** Puts a category, or the whole shop, on sale at once. */
export function CategorySale() {
  const { data: categories = [] } = useAdminQuery(adminKeys.categories, adminApi.listCategories);
  const onSale = new URLSearchParams({ sale: 'true', pageSize: '1' });
  const { data: current } = useAdminQuery(adminKeys.products(onSale.toString()), () =>
    adminApi.listProducts(onSale),
  );
  const [categoryId, setCategoryId] = useState('');
  const [percent, setPercent] = useState('20');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();
  const [busy, setBusy] = useState(false);
  const where = categories.find((c) => c.id === categoryId)?.name ?? 'the whole shop';

  async function run(action: () => Promise<string>) {
    setError(undefined);
    setDone(undefined);
    setBusy(true);
    try {
      setDone(await action());
      void invalidateAdmin('products');
    } catch (err) {
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  }

  function start(e: FormEvent) {
    e.preventDefault();
    const value = Number(percent);
    if (!Number.isInteger(value) || value < 1 || value > 90) {
      setDone(undefined);
      setError('Enter a percentage from 1 to 90.');
      return;
    }
    void run(async () => {
      const { count } = await adminApi.startSale({
        percent: value,
        ...(categoryId ? { categoryId } : {}),
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      });
      return `−${value}% set on ${products(count)} in ${where}.`;
    });
  }

  return (
    <AdminForm
      onEdit={() => {
        setError(undefined);
        setDone(undefined);
      }}
      className={styles.card}
      onSubmit={start}
      aria-label="Sale on many products"
    >
      <h2>Sale on many products</h2>
      <p className={styles.muted}>
        Lowers prices in the shop, with the old price crossed out; no code needed. It replaces sales
        already set on these products.
        {current ? ` Products with a sale now: ${current.total}.` : ''}
      </p>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Products</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">The whole shop</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.parentId ? '— ' : ''}
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Percent off (%)</span>
          <input
            required
            inputMode="numeric"
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Starts (optional)</span>
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Ends (optional)</span>
          <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </label>
      </div>
      <FormFooter error={error} success={done}>
        <button type="submit" className={styles.primary} disabled={busy}>
          Start sale
        </button>
        <ConfirmButton
          confirm="Yes, back to regular prices"
          onConfirm={() =>
            run(async () => {
              const { count } = await adminApi.endSale(categoryId || undefined);
              return `Sale ended on ${products(count)} in ${where}.`;
            })
          }
        >
          End sale
        </ConfirmButton>
      </FormFooter>
    </AdminForm>
  );
}
