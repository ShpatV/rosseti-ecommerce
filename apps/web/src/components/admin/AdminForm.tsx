'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Collapse } from './Collapse';
import styles from './Feedback.module.css';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
interface Problem {
  control: Control;
  /** The field around the control: the message goes at its end. */
  field: HTMLElement;
  text: string;
  open: boolean;
}

/** What is wrong with a field, in words. `data-format` on the input describes its pattern. */
function explain(el: Control): string {
  const v = el.validity;
  if (v.valueMissing) return el instanceof HTMLSelectElement ? 'Choose one.' : 'Fill this in.';
  if (v.typeMismatch && el.type === 'email') return 'Enter an email like name@example.com.';
  if (v.typeMismatch && el.type === 'url') return 'Enter the full address, starting with https://';
  if (v.patternMismatch && el.dataset.format) return el.dataset.format;
  if (el instanceof HTMLInputElement) {
    if (v.rangeUnderflow) return `Enter ${el.min} or more.`;
    if (v.rangeOverflow) return `Enter ${el.max} or less.`;
  }
  return el.validationMessage || 'Check this field.';
}

/**
 * A form that shows what is wrong under the field itself instead of in the
 * browser's pop-up. Rules stay on the inputs (required, type, pattern, min);
 * a message leaves as soon as its field is edited.
 */
export function AdminForm({
  onEdit,
  children,
  ...rest
}: Omit<React.ComponentProps<'form'>, 'onInvalidCapture' | 'onChange'> & {
  /** Any field was edited: the moment to clear the outcome of the last save. */
  onEdit?: () => void;
}) {
  const [problems, setProblems] = useState<Problem[]>([]);

  function onInvalid(e: React.FormEvent<HTMLFormElement>) {
    const control = e.target as Control;
    e.preventDefault(); // no browser pop-up
    const form = e.currentTarget;
    const field = control.closest('label') ?? control.parentElement;
    if (!field) return;
    if (form.querySelector(':invalid:not(fieldset)') === control) control.focus();
    control.setAttribute('aria-invalid', 'true');
    const next = { control, field, text: explain(control), open: true };
    setProblems((now) => [...now.filter((p) => p.control !== control), next]);
  }

  function onChange(e: React.FormEvent<HTMLFormElement>) {
    const control = e.target as Control;
    if (problems.some((p) => p.open && p.control === control)) {
      control.removeAttribute('aria-invalid');
      setProblems((now) => now.map((p) => (p.control === control ? { ...p, open: false } : p)));
    }
    onEdit?.();
  }

  return (
    <form {...rest} onInvalidCapture={onInvalid} onChange={onChange}>
      {children}
      {problems.map((p) => createPortal(<FieldMessage {...p} />, p.field, keyOf(p.control)))}
    </form>
  );
}

function FieldMessage({ open, text }: { open: boolean; text: string }) {
  return (
    <Collapse open={open} appear>
      <span className={styles.fieldMessage}>{text}</span>
    </Collapse>
  );
}

const keys = new WeakMap<Control, string>();
let made = 0;
function keyOf(control: Control) {
  if (!keys.has(control)) keys.set(control, `field-${++made}`);
  return keys.get(control)!;
}
