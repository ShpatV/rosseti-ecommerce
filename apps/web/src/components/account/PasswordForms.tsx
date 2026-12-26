'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { focusField } from '@/components/ui/motion';
import { Collapse } from '@/components/ui/Presence';
import { ApiError } from '@/lib/api';
import { accountApi } from '@/lib/account';
import styles from './account.module.css';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({
  id,
  label,
  error,
  ...props
}: { id: string; label: string; error?: string } & React.ComponentProps<'input'>) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      <Collapse>
        {error && (
          <p id={`${id}-error`} className={styles.error}>
            {error}
          </p>
        )}
      </Collapse>
    </div>
  );
}

/** Asks for a reset link. The answer never reveals whether the email has an account. */
export function ForgotPasswordForm() {
  const { t, href } = useI18n();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFailure(undefined);
    const value = email.trim();
    if (!EMAIL.test(value)) {
      setError(t.account.invalidEmail);
      focusField(document.getElementById('forgot-email'));
      return;
    }
    setBusy(true);
    try {
      await accountApi.forgotPassword(value);
      setSentTo(value);
    } catch (err) {
      setFailure(
        err instanceof ApiError && err.status === 429 ? t.account.tooMany : t.account.failed,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.auth}>
      <form onSubmit={submit} noValidate className={styles.form}>
        <p className={styles.hint}>{t.account.forgotIntro}</p>
        <Field
          id="forgot-email"
          label={t.account.email}
          type="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          error={error}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(undefined);
          }}
        />
        <Collapse>
          {sentTo && (
            <p role="status" className="message" data-tone="success">
              {t.account.linkSent.replace('{email}', sentTo)}
            </p>
          )}
        </Collapse>
        <Collapse>
          {failure && (
            <p role="alert" className="message" data-tone="danger">
              {failure}
            </p>
          )}
        </Collapse>
        <button type="submit" className="btn btn-dark" disabled={busy}>
          {t.account.sendLink}
        </button>
        <Link href={href('/login')} className={styles.forgot}>
          {t.account.backToSignIn}
        </Link>
      </form>
    </div>
  );
}

/** New password from the emailed link (?token=…); signs the shopper in on success. */
export function ResetPasswordForm() {
  const { t, href } = useI18n();
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [values, setValues] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [invalid, setInvalid] = useState(!token);
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  const newLink = (
    <Link href={href('/forgot-password')} className="btn btn-dark">
      {t.account.requestNew}
    </Link>
  );

  if (invalid) {
    return (
      <div className={`${styles.auth} rise-in`}>
        <div className={styles.form}>
          <p role="alert" className="message" data-tone="danger">
            {t.account.resetInvalid}
          </p>
          {newLink}
        </div>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFailure(undefined);
    const next: typeof errors = {};
    if (values.password.length < 10) next.password = t.account.tooShort;
    else if (values.confirm !== values.password) next.confirm = t.account.mismatch;
    setErrors(next);
    if (Object.keys(next).length) {
      focusField(document.getElementById(next.password ? 'reset-password' : 'reset-confirm'));
      return;
    }
    setBusy(true);
    try {
      await accountApi.resetPassword(token, values.password);
      router.push(href('/account'));
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.code === 'INVALID_RESET_LINK') setInvalid(true);
      else
        setFailure(
          err instanceof ApiError && err.status === 429 ? t.account.tooMany : t.account.failed,
        );
    }
  }

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  return (
    <div className={styles.auth}>
      <form onSubmit={submit} noValidate className={styles.form}>
        <Field
          id="reset-password"
          label={t.account.newPassword}
          type="password"
          autoComplete="new-password"
          maxLength={200}
          value={values.password}
          error={errors.password}
          onChange={set('password')}
        />
        <Field
          id="reset-confirm"
          label={t.account.confirmPassword}
          type="password"
          autoComplete="new-password"
          maxLength={200}
          value={values.confirm}
          error={errors.confirm}
          onChange={set('confirm')}
        />
        <p className={styles.hint}>{t.account.passwordHint}</p>
        <Collapse>
          {failure && (
            <p role="alert" className="message" data-tone="danger">
              {failure}
            </p>
          )}
        </Collapse>
        <button type="submit" className="btn btn-dark" disabled={busy}>
          {t.account.savePassword}
        </button>
      </form>
    </div>
  );
}
