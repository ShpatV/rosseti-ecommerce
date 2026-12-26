import type { Locale } from '@/i18n/config';
import { format } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import type { Rating, Review } from '@/lib/catalog';
import { formatOrderDate } from '@/lib/account';
import { oneDecimal } from '@/lib/money';
import { ReviewForm } from './ReviewForm';
import { Stars } from './Stars';
import styles from './Reviews.module.css';

/** Reviews from buyers, newest first, and the form to add one. */
export function Reviews({
  slug,
  reviews: { rating, items },
  locale = 'en',
}: {
  slug: string;
  reviews: { rating: Rating | null; items: Review[] };
  locale?: Locale;
}) {
  const { t } = translator(locale);
  return (
    <section id="reviews" className={`container ${styles.section}`} aria-labelledby="reviews-title">
      <div className={styles.head}>
        <h2 id="reviews-title">{t.reviews.title}</h2>
        {rating ? (
          <p className={styles.summary}>
            <Stars rating={rating.average} />
            {format(rating.count === 1 ? t.reviews.summaryOne : t.reviews.summaryOther, {
              average: oneDecimal(rating.average, locale),
              count: rating.count,
            })}
          </p>
        ) : (
          <p className={styles.muted}>{t.reviews.none}</p>
        )}
        <p className={styles.muted}>{t.reviews.onlyBuyers}</p>
        <ReviewForm slug={slug} />
      </div>
      {items.length > 0 && (
        <ul className={styles.list}>
          {items.map((r) => (
            <li key={r.id}>
              <p className={styles.meta}>
                <Stars rating={r.rating} />
                <span className="visually-hidden">
                  {format(t.reviews.stars, { rating: r.rating })}
                </span>
                <strong>{r.authorName}</strong>
                <span className={styles.muted}>{formatOrderDate(r.createdAt, locale)}</span>
              </p>
              {r.body && <p className={styles.body}>{r.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
