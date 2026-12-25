'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import admin from './admin.module.css';
import styles from './Feedback.module.css';

/**
 * For steps that cannot be undone: the first click asks, the second does it.
 * The safe answer takes the button's place and the focus, so a double click
 * or a second Enter changes nothing.
 */
export function ConfirmButton(props: {
  children: React.ReactNode;
  /** Accessible name of the first button when the text alone is not enough. */
  label?: string;
  confirm: string;
  keep?: string;
  disabled?: boolean;
  onConfirm: () => void | Promise<unknown>;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await props.onConfirm();
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  if (!asking) {
    return (
      <button
        type="button"
        className={admin.danger}
        aria-label={props.label}
        disabled={props.disabled}
        onClick={() => setAsking(true)}
      >
        {props.children}
      </button>
    );
  }
  return (
    <motion.span
      className={styles.confirm}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      <button
        type="button"
        className={admin.secondary}
        autoFocus
        disabled={busy}
        onClick={() => setAsking(false)}
      >
        {props.keep ?? 'Keep it'}
      </button>
      <button
        type="button"
        className={admin.danger}
        disabled={busy || props.disabled}
        onClick={confirm}
      >
        {props.confirm}
      </button>
    </motion.span>
  );
}
