'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import type { Garment, LogoPlace, LogoSize, MeasureMethod, Step } from '@/lib/custom-made';
import styles from './CustomBuilder.module.css';

/** The design in words, for the review step and the private request page. */
export function DesignSummary({
  garment,
  fabricName,
  styles: chosen,
  initials,
  logo,
  method,
  methodLabel,
  methodNote,
  files,
  onEdit,
}: {
  garment: Garment;
  /** null = the tailor helps to choose. */
  fabricName: string | null;
  styles: Record<string, string>;
  initials: string | null;
  logo: { place: LogoPlace; size: LogoSize } | null;
  method: MeasureMethod;
  /** Other words for `method`, for staff. */
  methodLabel?: string;
  /** The visit day, or how many people. */
  methodNote?: string;
  files: string[];
  onEdit?: (step: Step) => void;
}) {
  const { t } = useI18n();
  const c = t.custom;
  const choices = c.choices as Record<string, Record<string, string>>;
  const other = garment === 'OTHER';
  // In the builder's order: a stored design comes back with its keys shuffled.
  const details = Object.entries(c.groups)
    .filter(([g]) => chosen[g])
    .map(([g, label]) => [label, choices[g]?.[chosen[g]!] ?? chosen[g]!]);
  const personal = [
    initials && `“${initials}”`,
    logo &&
      `Logo: ${[!other && c.places[logo.place], c.sizes[logo.size]].filter(Boolean).join(', ')}`,
    ...files,
  ].filter(Boolean);

  const rows: { step: Step; label: string; value: React.ReactNode }[] = [
    { step: 'garment', label: c.steps.garment, value: c.garments[garment] },
    ...(other
      ? []
      : [
          {
            step: 'fabric' as const,
            label: c.steps.fabric,
            value: fabricName ?? c.helpChoose,
          },
        ]),
    ...(details.length
      ? [
          {
            step: 'style' as const,
            label: c.steps.style,
            value: details.map(([g, k]) => (
              <span key={g} className={styles.line}>
                {g}: {k}
              </span>
            )),
          },
        ]
      : []),
    {
      step: 'personal',
      label: c.steps.personal,
      value: personal.length
        ? personal.map((p, i) => (
            <span key={i} className={styles.line}>
              {p}
            </span>
          ))
        : '–',
    },
    {
      step: 'measure',
      label: c.steps.measure,
      value: [
        methodLabel ??
          (method === 'COPY' || method === 'TEAM' ? c.methodsMore[method] : c.methods[method]),
        methodNote,
      ]
        .filter(Boolean)
        .map((line) => (
          <span key={line} className={styles.line}>
            {line}
          </span>
        )),
    },
  ];
  return (
    <dl className={styles.summary}>
      {rows.map((r) => (
        <div key={r.step}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
          {onEdit && (
            <dd>
              <button
                type="button"
                className={styles.edit}
                aria-label={`${c.edit}: ${r.label}`}
                onClick={() => onEdit(r.step)}
              >
                {c.edit}
              </button>
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}
