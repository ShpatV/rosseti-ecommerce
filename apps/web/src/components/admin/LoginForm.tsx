'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi } from '@/lib/admin-api';
import { AdminForm } from './AdminForm';
import { Message } from './Message';
import feedback from './Feedback.module.css';
import styles from './admin.module.css';

/** Only same-site paths, so the login page can't be used as an open redirect. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/admin';
}

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      await adminApi.login(String(form.get('email')), String(form.get('password')));
      router.push(next);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 423
          ? 'This account is locked after too many attempts. Try again in 15 minutes.'
          : err instanceof ApiError && err.status === 401
            ? 'Invalid email or password.'
            : 'Could not sign in. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminForm onEdit={() => setError(undefined)} className={styles.loginForm} onSubmit={onSubmit}>
      <label className={styles.field}>
        <span>Email</span>
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label className={styles.field}>
        <span>Password</span>
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <div>
        <button type="submit" className={styles.primary} disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <Message className={feedback.footerMessage}>{error}</Message>
      </div>
    </AdminForm>
  );
}
