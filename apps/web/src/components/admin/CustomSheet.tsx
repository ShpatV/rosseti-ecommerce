'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getDictionary } from '@/i18n/dictionaries';
import { adminApi } from '@/lib/admin-api';
import { formatDay } from '@/lib/admin-custom';
import { adminKeys, useAdminQuery } from '@/lib/admin-query';
import { CustomDesign } from './CustomDesign';
import { CustomFile } from './CustomFile';
import { CustomPeople } from './CustomPeople';
import { DetailSkeleton } from './TableSkeleton';
import styles from './admin.module.css';
import own from './Custom.module.css';

const c = getDictionary('en').custom;
const labels = c.measure as Record<string, string>;

/** One page for the workshop: the design, the measurements and room to write. No prices. */
export function CustomSheet({ id }: { id: string }) {
  const { data: r, isError } = useAdminQuery(adminKeys.customRequest(id), () =>
    adminApi.getCustom(id),
  );
  if (isError && !r) return <p className={styles.error}>Could not load the request.</p>;
  if (!r) return <DetailSkeleton />;
  const m = r.measurements;
  const rows: [string, string | number | undefined][] = [
    ...r.measurementFields.map((k): [string, number | undefined] => [
      `${labels[k] ?? k} (cm)`,
      m.values[k],
    ]),
    ['Height (cm)', m.heightCm],
    ['Weight (kg)', m.weightKg],
    ['Usual size', m.usualSize],
    ['Fit', m.fit && c.fits[m.fit]],
  ];
  return (
    <>
      <div className={styles.toolbar} style={{ alignItems: 'center' }}>
        <Link href={`/admin/custom/${id}`} className={styles.secondary}>
          <ArrowLeft size={16} aria-hidden />
          Back to the request
        </Link>
        <button type="button" className={styles.primary} onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>
      <article className={own.sheet}>
        <header className={own.sheetHead}>
          <div>
            <h1>
              {r.requestNumber} · {c.garments[r.garment]}
              {r.quantity > 1 ? ` × ${r.quantity}` : ''}
            </h1>
            <span>
              {r.customerName}, {r.customerPhone}
            </span>
          </div>
          {r.wantedBy && <strong>Needed by {formatDay(r.wantedBy)}</strong>}
        </header>
        <div className={own.sheetCols}>
          <CustomDesign request={r} />
          <div>
            <h2>Measurements</h2>
            <table>
              <tbody>
                {rows.map(([label, value]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{typeof value === 'number' ? String(value).replace('.', ',') : value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {r.people && <CustomPeople people={r.people} />}
        {(r.notes || r.staffNote) && (
          <div>
            <h2>Notes</h2>
            {r.notes && <p className={own.quote}>{r.notes}</p>}
            {r.staffNote && <p className={own.quote}>{r.staffNote}</p>}
          </div>
        )}
        {r.files.length > 0 && (
          <ul className={own.files}>
            {r.files.map((f) => (
              <CustomFile key={f.id} requestId={id} file={f} />
            ))}
          </ul>
        )}
      </article>
    </>
  );
}
