'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import styles from './NavigationProgress.module.css';

const START_EVENT = 'rks:navigation-start';
/** A navigation that never lands (e.g. an error) must not leave the bar running. */
const GIVE_UP_MS = 12_000;

/** For code that navigates with router.push/replace instead of a link. */
export function startNavigationProgress() {
  window.dispatchEvent(new Event(START_EVENT));
}

/**
 * A thin bar along the top while the next page loads. The current page stays
 * on screen until the new one is ready, so there is no blank flash; the bar
 * (and html[data-navigating], for dimming) says that something is happening.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const giveUp = useRef<ReturnType<typeof setTimeout>>(undefined);

  const finish = () => {
    clearTimeout(giveUp.current);
    document.documentElement.removeAttribute('data-navigating');
    setState((s) => (s === 'loading' ? 'done' : s));
  };

  // The URL changed: the new page is on screen.
  useEffect(finish, [pathname, search]);

  useEffect(() => {
    const start = () => {
      clearTimeout(giveUp.current);
      giveUp.current = setTimeout(finish, GIVE_UP_MS);
      document.documentElement.setAttribute('data-navigating', '');
      setState('loading');
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        return; // same page (or just a #hash)
      }
      start();
    };
    // Capture phase: runs before the link's own handler takes over the click.
    document.addEventListener('click', onClick, true);
    window.addEventListener(START_EVENT, start);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener(START_EVENT, start);
      clearTimeout(giveUp.current);
    };
  }, []);

  return (
    <div
      className={styles.bar}
      data-state={state}
      data-testid="nav-progress"
      aria-hidden
      onTransitionEnd={() => state === 'done' && setState('idle')}
    />
  );
}
