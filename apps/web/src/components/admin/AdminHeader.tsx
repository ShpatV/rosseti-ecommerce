import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import styles from './AdminHeader.module.css';

/** Title row of an admin page: the way back above, description below, actions on the right. */
export function AdminHeader({
  eyebrow,
  back,
  title,
  badge,
  children,
  actions,
}: {
  eyebrow?: string;
  /** For a detail page: the list it belongs to. */
  back?: { href: string; label: string };
  title: string;
  /** Status beside the title. */
  badge?: React.ReactNode;
  /** A sentence or link under the title. */
  children?: React.ReactNode;
  /** Buttons aligned to the right of the title. */
  actions?: React.ReactNode;
}) {
  return (
    <div className={styles.header}>
      <div className={styles.text}>
        {back && (
          <Link href={back.href} className={styles.back}>
            <ArrowLeft size={14} aria-hidden />
            {back.label}
          </Link>
        )}
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{title}</h1>
          {badge}
        </div>
        {children && <div className={styles.description}>{children}</div>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
