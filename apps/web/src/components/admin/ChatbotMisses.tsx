'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { assistantApi, type AdminAnswer, type MissedQuestion } from '@/lib/admin-assistant';
import { formatDateTime } from '@/lib/admin-orders';
import { invalidateAdmin } from '@/lib/admin-query';
import { notify } from './Toaster';
import styles from './admin.module.css';

/** Questions the chat could not answer, the most asked first. This is how it learns. */
export function ChatbotMisses({
  misses,
  failed,
  answers,
  onAnswer,
}: {
  misses: MissedQuestion[] | undefined;
  failed: boolean;
  answers: AdminAnswer[];
  onAnswer: (miss: MissedQuestion) => void;
}) {
  const [busy, setBusy] = useState<string>();

  async function run(id: string, work: () => Promise<unknown>, success: string) {
    setBusy(id);
    try {
      await work();
      notify(success);
    } catch (err) {
      notify(
        err instanceof ApiError && err.status === 404
          ? 'Someone else has already handled this question.'
          : 'Could not save.',
        'error',
      );
    } finally {
      await invalidateAdmin('assistant');
      setBusy(undefined);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="chatbot-misses">
      <h2 id="chatbot-misses">Questions without an answer{misses && ` (${misses.length})`}</h2>
      {failed && !misses && (
        <p role="alert" className={styles.error}>
          Could not load the questions.
        </p>
      )}
      {misses?.length === 0 && (
        <p className={styles.muted}>
          Nothing here. When the chat does not know something, the question shows up here so you can
          teach it the answer.
        </p>
      )}
      {!!misses?.length && (
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Question</th>
                <th>Asked</th>
                <th>Last time</th>
                <th>Teach the chat</th>
              </tr>
            </thead>
            <tbody>
              {misses.map((m) => (
                <tr key={m.id}>
                  <td data-label="Question">{m.question}</td>
                  <td data-label="Asked">{m.count}×</td>
                  <td data-label="Last time">{formatDateTime(m.lastAt)}</td>
                  <td data-label="Teach the chat">
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.secondary}
                        aria-label={`Write an answer for “${m.question}”`}
                        disabled={busy === m.id}
                        onClick={() => onAnswer(m)}
                      >
                        Write an answer
                      </button>
                      <select
                        className={styles.input}
                        aria-label={`Use a saved answer for “${m.question}”`}
                        value=""
                        disabled={busy === m.id || !answers.length}
                        onChange={(e) =>
                          run(
                            m.id,
                            () => assistantApi.teach(m.id, e.target.value, m.locale),
                            'Learned. The chat now gives that answer to this question.',
                          )
                        }
                      >
                        <option value="">Use a saved answer…</option>
                        {answers.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.questionEn}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={styles.secondary}
                        aria-label={`Ignore “${m.question}”`}
                        disabled={busy === m.id}
                        onClick={() =>
                          run(m.id, () => assistantApi.dismiss(m.id), 'Question removed.')
                        }
                      >
                        Ignore
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
