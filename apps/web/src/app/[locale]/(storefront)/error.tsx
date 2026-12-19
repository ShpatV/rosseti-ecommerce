'use client';

import { useI18n } from '@/components/i18n/I18nProvider';

export default function StorefrontError({ reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-16)', textAlign: 'center' }}>
      <h1 style={{ fontSize: 'var(--text-lg)' }}>{t.pages.errorTitle}</h1>
      <button type="button" onClick={reset}>
        {t.pages.tryAgain}
      </button>
    </div>
  );
}
