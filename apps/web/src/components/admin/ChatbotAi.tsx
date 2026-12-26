'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { assistantApi, type AiStatus, type AssistantSettings } from '@/lib/admin-assistant';
import { adminKeys, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { AdminForm } from './AdminForm';
import { useStaff } from './AdminShell';
import { FormFooter } from './Message';
import { notify } from './Toaster';
import styles from './admin.module.css';

/** Gemini: switch and limits. It only reads questions; answers stay the shop's own. */
export function ChatbotAi() {
  const settings = useAdminQuery(adminKeys.assistantSettings, assistantApi.settings);
  const status = useAdminQuery(adminKeys.assistantAi, assistantApi.aiStatus);
  if (!settings.data || !status.data) return null; // the card above says when loading failed
  // Saved elsewhere on this page (the on/off switch): start from the new values.
  return (
    <AiForm key={JSON.stringify(settings.data)} settings={settings.data} status={status.data} />
  );
}

function AiForm({ settings, status }: { settings: AssistantSettings; status: AiStatus }) {
  const isAdmin = useStaff()?.role === 'ADMIN';
  const [on, setOn] = useState(settings.aiEnabled);
  const [perDay, setPerDay] = useState(String(settings.aiPerVisitorDay));
  const [perMonth, setPerMonth] = useState(String(settings.aiPerMonth));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await assistantApi.saveSettings({
        ...settings,
        aiEnabled: on,
        aiPerVisitorDay: Number(perDay),
        aiPerMonth: Number(perMonth),
      });
      notify('Saved.');
      await invalidateAdmin('assistant');
    } catch (err) {
      setError(err instanceof ApiError && err.status < 500 ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminForm
      className={styles.card}
      onSubmit={save}
      onEdit={() => setError(undefined)}
      aria-label="Gemini"
    >
      <h2>Gemini, for difficult questions</h2>
      <p className={styles.muted}>
        When your answers and products do not match a question, Google’s Gemini can work out what
        the shopper means. It only picks one of your answers or a product search, so it cannot
        invent prices or stock.
      </p>
      {!status.hasKey && (
        <p className={styles.muted}>
          There is no Google key on the server yet, so Gemini cannot be used. The chat works without
          it.
        </p>
      )}
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={on}
          // Without a key it can still be switched off.
          disabled={!isAdmin || (!status.hasKey && !settings.aiEnabled)}
          onChange={(e) => setOn(e.target.checked)}
        />
        <span>Let Gemini read questions the chat does not understand</span>
      </label>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Questions a day for one shopper</span>
          <input
            type="number"
            required
            min={1}
            max={1000}
            step={1}
            disabled={!isAdmin}
            value={perDay}
            onChange={(e) => setPerDay(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Questions a month for the whole shop</span>
          <input
            type="number"
            required
            min={0}
            max={100000}
            step={1}
            disabled={!isAdmin}
            value={perMonth}
            onChange={(e) => setPerMonth(e.target.value)}
          />
        </label>
      </div>
      <p className={styles.muted}>
        Used this month: {status.usedThisMonth} of {settings.aiPerMonth} questions. Past a limit the
        chat goes on without Gemini.
      </p>
      <FormFooter error={error}>
        <button type="submit" className={styles.secondary} disabled={busy || !isAdmin}>
          Save Gemini settings
        </button>
      </FormFooter>
    </AdminForm>
  );
}
