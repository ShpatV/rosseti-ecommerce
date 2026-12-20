'use client';

import { useRef, type MouseEvent, type ReactNode } from 'react';

const EASE = 'cubic-bezier(0.65, 0, 0.15, 1)';

/**
 * A native <details> (works without JavaScript, keyboard and screen readers
 * included) whose content glides open and closed instead of jumping. The
 * height is animated with the Web Animations API; reduced motion, or a
 * browser without it, falls back to the instant native toggle.
 */
export function SmoothDetails({
  summary,
  open,
  label,
  className,
  children,
}: {
  summary: ReactNode;
  open?: boolean;
  /** Accessible name for the group, when the summary holds more than text. */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const running = useRef<Animation | null>(null);

  function onClick(e: MouseEvent<HTMLElement>) {
    const el = ref.current;
    const summaryEl = e.currentTarget;
    if (
      !el ||
      typeof el.animate !== 'function' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return; // native toggle
    }
    e.preventDefault();
    running.current?.cancel();
    const closed = summaryEl.offsetHeight;
    const from = `${el.offsetHeight}px`;
    const closing = el.open;
    if (!closing) el.open = true;
    const to = `${closing ? closed : el.scrollHeight}px`;
    el.style.overflow = 'hidden';
    const anim = el.animate({ height: [from, to] }, { duration: 420, easing: EASE });
    running.current = anim;
    anim.onfinish = () => {
      if (closing) el.open = false;
      el.style.overflow = '';
      running.current = null;
    };
    anim.oncancel = () => {
      el.style.overflow = '';
    };
  }

  return (
    <details ref={ref} open={open} role="group" aria-label={label} className={className}>
      <summary onClick={onClick}>{summary}</summary>
      {children}
    </details>
  );
}
