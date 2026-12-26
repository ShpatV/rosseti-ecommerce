'use client';

import { useState } from 'react';
import type { Locale } from '@/i18n/config';
import { assistantApi } from '@/lib/admin-assistant';
import type { AssistantReply } from '@/lib/assistant';
import { formatPrice } from '@/lib/money';
import { AdminForm } from './AdminForm';
import { FormFooter } from './Message';
import styles from './admin.module.css';

/** Asks the chat as a shopper would, also while it is off. Nothing is saved. */
export function ChatbotTry() {
  const [question, setQuestion] = useState('');
  const [locale, setLocale] = useState<Locale>('sq');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [reply, setReply] = useState<AssistantReply>();

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      setReply(await assistantApi.tryIt(question.trim(), locale));
    } catch {
      setReply(undefined);
      setError('Could not ask the chat.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminForm className={styles.card} onSubmit={ask} aria-label="Try it">
      <h2>Try it</h2>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Ask like a shopper</span>
          <input
            required
            pattern=".*\S.*"
            data-format="Write a question."
            maxLength={300}
            placeholder="Kostum i zi 50"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Shop language</span>
          <select value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
            <option value="sq">Albanian</option>
            <option value="en">English</option>
          </select>
        </label>
      </div>
      <FormFooter error={error}>
        <button type="submit" className={styles.secondary} disabled={busy}>
          Ask
        </button>
      </FormFooter>
      <div role="status">{reply && <Result reply={reply} />}</div>
    </AdminForm>
  );
}

function Result({ reply }: { reply: AssistantReply }) {
  if (reply.kind === 'unknown') {
    return <p>It does not know this one. A shopper would get your phone and Instagram.</p>;
  }
  if (reply.kind === 'answer') return <p style={{ whiteSpace: 'pre-line' }}>{reply.text}</p>;
  return (
    <>
      <p>
        {reply.exact
          ? `${reply.total} in stock:`
          : `Nothing fits exactly. ${reply.total} come close:`}
      </p>
      <ul>
        {reply.items.map((p) => (
          <li key={p.slug}>
            {p.name}, {formatPrice(p.priceCents)}
          </li>
        ))}
      </ul>
    </>
  );
}
