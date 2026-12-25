'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import styles from './Feedback.module.css';

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Height and fade shared by everything that opens in place. */
function useOpening() {
  const still = useReducedMotion();
  const closed = { height: 0, opacity: 0, overflow: 'hidden' };
  return {
    initial: closed,
    // Overflow opens up at the end, so focus rings and menus inside are not cut off.
    animate: { height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } },
    exit: closed,
    transition: still ? { duration: 0 } : { duration: 0.26, ease: EASE },
  };
}

/** Opens and closes in place: the page below glides instead of jumping. */
export function Collapse({
  open,
  appear = false,
  children,
}: {
  open: boolean;
  /** Also ease in when it is already open on the first render. */
  appear?: boolean;
  children: React.ReactNode;
}) {
  const opening = useOpening();
  return (
    <AnimatePresence initial={appear}>
      {open && (
        <motion.div className={styles.collapse} {...opening}>
          <div className={styles.inner}>{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** One entry of a list inside <AnimatePresence initial={false}>: grows in, folds away. */
export function CollapseItem({
  as = 'li',
  children,
  ...rest
}: {
  as?: 'li' | 'div';
  children: React.ReactNode;
  className?: string;
  'aria-label'?: string;
}) {
  const opening = useOpening();
  const Item = as === 'li' ? motion.li : motion.div;
  return (
    <Item {...rest} {...opening}>
      <div className={styles.inner}>{children}</div>
    </Item>
  );
}
