'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { playOut } from '@/components/ui/motion';
import { Collapse } from '@/components/ui/Presence';
import { CONSENT_OPEN_EVENT, readConsent, writeConsent, type ConsentChoices } from '@/lib/consent';
import { RECENT } from '@/lib/saved';
import styles from './ConsentBanner.module.css';

/**
 * Cookie consent: shown until the shopper answers, and again from "Cookie
 * settings" in the footer. Reject is one click, like accept; nothing optional
 * is on by default.
 */
export function ConsentBanner() {
  const { t, href } = useI18n();
  const c = t.consent;
  const titleId = useId();
  const banner = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [choices, setChoices] = useState<ConsentChoices>({ analytics: false, marketing: false });

  useEffect(() => {
    if (!readConsent()) setOpen(true);
    const reopen = () => {
      const saved = readConsent();
      setChoices({ analytics: saved?.analytics ?? false, marketing: saved?.marketing ?? false });
      setChoosing(true);
      setOpen(true);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);

  if (!open) return null;

  const decide = (next: ConsentChoices) => {
    writeConsent(next);
    // No permission: forget what was viewed, don't just stop using it.
    if (!next.marketing) RECENT.clear();
    playOut([[banner.current, { opacity: 0, transform: 'translateY(16px)' }]], () => {
      setOpen(false);
      setChoosing(false);
    });
  };

  const toggle = (key: keyof ConsentChoices) =>
    setChoices((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <section
      ref={banner}
      className={styles.banner}
      aria-labelledby={titleId}
      data-testid="consent-banner"
    >
      <div className={styles.body}>
        <h2 id={titleId} className={styles.title}>
          {c.title}
        </h2>
        <p className={styles.text}>
          {c.text}{' '}
          <Link href={href('/pages/privacy')} className={styles.policy}>
            {c.policy}
          </Link>
        </p>
        <Collapse>
          {choosing && (
            <fieldset className={styles.options}>
              <legend className="visually-hidden">{c.settings}</legend>
              <label className={styles.option}>
                <input type="checkbox" checked disabled />
                <span>
                  <strong>{c.necessary}</strong>
                  <small>{c.necessaryHint}</small>
                </span>
              </label>
              <label className={styles.option}>
                <input
                  type="checkbox"
                  checked={choices.analytics}
                  onChange={() => toggle('analytics')}
                />
                <span>
                  <strong>{c.analytics}</strong>
                  <small>{c.analyticsHint}</small>
                </span>
              </label>
              <label className={styles.option}>
                <input
                  type="checkbox"
                  checked={choices.marketing}
                  onChange={() => toggle('marketing')}
                />
                <span>
                  <strong>{c.marketing}</strong>
                  <small>{c.marketingHint}</small>
                </span>
              </label>
            </fieldset>
          )}
        </Collapse>
      </div>
      <div className={styles.actions}>
        {choosing ? (
          <button type="button" className="btn btn-outline" onClick={() => decide(choices)}>
            {c.save}
          </button>
        ) : (
          <button type="button" className="btn btn-outline" onClick={() => setChoosing(true)}>
            {c.choose}
          </button>
        )}
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => decide({ analytics: false, marketing: false })}
        >
          {c.rejectAll}
        </button>
        <button
          type="button"
          className="btn btn-dark"
          onClick={() => decide({ analytics: true, marketing: true })}
        >
          {c.acceptAll}
        </button>
      </div>
    </section>
  );
}

/** Footer link that reopens the consent choices. */
export function CookieSettingsButton({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}
    >
      {t.consent.settings}
    </button>
  );
}
