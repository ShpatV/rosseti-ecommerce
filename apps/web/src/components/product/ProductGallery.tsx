'use client';

import Image from 'next/image';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import { playOut } from '@/components/ui/motion';
import { format } from '@/i18n/dictionaries';
import { useChosenColor } from './ChosenColor';
import styles from './ProductGallery.module.css';

type Photo = { url: string; alt: string; color?: string | null };

/**
 * Product photos. Phones: swipe (scroll-snap) with dots. Desktop: thumbnails
 * beside one large photo that zooms under the cursor. Either opens a
 * full-screen viewer with swipe, arrows, keyboard and tap-to-zoom.
 * The first photo is the LCP element, so it loads with priority.
 */
export function ProductGallery({
  images,
  name,
  label,
}: {
  images: Photo[];
  name: string;
  /** Accessible name for the gallery, already translated. */
  label?: string;
}) {
  const { t } = useI18n();
  const g = t.gallery;
  const list = images.length ? images : [{ url: '/placeholder.svg', alt: name }];
  const total = list.length;
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const openers = useRef<(HTMLButtonElement | null)[]>([]);

  const go = useCallback(
    (i: number, smooth = true) => {
      const next = (i + total) % total;
      setIndex(next);
      const el = track.current;
      el?.scrollTo?.({ left: next * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    },
    [total],
  );

  // Choosing a colour shows its photo, if the team marked one with it.
  const { color } = useChosenColor();
  useEffect(() => {
    if (!color) return;
    const i = list.findIndex((img) => img.color === color);
    if (i >= 0) go(i);
    // Only when the choice changes: the shopper may then browse freely.
  }, [color]);

  // Swiping the track updates the counter, dots and thumbnails.
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index && i >= 0 && i < total) setIndex(i);
  };

  const closeViewer = (at: number) => {
    setViewer(false);
    go(at, false);
    // Back to where the shopper was.
    requestAnimationFrame(() => openers.current[at]?.focus());
    openers.current[at]?.focus();
  };

  return (
    <div className={styles.gallery} aria-label={label ?? `${name} images`} role="region">
      {total > 1 && (
        <div className={styles.thumbs} role="group" aria-label={g.choose}>
          {list.map((img, i) => (
            <button
              key={img.url}
              type="button"
              className={styles.thumb}
              aria-label={format(g.photoOf, { n: i + 1, total })}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => go(i)}
            >
              <Image
                src={img.url}
                alt=""
                fill
                sizes="80px"
                unoptimized={img.url.endsWith('.svg')}
              />
            </button>
          ))}
        </div>
      )}

      <div className={styles.stage}>
        <div ref={track} className={styles.track} onScroll={onScroll}>
          {list.map((img, i) => (
            <div key={img.url} className={styles.slide} aria-hidden={i !== index || undefined}>
              <ZoomOnHover>
                <Image
                  src={img.url}
                  alt={img.alt || name}
                  fill
                  sizes="(min-width: 900px) 630px, 100vw"
                  priority={i === 0}
                  unoptimized={img.url.endsWith('.svg')}
                  quality={i === 0 ? 85 : undefined}
                  className={styles.img}
                />
              </ZoomOnHover>
              <button
                ref={(el) => {
                  openers.current[i] = el;
                }}
                type="button"
                tabIndex={i === index ? 0 : -1}
                className={styles.open}
                aria-label={format(g.openFull, { n: i + 1 })}
                onClick={() => {
                  setIndex(i);
                  setViewer(true);
                }}
              />
            </div>
          ))}
        </div>

        {total > 1 && (
          <>
            <button
              type="button"
              className={`${styles.arrow} ${styles.prev}`}
              aria-label={g.previous}
              onClick={() => go(index - 1)}
            >
              <Icon name="previous" size={22} />
            </button>
            <button
              type="button"
              className={`${styles.arrow} ${styles.next}`}
              aria-label={g.next}
              onClick={() => go(index + 1)}
            >
              <Icon name="next" size={22} />
            </button>
            <p className={styles.counter} aria-live="polite">
              {format(g.photoOf, { n: index + 1, total })}
            </p>
            <div className={styles.dots} aria-hidden>
              {list.map((img, i) => (
                <span key={img.url} data-active={i === index || undefined} />
              ))}
            </div>
          </>
        )}
      </div>

      {viewer && <Lightbox photos={list} name={name} start={index} onClose={closeViewer} />}
    </div>
  );
}

/** Desktop (fine pointer): the photo zooms 2x and follows the cursor. */
function ZoomOnHover({ children }: { children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--zx', `${((e.clientX - r.left) / r.width) * 100}%`);
    ref.current.style.setProperty('--zy', `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  return (
    <div
      ref={ref}
      className={styles.zoom}
      data-zoom={on || undefined}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOn(true)}
      onPointerLeave={() => setOn(false)}
      onPointerMove={move}
    >
      {children}
    </div>
  );
}

function Lightbox({
  photos,
  name,
  start,
  onClose,
}: {
  photos: Photo[];
  name: string;
  start: number;
  onClose: (index: number) => void;
}) {
  const { t } = useI18n();
  const g = t.gallery;
  const total = photos.length;
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const touch = useRef<number | null>(null);

  const close = () => playOut([[dialog.current, { opacity: 0 }]], () => onClose(i));
  const show = (n: number) => {
    setZoom(false);
    setI((n + total) % total);
  };

  useEffect(() => {
    closeBtn.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(i + 1);
    else if (e.key === 'ArrowLeft') show(i - 1);
    else if (e.key === 'Tab') {
      // Keep focus inside the viewer.
      const items = dialog.current?.querySelectorAll<HTMLElement>('button');
      if (!items?.length) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  const photo = photos[i]!;
  return createPortal(
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={name}
      className={styles.lightbox}
      onKeyDown={onKey}
      onTouchStart={(e) => {
        touch.current = e.touches.length === 1 ? e.touches[0]!.clientX : null;
      }}
      onTouchEnd={(e) => {
        if (touch.current === null || zoom) return;
        const dx = e.changedTouches[0]!.clientX - touch.current;
        if (Math.abs(dx) > 50) show(dx < 0 ? i + 1 : i - 1);
        touch.current = null;
      }}
    >
      <div className={styles.lbBar}>
        <p className={styles.lbCount}>{format(g.photoOf, { n: i + 1, total })}</p>
        <button
          type="button"
          className={styles.lbButton}
          onClick={() => setZoom((z) => !z)}
          aria-label={zoom ? g.zoomOut : g.zoomIn}
        >
          <Icon name={zoom ? 'minus' : 'plus'} size={22} />
        </button>
        <button
          ref={closeBtn}
          type="button"
          className={styles.lbButton}
          aria-label={g.close}
          onClick={close}
        >
          <Icon name="close" size={22} />
        </button>
      </div>
      <div
        className={styles.lbStage}
        data-zoom={zoom || undefined}
        onClick={() => setZoom((z) => !z)}
      >
        <Image
          key={photo.url}
          src={photo.url}
          alt={photo.alt || name}
          fill
          sizes="100vw"
          quality={90}
          unoptimized={photo.url.endsWith('.svg')}
          className={`${styles.lbImg} fade-in`}
        />
      </div>
      {total > 1 && (
        <>
          <button
            type="button"
            className={`${styles.lbArrow} ${styles.prev}`}
            aria-label={g.previous}
            onClick={() => show(i - 1)}
          >
            <Icon name="previous" size={22} />
          </button>
          <button
            type="button"
            className={`${styles.lbArrow} ${styles.next}`}
            aria-label={g.next}
            onClick={() => show(i + 1)}
          >
            <Icon name="next" size={22} />
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}
