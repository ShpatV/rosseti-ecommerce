'use client';

import { useState } from 'react';
import { ApiError, isStaleEdit } from '@/lib/api';
import {
  assistantApi,
  LIVE_VALUES,
  type AdminAnswer,
  type AnswerDraft,
  type MissedQuestion,
} from '@/lib/admin-assistant';
import { invalidateAdmin } from '@/lib/admin-query';
import { AdminForm } from './AdminForm';
import { ConfirmButton } from './ConfirmButton';
import { FormFooter } from './Message';
import { notify } from './Toaster';
import styles from './admin.module.css';

const lines = (text: string) => [
  ...new Set(
    text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
  ),
];

/** One saved answer in both languages, with the other ways shoppers ask for it. */
export function ChatbotAnswerForm(props: {
  draft: AnswerDraft;
  answer?: AdminAnswer;
  miss?: MissedQuestion;
  onClose: () => void;
}) {
  const { answer, miss, onClose } = props;
  const [draft, setDraft] = useState(props.draft);
  const [wordings, setWordings] = useState({
    en: props.draft.wordingsEn.join('\n'),
    sq: props.draft.wordingsSq.join('\n'),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const set = (patch: Partial<AnswerDraft>) => setDraft((d) => ({ ...d, ...patch }));

  async function done(text: string) {
    notify(text);
    await invalidateAdmin('assistant');
    onClose();
  }

  function failed(err: unknown) {
    setError(
      isStaleEdit(err)
        ? 'Someone else changed this answer while you were editing. Copy your text, go back and open it again.'
        : err instanceof ApiError && err.status < 500
          ? err.message
          : 'Could not save.',
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    const body = { ...draft, wordingsEn: lines(wordings.en), wordingsSq: lines(wordings.sq) };
    try {
      if (answer) await assistantApi.update(answer.id, answer.version, body);
      else await assistantApi.create(body, miss?.id);
      await done('Saved. The chat uses it right away.');
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    try {
      await assistantApi.remove(answer!.id);
      await done('Answer deleted.');
    } catch (err) {
      failed(err);
    }
  }

  return (
    <AdminForm
      className={styles.card}
      onSubmit={save}
      onEdit={() => setError(undefined)}
      aria-label={answer ? 'Edit answer' : 'New answer'}
    >
      <h2>{answer ? 'Edit answer' : 'New answer'}</h2>
      {miss && (
        <p className={styles.muted}>
          For the question “{miss.question}”. It leaves the list when you save.
        </p>
      )}
      <div className={styles.grid2}>
        {(['Sq', 'En'] as const).map((lang) => {
          const name = lang === 'Sq' ? 'Albanian' : 'English';
          const key = lang === 'Sq' ? 'sq' : 'en';
          return (
            <div key={lang} className={styles.grid2} style={{ gridTemplateColumns: '1fr' }}>
              <label className={styles.field}>
                <span>Question ({name})</span>
                <input
                  required
                  maxLength={200}
                  value={draft[`question${lang}`]}
                  onChange={(e) => set({ [`question${lang}`]: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                <span>Answer ({name})</span>
                <textarea
                  required
                  rows={6}
                  maxLength={1500}
                  value={draft[`answer${lang}`]}
                  onChange={(e) => set({ [`answer${lang}`]: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                <span>Other ways to ask it ({name})</span>
                <textarea
                  rows={5}
                  value={wordings[key]}
                  onChange={(e) => setWordings((w) => ({ ...w, [key]: e.target.value }))}
                />
                <small>One per line. Small typing mistakes and missing ë or ç are fine.</small>
              </label>
            </div>
          );
        })}
      </div>
      <p className={styles.muted}>
        These fill in by themselves from Settings, so they are never out of date:{' '}
        {LIVE_VALUES.map((v) => `{${v}}`).join(', ')}. A sentence is left out when its value is not
        set.
      </p>
      <label className={styles.field}>
        <span>Page to link to (optional)</span>
        <input
          value={draft.linkHref ?? ''}
          maxLength={200}
          pattern="/(?!/)[\w\-\/?=&.#]*"
          data-format="Use a page of the shop, e.g. /pages/returns"
          placeholder="/pages/returns"
          onChange={(e) => set({ linkHref: e.target.value || null })}
        />
      </label>
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={draft.suggested}
          onChange={(e) => set({ suggested: e.target.checked })}
        />
        <span>Show as a button when the chat opens (the first 6 are shown)</span>
      </label>
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={draft.published}
          onChange={(e) => set({ published: e.target.checked })}
        />
        <span>Use this answer</span>
      </label>
      <FormFooter error={error}>
        <button type="submit" className={styles.primary} disabled={busy}>
          Save
        </button>
        <button type="button" className={styles.secondary} onClick={onClose}>
          Back
        </button>
        {answer && (
          <ConfirmButton confirm="Delete for good" disabled={busy} onConfirm={remove}>
            Delete
          </ConfirmButton>
        )}
      </FormFooter>
    </AdminForm>
  );
}
