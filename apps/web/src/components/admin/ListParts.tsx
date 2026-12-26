'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import styles from './admin.module.css';

/** Search box above a list; the label is read out and shown as the hint. */
export function SearchField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={styles.search}>
      <span className={styles.visuallyHidden}>{props.label}</span>
      <Search size={16} aria-hidden />
      <input
        type="search"
        className={styles.input}
        placeholder={props.label}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </label>
  );
}

/** Small picture at the start of a row. */
export function Thumb({ url, children }: { url?: string | null; children?: ReactNode }) {
  return (
    <span
      aria-hidden
      className={styles.rowThumb}
      style={url ? { backgroundImage: `url("${url.replace(/"/g, '%22')}")` } : undefined}
    >
      {!url && children}
    </span>
  );
}

/** Page x of y, at the foot of a table. */
export function Pager(props: { page: number; totalPages: number; onPage: (page: number) => void }) {
  if (props.totalPages <= 1) return null;
  return (
    <div className={styles.pager}>
      <span>
        Page {props.page} of {props.totalPages}
      </span>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          disabled={props.page <= 1}
          onClick={() => props.onPage(props.page - 1)}
        >
          <ChevronLeft size={16} aria-hidden />
          Previous
        </button>
        <button
          type="button"
          className={styles.secondary}
          disabled={props.page >= props.totalPages}
          onClick={() => props.onPage(props.page + 1)}
        >
          Next
          <ChevronRight size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}
