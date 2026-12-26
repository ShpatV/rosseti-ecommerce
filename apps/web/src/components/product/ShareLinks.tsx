'use client';

import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import styles from './ProductInfo.module.css';

/** Share (the phone's own share sheet, or copies the link) and a question on WhatsApp. */
export function ShareLinks({
  name,
  url,
  whatsapp,
}: {
  name: string;
  url: string;
  whatsapp?: string | null;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // The shopper closed the share sheet, or the browser refused: nothing to report.
    }
  }

  const question = encodeURIComponent(format(t.product.whatsappText, { name, url }));
  return (
    <div className={styles.share}>
      <button type="button" onClick={share}>
        {copied ? t.product.linkCopied : t.product.share}
      </button>
      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${question}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.product.whatsapp}
        </a>
      )}
      <span role="status" className="visually-hidden">
        {copied && t.product.linkCopied}
      </span>
    </div>
  );
}
