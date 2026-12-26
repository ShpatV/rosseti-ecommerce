'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import type { Message, PanelProps } from './AssistantPanel';
import styles from './Assistant.module.css';

// Downloaded on the first click, so the chat costs a page only its button.
const AssistantPanel = dynamic<PanelProps>(
  () => import('./AssistantPanel').then((m) => m.AssistantPanel),
  { ssr: false },
);

/** The chat button in the corner. The conversation lives here, so it survives closing the window. */
export function Assistant(props: Pick<PanelProps, 'suggestions' | 'ai' | 'phone' | 'instagram'>) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // The button is hidden while the window is open, so it takes the focus back once it returns.
  useEffect(() => {
    if (wasOpen.current && !open) button.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.launcher}
        aria-haspopup="dialog"
        aria-expanded={open}
        hidden={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="chat" />
        <span>{t.assistant.open}</span>
      </button>
      {open && (
        <AssistantPanel {...props} messages={messages} setMessages={setMessages} onClose={close} />
      )}
    </>
  );
}
