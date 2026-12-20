import styles from './AdminHeader.module.css';

/** Title row of an admin page: optional small label above, description and actions. */
export function AdminHeader({
  eyebrow,
  title,
  children,
  actions,
}: {
  eyebrow?: string;
  title: string;
  /** A sentence or link under the title. */
  children?: React.ReactNode;
  /** Buttons aligned to the right of the title. */
  actions?: React.ReactNode;
}) {
  return (
    <div className={styles.header}>
      <div className={styles.text}>
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <h1 className={styles.title}>{title}</h1>
        {children && <div className={styles.description}>{children}</div>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
