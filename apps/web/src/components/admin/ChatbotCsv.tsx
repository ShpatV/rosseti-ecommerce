'use client';

import { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { apiUrl } from '@/lib/api';
import { messageOf } from '@/lib/admin-api';
import { assistantApi, type ImportResult } from '@/lib/admin-assistant';
import { invalidateAdmin } from '@/lib/admin-query';
import styles from './admin.module.css';

const MAX_BYTES = 1024 * 1024;

/** Excel on Windows saves plain "CSV" in its old Western alphabet, not UTF-8. */
async function readText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const questions = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

/** Teaches many questions at once: download, fill in the answers in Excel, load again. */
export function ChatbotCsv() {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<ImportResult>();

  async function load(file: File) {
    setError(undefined);
    setResult(undefined);
    if (file.size > MAX_BYTES) return setError('The file is larger than 1 MB.');
    setBusy(true);
    try {
      setResult(await assistantApi.importCsv(await readText(file)));
      await invalidateAdmin('assistant');
    } catch (err) {
      setError(messageOf(err, 'Could not load the file.'));
    } finally {
      setBusy(false);
      // So the same file can be chosen again after a correction.
      if (input.current) input.current.value = '';
    }
  }

  return (
    <section className={styles.card} aria-labelledby="chatbot-csv">
      <h2 id="chatbot-csv">Teach many questions at once</h2>
      <p className={styles.muted}>
        Download the list and open it in Excel. Next to each question without an answer, write the
        saved answer it belongs to, exactly as in the list (for example “How much is delivery?”).
        Save it as CSV and load it here. The chat learns from it right away.
      </p>
      <div className={styles.actions}>
        <a href={apiUrl('/v1/admin/assistant/questions.csv')} className={styles.secondary} download>
          <Download size={16} aria-hidden />
          Download questions
        </a>
        <button
          type="button"
          className={styles.secondary}
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? 'Loading…' : 'Load a CSV'}
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          hidden
          aria-label="Questions CSV"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
          }}
        />
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div role="status">{result && <Result result={result} />}</div>
    </section>
  );
}

function Result({ result: r }: { result: ImportResult }) {
  return (
    <>
      <p>
        The chat learned {questions(r.added)}.
        {r.known > 0 && ` It already knew ${questions(r.known)}.`}
      </p>
      {r.unanswered > 0 && (
        <p className={styles.muted}>{questions(r.unanswered)} had no answer next to it.</p>
      )}
      {r.invalid > 0 && (
        <p className={styles.muted}>
          {questions(r.invalid)} could not be read. The language must be sq or en, and a question
          can have up to 200 letters.
        </p>
      )}
      {r.full > 0 && (
        <p className={styles.muted}>
          {questions(r.full)} did not fit: an answer can have up to 200 per language.
        </p>
      )}
      {r.missingAnswers.length > 0 && (
        <p className={styles.error}>
          There is no saved answer called: {r.missingAnswers.join(', ')}
        </p>
      )}
    </>
  );
}
