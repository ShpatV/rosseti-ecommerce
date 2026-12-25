'use client';

import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi, type AlertSettings } from '@/lib/admin-api';
import { FormFooter } from './Message';
import { AdminForm } from './AdminForm';
import styles from './admin.module.css';
import { DetailSkeleton } from './TableSkeleton';

/** Who gets shop alert emails, and which ones. The admin bell is always on. */
export function AlertSettingsForm() {
  const [values, setValues] = useState<AlertSettings>();
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi
      .getAlertSettings()
      .then(setValues)
      .catch(() => setError('Could not load alert settings.'));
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
    setSaving(true);
    try {
      const saved = await adminApi.saveAlertSettings({
        ...values!,
        notifyEmail: values!.notifyEmail?.trim() || null,
      });
      setValues(saved);
      setStatus('Saved.');
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403
          ? 'Only admins can change alerts.'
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
      aria-label="Alerts"
    >
      <h2>Alerts</h2>
      <p className={styles.muted}>
        The bell at the top of the admin always shows new orders, sizes running out and customers
        due a reward. Choose which of these also come by email.
      </p>
      <div className={styles.field}>
        <label htmlFor="alert-email">Send shop alerts to</label>
        <input
          id="alert-email"
          type="email"
          value={values.notifyEmail ?? ''}
          placeholder="orders@rosseti-ks.com"
          aria-describedby="alert-email-hint"
          onChange={(e) => setValues({ ...values, notifyEmail: e.target.value })}
        />
        <small id="alert-email-hint" className={styles.muted}>
          Leave empty to use the address set on the server.
        </small>
      </div>
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={values.newOrderEmail}
          onChange={(e) => setValues({ ...values, newOrderEmail: e.target.checked })}
        />
        Email me every new order
      </label>
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={values.stockDigest}
          onChange={(e) => setValues({ ...values, stockDigest: e.target.checked })}
        />
        Morning stock email at 08:00, only when sizes are sold out or running low
      </label>
      <FormFooter error={error} success={status}>
        <button type="submit" className={styles.primary} disabled={saving}>
          Save alerts
        </button>
      </FormFooter>
    </AdminForm>
  );
}
