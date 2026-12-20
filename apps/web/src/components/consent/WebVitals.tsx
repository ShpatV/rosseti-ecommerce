'use client';

import { useReportWebVitals } from 'next/web-vitals';
import { apiUrl } from '@/lib/api';
import { hasConsent } from '@/lib/consent';
import { vitalBeacon } from '@/lib/vitals';

/**
 * Real-user Core Web Vitals (LCP, INP, CLS, ...) for the monitoring
 * dashboard. Analytics, so only sent after the shopper accepts it.
 */
export function WebVitals() {
  useReportWebVitals((metric) => {
    if (!hasConsent('analytics')) return;
    const beacon = vitalBeacon(metric, location.pathname);
    if (!beacon) return;
    void fetch(apiUrl('/v1/telemetry/vitals'), {
      method: 'POST',
      keepalive: true,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(beacon),
    }).catch(() => undefined);
  });
  return null;
}
