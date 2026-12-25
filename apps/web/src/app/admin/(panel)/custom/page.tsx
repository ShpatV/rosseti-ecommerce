import Link from 'next/link';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { CustomList } from '@/components/admin/CustomList';
import styles from '@/components/admin/admin.module.css';

export default function AdminCustomPage() {
  return (
    <>
      <AdminHeader
        title="Custom made"
        actions={
          <Link href="/admin/custom/options" className={styles.secondary}>
            Fabrics and prices
          </Link>
        }
      />
      <CustomList />
    </>
  );
}
