'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi } from '@/lib/admin-api';
import styles from './admin.module.css';

const MIN_PASSWORD = 12;

/** Your own password. This browser stays signed in; other devices are signed out. */
export function ChangePasswordForm() {
  const [v, setV] = useState({ current: '', next: '', repeat: '' });
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setStatus(undefined);
    if (!v.current) return setFieldError('Enter your current password.');
    if (v.next.length < MIN_PASSWORD)
      return setFieldError(`Use at least ${MIN_PASSWORD} characters.`);
    if (v.next !== v.repeat) return setFieldError('The new passwords do not match.');
    setFieldError(undefined);
    setBusy(true);
    try {
      await adminApi.changeOwnPassword(v.current, v.next);
      setV({ current: '', next: '', repeat: '' });
      setStatus('Password changed. Other devices were signed out.');
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'WRONG_PASSWORD'
          ? 'Your current password is not right.'
          : err instanceof ApiError
            ? err.message
            : 'Could not change the password.',
      );
    } finally {
      setBusy(false);
    }
  }

  const field = (id: keyof typeof v, label: string, autoComplete: string) => (
    <div className={styles.field}>
      <label htmlFor={`pw-${id}`}>{label}</label>
      <input
        id={`pw-${id}`}
        type="password"
        autoComplete={autoComplete}
        maxLength={200}
        value={v[id]}
        onChange={(e) => {
          setV({ ...v, [id]: e.target.value });
          setFieldError(undefined);
        }}
      />
    </div>
  );

  return (
    <form className={styles.card} onSubmit={submit} aria-label="Your password" noValidate>
      <h2>Your password</h2>
      {field('current', 'Current password', 'current-password')}
      {field('next', 'New password', 'new-password')}
      {field('repeat', 'Repeat new password', 'new-password')}
      <p className={styles.muted}>
        At least {MIN_PASSWORD} characters. A short sentence works well.
      </p>
      {fieldError && <p className={styles.error}>{fieldError}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={busy}>
          Change password
        </button>
        {status && (
          <p role="status" className={styles.success}>
            {status}
          </p>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
