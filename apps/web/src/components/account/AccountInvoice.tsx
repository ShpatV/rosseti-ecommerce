'use client';

import Link from 'next/link';
import { useI18n } from '@/components/i18n/I18nProvider';
import { InvoiceViewer } from '@/components/invoice/InvoiceViewer';
import { accountApi } from '@/lib/account';
import styles from './account.module.css';

export function AccountInvoice({ id }: { id: string }) {
  const { t, href } = useI18n();
  return (
    <>
      <p>
        <Link href={href(`/account/orders/${id}`)} className={styles.link}>
          ← {t.account.backToOrder}
        </Link>
      </p>
      <InvoiceViewer
        load={() => accountApi.invoice(id)}
        labels={{
          print: t.account.printInvoice,
          loading: t.account.loadingInvoice,
          failed: t.account.invoiceFailed,
        }}
      />
    </>
  );
}
