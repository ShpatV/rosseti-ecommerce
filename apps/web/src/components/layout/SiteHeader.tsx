import Link from 'next/link';
import { storefrontNav } from '@/lib/navigation';
import { CartLink } from '@/components/cart/CartLink';
import styles from './SiteHeader.module.css';

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <a href="#main" className="visually-hidden">
        Skip to content
      </a>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.logo} aria-label="Rosseti home">
          ROSSETI
        </Link>
        <nav aria-label="Main">
          <ul className={styles.nav}>
            {storefrontNav
              .filter((item) => item.href !== '/cart')
              .map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            <li>
              <CartLink />
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
