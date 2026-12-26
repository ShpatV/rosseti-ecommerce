'use client';

import { useRef, useState, type ReactNode } from 'react';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Dialog as Base } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import admin from './admin.module.css';
import styles from './Dialog.module.css';

/**
 * A form or panel over the page: centred on a computer, a sheet from the
 * bottom on a phone. A click beside it does not close it, so nothing typed is
 * lost by accident; Escape, the cross and Cancel do.
 */
export function Dialog(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <Base.Root
      open={props.open}
      onOpenChange={(open) => !open && props.onClose()}
      disablePointerDismissal
    >
      <Base.Portal>
        <Base.Backdrop className={styles.backdrop} />
        <Base.Popup className={styles.popup} data-wide={props.wide || undefined}>
          <Base.Title className={styles.title}>{props.title}</Base.Title>
          {props.description && (
            <Base.Description className={styles.description}>{props.description}</Base.Description>
          )}
          <div className={styles.body}>{props.children}</div>
          {/* Last, so the first field gets the focus. */}
          <Base.Close className={styles.close} aria-label="Close">
            <X size={18} aria-hidden />
          </Base.Close>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}

/** "Are you sure?" The safe answer has the focus, so a second Enter changes nothing. */
export function ConfirmDialog(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  text?: ReactNode;
  confirm: string;
  keep?: string;
  disabled?: boolean;
  onConfirm: () => void | Promise<unknown>;
}) {
  const keep = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await props.onConfirm();
    } finally {
      setBusy(false);
      props.onClose();
    }
  }

  return (
    <AlertDialog.Root open={props.open} onOpenChange={(open) => !open && !busy && props.onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={styles.backdrop} />
        <AlertDialog.Popup className={styles.popup} data-small initialFocus={keep}>
          <AlertDialog.Title className={styles.title}>{props.title}</AlertDialog.Title>
          <AlertDialog.Description className={styles.description}>
            {props.text ?? 'This cannot be undone.'}
          </AlertDialog.Description>
          <div className={styles.footer}>
            <AlertDialog.Close ref={keep} className={admin.secondary} disabled={busy}>
              {props.keep ?? 'Keep it'}
            </AlertDialog.Close>
            <button
              type="button"
              className={admin.destructive}
              disabled={busy || props.disabled}
              onClick={confirm}
            >
              {props.confirm}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
