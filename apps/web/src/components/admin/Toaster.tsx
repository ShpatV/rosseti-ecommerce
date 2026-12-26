'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { EASE } from './Collapse';
import styles from './Feedback.module.css';

interface Toast {
  tone: 'success' | 'error';
  text: string;
}

let current: Toast | undefined;
const listeners = new Set<() => void>();
const set = (next: Toast | undefined) => {
  current = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/**
 * Says how an action went when there is no form beside it (a row in a list, or
 * a page that is left). A new toast replaces the last one, so they never pile
 * up; the same message again only stays longer.
 */
export function notify(text: string, tone: Toast['tone'] = 'success') {
  set({ text, tone }); // a new object restarts the timer
}
export const dismissToast = () => set(undefined);

const SHOW_MS = { success: 4000, error: 8000 };

export function Toaster() {
  const toast = useSyncExternalStore(
    subscribe,
    () => current,
    () => undefined,
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(dismissToast, SHOW_MS[toast.tone]);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className={styles.toaster}>
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            // Same text: same element, so a repeat does not flash.
            key={`${toast.tone} ${toast.text}`}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={styles.toast}
            data-tone={toast.tone}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            {toast.tone === 'error' ? (
              <CircleAlert size={18} aria-hidden />
            ) : (
              <CircleCheck size={18} aria-hidden />
            )}
            <p>{toast.text}</p>
            <button
              type="button"
              className={styles.close}
              aria-label="Close message"
              onClick={dismissToast}
            >
              <X size={16} aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
