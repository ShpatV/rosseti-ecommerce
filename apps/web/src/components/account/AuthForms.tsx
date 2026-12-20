'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { ApiError } from '@/lib/api';
import { accountApi, safeNext } from '@/lib/account';
import styles from './account.module.css';

type Mode = 'signin' | 'register';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sign in or create an account, then go back where the shopper was heading. */
export function AuthForms() {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const next = useSearchParams().get('next');
  const [mode, setMode] = useState<Mode>('signin');
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values, string>>>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof values, v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function validate() {
    const e: typeof errors = {};
    if (mode === 'register' && !values.name.trim()) e.name = t.account.required;
    if (!EMAIL.test(values.email.trim())) e.email = t.account.invalidEmail;
    if (!values.password) e.password = t.account.required;
    else if (mode === 'register' && values.password.length < 10) e.password = t.account.tooShort;
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFailure(undefined);
    if (!validate()) return;
    setBusy(true);
    try {
      if (mode === 'signin') {
        await accountApi.login(values.email.trim(), values.password);
      } else {
        await accountApi.register({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          locale,
        });
      }
      router.push(safeNext(next, href('/account')));
    } catch (err) {
      setBusy(false);
      const status = err instanceof ApiError ? err.status : 0;
      setFailure(
        status === 401
          ? t.account.invalid
          : status === 423 || status === 429
            ? t.account.locked
            : status === 409
              ? t.account.exists
              : t.account.failed,
      );
    }
  }

  const field = (
    name: keyof typeof values,
    label: string,
    props: React.ComponentProps<'input'>,
    hint?: string,
  ) => {
    const error = errors[name];
    if (error) hint = undefined; // the error already says it
    const ids = [error && `auth-${name}-error`, hint && `auth-${name}-hint`].filter(Boolean);
    return (
      <div className={styles.field}>
        <label htmlFor={`auth-${name}`}>{label}</label>
        <input
          id={`auth-${name}`}
          value={values[name]}
          onChange={(e) => set(name, e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.join(' ') || undefined}
          {...props}
        />
        {error && (
          <p id={`auth-${name}-error`} className={styles.error}>
            {error}
          </p>
        )}
        {hint && (
          <p id={`auth-${name}-hint`} className={styles.hint}>
            {hint}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className={styles.auth}>
      <div role="tablist" className={styles.tabs}>
        {(['signin', 'register'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={styles.tab}
            onClick={() => {
              setMode(m);
              setErrors({});
              setFailure(undefined);
            }}
          >
            {m === 'signin' ? t.account.signIn : t.account.createAccount}
          </button>
        ))}
      </div>
      <form onSubmit={submit} noValidate className={styles.form}>
        {mode === 'register' &&
          field('name', t.account.fullName, { autoComplete: 'name', maxLength: 120 })}
        {field('email', t.account.email, {
          type: 'email',
          autoComplete: 'email',
          maxLength: 254,
        })}
        {field(
          'password',
          t.account.password,
          {
            type: 'password',
            autoComplete: mode === 'signin' ? 'current-password' : 'new-password',
            maxLength: 200,
          },
          mode === 'register' ? t.account.passwordHint : undefined,
        )}
        {mode === 'signin' && (
          <Link href={href('/forgot-password')} className={styles.forgot}>
            {t.account.forgotLink}
          </Link>
        )}
        {failure && (
          <p role="alert" className={styles.alert}>
            {failure}
          </p>
        )}
        <button type="submit" className="btn btn-dark" disabled={busy}>
          {mode === 'signin' ? t.account.signIn : t.account.createAccount}
        </button>
        <p className={styles.hint}>{t.account.guestNote}</p>
      </form>
    </div>
  );
}
