'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import styles from './InvoiceViewer.module.css';

export interface LoadedInvoice {
  invoiceNumber: string;
  html: string;
}

/**
 * Shows an invoice document in an isolated frame. Printing prints just the
 * frame, and "Save as PDF" in the print dialog gives the PDF.
 */
export function InvoiceViewer({
  load,
  labels,
  printClass = 'btn btn-dark',
}: {
  load: () => Promise<LoadedInvoice>;
  labels: { print: string; loading: string; failed: string };
  printClass?: string;
}) {
  const [invoice, setInvoice] = useState<LoadedInvoice>();
  const [error, setError] = useState<string>();
  const frame = useRef<HTMLIFrameElement>(null);

  // Loads once per page; `load` is a fresh closure each render.
  useEffect(() => {
    load()
      .then(setInvoice)
      .catch((err) =>
        setError(err instanceof ApiError && err.status !== 500 ? err.message : labels.failed),
      );
  }, []);

  if (error) {
    return (
      <p role="alert" className={styles.error}>
        {error}
      </p>
    );
  }
  if (!invoice) {
    return (
      <div className={styles.skeleton} aria-busy="true" aria-label={labels.loading}>
        <span />
        <span />
        <span />
      </div>
    );
  }

  return (
    <div className={`${styles.wrap} fade-in`}>
      <div className={styles.bar}>
        <strong>{invoice.invoiceNumber}</strong>
        <button
          type="button"
          className={printClass}
          onClick={() => {
            frame.current?.contentWindow?.focus();
            frame.current?.contentWindow?.print();
          }}
        >
          {labels.print}
        </button>
      </div>
      <iframe
        ref={frame}
        title={invoice.invoiceNumber}
        className={styles.frame}
        // No scripts run inside; same-origin only so the parent can print it.
        sandbox="allow-same-origin allow-modals"
        srcDoc={invoice.html}
      />
    </div>
  );
}
