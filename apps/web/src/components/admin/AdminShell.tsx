'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi, type StaffProfile } from '@/lib/admin-api';
import { adminNav } from '@/lib/navigation';
import { AlertBell } from './AlertBell';
import styles from './admin.module.css';

const StaffContext = createContext<StaffProfile | null>(null);
export const useStaff = () => useContext(StaffContext);

/** Loads the signed-in staff member; an expired session goes back to login. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [staff, setStaff] = useState<StaffProfile | null>(null);

  useEffect(() => {
    adminApi
      .me()
      .then(setStaff)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
        }
      });
  }, [router, pathname]);

  async function signOut() {
    await adminApi.logout().catch(() => undefined);
    router.replace('/admin/login');
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHead}>
          <p className={styles.brand}>ROSSETI</p>
          {staff && <AlertBell />}
        </div>
        <nav aria-label="Admin">
          <ul className={styles.nav}>
            {adminNav.map((item) => {
              const current =
                item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link href={item.href} aria-current={current ? 'page' : undefined}>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {staff && (
          <p className={styles.muted}>
            {staff.name} · {staff.role.toLowerCase()}
            <br />
            <button type="button" className={styles.secondary} onClick={signOut}>
              Sign out
            </button>
          </p>
        )}
      </aside>
      <main id="main" className={styles.main}>
        {staff ? (
          <StaffContext.Provider value={staff}>{children}</StaffContext.Provider>
        ) : (
          <p className={styles.muted}>Loading…</p>
        )}
      </main>
    </div>
  );
}
