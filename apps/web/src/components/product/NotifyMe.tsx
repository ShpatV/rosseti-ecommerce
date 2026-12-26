'use client';

import { useId, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { focusField } from '@/components/ui/motion';
import { Collapse } from '@/components/ui/Presence';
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
      focusField(document.getElementById(id));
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

  return (
    <>
      <Collapse>
        {done && (
          <p role="status" className="message" data-tone="success">
            {done}
          </p>
        )}
      </Collapse>
      <Collapse>
        {!done && (
          <form className={styles.notify} onSubmit={submit} noValidate>
            <p className={styles.notifyIntro}>{format(t.product.notifyIntro, { size })}</p>
            <label htmlFor={id} className="visually-hidden">
              {t.product.yourEmail}
            </label>
            <input
              id={id}
              className="input"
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
            <Collapse>
              {error && (
                <p id={`${id}-error`} className={styles.notifyError}>
                  {error}
                </p>
              )}
            </Collapse>
            <Collapse>
              {failure && (
                <p role="alert" className={styles.notifyError}>
                  {failure}
                </p>
              )}
            </Collapse>
            <button type="submit" className="btn btn-dark btn-lg" disabled={busy} aria-busy={busy}>
              {t.product.notifyMe}
            </button>
          </form>
        )}
      </Collapse>
    </>
  );
}
