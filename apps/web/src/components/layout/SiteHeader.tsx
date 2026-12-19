import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import { Wordmark } from '@/components/brand/Wordmark';
import { CartLink } from '@/components/cart/CartLink';
import { MobileMenu } from './MobileMenu';
import styles from './SiteHeader.module.css';

/** Phones: menu | logo | bag. Desktop: categories | logo | search, account, bag. */
export function SiteHeader({ categories }: { categories: CategoryNode[] }) {
  return (
    <header className={styles.header}>
      <a href="#main" className="visually-hidden">
        Skip to content
      </a>
      <div className={styles.inner}>
        <div className={styles.left}>
          <MobileMenu categories={categories} />
          <nav aria-label="Main" className={styles.desktopNav}>
            <Link href="/shop?sort=newest">New in</Link>
            {categories.slice(0, 4).map((c) => (
              <Link key={c.slug} href={`/shop/${c.slug}`}>
                {c.name}
              </Link>
            ))}
            <Link href="/shop">Shop all</Link>
          </nav>
        </div>
        <Link href="/" className={styles.logo} aria-label="Rosseti home">
          <Wordmark />
        </Link>
        <div className={styles.right}>
          <form action="/shop" role="search" className={styles.search}>
            <input type="search" name="q" aria-label="Search products" placeholder="Search" />
          </form>
          <Link href="/account" className={styles.desktopOnly}>
            Account
          </Link>
          <CartLink />
        </div>
      </div>
    </header>
  );
}
