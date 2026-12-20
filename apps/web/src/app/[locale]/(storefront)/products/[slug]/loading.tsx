import styles from './page.module.css';

/** Shown while a product loads: the page's shape, so nothing jumps when it arrives. */
export default function Loading() {
  return (
    <div className={`container ${styles.layout}`} aria-busy="true">
      <div className={`${styles.skeleton} ${styles.skeletonImage}`} />
      <div className={styles.info}>
        <div className={styles.skeleton} style={{ width: '30%', height: 14 }} />
        <div className={styles.skeleton} style={{ width: '70%', height: 32 }} />
        <div className={styles.skeleton} style={{ width: '25%', height: 22 }} />
        <div className={styles.skeleton} style={{ width: '100%', height: 120 }} />
        <div className={styles.skeleton} style={{ width: '100%', height: 52 }} />
      </div>
    </div>
  );
}
