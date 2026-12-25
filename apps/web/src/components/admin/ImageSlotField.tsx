'use client';

import { useEffect, useId, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { ApiError } from '@/lib/api';
import { uploadProductImage } from '@/lib/admin-api';
import { ratioLabel, sizeAdvice, type ImageSlot, type SizeAdvice } from '@/lib/image-slots';
import { Collapse } from './Collapse';
import styles from './ImageSlotField.module.css';

export interface Focus {
  x: number;
  y: number;
}

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/**
 * One photo slot: upload (or paste a URL), the recommended size and shape,
 * advice on the uploaded photo, a focus point and live crop previews for
 * every screen the slot appears on.
 */
export function ImageSlotField({
  slot,
  value,
  onChange,
  focus,
  onFocusChange,
}: {
  slot: ImageSlot;
  value: string | null;
  onChange: (url: string | null) => void;
  focus?: Focus;
  onFocusChange?: (f: Focus) => void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [size, setSize] = useState<{ width: number; height: number }>();

  // Photos picked earlier: read their size in the browser for the advice.
  useEffect(() => {
    if (!value) return setSize(undefined); // removed: its advice goes too
    if (!('Image' in window)) return;
    const img = new window.Image();
    img.onload = () => setSize({ width: img.naturalWidth, height: img.naturalHeight });
    img.src = value;
  }, [value]);

  const advice: SizeAdvice | null = size ? sizeAdvice(slot, size) : null;
  const note = advice && advice.level !== 'ok' ? advice : undefined;
  const f = focus ?? { x: 50, y: 50 };
  const position = `${f.x}% ${f.y}%`;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(undefined);
    try {
      const res = await uploadProductImage(file);
      setSize({ width: res.width, height: res.height });
      onChange(res.url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The photo could not be uploaded.');
    } finally {
      setBusy(false);
    }
  }

  function pick(e: MouseEvent<HTMLDivElement>) {
    if (!onFocusChange) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    onFocusChange({
      x: clamp(((e.clientX - r.left) / r.width) * 100),
      y: clamp(((e.clientY - r.top) / r.height) * 100),
    });
  }

  function nudge(e: KeyboardEvent<HTMLDivElement>) {
    if (!onFocusChange) return;
    const step = e.shiftKey ? 1 : 5;
    const moves: Record<string, Focus> = {
      ArrowLeft: { x: f.x - step, y: f.y },
      ArrowRight: { x: f.x + step, y: f.y },
      ArrowUp: { x: f.x, y: f.y - step },
      ArrowDown: { x: f.x, y: f.y + step },
    };
    const next = moves[e.key];
    if (!next) return;
    e.preventDefault();
    onFocusChange({ x: clamp(next.x), y: clamp(next.y) });
  }

  return (
    <fieldset className={styles.slot}>
      <legend>{slot.label}</legend>
      <p className={styles.spec}>
        Recommended {slot.width}×{slot.height} px ({ratioLabel(slot)}), JPEG or WebP. {slot.hint}
      </p>

      <div className={styles.inputs}>
        <label className={styles.upload}>
          <span>{busy ? 'Uploading…' : value ? 'Replace photo' : 'Upload photo'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/heic"
            aria-label={`Upload ${slot.label}`}
            disabled={busy}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        <label className={styles.url} htmlFor={`${id}-url`}>
          <span>or photo address</span>
          <input
            id={`${id}-url`}
            value={value ?? ''}
            placeholder="https://… or /media/…"
            onChange={(e) => onChange(e.target.value.trim() || null)}
          />
        </label>
        {value && (
          <button type="button" className={styles.clear} onClick={() => onChange(null)}>
            Remove
          </button>
        )}
      </div>

      <div>
        <Collapse open={!!error}>
          <p role="alert" className={styles.error}>
            {error}
          </p>
        </Collapse>
        <Collapse open={!!note}>
          <p role="status" className={note?.level === 'warn' ? styles.warn : styles.info}>
            {note?.message}
          </p>
        </Collapse>
      </div>

      <Collapse open={!!value}>
        {value && (
          <div className={styles.preview}>
            {onFocusChange && (
              <div className={styles.pickerWrap}>
                <span className={styles.caption}>
                  Focus point: click the subject (arrow keys move it)
                </span>
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Focus point"
                  aria-valuetext={`${f.x}% from left, ${f.y}% from top`}
                  aria-valuenow={f.x}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className={styles.picker}
                  onClick={pick}
                  onKeyDown={nudge}
                >
                  <img src={value} alt="" />
                  <span className={styles.dot} style={{ left: `${f.x}%`, top: `${f.y}%` }} />
                </div>
              </div>
            )}
            <div className={styles.frames}>
              {slot.frames.map((fr) => (
                <figure key={fr.label} className={styles.frame}>
                  <div
                    role="img"
                    aria-label={`${fr.label} crop`}
                    className={styles.crop}
                    style={{
                      aspectRatio: `${fr.width} / ${fr.height}`,
                      backgroundImage: `url("${value.replace(/"/g, '%22')}")`,
                      backgroundPosition: position,
                    }}
                  />
                  <figcaption>
                    {fr.label} · {fr.width}×{fr.height}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        )}
      </Collapse>
    </fieldset>
  );
}
