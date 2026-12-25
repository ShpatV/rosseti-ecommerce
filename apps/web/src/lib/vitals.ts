import { stripLocale } from '@/i18n/paths';

const VITALS = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'] as const;
type VitalName = (typeof VITALS)[number];

/** URL -> page template, so metrics group by page type and hold no slugs or ids. */
export function pageTemplate(pathname: string): string {
  const { path } = stripLocale(pathname);
  const [first, second] = path.split('/').filter(Boolean);
  if (!first) return '/';
  if (first === 'shop') return second ? '/shop/[category]' : '/shop';
  if (first === 'products' && second) return '/products/[slug]';
  if (first === 'pages' && second) return '/pages/[slug]';
  if (first === 'custom') return '/custom';
  if (first === 'cart' || first === 'checkout' || first === 'account') return `/${first}`;
  return 'other';
}

export function vitalBeacon(
  metric: { name: string; value: number; rating: string },
  pathname: string,
) {
  if (!VITALS.includes(metric.name as VitalName)) return null;
  return {
    name: metric.name as VitalName,
    value: metric.value,
    rating: metric.rating,
    page: pageTemplate(pathname),
  };
}
