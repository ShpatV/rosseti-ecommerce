import Link from 'next/link';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { InfoText } from '@/components/info/InfoText';
import styles from './ProductDetails.module.css';

/** Native disclosure sections: work without JavaScript and with the keyboard. */
export function ProductDetails({
  description,
  details,
  sizeGuide,
  locale,
}: {
  description: string | null;
  details: string | null;
  /** Body of the Size guide page from Admin > Pages, if it is published. */
  sizeGuide: string | null;
  locale?: Locale;
}) {
  const { t, href } = translator(locale);
  return (
    <div className={styles.sections}>
      {description && (
        <details open role="group">
          <summary>{t.product.descriptionTitle}</summary>
          <div className={styles.body}>
            <InfoText text={description} />
          </div>
        </details>
      )}
      {details && (
        <details role="group">
          <summary>{t.product.fabricCare}</summary>
          <div className={styles.body}>
            <InfoText text={details} />
          </div>
        </details>
      )}
      <details role="group">
        <summary>{t.product.sizeGuide}</summary>
        <div className={styles.body}>
          {sizeGuide && <InfoText text={sizeGuide} />}
          <Link href={href('/pages/size-guide')} className={styles.link}>
            {t.product.sizeGuideLink}
          </Link>
        </div>
      </details>
      <details role="group">
        <summary>{t.product.deliveryReturns}</summary>
        <div className={styles.body}>
          <p>{t.product.deliveryReturnsText}</p>
          <p className={styles.links}>
            <Link href={href('/pages/delivery')} className={styles.link}>
              {t.product.deliveryLink}
            </Link>
            <Link href={href('/pages/returns')} className={styles.link}>
              {t.product.returnsLink}
            </Link>
          </p>
        </div>
      </details>
    </div>
  );
}
