'use client';

import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { DISCOUNT_TYPES } from '@/lib/admin-forms';
import { adminKeys, adminQueryClient, useAdminQuery } from '@/lib/admin-query';
import { ApiError, isStaleEdit } from '@/lib/api';
import { adminApi, type AdminPromotion } from '@/lib/admin-api';
import { parsePriceInput } from '@/lib/admin-forms';
import { formatDateTime } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { Plus } from 'lucide-react';
import { AdminHeader } from './AdminHeader';
import { CategorySale } from './CategorySale';
import { Dialog } from './Dialog';
import { FormFooter, Message } from './Message';
import { TableSkeleton } from './TableSkeleton';
import { AdminForm } from './AdminForm';
import { notify } from './Toaster';
import styles from './admin.module.css';

const empty = {
  code: '',
  description: '',
  type: 'PERCENT' as 'PERCENT' | 'FIXED',
  value: '',
  minSpend: '',
  maxUses: '',
  startsAt: '',
  endsAt: '',
};

const discountLabel = (p: Pick<AdminPromotion, 'type' | 'value'>) =>
  p.type === 'PERCENT' ? `${p.value}%` : formatPrice(p.value);

/** A datetime-local value ("2027-01-31T23:59") in the shop's browser time, as ISO. */
const toIso = (local: string) => (local ? new Date(local).toISOString() : undefined);

function statusOf(p: AdminPromotion, now = Date.now()) {
  if (!p.active) return 'Paused';
  if (p.endsAt && Date.parse(p.endsAt) <= now) return 'Expired';
  if (p.startsAt && Date.parse(p.startsAt) > now) return 'Scheduled';
  if (p.maxRedemptions !== null && p.redemptionCount >= p.maxRedemptions) return 'Used up';
  return 'Live';
}

const TONE: Record<string, string | undefined> = {
  Live: styles.badgeACTIVE,
  Scheduled: styles.badgeSHIPPED,
  Paused: styles.badgeLow,
};

/** Discount codes: create, pause and see how often each was used. */
export function PromotionManager() {
  const { data: items, isError } = useAdminQuery(adminKeys.promotions, adminApi.listPromotions);
  const setItems = (
    next:
      | AdminPromotion[]
      | undefined
      | ((l: AdminPromotion[] | undefined) => AdminPromotion[] | undefined),
  ) => adminQueryClient().setQueryData<AdminPromotion[]>(adminKeys.promotions, next);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof empty, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    const value =
      form.type === 'PERCENT' ? Number(form.value) : (parsePriceInput(form.value) ?? NaN);
    const min = form.minSpend ? parsePriceInput(form.minSpend) : 0;
    if (!Number.isInteger(value) || value <= 0 || (form.type === 'PERCENT' && value > 100)) {
      setError(
        form.type === 'PERCENT' ? 'Enter a percentage from 1 to 100.' : 'Enter an amount in €.',
      );
      return;
    }
    if (min === null) {
      setError('Enter the minimum spend in €, e.g. 50.');
      return;
    }
    const body = {
      code: form.code.trim().toUpperCase(),
      type: form.type,
      value,
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
      ...(min ? { minSubtotalCents: min } : {}),
      ...(form.maxUses ? { maxRedemptions: Number(form.maxUses) } : {}),
      ...(form.startsAt ? { startsAt: toIso(form.startsAt) } : {}),
      ...(form.endsAt ? { endsAt: toIso(form.endsAt) } : {}),
    };
    setSaving(true);
    try {
      const created = await adminApi.createPromotion(body);
      setItems((list) => [created, ...(list ?? [])]);
      setForm(empty);
      setAdding(false);
      notify(`${created.code} is ready to use.`);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? 'That code already exists.'
          : err instanceof ApiError && err.status === 403
            ? 'Only admins can create discount codes.'
            : err instanceof ApiError
              ? err.message
              : 'Could not save.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggle(p: AdminPromotion) {
    try {
      const updated = await adminApi.updatePromotion(p.id, p.version, { active: !p.active });
      setItems((list) => list?.map((x) => (x.id === p.id ? updated : x)));
    } catch (err) {
      if (isStaleEdit(err)) {
        notify(
          'Someone else changed this code a moment ago. The list now shows their change.',
          'error',
        );
        setItems(await adminApi.listPromotions().catch(() => items));
        return;
      }
      notify(
        err instanceof ApiError && err.status === 403
          ? 'Only admins can change discount codes.'
          : 'Could not update the code.',
        'error',
      );
    }
  }

  return (
    <>
      <AdminHeader
        title="Sales and discount codes"
        actions={
          <>
            <CategorySale />
            <button
              type="button"
              className={styles.primary}
              onClick={() => {
                setError(undefined);
                setAdding(true);
              }}
            >
              <Plus size={16} aria-hidden />
              New code
            </button>
          </>
        }
      />
      <Message>{isError && !items && 'Could not load discount codes.'}</Message>
      <Dialog open={adding} onClose={() => setAdding(false)} title="New discount code" wide>
        <AdminForm
          onEdit={() => setError(undefined)}
          onSubmit={create}
          aria-label="New discount code"
        >
          <div className={styles.grid2}>
            <label className={styles.field}>
              <span>Code</span>
              <input
                value={form.code}
                required
                maxLength={40}
                pattern="[A-Za-z0-9_\-]{2,40}"
                data-format="Use 2 to 40 letters, numbers, - or _."
                placeholder="WINTER20"
                onChange={(e) => set('code', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Description (staff only)</span>
              <input
                value={form.description}
                maxLength={200}
                onChange={(e) => set('description', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Type</span>
              <Select
                value={form.type}
                onValueChange={(v) => set('type', v)}
                options={DISCOUNT_TYPES}
              />
            </label>
            <label className={styles.field}>
              <span>{form.type === 'PERCENT' ? 'Percent off (%)' : 'Amount off (€)'}</span>
              <input
                value={form.value}
                required
                inputMode="decimal"
                onChange={(e) => set('value', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Minimum spend (€, optional)</span>
              <input
                value={form.minSpend}
                inputMode="decimal"
                onChange={(e) => set('minSpend', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Max uses (optional)</span>
              <input
                value={form.maxUses}
                inputMode="numeric"
                pattern="[0-9]*"
                data-format="Enter a whole number."
                onChange={(e) => set('maxUses', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Starts (optional)</span>
              <input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => set('startsAt', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Ends (optional)</span>
              <input
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => set('endsAt', e.target.value)}
              />
            </label>
          </div>
          <FormFooter error={error}>
            <button type="button" className={styles.secondary} onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button type="submit" className={styles.primary} disabled={saving}>
              Create code
            </button>
          </FormFooter>
        </AdminForm>
      </Dialog>
      {!items && !isError && <TableSkeleton columns={6} />}

      {items && (
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Min. spend</th>
                <th>Uses</th>
                <th>Valid</th>
                <th>Status</th>
                <th>
                  <span className={styles.visuallyHidden}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id} aria-label={p.code}>
                  <td data-label="Code">
                    <div className={styles.rowText}>
                      <strong>{p.code}</strong>
                      {p.description && <span className={styles.sub}>{p.description}</span>}
                    </div>
                  </td>
                  <td data-label="Discount">{discountLabel(p)}</td>
                  <td data-label="Min. spend">
                    {p.minSubtotalCents ? formatPrice(p.minSubtotalCents) : '—'}
                  </td>
                  <td data-label="Uses">
                    {p.maxRedemptions !== null
                      ? `${p.redemptionCount} / ${p.maxRedemptions}`
                      : p.redemptionCount}
                  </td>
                  <td data-label="Valid">
                    {p.startsAt ? formatDateTime(p.startsAt) : 'Now'} –{' '}
                    {p.endsAt ? formatDateTime(p.endsAt) : 'no end'}
                  </td>
                  <td data-label="Status">
                    <span className={`${styles.badge} ${TONE[statusOf(p)] ?? ''}`}>
                      {statusOf(p)}
                    </span>
                  </td>
                  <td className={styles.menuCell}>
                    <button
                      type="button"
                      className={`${styles.secondary} ${styles.small}`}
                      onClick={() => toggle(p)}
                    >
                      {p.active ? 'Pause' : 'Resume'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && <p className={styles.muted}>No discount codes yet.</p>}
        </div>
      )}
    </>
  );
}
