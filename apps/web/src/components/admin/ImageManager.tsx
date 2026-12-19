'use client';

import Image from 'next/image';
import { useId, useState } from 'react';
import { ApiError } from '@/lib/api';
import { uploadProductImage } from '@/lib/admin-api';
import styles from './admin.module.css';

export interface ImageItem {
  url: string;
  alt: string;
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif';

/** Product photos: upload, order (first is the main photo), alt text, remove. */
export function ImageManager(props: {
  images: ImageItem[];
  defaultAlt: string;
  onChange: (images: ImageItem[]) => void;
}) {
  const { images, onChange } = props;
  const inputId = useId();
  const [progress, setProgress] = useState<string>();
  const [errors, setErrors] = useState<string[]>([]);
  const [link, setLink] = useState('');

  const move = (from: number, to: number) => {
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange(next);
  };

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files];
    const failed: string[] = [];
    let current = images;
    for (const [i, file] of list.entries()) {
      setProgress(`Uploading ${i + 1} of ${list.length}…`);
      try {
        const { url } = await uploadProductImage(file);
        current = [...current, { url, alt: props.defaultAlt }];
        onChange(current);
      } catch (e) {
        failed.push(`${file.name}: ${e instanceof ApiError ? e.message : 'upload failed'}`);
      }
    }
    setProgress(undefined);
    setErrors(failed);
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
        The first photo is the main photo. JPEG, PNG, WebP, AVIF or HEIC. Camera details such as
        location are removed when you upload.
      </p>
      {images.length > 0 && (
        <ol className={styles.imageGrid}>
          {images.map((img, i) => (
            <li key={`${img.url}-${i}`} className={styles.imageItem}>
              <div className={styles.thumb}>
                <Image src={img.url} alt={img.alt} fill sizes="160px" unoptimized />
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
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={i === 0}
                  aria-label={`Move photo ${i + 1} earlier`}
                  onClick={() => move(i, i - 1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={i === images.length - 1}
                  aria-label={`Move photo ${i + 1} later`}
                  onClick={() => move(i, i + 1)}
                >
                  →
                </button>
                <button
                  type="button"
                  className={styles.danger}
                  aria-label={`Remove photo ${i + 1}`}
                  onClick={() => onChange(images.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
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
      {progress && (
        <p role="status" className={styles.muted}>
          {progress}
        </p>
      )}
      {errors.length > 0 && (
        <div role="alert" className={styles.error}>
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}
    </fieldset>
  );
}
