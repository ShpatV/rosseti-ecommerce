'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './ProductRail.module.css';

/**
 * Previous and next for a row that scrolls sideways: a mouse cannot swipe.
 * Nothing shows when the whole row already fits, or on phones.
 */
export function RailArrows(props: { railId: string; previous: string; next: string }) {
  const [ends, setEnds] = useState({ start: true, end: true });

  useEffect(() => {
    const rail = document.getElementById(props.railId);
    if (!rail) return;
    const measure = () => {
      const start = rail.scrollLeft <= 2;
      const end = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
      setEnds((now) => (now.start === start && now.end === end ? now : { start, end }));
    };
    measure();
    rail.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      rail.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [props.railId]);

  function slide(direction: -1 | 1) {
    const rail = document.getElementById(props.railId);
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    rail?.scrollBy({
      left: direction * rail.clientWidth,
      behavior: still ? 'auto' : 'smooth',
    });
  }

  if (ends.start && ends.end) return null;
  return (
    <div className={styles.arrows}>
      <button
        type="button"
        aria-label={props.previous}
        disabled={ends.start}
        onClick={() => slide(-1)}
      >
        <ChevronLeft size={20} strokeWidth={1.5} aria-hidden />
      </button>
      <button type="button" aria-label={props.next} disabled={ends.end} onClick={() => slide(1)}>
        <ChevronRight size={20} strokeWidth={1.5} aria-hidden />
      </button>
    </div>
  );
}
