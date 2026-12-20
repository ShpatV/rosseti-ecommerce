'use client';

import { useId, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import { api, ApiError } from '@/lib/api';
import styles from './VariantPicker.module.css';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "Email me when it's back" for a sold-out size. One email, then the sign-up ends. */
export function NotifyMe({ variantId, size }: { variantId: string; size: string }) {
  const { t, locale } = useI18n();
  const id = useId();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [done, setDone] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFailure(undefined);
    const value = email.trim();
    if (!EMAIL.test(value)) {
      setError(t.account.invalidEmail);
      return;
    }
    setBusy(true);
    try {
      await api('/v1/stock-alerts', {
        method: 'POST',
        body: JSON.stringify({ variantId, email: value, locale }),
      });
      setDone(format(t.product.notifyDone, { email: value, size }));
    } catch (err) {
      setFailure(
        err instanceof ApiError && err.code === 'IN_STOCK'
          ? t.product.backInStock
          : err instanceof ApiError && err.status === 429
            ? t.account.tooMany
            : t.account.failed,
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className={styles.notifyDone}>
        {done}
      </p>
    );
  }

  return (
    <form className={styles.notify} onSubmit={submit} noValidate>
      <p className={styles.notifyIntro}>{format(t.product.notifyIntro, { size })}</p>
      <label htmlFor={id} className="visually-hidden">
        {t.product.yourEmail}
      </label>
      <input
        id={id}
        type="email"
        autoComplete="email"
        inputMode="email"
        maxLength={254}
        placeholder={t.product.yourEmail}
        value={email}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => {
          setEmail(e.target.value);
          setError(undefined);
        }}
      />
      {error && (
        <p id={`${id}-error`} className={styles.notifyError}>
          {error}
        </p>
      )}
      {failure && (
        <p role="alert" className={styles.notifyError}>
          {failure}
        </p>
      )}
      <button type="submit" className={styles.add} disabled={busy}>
        {t.product.notifyMe}
      </button>
    </form>
  );
}
