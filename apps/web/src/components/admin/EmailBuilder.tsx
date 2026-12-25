'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import {
  adminApi,
  type CustomerEmailKind,
  type EmailDesign,
  type EmailLook,
  type EmailTemplate,
} from '@/lib/admin-api';
import { FormFooter } from './Message';
import styles from './admin.module.css';
import builder from './EmailBuilder.module.css';
import { DetailSkeleton } from './TableSkeleton';

const KIND_LABELS: Record<CustomerEmailKind, string> = {
  ORDER_CONFIRMATION: 'Order confirmed',
  ORDER_SHIPPED: 'Order shipped',
  ORDER_DELIVERED: 'Order delivered',
  ORDER_CANCELLED: 'Order cancelled',
  LOYALTY_REWARD: 'Loyalty code',
  WELCOME: 'Welcome',
  PASSWORD_RESET: 'Password reset',
  BACK_IN_STOCK: 'Back in stock',
};

/** Emails that cannot be switched off: a code the admin sends by hand, and reset links. */
const ALWAYS_ON: CustomerEmailKind[] = ['LOYALTY_REWARD', 'PASSWORD_RESET'];

const DESIGNS: { id: EmailDesign; label: string; hint: string }[] = [
  { id: 'classic', label: 'Classic', hint: 'Warm paper background, framed card' },
  { id: 'minimal', label: 'Minimal', hint: 'All white, thin accent line' },
  { id: 'bold', label: 'Bold', hint: 'Accent-colour header band' },
];

const HEX = /^#[0-9a-fA-F]{6}$/;
type Locale = 'en' | 'sq';
type Field = 'subject' | 'body';
const key = (k: CustomerEmailKind, l: Locale) => `${k}/${l}`;

const errorText = (err: unknown, fallback: string) =>
  err instanceof ApiError && err.status === 403
    ? 'Only admins can change emails.'
    : err instanceof ApiError
      ? err.message
      : fallback;

/** Settings builder for customer emails: look, wording per language, preview, test. */
export function EmailBuilder() {
  const [templates, setTemplates] = useState<Record<string, EmailTemplate>>();
  const [look, setLook] = useState<EmailLook>();
  const [kind, setKind] = useState<CustomerEmailKind>('ORDER_CONFIRMATION');
  const [locale, setLocale] = useState<Locale>('en');
  const [drafts, setDrafts] = useState<Record<string, { subject: string; body: string }>>({});
  const [preview, setPreview] = useState<{ subject: string; html: string }>();
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  /** The card whose button was clicked: the outcome shows there. */
  const [area, setArea] = useState<'look' | 'text'>('text');
  const [busy, setBusy] = useState(false);
  const lastField = useRef<Field>('body');
  const refs = {
    subject: useRef<HTMLInputElement>(null),
    body: useRef<HTMLTextAreaElement>(null),
  };

  useEffect(() => {
    adminApi
      .emailOverview()
      .then((o) => {
        setTemplates(Object.fromEntries(o.templates.map((t) => [key(t.kind, t.locale), t])));
        setLook(o.look);
      })
      .catch(() => setError('Could not load emails.'));
  }, []);

  const current = templates?.[key(kind, locale)];
  const draft = drafts[key(kind, locale)] ?? current;

  // Live preview of unsaved changes, debounced.
  useEffect(() => {
    if (!draft || !look) return;
    const lookOk = HEX.test(look.accentColor);
    const t = setTimeout(() => {
      adminApi
        .previewEmail({
          kind,
          locale,
          subject: draft.subject.trim() || undefined,
          body: draft.body.trim() || undefined,
          ...(lookOk
            ? {
                look: {
                  design: look.design,
                  accentColor: look.accentColor,
                  footerNote: look.footerNote,
                },
              }
            : {}),
        })
        .then(setPreview)
        .catch(() => undefined);
    }, 400);
    return () => clearTimeout(t);
  }, [kind, locale, draft, look]);

  if (!templates || !look || !current || !draft) {
    return error ? (
      <p role="alert" className={styles.error}>
        {error}
      </p>
    ) : (
      <DetailSkeleton />
    );
  }

  const edit = (field: Field, value: string) => {
    setStatus(undefined);
    setError(undefined);
    setDrafts((d) => ({ ...d, [key(kind, locale)]: { ...draft, [field]: value } }));
  };

  function insert(placeholder: string) {
    const field = lastField.current;
    const el = refs[field].current;
    const text = draft![field];
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const token = `{${placeholder}}`;
    edit(field, text.slice(0, start) + token + text.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function run(where: typeof area, fn: () => Promise<string>, fallback: string) {
    setArea(where);
    setBusy(true);
    setError(undefined);
    setStatus(undefined);
    try {
      setStatus(await fn());
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  const saveTemplate = () =>
    run(
      'text',
      async () => {
        const saved = await adminApi.saveEmailTemplate(kind, locale, {
          subject: draft.subject,
          body: draft.body,
        });
        setTemplates((t) => ({
          ...t,
          [key(kind, locale)]: { ...current, ...saved, custom: true },
        }));
        return 'Saved. The next email uses this text.';
      },
      'Could not save the email.',
    );

  const resetTemplate = () =>
    run(
      'text',
      async () => {
        await adminApi.resetEmailTemplate(kind, locale);
        const o = await adminApi.emailOverview();
        setTemplates(Object.fromEntries(o.templates.map((t) => [key(t.kind, t.locale), t])));
        setDrafts((d) => {
          const next = { ...d };
          delete next[key(kind, locale)];
          return next;
        });
        return 'Back to the built-in text.';
      },
      'Could not reset the email.',
    );

  const saveLook = () =>
    run(
      'look',
      async () => {
        if (!HEX.test(look.accentColor)) throw new Error('bad colour');
        setLook(await adminApi.saveEmailLook(look));
        return 'Look saved for all emails.';
      },
      'Enter the colour as #rrggbb, e.g. #141414.',
    );

  const sendTest = () =>
    run(
      'text',
      async () => {
        const { to } = await adminApi.sendTestEmail(kind, locale);
        return `Test sent to ${to}. It arrives in a minute.`;
      },
      'Could not send the test.',
    );

  const enabled = !look.disabled.includes(kind);
  const dirty = draft.subject !== current.subject || draft.body !== current.body;

  return (
    <div className={`${builder.layout} ${styles.appear}`}>
      <div className={builder.editor}>
        <section className={styles.card} aria-labelledby="look-title">
          <h2 id="look-title">Look</h2>
          <div role="radiogroup" aria-label="Design" className={builder.designs}>
            {DESIGNS.map((d) => (
              <label key={d.id} className={builder.design} data-active={look.design === d.id}>
                <input
                  type="radio"
                  name="design"
                  value={d.id}
                  checked={look.design === d.id}
                  onChange={() => setLook({ ...look, design: d.id })}
                />
                <span
                  className={builder.swatch}
                  data-design={d.id}
                  style={{
                    ['--accent' as string]: HEX.test(look.accentColor)
                      ? look.accentColor
                      : '#141414',
                  }}
                  aria-hidden="true"
                >
                  <span />
                </span>
                <strong>{d.label}</strong>
                <span className={styles.muted}>{d.hint}</span>
              </label>
            ))}
          </div>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <span id="accent-label">Accent colour</span>
              <div className={builder.colour}>
                <input
                  type="color"
                  aria-labelledby="accent-label"
                  value={HEX.test(look.accentColor) ? look.accentColor : '#141414'}
                  onChange={(e) => setLook({ ...look, accentColor: e.target.value })}
                />
                <input
                  aria-label="Accent colour (hex)"
                  value={look.accentColor}
                  maxLength={7}
                  onChange={(e) => setLook({ ...look, accentColor: e.target.value.trim() })}
                />
              </div>
            </div>
            <label className={styles.field}>
              <span>Footer note (optional)</span>
              <input
                value={look.footerNote ?? ''}
                maxLength={300}
                placeholder="e.g. Free alterations in store."
                onChange={(e) => setLook({ ...look, footerNote: e.target.value || null })}
              />
            </label>
          </div>
          <FormFooter {...(area === 'look' ? { error, success: status } : {})}>
            <button type="button" className={styles.primary} onClick={saveLook} disabled={busy}>
              Save look
            </button>
          </FormFooter>
        </section>

        <section className={styles.card} aria-labelledby="text-title">
          <h2 id="text-title">Wording</h2>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <label htmlFor="email-kind">Email</label>
              <select
                id="email-kind"
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as CustomerEmailKind);
                  setStatus(undefined);
                }}
              >
                {(Object.keys(KIND_LABELS) as CustomerEmailKind[]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                    {look.disabled.includes(k) && !ALWAYS_ON.includes(k) ? ' (off)' : ''}
                  </option>
                ))}
              </select>
            </div>
            {!ALWAYS_ON.includes(kind) && (
              <label className={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) =>
                    setLook({
                      ...look,
                      disabled: e.target.checked
                        ? look.disabled.filter((k) => k !== kind)
                        : [...look.disabled, kind],
                    })
                  }
                />
                <span>Send this email</span>
              </label>
            )}
          </div>
          {!ALWAYS_ON.includes(kind) && !enabled && (
            <p className={styles.muted}>
              Switched off: customers won&apos;t get this email. Save the look to apply.
            </p>
          )}
          <div
            className={`${styles.tabs} ${styles.segmented}`}
            role="tablist"
            aria-label="Language"
          >
            {(
              [
                ['en', 'English'],
                ['sq', 'Shqip'],
              ] as const
            ).map(([l, label]) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={locale === l}
                className={styles.tab}
                onClick={() => setLocale(l)}
              >
                {label}
                {templates[key(kind, l)]?.custom ? ' · edited' : ''}
              </button>
            ))}
          </div>
          <label className={styles.field}>
            <span>Subject</span>
            <input
              ref={refs.subject}
              value={draft.subject}
              maxLength={200}
              onFocus={() => (lastField.current = 'subject')}
              onChange={(e) => edit('subject', e.target.value)}
            />
          </label>
          <label className={styles.field}>
            <span>Message</span>
            <textarea
              ref={refs.body}
              rows={6}
              value={draft.body}
              maxLength={2000}
              onFocus={() => (lastField.current = 'body')}
              onChange={(e) => edit('body', e.target.value)}
            />
          </label>
          <div role="group" aria-label="Placeholders" className={builder.chips}>
            <span className={styles.muted}>Insert:</span>
            {current.placeholders.map((p) => (
              <button
                key={p}
                type="button"
                className={builder.chip}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(p)}
              >
                {`{${p}}`}
              </button>
            ))}
          </div>
          <p className={styles.muted}>
            Order lines, totals and the delivery address are added below your message automatically.
          </p>
          <FormFooter {...(area === 'text' ? { error, success: status } : {})}>
            <button type="button" className={styles.primary} onClick={saveTemplate} disabled={busy}>
              Save email
            </button>
            <button
              type="button"
              className={styles.secondary}
              onClick={resetTemplate}
              disabled={busy || !current.custom}
            >
              Reset to default
            </button>
            <button type="button" className={styles.secondary} onClick={sendTest} disabled={busy}>
              Send me a test
            </button>
            {dirty && <span className={`${styles.muted} ${styles.appear}`}>Unsaved changes</span>}
          </FormFooter>
        </section>
      </div>

      <aside className={builder.preview} aria-label="Preview">
        <p className={styles.muted}>
          <strong>Subject:</strong> {preview?.subject ?? '…'}
        </p>
        <iframe
          title="Email preview"
          className={builder.frame}
          sandbox=""
          srcDoc={preview?.html ?? ''}
        />
      </aside>
    </div>
  );
}
