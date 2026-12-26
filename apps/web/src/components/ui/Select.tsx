import type { ComponentProps } from 'react';
import styles from './Select.module.css';

export interface SelectOption<V extends string = string> {
  value: V;
  label: string;
  disabled?: boolean;
}

/**
 * The one dropdown. It is the browser's own select with a styled list, so
 * forms, labels, the keyboard and screen readers work without extra
 * JavaScript, and phones open their own picker. Everything a <select> takes
 * (name, defaultValue, disabled, id, aria-label) passes through. The closed
 * box takes its size from where it stands.
 */
export function Select<V extends string = string>({
  options,
  onValueChange,
  onChange,
  onKeyDown,
  className,
  ...rest
}: Omit<ComponentProps<'select'>, 'children' | 'value' | 'defaultValue' | 'multiple' | 'size'> & {
  options: readonly SelectOption<V>[];
  value?: V;
  defaultValue?: V;
  onValueChange?: (value: V) => void;
}) {
  return (
    <select
      {...rest}
      className={className ? `${styles.select} ${className}` : styles.select}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        // Escape closes the open list only, not the dialog around it.
        if (e.key === 'Escape' && isOpen(e.currentTarget)) {
          e.stopPropagation();
          e.nativeEvent.stopImmediatePropagation();
        }
      }}
      onChange={(e) => {
        onChange?.(e);
        onValueChange?.(e.target.value as V);
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function isOpen(select: HTMLSelectElement) {
  try {
    return select.matches(':open');
  } catch {
    return false; // an older browser: its own list handles Escape itself
  }
}
