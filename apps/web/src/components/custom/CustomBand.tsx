import Link from 'next/link';
import type { Locale } from '@/i18n/config';
import { format } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import { newDraft, withGarment, type CustomOptions } from '@/lib/custom-made';
import { formatPrice } from '@/lib/money';
import { GarmentPreview } from './GarmentPreview';
import styles from './CustomBand.module.css';

/** The custom-made section on the homepage, with the shop's own garments and first prices. */
export function CustomBand({ options, locale }: { options: CustomOptions; locale?: Locale }) {
  const { t, href } = translator(locale);
  const c = t.custom;
  const pieces = options.garments.filter((g) => g.key !== 'OTHER').slice(0, 4);
  return (
    <section aria-labelledby="custom-band" className="container section">
      <div className={styles.band}>
        <div className={styles.copy}>
          <p className="eyebrow">{c.nav}</p>
          <h2 id="custom-band">{c.bandTitle}</h2>
          <p>{c.bandText}</p>
          <Link href={href('/custom')} className="btn btn-dark">
            {c.bandCta}
          </Link>
        </div>
        {pieces.length > 0 && (
          <ul className={styles.pieces}>
            {pieces.map((g, i) => {
              const d = withGarment(options, newDraft(options), g.key);
              const cloths = options.fabrics.filter((f) => f.garments.includes(g.key));
              return (
                <li key={g.key}>
                  <GarmentPreview
                    design={{
                      garment: g.key,
                      fabric: cloths[i % cloths.length] ?? null,
                      styles: d.styles,
                    }}
                    view="front"
                  />
                  <span>{c.garments[g.key]}</span>
                  {g.baseCents !== null && (
                    <span className={styles.price}>
                      {format(c.from, { price: formatPrice(g.baseCents) })}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
