'use client';

import Link from 'next/link';
import { useI18n } from '@/components/i18n/I18nProvider';

export default function NotFound() {
  const { t, href } = useI18n();
  return (
    <div className="container status-page">
      <p className="status-mark" aria-hidden>
        404
      </p>
      <h1 className="display">{t.pages.notFoundTitle}</h1>
      <p className="status-text">{t.pages.notFoundText}</p>
      <div className="status-actions">
        <Link href={href('/')} className="btn btn-dark">
          {t.pages.backHome}
        </Link>
        <Link href={href('/shop')} className="btn btn-outline">
          {t.home.heroCta}
        </Link>
      </div>
    </div>
  );
}
