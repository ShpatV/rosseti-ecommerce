'use client';

import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi, type ShopProfile } from '@/lib/admin-api';
import { FormFooter } from './Message';
import { AdminForm } from './AdminForm';
import styles from './admin.module.css';
import { DetailSkeleton } from './TableSkeleton';

type Key = keyof ShopProfile;
const FIELDS: { key: Key; label: string; type?: string; hint?: string; wide?: boolean }[] = [
  { key: 'name', label: 'Shop name' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'address', label: 'Address' },
  { key: 'city', label: 'City' },
  {
    key: 'hours',
    label: 'Opening hours',
    hint: 'e.g. 10:00 – 22:00. Shown on the homepage in both languages; empty hides them.',
  },
  { key: 'vatNumber', label: 'VAT number (NUI)', hint: 'Printed on invoices' },
  { key: 'businessNumber', label: 'Business number (NRB)' },
  { key: 'website', label: 'Website', type: 'url' },
  { key: 'instagram', label: 'Instagram', type: 'url' },
  { key: 'facebook', label: 'Facebook', type: 'url' },
  {
    key: 'whatsapp',
    label: 'WhatsApp number',
    type: 'tel',
    hint: 'With country code, e.g. +383 44 123 456. Adds “Ask on WhatsApp” to product pages.',
  },
];

/** Shop details used in emails, invoices and the storefront footer. */
export function ShopProfileForm() {
  const [values, setValues] = useState<Record<Key, string>>();
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi
      .getShopProfile()
      .then((p) =>
        setValues(
          Object.fromEntries(
            FIELDS.map((f) => [f.key, (p?.[f.key] as string | null | undefined) ?? '']),
          ) as Record<Key, string>,
        ),
      )
      .then(() => setValues((v) => (v && !v.name ? { ...v, name: 'Rosseti' } : v)))
      .catch(() => setError('Could not load shop details.'));
  }, []);

  if (!values) {
    return error ? (
      <p role="alert" className={styles.error}>
        {error}
      </p>
    ) : (
      <DetailSkeleton cards={1} />
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setStatus(undefined);
    const body = Object.fromEntries(
      FIELDS.map((f) => [f.key, values![f.key].trim()]).filter(([, v]) => v),
    ) as unknown as ShopProfile;
    setSaving(true);
    try {
      await adminApi.saveShopProfile(body);
      setStatus('Saved. Emails, invoices and the shop footer use these details.');
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403
          ? 'Only admins can change shop details.'
          : err instanceof ApiError
            ? err.message
            : 'Could not save.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminForm
      onEdit={() => {
        setError(undefined);
        setStatus(undefined);
      }}
      className={`${styles.card} ${styles.appear}`}
      onSubmit={save}
      aria-label="Shop details"
    >
      <h2>Shop details</h2>
      <div className={styles.grid2}>
        {FIELDS.map((f) => (
          <label key={f.key} className={styles.field}>
            <span>{f.label}</span>
            <input
              type={f.type ?? 'text'}
              value={values[f.key]}
              required={f.key === 'name'}
              placeholder={f.type === 'url' ? 'https://' : undefined}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            />
            {f.hint && <small className={styles.muted}>{f.hint}</small>}
          </label>
        ))}
      </div>
      <FormFooter error={error} success={status}>
        <button type="submit" className={styles.primary} disabled={saving}>
          Save shop details
        </button>
      </FormFooter>
    </AdminForm>
  );
}
