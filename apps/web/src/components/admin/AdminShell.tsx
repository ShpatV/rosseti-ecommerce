'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, Suspense, useContext, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  Award,
  Boxes,
  ChartColumn,
  ChevronRight,
  ExternalLink,
  Eye,
  FileText,
  FolderTree,
  LayoutDashboard,
  LayoutTemplate,
  MessageCircle,
  LogOut,
  Menu,
  Package,
  Scissors,
  Settings,
  ShoppingBag,
  TicketPercent,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { ApiError } from '@/lib/api';
import { adminApi, type StaffProfile } from '@/lib/admin-api';
import { adminKeys, adminPrefetch, adminQueryClient, useAdminQuery } from '@/lib/admin-query';
import { adminNav, adminNavGroups } from '@/lib/navigation';
import { NavigationProgress } from '@/components/layout/NavigationProgress';
import { Wordmark } from '@/components/brand/Wordmark';
import { AlertBell } from './AlertBell';
import { Toaster } from './Toaster';
import styles from './AdminShell.module.css';

const StaffContext = createContext<StaffProfile | null>(null);
export const useStaff = () => useContext(StaffContext);

const ICONS: Record<string, LucideIcon> = {
  '/admin': LayoutDashboard,
  '/admin/analytics': ChartColumn,
  '/admin/interest': Eye,
  '/admin/products': Package,
  '/admin/categories': FolderTree,
  '/admin/inventory': Boxes,
  '/admin/orders': ShoppingBag,
  '/admin/custom': Scissors,
  '/admin/customers': Users,
  '/admin/promotions': TicketPercent,
  '/admin/loyalty': Award,
  '/admin/home': LayoutTemplate,
  '/admin/pages': FileText,
  '/admin/chatbot': MessageCircle,
  '/admin/settings': Settings,
};

const isCurrent = (href: string, pathname: string) =>
  href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`);

/** Settings is one page with tabs: only the part under the tabs changes. */
const pageKey = (pathname: string) =>
  pathname.startsWith('/admin/settings') ? '/admin/settings' : pathname;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/** Loads the signed-in staff member; an expired session goes back to login. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  // Loaded once and cached; rechecked when the tab regains focus, not on every page change.
  const { data: me, error: meError } = useAdminQuery(adminKeys.me, adminApi.me, {
    staleTime: 5 * 60_000,
    retry: false,
  });
  const staff: StaffProfile | null = me ?? null;

  useEffect(() => {
    if (meError instanceof ApiError && meError.status === 401) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [meError, router, pathname]);

  // Phones: the drawer closes on navigation and on Escape.
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  async function signOut() {
    await adminApi.logout().catch(() => undefined);
    adminQueryClient().clear(); // nothing from this session survives sign-out
    router.replace('/admin/login');
  }

  const page = adminNav.find((i) => isCurrent(i.href, pathname));
  const group = adminNavGroups.find((g) => g.items.some((i) => i.href === page?.href));

  return (
    <MotionConfig reducedMotion="user">
      <Suspense>
        <NavigationProgress />
      </Suspense>
      <div className={styles.shell}>
        <aside className={styles.sidebar} data-open={menuOpen || undefined}>
          <div className={styles.brandRow}>
            <Link href="/admin" className={styles.brand} aria-label="Rosseti admin home">
              <Wordmark />
              <span className={styles.brandTag}>Admin</span>
            </Link>
            <button
              type="button"
              className={styles.closeMenu}
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
            >
              <X size={18} aria-hidden />
            </button>
          </div>
          <nav aria-label="Admin" className={styles.nav}>
            {adminNavGroups.map((g) => (
              <div key={g.label} className={styles.group}>
                <p className={styles.groupLabel}>{g.label}</p>
                <ul>
                  {g.items.map((item) => {
                    const current = isCurrent(item.href, pathname);
                    const Icon = ICONS[item.href] ?? LayoutDashboard;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={styles.navLink}
                          aria-current={current ? 'page' : undefined}
                          // Warm the cache on intent, so the click shows data at once.
                          onMouseEnter={() => adminPrefetch[item.href]?.()}
                          onFocus={() => adminPrefetch[item.href]?.()}
                        >
                          {current && (
                            <motion.span
                              layoutId="admin-nav-active"
                              className={styles.activeBg}
                              transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                            />
                          )}
                          <Icon
                            size={18}
                            strokeWidth={1.75}
                            aria-hidden
                            className={styles.navIcon}
                          />
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
          <div className={styles.sideFoot}>
            <a href="/" target="_blank" rel="noopener noreferrer" className={styles.storeLink}>
              <ExternalLink size={16} aria-hidden />
              View store
            </a>
            {staff && (
              <div className={styles.user}>
                <span className={styles.avatar} aria-hidden>
                  {initials(staff.name)}
                </span>
                <span className={styles.userText}>
                  <span className={styles.userName}>{staff.name}</span>
                  <span className={styles.userRole}>{staff.role.toLowerCase()}</span>
                </span>
                <button
                  type="button"
                  className={styles.signOut}
                  onClick={signOut}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut size={16} aria-hidden />
                </button>
              </div>
            )}
          </div>
        </aside>
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              className={styles.scrim}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              aria-hidden
            />
          )}
        </AnimatePresence>

        <div className={styles.content}>
          <header className={styles.topbar}>
            <button
              type="button"
              className={styles.menuButton}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={20} aria-hidden />
            </button>
            <nav aria-label="Breadcrumb" className={styles.crumbs}>
              {group && group.label !== page?.label && (
                <>
                  <span>{group.label}</span>
                  <ChevronRight size={14} aria-hidden />
                </>
              )}
              <span aria-current="page" className={styles.crumbCurrent}>
                {page?.label ?? 'Admin'}
              </span>
            </nav>
            <div className={styles.topActions}>{staff && <AlertBell />}</div>
          </header>
          <main id="main" className={styles.main}>
            {staff ? (
              <StaffContext.Provider value={staff}>
                {/* Each page eases in; keyed by path so navigation replays it. */}
                <motion.div
                  key={pageKey(pathname)}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                >
                  {children}
                </motion.div>
              </StaffContext.Provider>
            ) : (
              <div className={styles.loading} role="status" aria-label="Loading">
                <span className={styles.skelTitle} />
                <div className={styles.skelRow}>
                  {Array.from({ length: 4 }, (_, i) => (
                    <span key={i} className={styles.skelCard} />
                  ))}
                </div>
                <span className={styles.skelBlock} />
              </div>
            )}
          </main>
        </div>
        <Toaster />
      </div>
    </MotionConfig>
  );
}
