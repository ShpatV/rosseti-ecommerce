/* global __ENV */
/**
 * Load test for the storefront and API (k6, https://grafana.com/docs/k6/).
 *
 *   k6 run perf/storefront.k6.js                    # smoke: 1 minute, CI
 *   PROFILE=load k6 run perf/storefront.k6.js       # 10 minutes, ~sale-day traffic
 *   PROFILE=stress k6 run perf/storefront.k6.js     # find the breaking point
 *
 * WEB_URL / API_URL default to the local stack. The API limits each IP, and a
 * load generator is one IP: run it against a stack started with a high
 * RATE_LIMIT_MAX and CHECKOUT_RATE_LIMIT_MAX (never production).
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const WEB = __ENV.WEB_URL || 'http://localhost:3000';
const API = __ENV.API_URL || 'http://localhost:4000';
const PROFILE = __ENV.PROFILE || 'smoke';

const profiles = {
  smoke: [
    { duration: '15s', target: 10 },
    { duration: '30s', target: 10 },
    { duration: '15s', target: 0 },
  ],
  load: [
    { duration: '2m', target: 50 },
    { duration: '6m', target: 50 },
    { duration: '2m', target: 0 },
  ],
  stress: [
    { duration: '2m', target: 100 },
    { duration: '3m', target: 200 },
    { duration: '3m', target: 400 },
    { duration: '2m', target: 0 },
  ],
};

const pageTime = new Trend('page_duration', true);
const apiTime = new Trend('api_duration', true);
const checkoutErrors = new Rate('checkout_unexpected');

export const options = {
  scenarios: {
    browse: { executor: 'ramping-vus', stages: profiles[PROFILE], exec: 'browse' },
    // Many shoppers buying the same few items at once: stock must never go
    // negative and the API must answer 201 or 409 (sold out), never 5xx.
    checkout: {
      executor: 'constant-arrival-rate',
      rate: PROFILE === 'smoke' ? 1 : 5,
      timeUnit: '1s',
      duration: PROFILE === 'smoke' ? '45s' : '8m',
      preAllocatedVUs: 5,
      maxVUs: 30,
      exec: 'checkout',
      startTime: '10s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    page_duration: ['p(95)<800', 'p(99)<1500'],
    api_duration: ['p(95)<300', 'p(99)<800'],
    checkout_unexpected: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

const json = { headers: { 'content-type': 'application/json', accept: 'application/json' } };

export function setup() {
  const list = http.get(`${API}/v1/products?pageSize=24`).json();
  const slugs = list.items.map((p) => p.slug);
  const cats = http
    .get(`${API}/v1/categories`)
    .json()
    .map((c) => c.slug);
  // Variants that are in stock, for the checkout scenario.
  const variants = [];
  for (const slug of slugs.slice(0, 6)) {
    const p = http.get(`${API}/v1/products/${slug}`).json();
    for (const v of p.variants) if (v.available) variants.push(v.id);
  }
  if (!slugs.length || !variants.length) throw new Error('Seed the database first (pnpm db:seed)');
  return { slugs, cats, variants };
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function browse(data) {
  group('pages', () => {
    for (const path of [
      '/',
      `/shop/${pick(data.cats)}`,
      `/products/${pick(data.slugs)}`,
      `/sq/products/${pick(data.slugs)}`,
    ]) {
      const res = http.get(`${WEB}${path}`, {
        tags: { name: path.split('/').slice(0, 2).join('/') || '/' },
      });
      pageTime.add(res.timings.duration);
      check(res, { 'page 200': (r) => r.status === 200 });
      sleep(Math.random() * 2 + 0.5);
    }
  });
  group('api', () => {
    const calls = [
      `${API}/v1/products?category=${pick(data.cats)}&sort=newest`,
      `${API}/v1/products?q=suit`,
      `${API}/v1/products/${pick(data.slugs)}`,
      `${API}/v1/categories`,
    ];
    for (const url of calls) {
      const res = http.get(url, {
        tags: { name: url.replace(/\?.*$/, '').replace(/products\/.+$/, 'products/:slug') },
      });
      apiTime.add(res.timings.duration);
      check(res, { 'api 200': (r) => r.status === 200 });
    }
  });
  sleep(1);
}

export function checkout(data) {
  const body = JSON.stringify({
    idempotencyKey: crypto.randomUUID(),
    items: [{ variantId: pick(data.variants.slice(0, 3)), quantity: 1 }],
    paymentMethod: 'COD',
    locale: 'en',
    customer: {
      name: 'Load Test',
      phone: '+383 44 000 000',
      address: 'Rr. Test 1',
      city: 'Prishtinë',
    },
  });
  const res = http.post(`${API}/v1/orders`, body, {
    ...json,
    tags: { name: 'POST /v1/orders' },
    // Sold out is an expected answer under contention, not a failure.
    responseCallback: http.expectedStatuses(201, 409),
  });
  const ok = res.status === 201 || (res.status === 409 && res.json('code') === 'OUT_OF_STOCK');
  checkoutErrors.add(!ok);
  check(res, { 'checkout 201 or sold out': () => ok });
}
