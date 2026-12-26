'use client';

import { useState, type FormEvent } from 'react';
import { Tag } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { ApiError } from '@/lib/api';
import { adminApi } from '@/lib/admin-api';
import { adminKeys, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { AdminForm } from './AdminForm';
import { ConfirmButton } from './ConfirmButton';
import { Dialog } from './Dialog';
import { FormFooter } from './Message';
import { notify } from './Toaster';
import styles from './admin.module.css';

const products = (n: number) => (n === 1 ? '1 product' : `${n} products`);
const failure = (err: unknown) =>
  err instanceof ApiError
    ? err.status === 403
      ? 'Only admins can start or end a sale.'
      : err.message
    : 'Something went wrong.';

/** Button and dialog that put a category, or the whole shop, on sale at once. */
export function CategorySale() {
  const [open, setOpen] = useState(false);
  const { data: categories = [] } = useAdminQuery(adminKeys.categories, adminApi.listCategories, {
    enabled: open,
  });
  const onSale = new URLSearchParams({ sale: 'true', pageSize: '1' });
  const { data: current } = useAdminQuery(
    adminKeys.products(onSale.toString()),
    () => adminApi.listProducts(onSale),
    { enabled: open },
  );
  const [categoryId, setCategoryId] = useState('');
  const [percent, setPercent] = useState('20');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const where = categories.find((c) => c.id === categoryId)?.name ?? 'the whole shop';

  async function run(action: () => Promise<string>) {
    setError(undefined);
    setBusy(true);
    try {
      notify(await action());
      setOpen(false);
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
    <>
      <button type="button" className={styles.secondary} onClick={() => setOpen(true)}>
        <Tag size={16} aria-hidden />
        Sale on many products
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Sale on many products"
        description={
          <>
            Lowers prices in the shop, with the old price crossed out; no code needed. It replaces
            sales already set on these products.
            {current ? ` Products with a sale now: ${current.total}.` : ''}
          </>
        }
        wide
      >
        <AdminForm
          onEdit={() => setError(undefined)}
          onSubmit={start}
          aria-label="Sale on many products"
        >
          <div className={styles.grid2}>
            <label className={styles.field}>
              <span>Products</span>
              <Select
                value={categoryId}
                onValueChange={setCategoryId}
                options={[
                  { value: '', label: 'The whole shop' },
                  ...categories.map((c) => ({
                    value: c.id,
                    label: `${c.parentId ? '— ' : ''}${c.name}`,
                  })),
                ]}
              />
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
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </label>
          </div>
          <FormFooter error={error}>
            <ConfirmButton
              title={`End the sale in ${where}?`}
              text="These products go back to their regular prices right away."
              keep="Keep the sale"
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
            <button type="submit" className={styles.primary} disabled={busy}>
              Start sale
            </button>
          </FormFooter>
        </AdminForm>
      </Dialog>
    </>
  );
}
