'use client';

import Link from 'next/link';
import { InvoiceViewer } from '@/components/invoice/InvoiceViewer';
import { adminApi } from '@/lib/admin-api';

export function AdminInvoice({ id }: { id: string }) {
  return (
    <>
      <p>
        <Link href={`/admin/orders/${id}`}>← Back to the order</Link>
      </p>
      <InvoiceViewer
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
