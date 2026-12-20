import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AccountInvoice } from '@/components/account/AccountInvoice';
import { isLocale } from '@/i18n/config';

export const metadata: Metadata = { robots: { index: false } };

export default async function AccountInvoicePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-8) var(--space-16)' }}>
      <AccountInvoice id={id} />
    </div>
  );
}
