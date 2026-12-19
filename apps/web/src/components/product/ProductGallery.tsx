import Image from 'next/image';
import styles from './ProductGallery.module.css';

/**
 * Mobile: horizontal swipe with scroll-snap (no JS). Desktop: stacked images.
 * The first image is the LCP element, so it loads with priority.
 */
export function ProductGallery({
  images,
  name,
  label,
}: {
  images: { url: string; alt: string }[];
  name: string;
  /** Accessible name for the gallery, already translated. */
  label?: string;
}) {
  const list = images.length ? images : [{ url: '/placeholder.svg', alt: name }];
  return (
    <div className={styles.gallery} aria-label={label ?? `${name} images`}>
      {list.map((img, i) => (
        <div key={img.url} className={styles.slide}>
          <Image
            src={img.url}
            alt={img.alt || name}
            fill
            sizes="(min-width: 900px) 55vw, 100vw"
            priority={i === 0}
            unoptimized={img.url.endsWith('.svg')}
            quality={i === 0 ? 85 : undefined}
            className={styles.img}
          />
        </div>
      ))}
    </div>
  );
}
