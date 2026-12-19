import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/admin/LoginForm';
import styles from '@/components/admin/admin.module.css';

export const metadata: Metadata = { title: 'Staff sign in', robots: { index: false } };

export default function AdminLoginPage() {
  return (
    <main className={styles.loginWrap}>
      <div>
        <p className={styles.brand}>ROSSETI</p>
        <h1 style={{ fontSize: 'var(--text-lg)' }}>Staff sign in</h1>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
