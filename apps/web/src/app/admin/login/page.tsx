import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/admin/LoginForm';
import { Wordmark } from '@/components/brand/Wordmark';
import styles from '@/components/admin/admin.module.css';

export const metadata: Metadata = { title: 'Staff sign in', robots: { index: false } };

export default function AdminLoginPage() {
  return (
    <main className={styles.loginWrap}>
      <div className={styles.loginCard}>
        <span className={styles.brand}>
          <Wordmark />
        </span>
        <h1>Staff sign in</h1>
        <p className={styles.muted}>Manage orders, products and the storefront.</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
