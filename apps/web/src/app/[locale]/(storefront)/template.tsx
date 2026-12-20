import styles from './template.module.css';

/** Re-mounts on every navigation, so each page fades in gently. */
export default function StorefrontTemplate({ children }: { children: React.ReactNode }) {
  return <div className={styles.enter}>{children}</div>;
}
