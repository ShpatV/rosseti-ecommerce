'use client';

import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { adminApi, type AlertFeed } from '@/lib/admin-api';
import { formatPrice } from '@/lib/money';
import { AnimatePresence, motion } from 'motion/react';
import { EASE } from './Collapse';
import styles from './AlertBell.module.css';

const POLL_MS = 60_000;

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The admin bell: new orders since this person last looked, sizes running
 * out, and customers due a reward. Polls every minute and when the tab gets
 * focus; opening it marks everything seen.
 */
export function AlertBell() {
  const [feed, setFeed] = useState<AlertFeed>();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [badge, setBadge] = useState(0);
  const bell = useRef<HTMLButtonElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const titleId = useId();

  const load = useCallback(async () => {
    try {
      const f = await adminApi.alerts();
      setFeed(f);
      setBadge(f.unread);
      setFailed(false);
      return f;
    } catch {
      setFailed(true);
      return undefined;
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') void load();
    }, POLL_MS);
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  // "(2) Orders · Rosseti admin": new orders show in the browser tab too.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, '');
    document.title = badge > 0 ? `(${badge}) ${base}` : base;
  }, [badge]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        bell.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    const f = feed ?? (await load());
    if (f && f.unread > 0) {
      setBadge(0);
      adminApi.markAlertsSeen().catch(() => undefined);
    }
  }

  const label = badge > 0 ? `Notifications, ${badge} new` : 'Notifications';
  const stock = feed?.stock;
  const payProblems = (feed?.payments?.failed ?? 0) + (feed?.payments?.stuck ?? 0);
  const waiting = feed?.custom?.waiting ?? 0;
  const quiet =
    feed &&
    !feed.orders.length &&
    !stock?.items.length &&
    !feed.loyalty.suggested &&
    !payProblems &&
    !waiting;

  return (
    <div className={styles.wrap} ref={wrap}>
      <button
        ref={bell}
        type="button"
        className={styles.bell}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Zm4 10a2 2 0 0 0 4 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {badge > 0 && (
          <span className={styles.count} aria-hidden="true">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.section
            id={panelId}
            className={styles.panel}
            aria-labelledby={titleId}
            role="region"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99, transition: { duration: 0.14 } }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <header className={styles.head}>
              <h2 id={titleId}>Notifications</h2>
              {feed && feed.unread > 0 && (
                <span className={styles.muted}>
                  {plural(feed.unread, 'new order', 'new orders')}
                </span>
              )}
            </header>

            {!feed && failed && (
              <div className={styles.state}>
                <p role="alert">Could not load notifications.</p>
                <button type="button" className={styles.retry} onClick={() => void load()}>
                  Try again
                </button>
              </div>
            )}
            {!feed && !failed && (
              <ul className={styles.list} aria-busy="true" aria-label="Loading notifications">
                {[0, 1, 2].map((i) => (
                  <li key={i} className={styles.skeleton} />
                ))}
              </ul>
            )}

            {quiet && <p className={styles.state}>All caught up. No orders yet, stock is fine.</p>}

            {feed && payProblems > 0 && (
              <>
                <h3 className={styles.section}>Payments</h3>
                <ul className={styles.list}>
                  {feed.payments.failed > 0 && (
                    <li>
                      <Link
                        href="/admin/orders?payment=FAILED"
                        className={styles.item}
                        onClick={() => setOpen(false)}
                      >
                        <span className={styles.line}>
                          <strong>
                            {plural(feed.payments.failed, 'failed payment', 'failed payments')}
                          </strong>
                          <span className={styles.out}>Needs action</span>
                        </span>
                        <span className={styles.sub}>
                          Declined cards or bank errors to follow up
                        </span>
                      </Link>
                    </li>
                  )}
                  {feed.payments.stuck > 0 && (
                    <li>
                      <Link
                        href="/admin/orders?payment=ATTEMPTING"
                        className={styles.item}
                        onClick={() => setOpen(false)}
                      >
                        <span className={styles.line}>
                          <strong>
                            {plural(feed.payments.stuck, 'card payment', 'card payments')} in
                            progress for over 30 min
                          </strong>
                        </span>
                        <span className={styles.sub}>Check whether they went through</span>
                      </Link>
                    </li>
                  )}
                </ul>
              </>
            )}

            {waiting > 0 && (
              <>
                <h3 className={styles.section}>Custom made</h3>
                <ul className={styles.list}>
                  <li>
                    <Link
                      href="/admin/custom"
                      className={styles.item}
                      onClick={() => setOpen(false)}
                    >
                      <span className={styles.line}>
                        <strong>{plural(waiting, 'request', 'requests')} to review</strong>
                      </span>
                      <span className={styles.sub}>Check the design and set a price</span>
                    </Link>
                  </li>
                </ul>
              </>
            )}

            {feed && feed.orders.length > 0 && (
              <>
                <h3 className={styles.section}>Latest orders</h3>
                <ul className={styles.list}>
                  {feed.orders.slice(0, 5).map((o) => (
                    <li key={o.id}>
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className={styles.item}
                        onClick={() => setOpen(false)}
                      >
                        <span className={styles.line}>
                          <strong>{o.number}</strong>
                          {o.unread && <span className={styles.new}>New</span>}
                          <span className={styles.amount}>{formatPrice(o.totalCents)}</span>
                        </span>
                        <span className={styles.sub}>
                          {o.customerName} · {ago(o.createdAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href="/admin/orders" className={styles.all} onClick={() => setOpen(false)}>
                  All orders
                </Link>
              </>
            )}
            {stock && stock.items.length > 0 && (
              <>
                <h3 className={styles.section}>Stock</h3>
                <p className={styles.summary}>
                  {[
                    ...(stock.out ? [`${stock.out} sold out`] : []),
                    ...(stock.low ? [`${stock.low} running low`] : []),
                  ].join(' · ')}
                </p>
                <ul className={styles.list}>
                  {stock.items.slice(0, 3).map((i) => (
                    <li key={i.variantId}>
                      <Link
                        href={`/admin/products/${i.productId}`}
                        className={styles.item}
                        onClick={() => setOpen(false)}
                      >
                        <span className={styles.line}>
                          <strong>{i.productName}</strong>
                          <span className={i.stockQty <= 0 ? styles.out : styles.low}>
                            {i.stockQty <= 0 ? 'Sold out' : `${i.stockQty} left`}
                          </span>
                        </span>
                        <span className={styles.sub}>
                          Size {i.size} · {i.color}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href="/admin/inventory" className={styles.all} onClick={() => setOpen(false)}>
                  Open inventory
                </Link>
              </>
            )}

            {feed && feed.loyalty.suggested > 0 && (
              <>
                <h3 className={styles.section}>Loyalty</h3>
                <ul className={styles.list}>
                  <li>
                    <Link
                      href="/admin/loyalty"
                      className={styles.item}
                      onClick={() => setOpen(false)}
                    >
                      <span className={styles.line}>
                        <strong>
                          {feed.loyalty.suggested === 1
                            ? '1 customer is due a reward'
                            : `${feed.loyalty.suggested} customers are due a reward`}
                        </strong>
                      </span>
                      <span className={styles.sub}>Repeat buyers you can thank with a code</span>
                    </Link>
                  </li>
                </ul>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
