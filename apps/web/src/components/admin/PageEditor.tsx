'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi, type AdminInfoPage } from '@/lib/admin-api';
import { InfoText } from '@/components/info/InfoText';
import { FormFooter } from './Message';
import { AdminForm } from './AdminForm';
import styles from './admin.module.css';
import { DetailSkeleton } from './TableSkeleton';

type Lang = 'En' | 'Sq';
const LANGS: [Lang, string][] = [
  ['En', 'English'],
  ['Sq', 'Albanian'],
];

/** Edits one info page in both languages, with a live preview and lost-update protection. */
export function PageEditor({ slug }: { slug: string }) {
  const [page, setPage] = useState<AdminInfoPage | null>();
  const [draft, setDraft] = useState<AdminInfoPage>();
  const [lang, setLang] = useState<Lang>('En');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const [stale, setStale] = useState(false);

  const load = useCallback(() => {
    setError(undefined);
    setStale(false);
    adminApi
      .page(slug)
      .then((p) => {
        setPage(p);
        setDraft(p);
      })
      .catch(() => setPage(null));
  }, [slug]);

  useEffect(load, [load]);

  if (page === null) {
    return (
      <p role="alert" className={styles.error}>
        Could not load this page.{' '}
        <button type="button" className={styles.secondary} onClick={load}>
          Retry
        </button>
      </p>
    );
  }
  if (!page || !draft) return <DetailSkeleton />;

  const set = (patch: Partial<AdminInfoPage>) => {
    setDraft({ ...draft, ...patch });
    setStatus(undefined);
  };
  const dirty = JSON.stringify(draft) !== JSON.stringify(page);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(undefined);
    setStatus(undefined);
    try {
      const saved = await adminApi.savePage(slug, {
        titleEn: draft.titleEn,
        titleSq: draft.titleSq,
        bodyEn: draft.bodyEn,
        bodySq: draft.bodySq,
        published: draft.published,
        version: draft.version,
      });
      setPage(saved);
      setDraft(saved);
      setStatus(
        saved.published
          ? 'Saved. The shop shows it within a minute.'
          : 'Saved. The page is hidden from the shop within a minute.',
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === 'STALE_EDIT') {
        setStale(true);
        setError('Someone else saved this page while you were editing.');
      } else {
        setError(err instanceof ApiError ? err.message : 'Could not save.');
      }
    } finally {
      setBusy(false);
    }
  }

  const titleKey = `title${lang}` as const;
  const bodyKey = `body${lang}` as const;
  const langName = lang === 'En' ? 'English' : 'Albanian';

  return (
    <AdminForm className={`${styles.pageEditor} ${styles.appear}`} onSubmit={save} noValidate>
      <section className={styles.card}>
        <div className={`${styles.tabs} ${styles.segmented}`} role="tablist" aria-label="Language">
          {LANGS.map(([l, label]) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={lang === l}
              className={styles.tab}
              onClick={() => setLang(l)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.field}>
          <label htmlFor="page-title">Title ({langName})</label>
          <input
            id="page-title"
            className={styles.input}
            maxLength={120}
            value={draft[titleKey]}
            onChange={(e) => set({ [titleKey]: e.target.value })}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="page-body">Text ({langName})</label>
          <textarea
            id="page-body"
            className={styles.input}
            rows={16}
            maxLength={20000}
            value={draft[bodyKey]}
            aria-describedby="page-body-hint"
            onChange={(e) => set({ [bodyKey]: e.target.value })}
          />
          <p id="page-body-hint" className={styles.muted}>
            Start a line with “## ” for a heading and “- ” for a list. Leave an empty line between
            paragraphs.
          </p>
        </div>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={draft.published}
            onChange={(e) => set({ published: e.target.checked })}
          />
          <span>Show in the shop</span>
        </label>
        <FormFooter
          error={
            error && (
              <>
                {error}{' '}
                {stale && (
                  <button type="button" className={styles.secondary} onClick={load}>
                    Load their version
                  </button>
                )}
              </>
            )
          }
          success={status}
        >
          <button type="submit" className={styles.primary} disabled={busy}>
            Save
          </button>
          {dirty && !busy && (
            <span className={`${styles.muted} ${styles.appear}`}>Unsaved changes</span>
          )}
        </FormFooter>
      </section>
      <section className={styles.card} aria-label="Preview">
        <p className={styles.muted}>Preview ({langName})</p>
        <h2>{draft[titleKey]}</h2>
        <InfoText text={draft[bodyKey]} />
        <p className={styles.muted}>
          <Link href={`${lang === 'Sq' ? '/sq' : ''}/pages/${slug}`} target="_blank">
            Open the live page
          </Link>
        </p>
      </section>
    </AdminForm>
  );
}
