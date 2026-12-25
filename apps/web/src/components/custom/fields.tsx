'use client';

import { format } from '@/i18n/dictionaries';
import { useI18n } from '@/components/i18n/I18nProvider';
import type { CustomError, MeasureField } from '@/lib/custom-made';
import styles from './CustomBuilder.module.css';

/** What is wrong with a field, in the visitor's language. */
export function useErrorText() {
  const { t } = useI18n();
  return (error: CustomError | undefined, range?: Pick<MeasureField, 'min' | 'max'>) => {
    if (!error) return undefined;
    const c = t.custom;
    return {
      required: t.checkout.required,
      range: format(c.outOfRange, { min: range?.min ?? '', max: range?.max ?? '' }),
      initials: c.initialsInvalid,
      rights: c.logoRightsNeeded,
      quantity: c.quantityInvalid,
      date: c.wantedByInvalid,
      notes: c.notesNeeded,
      phone: t.checkout.invalidPhone,
      email: t.checkout.invalidEmail,
      noReturns: c.noReturnsNeeded,
    }[error];
  };
}

/** Label, input (or textarea), hint and error, tied together for screen readers. */
export function Field({
  id,
  label,
  hint,
  error,
  onValue,
  multiline,
  ...input
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  onValue: (value: string) => void;
  multiline?: boolean;
} & Omit<React.ComponentProps<'input'>, 'id' | 'onChange'>) {
  const shared = {
    id,
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby':
      [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined,
  };
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea
          {...shared}
          rows={4}
          value={input.value}
          maxLength={input.maxLength}
          onChange={(e) => onValue(e.target.value)}
        />
      ) : (
        <input {...input} {...shared} onChange={(e) => onValue(e.target.value)} />
      )}
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** One question with radio cards. */
export function Choices<K extends string>({
  name,
  legend,
  value,
  options,
  onChange,
  variant = 'chips',
  hideLegend,
}: {
  name: string;
  legend: string;
  value: K;
  options: { key: K; label: string; note?: string; media?: React.ReactNode }[];
  onChange: (key: K) => void;
  variant?: 'chips' | 'cards' | 'swatches' | 'rows';
  hideLegend?: boolean;
}) {
  return (
    <fieldset className={styles.group}>
      <legend className={hideLegend ? 'visually-hidden' : undefined}>{legend}</legend>
      <div className={styles[variant]}>
        {options.map((o) => (
          <label key={o.key} className={styles.choice}>
            <input
              type="radio"
              name={name}
              value={o.key}
              checked={value === o.key}
              onChange={() => onChange(o.key)}
            />
            {o.media}
            <span className={styles.choiceText}>
              <span>{o.label}</span>
              {o.note && <span className={styles.hint}>{o.note}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A checkbox that must be ticked, with its reason when it is not. */
export function Confirm({
  id,
  label,
  checked,
  error,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className={styles.field}>
      <label className={styles.confirm}>
        <input
          type="checkbox"
          checked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>{label}</span>
      </label>
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
