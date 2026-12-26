'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { focusField } from '@/components/ui/motion';
import { Collapse } from '@/components/ui/Presence';
import { ApiError, apiUrl } from '@/lib/api';
import { accountApi, safeNext } from '@/lib/account';
import styles from './account.module.css';

type Mode = 'signin' | 'register';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sign in or create an account, then go back where the shopper was heading. */
export function AuthForms({ google = false }: { google?: boolean }) {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next');
  const googleFailed = params.get('error') === 'google';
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
    const first = (['name', 'email', 'password'] as const).find((k) => e[k]);
    if (first) focusField(document.getElementById(`auth-${first}`));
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
          className="input"
          value={values[name]}
          onChange={(e) => set(name, e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.join(' ') || undefined}
          {...props}
        />
        <Collapse>
          {error && (
            <p id={`auth-${name}-error`} className={styles.error}>
              {error}
            </p>
          )}
        </Collapse>
        <Collapse>
          {hint && (
            <p id={`auth-${name}-hint`} className={styles.hint}>
              {hint}
            </p>
          )}
        </Collapse>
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
      <Collapse>
        {googleFailed && !failure && (
          <p role="alert" className={`message ${styles.alertGap}`} data-tone="danger">
            {t.account.googleFailed}
          </p>
        )}
      </Collapse>
      {google && (
        <>
          <a
            className={styles.google}
            href={apiUrl(
              `/v1/auth/google/start?${new URLSearchParams({
                next: safeNext(next, href('/account')),
                locale,
              })}`,
            )}
          >
            <GoogleMark />
            {t.account.continueWithGoogle}
          </a>
          <p className={styles.divider}>
            <span>{t.account.orEmail}</span>
          </p>
        </>
      )}
      <form onSubmit={submit} noValidate className={styles.form}>
        <Collapse>
          {mode === 'register' &&
            field('name', t.account.fullName, { autoComplete: 'name', maxLength: 120 })}
        </Collapse>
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
        <Collapse>
          {mode === 'signin' && (
            <Link href={href('/forgot-password')} className={styles.forgot}>
              {t.account.forgotLink}
            </Link>
          )}
        </Collapse>
        <Collapse>
          {failure && (
            <p role="alert" className="message" data-tone="danger">
              {failure}
            </p>
          )}
        </Collapse>
        <button type="submit" className="btn btn-dark" disabled={busy} aria-busy={busy}>
          {mode === 'signin' ? t.account.signIn : t.account.createAccount}
        </button>
        <p className={styles.hint}>{t.account.guestNote}</p>
      </form>
    </div>
  );
}

/** Google's multicolour "G", as Google's sign-in branding asks. */
function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width="18" height="18">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
