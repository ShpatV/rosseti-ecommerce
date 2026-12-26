'use client';

import { useState } from 'react';
import { ConfirmDialog } from './Dialog';
import admin from './admin.module.css';

/** For steps that cannot be undone: the button asks, the dialog does it. */
export function ConfirmButton(props: {
  children: string;
  /** Accessible name of the first button when the text alone is not enough. */
  label?: string;
  /** The question; "Delete?" from the button's own text when left out. */
  title?: string;
  text?: string;
  confirm: string;
  keep?: string;
  disabled?: boolean;
  onConfirm: () => void | Promise<unknown>;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button
        type="button"
        className={admin.danger}
        aria-label={props.label}
        disabled={props.disabled}
        onClick={() => setAsking(true)}
      >
        {props.children}
      </button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={props.title ?? `${props.children}?`}
        text={props.text}
        confirm={props.confirm}
        keep={props.keep}
        disabled={props.disabled}
        onConfirm={props.onConfirm}
      />
    </>
  );
}
