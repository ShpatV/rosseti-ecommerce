'use client';

import Image from 'next/image';
import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { uploadProductImage } from '@/lib/admin-api';
import { fileSize } from '@/lib/file-size';
import { IMAGE_SLOTS, ratioLabel, sizeAdvice } from '@/lib/image-slots';
import { EASE } from './Collapse';
import { Message } from './Message';
import feedback from './Feedback.module.css';
import styles from './admin.module.css';

export interface ImageItem {
  url: string;
  alt: string;
  /** The variant colour this photo shows; null = all colours. */
  color?: string | null;
}

const SLOT = IMAGE_SLOTS.product;
const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif';

/** Product photos: upload, order (first is the main photo), alt text, remove. */
export function ImageManager(props: {
  images: ImageItem[];
  defaultAlt: string;
  /** The product's colours; with two or more, each photo can be tied to one. */
  colors?: string[];
  onChange: (images: ImageItem[]) => void;
}) {
  const { images, onChange, colors = [] } = props;
  const inputId = useId();
  const [progress, setProgress] = useState<string>();
  const [errors, setErrors] = useState<string[]>([]);
  const [link, setLink] = useState('');
  /** What the last upload did: size saved, and photos that are too small. */
  const [report, setReport] = useState<string>();

  const move = (from: number, to: number) => {
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange(next);
  };

  /** The same photo keeps its element when it moves; a repeated one is counted. */
  const keyOf = (i: number) =>
    `${images[i]!.url}#${images.slice(0, i).filter((x) => x.url === images[i]!.url).length}`;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files];
    const failed: string[] = [];
    const small: string[] = [];
    let before = 0;
    let after = 0;
    setReport(undefined);
    setErrors([]);
    let current = images;
    for (const [i, file] of list.entries()) {
      setProgress(`Uploading ${i + 1} of ${list.length}…`);
      try {
        const photo = await uploadProductImage(file);
        before += photo.originalBytes ?? 0;
        after += photo.bytes ?? 0;
        if (sizeAdvice(SLOT, photo).level === 'warn') small.push(file.name);
        current = [...current, { url: photo.url, alt: props.defaultAlt }];
        onChange(current);
      } catch (e) {
        failed.push(`${file.name}: ${e instanceof ApiError ? e.message : 'upload failed'}`);
      }
    }
    setProgress(undefined);
    setErrors(failed);
    setReport(
      [
        after > 0 && after < before
          ? `Compressed from ${fileSize(before)} to ${fileSize(after)}.`
          : '',
        small.length
          ? `Smaller than recommended, so it may look soft on large screens: ${small.join(', ')}.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
  }

  function addLink() {
    const url = link.trim();
    if (!/^https:\/\/\S+$/i.test(url)) {
      setErrors(['Links must start with https://']);
      return;
    }
    onChange([...images, { url, alt: props.defaultAlt }]);
    setLink('');
    setErrors([]);
  }

  return (
    <fieldset className={styles.imageManager}>
      <legend>Photos</legend>
      <p className={styles.muted}>
        The first photo is the main photo. Best size: {SLOT.width}×{SLOT.height} px (
        {ratioLabel(SLOT)}). JPEG, PNG, WebP, AVIF or HEIC. Every upload is compressed, and camera
        details such as location are removed.
      </p>
      {images.length > 0 && (
        <ol className={styles.imageGrid}>
          <AnimatePresence initial={false} mode="popLayout">
            {images.map((img, i) => (
              <motion.li
                key={keyOf(i)}
                layout="position"
                className={styles.imageItem}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.28, ease: EASE }}
              >
                <div className={styles.thumb}>
                  <Image
                    src={img.url}
                    alt={img.alt}
                    fill
                    sizes="220px"
                    unoptimized={!img.url.startsWith('/')}
                  />
                  {i === 0 && <span className={styles.mainBadge}>Main photo</span>}
                </div>
                <label className={styles.field}>
                  <span>Description for screen readers</span>
                  <input
                    value={img.alt}
                    maxLength={200}
                    onChange={(e) =>
                      onChange(images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))
                    }
                  />
                </label>
                {(colors.length > 1 || img.color) && (
                  <label className={styles.field}>
                    <span>Shows the color</span>
                    <select
                      value={img.color ?? ''}
                      onChange={(e) =>
                        onChange(
                          images.map((x, j) =>
                            j === i ? { ...x, color: e.target.value || null } : x,
                          ),
                        )
                      }
                    >
                      <option value="">All colors</option>
                      {[...new Set([...colors, ...(img.color ? [img.color] : [])])].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={`${styles.secondary} ${styles.iconButton}`}
                    disabled={i === 0}
                    aria-label={`Move photo ${i + 1} earlier`}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowLeft size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={`${styles.secondary} ${styles.iconButton}`}
                    disabled={i === images.length - 1}
                    aria-label={`Move photo ${i + 1} later`}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowRight size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={`${styles.danger} ${styles.iconButton}`}
                    aria-label={`Remove photo ${i + 1}`}
                    onClick={() => onChange(images.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
      <div className={styles.toolbar}>
        <label htmlFor={inputId} className={styles.primary} aria-disabled={!!progress}>
          Upload photos
        </label>
        <input
          id={inputId}
          type="file"
          accept={ACCEPT}
          multiple
          className={styles.visuallyHidden}
          disabled={!!progress}
          onChange={(e) => {
            void upload(e.target.files);
            e.target.value = '';
          }}
        />
        <label className={styles.field}>
          <span>Or add by link</span>
          <input
            type="url"
            placeholder="https://"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        </label>
        <button type="button" className={styles.secondary} onClick={addLink} disabled={!link}>
          Add link
        </button>
      </div>
      <div>
        <Message tone="info" className={feedback.footerMessage}>
          {progress ?? report}
        </Message>
        <Message className={feedback.footerMessage}>
          {errors.length > 0 && errors.map((e) => <div key={e}>{e}</div>)}
        </Message>
      </div>
    </fieldset>
  );
}
