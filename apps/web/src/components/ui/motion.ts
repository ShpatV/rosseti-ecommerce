/** The shop's own small motion helpers: Web Animations API, no library to download. */
export const SILK = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** False with reduced motion, or where the browser cannot animate: things then happen at once. */
export const canAnimate = (el: Element | null | undefined): el is Element =>
  typeof el?.animate === 'function' &&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const leaving = new WeakSet<Element>();

/**
 * Lets a window leave before it is taken away: each part eases to its last
 * frame, then `done` runs. Closing it again on the way out changes nothing.
 */
export function playOut(
  parts: [el: Element | null, to: Keyframe, options?: KeyframeAnimationOptions][],
  done: () => void,
) {
  const main = parts[0]?.[0];
  if (!canAnimate(main)) return done();
  if (leaving.has(main)) return;
  leaving.add(main);
  const running = parts.flatMap(([el, to, options]) =>
    el ? [el.animate([to], { duration: 240, easing: SILK, fill: 'forwards', ...options })] : [],
  );
  void Promise.allSettled(running.map((a) => a.finished)).then(() => {
    leaving.delete(main);
    done();
  });
}

/** Focuses a field that needs attention and glides to it, instead of the browser's jump. */
export function focusField(el: HTMLElement | null | undefined) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView?.({ block: 'center', behavior: canAnimate(el) ? 'smooth' : 'auto' });
}
