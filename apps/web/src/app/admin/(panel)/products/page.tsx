import Link from 'next/link';
import { Plus } from 'lucide-react';
import { AdminHeader } from '@/components/admin/AdminHeader';
import styles from '@/components/admin/admin.module.css';
import { ProductList } from '@/components/admin/ProductList';

export default function AdminProductsPage() {
  return (
    <>
      <AdminHeader
        title="Products"
        actions={
          <Link href="/admin/products/new" className={styles.primary}>
            <Plus size={16} aria-hidden />
            New product
          </Link>
        }
      />
      <ProductList />
    </>
  );
}
