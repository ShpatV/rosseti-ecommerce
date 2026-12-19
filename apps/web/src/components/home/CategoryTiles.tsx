import Image from 'next/image';
import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import styles from './CategoryTiles.module.css';

const FALLBACK_TONES = ['#2a2a2a', '#4a3428', '#1d2633', '#a9825a'];

export function CategoryTiles({ categories }: { categories: CategoryNode[] }) {
  const tiles = categories.slice(0, 4);
  if (!tiles.length) return null;
  return (
    <section className="container section" aria-labelledby="shop-by-category">
      <div className="section-head">
        <h2 id="shop-by-category">Shop by category</h2>
        <Link href="/shop">View all</Link>
      </div>
      <ul className={styles.grid}>
        {tiles.map((c, i) => (
          <li key={c.slug}>
            <Link
              href={`/shop/${c.slug}`}
              className={styles.tile}
              style={{ background: FALLBACK_TONES[i % FALLBACK_TONES.length] }}
            >
              {c.imageUrl && (
                <Image
                  src={c.imageUrl}
                  alt=""
                  fill
                  sizes="(min-width: 900px) 25vw, 50vw"
                  className={styles.img}
                  unoptimized={c.imageUrl.endsWith('.svg')}
                />
              )}
              <span className={styles.label}>{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
