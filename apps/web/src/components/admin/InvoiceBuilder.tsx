'use client';

import { useEffect, useState } from 'react';
import { Select } from '@/components/ui/Select';
import { ApiError } from '@/lib/api';
import { adminApi, type InvoiceField, type InvoiceSettings } from '@/lib/admin-api';
import { FormFooter } from './Message';
import { AdminForm } from './AdminForm';
import styles from './admin.module.css';
import builder from './EmailBuilder.module.css';
import { DetailSkeleton } from './TableSkeleton';

const TEMPLATES: { id: InvoiceSettings['template']; label: string; hint: string }[] = [
  { id: 'classic', label: 'Classic', hint: 'Serif, centred brand, A4' },
  { id: 'modern', label: 'Modern', hint: 'Accent bar and table header, A4' },
  { id: 'compact', label: 'Compact', hint: 'Small A5 sheet for parcels' },
];

const FIELDS: { key: InvoiceField; label: string }[] = [
  { key: 'logo', label: 'Shop name as logo' },
  { key: 'shopAddress', label: 'Shop address' },
  { key: 'shopContact', label: 'Shop phone and email' },
  { key: 'vatNumber', label: 'VAT number (NUI)' },
  { key: 'businessNumber', label: 'Business number (NRB)' },
  { key: 'orderNumber', label: 'Order number and date' },
  { key: 'paymentMethod', label: 'Payment method' },
  { key: 'customerPhone', label: 'Customer phone' },
  { key: 'customerEmail', label: 'Customer email' },
  { key: 'sku', label: 'Product code (SKU)' },
  { key: 'variant', label: 'Size and colour' },
  { key: 'vatBreakdown', label: 'VAT breakdown' },
  { key: 'signatures', label: 'Signature lines' },
];

const HEX = /^#[0-9a-fA-F]{6}$/;
const PREFIX = /^[A-Za-z0-9/-]{0,12}$/;

/** Invoice part of the settings builder: template, language, numbering, fields. */
export function InvoiceBuilder() {
  const [s, setS] = useState<InvoiceSettings>();
  const [vat, setVat] = useState('0');
  const [html, setHtml] = useState('');
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi
      .getInvoiceSettings()
      .then((v) => {
        setS(v);
        setVat(String(v.vatRatePercent));
      })
      .catch(() => setError('Could not load invoice settings.'));
  }, []);

  const vatRate = Number(vat);
  const valid =
    !!s &&
    HEX.test(s.accentColor) &&
    PREFIX.test(s.prefix) &&
    Number.isInteger(vatRate) &&
    vatRate >= 0 &&
    vatRate <= 50;

  useEffect(() => {
    if (!s || !valid) return;
    const t = setTimeout(() => {
      adminApi
        .previewInvoice({ ...s, vatRatePercent: vatRate })
        .then((r) => setHtml(r.html))
        .catch(() => undefined);
    }, 400);
    return () => clearTimeout(t);
  }, [s, vatRate, valid]);

  if (!s) {
    return error ? (
      <p role="alert" className={styles.error}>
        {error}
      </p>
    ) : (
      <DetailSkeleton />
    );
  }

  const set = (patch: Partial<InvoiceSettings>) => {
    setStatus(undefined);
    setS({ ...s, ...patch });
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setStatus(undefined);
    if (!PREFIX.test(s!.prefix)) {
      setError('Use up to 12 letters, numbers, - or / for the prefix.');
      return;
    }
    if (!HEX.test(s!.accentColor)) {
      setError('Enter the colour as #rrggbb, e.g. #141414.');
      return;
    }
    if (!Number.isInteger(vatRate) || vatRate < 0 || vatRate > 50) {
      setError('Enter the VAT rate as a whole number from 0 to 50.');
      return;
    }
    setSaving(true);
    try {
      setS(await adminApi.saveInvoiceSettings({ ...s!, vatRatePercent: vatRate }));
      setStatus('Saved. New and reopened invoices use these settings.');
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403
          ? 'Only admins can change invoices.'
          : err instanceof ApiError
            ? err.message
            : 'Could not save.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`${builder.layout} ${styles.appear}`}>
      <AdminForm
        onEdit={() => {
          setError(undefined);
          setStatus(undefined);
        }}
        className={builder.editor}
        onSubmit={save}
        aria-label="Invoice settings"
      >
        <section className={styles.card} aria-labelledby="inv-template">
          <h2 id="inv-template">Template</h2>
          <div role="radiogroup" aria-label="Template" className={builder.designs}>
            {TEMPLATES.map((t) => (
              <label key={t.id} className={builder.design} data-active={s.template === t.id}>
                <input
                  type="radio"
                  name="template"
                  value={t.id}
                  checked={s.template === t.id}
                  onChange={() => set({ template: t.id })}
                />
                <strong>{t.label}</strong>
                <span className={styles.muted}>{t.hint}</span>
              </label>
            ))}
          </div>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <label htmlFor="inv-language">Language</label>
              <Select
                id="inv-language"
                value={s.language}
                onValueChange={(language) => set({ language })}
                options={[
                  { value: 'sq', label: 'Shqip' },
                  { value: 'en', label: 'English' },
                  { value: 'customer', label: "The customer's language" },
                ]}
              />
            </div>
            <div className={styles.field}>
              <span id="inv-accent">Accent colour</span>
              <div className={builder.colour}>
                <input
                  type="color"
                  aria-labelledby="inv-accent"
                  value={HEX.test(s.accentColor) ? s.accentColor : '#141414'}
                  onChange={(e) => set({ accentColor: e.target.value })}
                />
                <input
                  aria-label="Invoice accent colour (hex)"
                  value={s.accentColor}
                  maxLength={7}
                  onChange={(e) => set({ accentColor: e.target.value.trim() })}
                />
              </div>
            </div>
            <div className={styles.field}>
              <label htmlFor="inv-prefix">Number prefix</label>
              <input
                id="inv-prefix"
                value={s.prefix}
                maxLength={12}
                onChange={(e) => set({ prefix: e.target.value })}
              />
              <small className={styles.muted}>
                Numbers look like {s.prefix}
                {new Date().getFullYear()}-00001 and never repeat.
              </small>
            </div>
            <div className={styles.field}>
              <label htmlFor="inv-vat">VAT rate (%)</label>
              <input
                id="inv-vat"
                value={vat}
                inputMode="numeric"
                onChange={(e) => {
                  setStatus(undefined);
                  setVat(e.target.value);
                }}
              />
              <small className={styles.muted}>Prices include VAT. Kosovo standard rate: 18.</small>
            </div>
          </div>
          <label className={styles.field}>
            <span>Footer text</span>
            <textarea
              rows={3}
              maxLength={500}
              value={s.footerText ?? ''}
              placeholder="e.g. Exchanges within 14 days with this invoice."
              onChange={(e) => set({ footerText: e.target.value || null })}
            />
          </label>
        </section>

        <section className={styles.card} aria-labelledby="inv-fields">
          <h2 id="inv-fields">What the invoice shows</h2>
          <div className={styles.grid2}>
            {FIELDS.map((f) => (
              <label key={f.key} className={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={s.show[f.key]}
                  onChange={(e) => set({ show: { ...s.show, [f.key]: e.target.checked } })}
                />
                <span>{f.label}</span>
              </label>
            ))}
          </div>
        </section>

        <FormFooter error={error} success={status}>
          <button type="submit" className={styles.primary} disabled={saving}>
            Save invoice settings
          </button>
        </FormFooter>
      </AdminForm>
      <aside className={builder.preview} aria-label="Preview">
        <iframe title="Invoice preview" className={builder.frame} sandbox="" srcDoc={html} />
      </aside>
    </div>
  );
}
