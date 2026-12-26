'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { InvoiceViewer } from '@/components/invoice/InvoiceViewer';
import { adminApi } from '@/lib/admin-api';
import styles from './admin.module.css';

export function AdminInvoice({ id }: { id: string }) {
  return (
    <>
      <p>
        <Link href={`/admin/orders/${id}`} className={styles.secondary}>
          <ArrowLeft size={16} aria-hidden />
          Back to the order
        </Link>
      </p>
      <InvoiceViewer
        printClass={styles.primary}
        load={() => adminApi.getInvoice(id)}
        labels={{
          print: 'Print or save as PDF',
          loading: 'Loading invoice…',
          failed: 'Could not load the invoice.',
        }}
      />
    </>
  );
}
