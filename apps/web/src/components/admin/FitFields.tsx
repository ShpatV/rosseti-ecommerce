'use client';

import { Select } from '@/components/ui/Select';
import type { Fit } from '@/lib/catalog';
import styles from './admin.module.css';

export interface FitDraft {
  fit: Fit | '';
  height: string;
  size: string;
}
export const NO_FIT: FitDraft = { fit: '', height: '', size: '' };

const FITS: [Fit, string][] = [
  ['SLIM', 'Slim'],
  ['REGULAR', 'Regular'],
  ['TAILORED', 'Tailored'],
  ['RELAXED', 'Relaxed'],
];

export function fitBody(d: FitDraft) {
  const height = d.height.trim() ? Number(d.height) : null;
  if (height !== null && (!Number.isInteger(height) || height < 100 || height > 230)) {
    return 'Enter the model’s height in cm, from 100 to 230.';
  }
  return { fit: d.fit || null, modelHeightCm: height, modelSize: d.size.trim() || null };
}

/** Fit and what the model wears, shown under the sizes. */
export function FitFields({
  value,
  onChange,
}: {
  value: FitDraft;
  onChange: (v: FitDraft) => void;
}) {
  return (
    <section className={styles.card}>
      <h2>Fit</h2>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Fit</span>
          <Select
            value={value.fit}
            onValueChange={(fit) => onChange({ ...value, fit })}
            options={[
              { value: '', label: 'Not shown' },
              ...FITS.map(([value, label]) => ({ value, label })),
            ]}
          />
        </label>
        <label className={styles.field}>
          <span>Model’s height (cm)</span>
          <input
            inputMode="numeric"
            placeholder="187"
            value={value.height}
            onChange={(e) => onChange({ ...value, height: e.target.value })}
          />
        </label>
        <label className={styles.field}>
          <span>Size the model wears</span>
          <input
            maxLength={30}
            placeholder="M"
            value={value.size}
            onChange={(e) => onChange({ ...value, size: e.target.value })}
          />
        </label>
      </div>
      <small className={styles.muted}>
        Shown under the sizes in both languages. Empty fields are left out.
      </small>
    </section>
  );
}
