'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import {
  assistantApi,
  emptyAnswer,
  type AdminAnswer,
  type AnswerDraft,
  type MissedQuestion,
} from '@/lib/admin-assistant';
import { adminKeys, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { useStaff } from './AdminShell';
import { ChatbotAi } from './ChatbotAi';
import { ChatbotAnswerForm } from './ChatbotAnswerForm';
import { ChatbotMisses } from './ChatbotMisses';
import { ChatbotTry } from './ChatbotTry';
import { TableSkeleton } from './TableSkeleton';
import { notify } from './Toaster';
import styles from './admin.module.css';

/** What the form is open for: an answer that exists, or a new one (maybe for a missed question). */
type Editing = { draft: AnswerDraft; answer?: AdminAnswer; miss?: MissedQuestion };

const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiError && err.status < 500 ? err.message : fallback;

/** The chat assistant: switch it on, answer what it missed, edit its answers, try it. */
export function Chatbot() {
  const answers = useAdminQuery(adminKeys.assistantAnswers, assistantApi.answers);
  const misses = useAdminQuery(adminKeys.assistantMisses, assistantApi.misses);
  const [editing, setEditing] = useState<Editing>();
  const [loading, setLoading] = useState(false);
  const list = answers.data;

  if (!list) {
    return answers.isError ? (
      <p role="alert" className={styles.error}>
        Could not load the answers.
      </p>
    ) : (
      <TableSkeleton columns={3} />
    );
  }

  async function loadStarters() {
    setLoading(true);
    try {
      const { count } = await assistantApi.loadStarters();
      notify(`${count} answers added. Read them through before you switch the chat on.`);
    } catch (err) {
      notify(messageOf(err, 'Could not add the answers.'), 'error');
    } finally {
      await invalidateAdmin('assistant');
      setLoading(false);
    }
  }

  const answerMiss = (miss: MissedQuestion) =>
    setEditing({
      miss,
      draft: {
        ...emptyAnswer,
        [miss.locale === 'sq' ? 'questionSq' : 'questionEn']: miss.question.slice(0, 200),
      },
    });

  if (editing) {
    return (
      <ChatbotAnswerForm
        // Another answer starts with its own fields.
        key={editing.answer?.id ?? editing.miss?.id ?? 'new'}
        {...editing}
        onClose={() => setEditing(undefined)}
      />
    );
  }

  return (
    <>
      <OnOff hasAnswers={list.some((a) => a.published)} />
      <ChatbotMisses
        misses={misses.data}
        failed={misses.isError}
        answers={list}
        onAnswer={answerMiss}
      />
      <ChatbotAi />
      <ChatbotTry />

      <section className={styles.card} aria-labelledby="chatbot-answers">
        <div className={styles.actions}>
          <h2 id="chatbot-answers">Saved answers ({list.length})</h2>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => setEditing({ draft: emptyAnswer })}
          >
            New answer
          </button>
        </div>
        {list.length === 0 ? (
          <>
            <p className={styles.muted}>
              There are no answers yet. Start with a ready set about delivery, returns, sizes and
              the store, taken from your info pages, then change what is not right.
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.primary}
                disabled={loading}
                onClick={loadStarters}
              >
                Add the first answers
              </button>
            </div>
          </>
        ) : (
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.stackTable}`}>
              <thead>
                <tr>
                  <th>Question</th>
                  <th>In Albanian</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td data-label="Question">
                      <button
                        type="button"
                        className={styles.secondary}
                        onClick={() => setEditing({ draft: a, answer: a })}
                      >
                        {a.questionEn}
                      </button>
                    </td>
                    <td data-label="In Albanian">{a.questionSq}</td>
                    <td data-label="Status">
                      <span
                        className={`${styles.badge} ${a.published ? styles.badgeDELIVERED : styles.badgeCANCELLED}`}
                      >
                        {a.published ? (a.suggested ? 'Live, shown first' : 'Live') : 'Hidden'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function OnOff({ hasAnswers }: { hasAnswers: boolean }) {
  const staff = useStaff();
  const { data, isError } = useAdminQuery(adminKeys.assistantSettings, assistantApi.settings);
  const [busy, setBusy] = useState(false);
  const isAdmin = staff?.role === 'ADMIN';

  async function change(enabled: boolean) {
    setBusy(true);
    try {
      await assistantApi.saveSettings({ ...data!, enabled });
      notify(
        enabled
          ? 'The chat is on. It appears in the shop within a minute or two.'
          : 'The chat is off. It leaves the shop within a minute or two.',
      );
    } catch (err) {
      notify(messageOf(err, 'Could not save.'), 'error');
    } finally {
      await invalidateAdmin('assistant');
      setBusy(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="chatbot-status">
      <h2 id="chatbot-status">In the shop</h2>
      {isError && !data ? (
        <p role="alert" className={styles.error}>
          Could not load whether the chat is on.
        </p>
      ) : (
        <>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              role="switch"
              checked={data?.enabled ?? false}
              disabled={!data || busy || !isAdmin || (!data.enabled && !hasAnswers)}
              onChange={(e) => change(e.target.checked)}
            />
            <span>Show the chat to shoppers</span>
          </label>
          <p className={styles.muted}>
            {isAdmin
              ? hasAnswers
                ? data?.enabled
                  ? 'Changes to the answers are used right away.'
                  : 'While it is off you can still edit the answers and try it here.'
                : 'Add at least one answer first.'
              : 'Only an admin can switch it on or off.'}
          </p>
        </>
      )}
    </section>
  );
}
