'use client';

import Link from 'next/link';
import { useI18n } from '@/components/i18n/I18nProvider';

export default function NotFound() {
  const { t, href } = useI18n();
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-24)', textAlign: 'center' }}>
      <p className="eyebrow">404</p>
      <h1 style={{ fontSize: 'var(--text-xl)' }}>{t.pages.notFoundTitle}</h1>
      <p>{t.pages.notFoundText}</p>
      <Link href={href('/')} className="btn btn-dark">
        {t.pages.backHome}
      </Link>
    </div>
  );
}
