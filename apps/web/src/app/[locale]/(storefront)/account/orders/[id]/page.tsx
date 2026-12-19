import type { Metadata } from 'next';
import { AccountOrderDetail } from '@/components/account/AccountOrderDetail';
import { isLocale } from '@/i18n/config';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { robots: { index: false } };

export default async function AccountOrderPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div className="container" style={{ paddingBottom: 'var(--space-16)' }}>
      <AccountOrderDetail id={id} />
    </div>
  );
}
