'use client';

import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import type { Locale } from '@/i18n/config';
import { assistantApi, type TryResult } from '@/lib/admin-assistant';
import type { AssistantReply } from '@/lib/assistant';
import { formatPrice } from '@/lib/money';
import { invalidateAdmin } from '@/lib/admin-query';
import { AdminForm } from './AdminForm';
import { FormFooter } from './Message';
import styles from './admin.module.css';

/** What Gemini did, when it had a part in it. */
const AI_NOTES: Partial<Record<TryResult['ai'], string>> = {
  understood: 'Gemini worked out what the question means. The answer is your own.',
  remembered: 'Gemini understood this question before, so it was not asked again.',
  'no-idea': 'Gemini did not find a match either.',
  limit: 'Gemini was not asked: the limit for this month is reached.',
  failed: 'Gemini did not answer. Check the key and the billing of the Google account.',
};

/** Asks the chat as a shopper would, also while it is off. Nothing is saved. */
export function ChatbotTry() {
  const [question, setQuestion] = useState('');
  const [locale, setLocale] = useState<Locale>('sq');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [reply, setReply] = useState<TryResult>();

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      setReply(await assistantApi.tryIt(question.trim(), locale));
      await invalidateAdmin('assistant'); // the number of Gemini questions used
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
          <Select
            value={locale}
            onValueChange={setLocale}
            options={[
              { value: 'sq', label: 'Albanian' },
              { value: 'en', label: 'English' },
            ]}
          />
        </label>
      </div>
      <FormFooter error={error}>
        <button type="submit" className={styles.secondary} disabled={busy}>
          Ask
        </button>
      </FormFooter>
      <div role="status">
        {reply && (
          <>
            <Result reply={reply.reply} />
            {AI_NOTES[reply.ai] && <p className={styles.muted}>{AI_NOTES[reply.ai]}</p>}
          </>
        )}
      </div>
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
