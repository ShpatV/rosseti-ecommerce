'use client';

import Link from 'next/link';
import { useI18n } from '@/components/i18n/I18nProvider';

export default function StorefrontError({ reset }: { error: Error; reset: () => void }) {
  const { t, href } = useI18n();
  return (
    <div className="container status-page">
      <h1 className="display">{t.pages.errorTitle}</h1>
      <div className="status-actions">
        <button type="button" onClick={reset} className="btn btn-dark">
          {t.pages.tryAgain}
        </button>
        <Link href={href('/')} className="btn btn-outline">
          {t.pages.backHome}
        </Link>
      </div>
    </div>
  );
}
