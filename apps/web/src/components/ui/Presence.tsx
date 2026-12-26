'use client';

import {
  Children,
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useReducer,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { canAnimate, SILK } from './motion';
import styles from './Presence.module.css';

interface EaseProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'li';
  /** fold: opens and closes its height. fade: for chips, cards and layers. */
  kind?: 'fold' | 'fade';
  /** Set by <Presence>. */
  enter?: boolean;
  leaving?: boolean;
  onGone?: (el: HTMLElement) => void;
}
type Item = ReactElement<EaseProps>;

/** Items now on screen: the given ones, with those on their way out still in their place. */
function merge(before: Item[], now: Item[]): Item[] {
  const keys = new Set(now.map((i) => i.key));
  const all = [...now];
  before.forEach((item, at) => {
    if (keys.has(item.key)) return;
    // After the neighbour it stood behind, or at the start.
    const previous = before[at - 1]?.key;
    const index = previous == null ? 0 : all.findIndex((i) => i.key === previous) + 1;
    all.splice(index, 0, item);
  });
  return all;
}

/**
 * Keeps removed <Ease> children until they have left. What is there on the
 * first render just stands there; only later arrivals ease in.
 */
export function Presence({ children }: { children: ReactNode }) {
  const now = Children.toArray(children).filter((c): c is Item => isValidElement(c));
  const shown = useRef<Item[]>(null);
  /** Finished leaving since the last render. */
  const dropped = useRef(new Set<Item['key']>());
  const spots = useRef<Map<Element, DOMRect>>(null);
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  const before = shown.current;
  const items = merge(before ?? [], now);
  const present = new Set(now.map((i) => i.key));
  const known = new Set((before ?? now).map((i) => i.key));

  useLayoutEffect(() => {
    shown.current = items.filter((i) => present.has(i.key) || !dropped.current.has(i.key));
    dropped.current.clear();
    // Neighbours of an item that has just gone glide to their new place.
    spots.current?.forEach((was, el) => {
      if (!el.isConnected || !canAnimate(el)) return;
      const is = el.getBoundingClientRect();
      const [x, y] = [was.left - is.left, was.top - is.top];
      if (x || y) {
        el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
          duration: 320,
          easing: SILK,
        });
      }
    });
    spots.current = null;
  });

  const gone = (key: Item['key'], el: HTMLElement) => {
    if (el.dataset.kind === 'fade') {
      const others = [...(el.parentElement?.children ?? [])].filter((c) => c !== el);
      spots.current = new Map(others.map((c) => [c, c.getBoundingClientRect()]));
    }
    // Now, or (when nothing was animated) in the layout effect that follows.
    dropped.current.add(key);
    shown.current = (shown.current ?? []).filter((i) => i.key !== key);
    refresh();
  };

  return items.map((item) =>
    cloneElement(item, {
      enter: !known.has(item.key),
      leaving: !present.has(item.key),
      onGone: (el) => gone(item.key, el),
    }),
  );
}

const BOX = [
  'height',
  'minHeight',
  'paddingTop',
  'paddingBottom',
  'borderTopWidth',
  'borderBottomWidth',
  'marginTop',
  'marginBottom',
  'opacity',
] as const;

const measure = (el: Element, props: readonly (typeof BOX)[number][]) => {
  const style = getComputedStyle(el);
  return Object.fromEntries(props.map((p) => [p, style[p]])) as Keyframe;
};

/** Folded away, including the gap that a flex column leaves for it. */
function folded(el: Element): Keyframe {
  const parent = el.parentElement && getComputedStyle(el.parentElement);
  const gap = parent?.display.includes('flex') ? parseFloat(parent.rowGap) || 0 : 0;
  const first = !el.previousElementSibling;
  return {
    ...Object.fromEntries(BOX.map((p) => [p, '0px'])),
    opacity: 0,
    marginTop: first ? '0px' : `${-gap}px`,
    marginBottom: first && el.nextElementSibling ? `${-gap}px` : '0px',
  };
}

/** One thing inside <Presence> that eases in when it arrives and out when it is removed. */
export function Ease({
  as: Tag = 'div',
  kind = 'fold',
  enter = false,
  leaving = false,
  onGone,
  className,
  ...rest
}: EaseProps) {
  const el = useRef<HTMLElement>(null);
  const running = useRef<Animation>(null);
  const away = useRef(enter);
  const finish = useRef(onGone);

  useLayoutEffect(() => {
    finish.current = onGone;
  });

  useLayoutEffect(() => {
    const node = el.current;
    if (!node || away.current === leaving) return;
    const arriving = !leaving;
    // Turned round half way: carry on from where it is.
    const half = !!running.current;
    away.current = leaving;
    if (!canAnimate(node)) {
      if (leaving) finish.current?.(node);
      return;
    }
    const props = kind === 'fold' ? BOX : (['opacity'] as const);
    const none = kind === 'fold' ? folded(node) : { opacity: 0 };
    const here = measure(node, props);
    running.current?.cancel();
    const full = measure(node, props);
    if (kind === 'fold') node.style.overflow = 'hidden';
    const animation = node.animate(
      [half || leaving ? here : none, arriving ? full : none],
      // Held at the end only when leaving: React takes it away in a moment.
      { duration: arriving ? 300 : 220, easing: SILK, fill: arriving ? 'none' : 'forwards' },
    );
    running.current = animation;
    animation.onfinish = () => {
      if (arriving) {
        running.current = null;
        node.style.overflow = '';
      } else {
        finish.current?.(node);
      }
    };
  }, [leaving, kind]);

  return (
    <Tag
      {...rest}
      ref={el as React.Ref<HTMLDivElement & HTMLLIElement>}
      className={className ?? styles.item}
      data-kind={kind}
      inert={leaving || undefined}
    />
  );
}

/**
 * Opens and closes in place, so what is below glides instead of jumping.
 * Without `open` it is open as long as it has something to show.
 */
export function Collapse({
  open,
  className,
  children,
}: {
  open?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Presence>
      {(open ?? !!children) && (
        <Ease key="content" className={className}>
          {children}
        </Ease>
      )}
    </Presence>
  );
}
