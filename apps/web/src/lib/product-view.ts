import { apiUrl } from './api';
import { hasConsent } from './consent';

const PREVIOUS = 5;
/** Products opened since the page was loaded, newest first. Memory only: nothing is stored. */
let visit: string[] = [];

/**
 * Tells the shop a product was looked at, once per visit and only with
 * analytics allowed. The products opened just before go along, so the shop
 * learns what is viewed together; no shopper or visit id does.
 */
export function trackProductView(slug: string): void {
  if (!hasConsent('analytics') || visit.includes(slug)) return;
  const previous = visit.slice(0, PREVIOUS);
  visit = [slug, ...visit];
  void fetch(apiUrl('/v1/telemetry/product-views'), {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ slug, previous }),
  }).catch(() => undefined);
}

/** Start a new visit (tests). */
export function resetVisit() {
  visit = [];
}
