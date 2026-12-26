'use client';

import { useEffect, useState } from 'react';
import { customFileUrl, type AdminCustomFile } from '@/lib/admin-custom';
import styles from './Custom.module.css';

const SHOWN = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

/** The private file as a data: URL, for an <img>. Undefined until loaded, or when not a picture. */
export function useCustomFile(requestId: string, file?: AdminCustomFile) {
  const [src, setSrc] = useState<string>();
  const id = file && SHOWN.includes(file.contentType) ? file.id : undefined;
  useEffect(() => {
    if (!id) return;
    let live = true;
    fetch(customFileUrl(requestId, id), { credentials: 'include' })
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error('file'))))
      .then((blob) => {
        const reader = new FileReader();
        reader.onload = () => live && setSrc(String(reader.result));
        reader.readAsDataURL(blob);
      })
      // The download link below the picture still works.
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [requestId, id]);
  return src;
}

const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** One file the customer sent: preview and download. */
export function CustomFile({ requestId, file }: { requestId: string; file: AdminCustomFile }) {
  const src = useCustomFile(requestId, file);
  return (
    <li className={styles.file}>
      <div className={styles.thumb}>
        {src ? (
          <img src={src} alt={file.originalName} />
        ) : (
          <span>{file.originalName.split('.').pop()?.toUpperCase()}</span>
        )}
      </div>
      <strong>{file.kind === 'LOGO' ? 'Logo' : 'Inspiration'}</strong>
      <a href={customFileUrl(requestId, file.id)} download={file.originalName}>
        {file.originalName}
      </a>
      <span className={styles.small}>
        {size(file.bytes)}
        {file.width && file.height ? ` · ${file.width} × ${file.height} px` : ''}
      </span>
    </li>
  );
}
