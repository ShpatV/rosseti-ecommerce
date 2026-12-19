import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import { Wordmark } from '@/components/brand/Wordmark';
import styles from './SiteFooter.module.css';

export function SiteFooter({ categories }: { categories: CategoryNode[] }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Wordmark />
          <p>Elegant menswear from Prishtina.</p>
        </div>
        <nav aria-label="Shop" className={styles.col}>
          <h2>Shop</h2>
          <Link href="/shop?sort=newest">New in</Link>
          {categories.slice(0, 5).map((c) => (
            <Link key={c.slug} href={`/shop/${c.slug}`}>
              {c.name}
            </Link>
          ))}
        </nav>
        <div className={styles.col}>
          <h2>Store</h2>
          <p>Albi Mall, Kati III</p>
          <p>Prishtina, Kosovo</p>
        </div>
        <div className={styles.col}>
          <h2>Delivery & payment</h2>
          <p>Cash on delivery</p>
          <p>Card on delivery</p>
          <a href="https://www.instagram.com/rosseti.ks/" target="_blank" rel="noopener noreferrer">
            Instagram @rosseti.ks
          </a>
        </div>
      </div>
      <div className={styles.legal}>
        <span>© {new Date().getFullYear()} Rosseti – 1 SH.P.K.</span>
      </div>
    </footer>
  );
}
