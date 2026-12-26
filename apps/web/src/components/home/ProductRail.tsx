import Link from 'next/link';
import type { ProductSummary } from '@/lib/catalog';
import { ProductCard } from '@/components/product/ProductCard';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { Reveal } from '@/components/motion/Reveal';
import { RailArrows } from './RailArrows';
import styles from './ProductRail.module.css';

/** Horizontal, swipeable row of products (scroll-snap), with arrows for a mouse. */
export function ProductRail(props: {
  title: string;
  href: string;
  products: ProductSummary[];
  locale?: Locale;
}) {
  if (!props.products.length) return null;
  const { t, href } = translator(props.locale);
  const id = `rail-${props.href.replace(/\W+/g, '-')}`;
  return (
    <section className="container section" aria-labelledby={id}>
      <div className="section-head">
        <h2 id={id}>{props.title}</h2>
        <div className={styles.tools}>
          <RailArrows
            railId={`${id}-row`}
            previous={t.nav.previousProducts}
            next={t.nav.nextProducts}
          />
          <Link href={href(props.href)}>{t.nav.viewAll}</Link>
        </div>
      </div>
      <ul id={`${id}-row`} className={styles.rail} aria-labelledby={id}>
        {props.products.map((p, i) => (
          <Reveal
            as="li"
            key={p.id}
            // Fade only: a card waiting lower down would make the row scroll up and down.
            variant="fade"
            className={styles.item}
            delay={Math.min(i, 4) * 90}
          >
            <ProductCard
              locale={props.locale}
              product={{
                slug: p.slug,
                name: p.name,
                priceCents: p.priceCents,
                imageUrl: p.imageUrl ?? '/placeholder.svg',
                hoverImageUrl: p.hoverImageUrl ?? undefined,
                inStock: p.inStock,
                colors: p.colors,
              }}
            />
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
