'use client';

import type { ReactNode } from 'react';
import { Collapse } from './Collapse';
import admin from './admin.module.css';
import styles from './Feedback.module.css';

type Tone = 'error' | 'success' | 'info';

/** A message that eases in where it belongs and eases out when it is gone. */
export function Message({
  tone = 'error',
  className,
  children,
}: {
  tone?: Tone;
  /** Space around it; it opens and closes together with the message. */
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Collapse open={!!children}>
      <div className={className ?? styles.block}>
        <div
          role={tone === 'error' ? 'alert' : 'status'}
          className={styles.message}
          data-tone={tone}
        >
          {children}
        </div>
      </div>
    </Collapse>
  );
}

/**
 * The end of a form: its buttons, then the outcome below them. The buttons
 * never move under the pointer, and there is one message at a time.
 */
export function FormFooter({
  error,
  success,
  children,
}: {
  error?: ReactNode;
  success?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className={admin.actions}>{children}</div>
      <Message className={styles.footerMessage}>{error}</Message>
      <Message tone="success" className={styles.footerMessage}>
        {error ? undefined : success}
      </Message>
    </div>
  );
}
