'use client';

import { useStaff } from './AdminShell';
import { TeamManager } from './TeamManager';
import styles from './admin.module.css';

/** Team management for admins; staff see why they cannot use it. */
export function TeamPage() {
  const staff = useStaff();
  if (staff && staff.role !== 'ADMIN') {
    return <p className={styles.muted}>Only admins can manage the team.</p>;
  }
  return <TeamManager currentId={staff?.id} />;
}
