'use client';

import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ElementType,
} from 'react';

type Variant = 'rise' | 'fade' | 'wipe' | 'doors';

type RevealProps<T extends ElementType> = {
  as?: T;
  variant?: Variant;
  /** Delay in ms, for staggering siblings. */
  delay?: number;
} & Omit<ComponentPropsWithoutRef<T>, 'as'>;

/**
 * Reveals its content once as it scrolls into view. The hidden state lives in
 * CSS (`[data-reveal]:not([data-shown])`) and only applies when scripting is
 * on and motion is allowed, so content is never lost without JavaScript.
 */
export function Reveal<T extends ElementType = 'div'>({
  as,
  variant = 'rise',
  delay,
  style,
  children,
  ...rest
}: RevealProps<T>) {
  const Tag: ElementType = as ?? 'div';
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window.IntersectionObserver !== 'function') {
      setShown(true);
      return;
    }
    const io = new window.IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      data-reveal={variant}
      data-shown={shown ? '' : undefined}
      style={delay ? { ...style, '--reveal-delay': `${delay}ms` } : style}
      {...rest}
    >
      {children}
    </Tag>
  );
}
