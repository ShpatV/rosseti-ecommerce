'use client';

import { useState, type FormEvent } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Collapse } from '@/components/ui/Presence';
import { api, ApiError } from '@/lib/api';
import styles from './Reviews.module.css';

const RATINGS = [1, 2, 3, 4, 5] as const;

/** A buyer's review. The order number with its phone or email proves the purchase. */
export function ReviewForm({ slug }: { slug: string }) {
  const { t, locale } = useI18n();
  const r = t.reviews;
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<(typeof RATINGS)[number]>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? '').trim();
    setError(undefined);
    const orderNumber = text('orderNumber');
    const contact = text('contact');
    const problem = !rating
      ? r.chooseRating
      : !text('name')
        ? `${r.name}: ${t.checkout.required}`
        : !/^(rks-?)?\d{1,9}$/i.test(orderNumber)
          ? t.track.orderNumberHint
          : !contact.includes('@') && contact.replace(/\D/g, '').length < 8
            ? t.track.contactInvalid
            : undefined;
    if (problem) return setError(problem);
    setBusy(true);
    try {
      await api(`/v1/products/${encodeURIComponent(slug)}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating,
          name: text('name'),
          ...(text('body') ? { body: text('body') } : {}),
          orderNumber,
          contact,
          locale,
        }),
      });
      setDone(true);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      const code = err instanceof ApiError ? err.code : '';
      setError(
        code === 'INVALID_TRANSITION'
          ? r.notDelivered
          : code === 'CONFLICT'
            ? r.already
            : status === 404
              ? r.notFound
              : status === 429
                ? t.track.tooMany
                : t.track.failed,
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="message" data-tone="success">
        {r.thanks}
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" className="btn btn-outline" onClick={() => setOpen(true)}>
        {r.write}
      </button>
    );
  }
  return (
    <form className={`${styles.form} fade-in`} onSubmit={submit} noValidate>
      <fieldset className={styles.rating}>
        <legend>{r.rating}</legend>
        <div className={styles.picker}>
          {RATINGS.map((n) => (
            <label key={n} data-on={(rating ?? 0) >= n || undefined}>
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                aria-label={`${n}: ${r.ratings[`r${n}`]}`}
                onChange={() => {
                  setRating(n);
                  setError(undefined);
                }}
              />
              <span aria-hidden>★</span>
            </label>
          ))}
          <span aria-hidden className={styles.word}>
            {rating && r.ratings[`r${rating}`]}
          </span>
        </div>
      </fieldset>
      <label className={styles.field}>
        {r.body}
        <textarea
          className="input"
          name="body"
          rows={4}
          maxLength={1500}
          placeholder={r.bodyHint}
        />
      </label>
      <label className={styles.field}>
        {r.name}
        <input className="input" name="name" maxLength={60} autoComplete="given-name" />
      </label>
      <label className={styles.field}>
        {r.orderNumber}
        <input
          className="input"
          name="orderNumber"
          maxLength={20}
          placeholder="RKS-10001"
          autoComplete="off"
        />
      </label>
      <label className={styles.field}>
        {r.contact}
        <input className="input" name="contact" maxLength={254} autoComplete="tel" />
      </label>
      <p className={styles.muted}>{r.proof}</p>
      <Collapse>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </Collapse>
      <button type="submit" className="btn btn-dark" disabled={busy}>
        {r.send}
      </button>
    </form>
  );
}
