import type { Locale } from '@/i18n/config';
import { format } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import type { ProductDetail } from '@/lib/catalog';
import styles from './ProductInfo.module.css';

/** How it fits, and what the model wears. Nothing at all until the team fills it in. */
export function FitNote({
  product: p,
  locale,
}: {
  product: Pick<ProductDetail, 'fit' | 'modelHeightCm' | 'modelSize'>;
  locale?: Locale;
}) {
  const { t } = translator(locale);
  const template =
    p.modelHeightCm && p.modelSize
      ? t.product.modelBoth
      : p.modelHeightCm
        ? t.product.modelHeight
        : p.modelSize
          ? t.product.modelSize
          : undefined;
  if (!p.fit && !template) return null;
  return (
    <div className={styles.fit}>
      {p.fit && (
        <p>
          <strong>{t.product.fit}</strong> {t.product.fits[p.fit]}
        </p>
      )}
      {template && (
        <p>{format(template, { height: p.modelHeightCm ?? '', size: p.modelSize ?? '' })}</p>
      )}
    </div>
  );
}
