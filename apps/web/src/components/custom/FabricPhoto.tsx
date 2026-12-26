'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { playOut } from '@/components/ui/motion';
import { format } from '@/i18n/dictionaries';
import type { CustomFabric } from '@/lib/custom-made';
import { FabricSwatch } from './GarmentPreview';
import styles from './CustomBuilder.module.css';

/** The cloth: its photo, or a drawing of the colour and pattern until there is one. */
export function FabricPhoto({
  fabric,
  sizes,
  scale,
}: {
  fabric: Pick<CustomFabric, 'color' | 'pattern' | 'imageUrl'>;
  sizes: string;
  /** Enlarges the drawing; photos fill the box anyway. */
  scale?: number;
}) {
  const [failed, setFailed] = useState(false);
  if (!fabric.imageUrl || failed) {
    return <FabricSwatch color={fabric.color} pattern={fabric.pattern} scale={scale} />;
  }
  return (
    <Image
      src={fabric.imageUrl}
      alt=""
      fill
      sizes={sizes}
      className={styles.photo}
      onError={() => setFailed(true)}
    />
  );
}

/** The button on a fabric that opens it large, with the way to choose it. */
export function FabricZoom({
  fabric,
  note,
  onChoose,
}: {
  fabric: CustomFabric;
  note: string;
  onChoose: () => void;
}) {
  const { t } = useI18n();
  const c = t.custom;
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  const close = () =>
    playOut(
      [
        [dialog.current, { opacity: 0, transform: 'translateY(12px)' }],
        [dialog.current, { opacity: 0 }, { pseudoElement: '::backdrop' }],
      ],
      () => dialog.current?.close(),
    );

  return (
    <>
      <button
        type="button"
        className={styles.zoom}
        aria-label={format(c.zoom, { name: fabric.name })}
        onClick={() => setOpen(true)}
      >
        <svg
          aria-hidden
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
        >
          <path d="M12 12L16 16M5 7.5H10M7.5 5V10" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="7.5" cy="7.5" r="5.5" strokeWidth="1.5" />
        </svg>
      </button>
      {open && (
        <dialog
          ref={dialog}
          className={styles.dialog}
          aria-label={fabric.name}
          onCancel={(e) => {
            e.preventDefault(); // Escape: the same way out
            close();
          }}
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          <div className={styles.dialogBody}>
            <div className={styles.dialogPhoto}>
              <FabricPhoto fabric={fabric} sizes="(min-width: 760px) 720px, 100vw" scale={4} />
            </div>
            <p className={styles.dialogText}>
              <strong>{fabric.name}</strong>
              <span className={styles.hint}>{note}</span>
              {!fabric.imageUrl && <span className={styles.hint}>{c.zoomDrawn}</span>}
            </p>
            <div className={styles.dialogActions}>
              <button type="button" className="btn btn-outline" onClick={close}>
                {c.zoomClose}
              </button>
              <button
                type="button"
                className="btn btn-dark"
                onClick={() => {
                  onChoose();
                  close();
                }}
              >
                {c.zoomChoose}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
