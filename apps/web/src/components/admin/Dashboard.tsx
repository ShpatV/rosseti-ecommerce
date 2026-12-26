'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  PackageX,
  Plus,
  ShoppingBag,
  Truck,
  TriangleAlert,
  Package,
  type LucideIcon,
} from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { adminKeys, useAdminQuery } from '@/lib/admin-query';
import { useStaff } from './AdminShell';
import { AdminHeader } from './AdminHeader';
import { IconChip, type ChipTone } from './IconChip';
import { Message } from './Message';
import { SalesReport } from './SalesReport';
import admin from './admin.module.css';
import styles from './Dashboard.module.css';

const greeting = (hour: number) =>
  hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

/** Today's work first (every staff member), then sales (admins). */
export function Dashboard() {
  const staff = useStaff();
  const { data: ops, isError } = useAdminQuery(adminKeys.operations, adminApi.operations, {
    refetchInterval: 60_000, // the inbox counts stay current while the page is open
  });

  const cards: {
    href?: string;
    value?: number;
    label: string;
    icon: LucideIcon;
    tone: ChipTone;
  }[] = [
    {
      href: '/admin/orders',
      value: ops?.toShip,
      label: 'to ship',
      icon: Package,
      tone: 'espresso',
    },
    { value: ops?.ordersToday, label: 'orders today', icon: ShoppingBag, tone: 'espresso' },
    {
      href: '/admin/orders',
      value: ops?.shipped,
      label: 'on the way',
      icon: Truck,
      tone: 'espresso',
    },
    {
      href: '/admin/inventory',
      value: ops?.lowStock,
      label: 'low stock',
      icon: TriangleAlert,
      tone: 'amber',
    },
    {
      href: '/admin/inventory',
      value: ops?.outOfStock,
      label: 'sold out',
      icon: PackageX,
      tone: 'red',
    },
  ];

  const today = new Date();
  return (
    <>
      <AdminHeader
        title={staff ? `${greeting(today.getHours())}, ${staff.name.split(' ')[0]}` : 'Dashboard'}
        actions={
          <Link href="/admin/products/new" className={admin.primary}>
            <Plus size={16} aria-hidden />
            New product
          </Link>
        }
      >
        <p>
          {today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} ·
          here is what needs you today.
        </p>
      </AdminHeader>

      <Message>{isError && 'Could not load today’s numbers.'}</Message>
      <div className={styles.tiles} aria-label="Today">
        {cards.map((c, i) => {
          const body = (
            <>
              <IconChip icon={c.icon} tone={c.tone} />
              {c.value === undefined ? (
                <span className={styles.valueSkeleton} aria-hidden />
              ) : (
                <span className={styles.value}>{c.value}</span>
              )}
              <span className={styles.label}>{c.label}</span>
              {c.href && <ArrowUpRight size={16} className={styles.go} aria-hidden />}
            </>
          );
          return (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
            >
              {c.href ? (
                <Link href={c.href} className={styles.tile}>
                  {body}
                </Link>
              ) : (
                <div className={styles.tile}>{body}</div>
              )}
            </motion.div>
          );
        })}
      </div>

      <SalesReport initial="30d" />
    </>
  );
}
