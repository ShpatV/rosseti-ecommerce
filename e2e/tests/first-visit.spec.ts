import { expect, test } from '@playwright/test';

// The build runs without the API, so a page prerendered then would show an empty
// menu on its first visit only: a retry would find it healed and hide the bug.
test.describe.configure({ retries: 0 });

const PAGES = [
  '/login',
  '/account',
  '/account/orders',
  '/cart',
  '/checkout',
  '/checkout/confirmation',
  '/wishlist',
  '/track-order',
  '/forgot-password',
  '/reset-password',
];

test('the first visit to any page already has the categories in its menu', async ({ request }) => {
  for (const path of PAGES) {
    for (const prefix of ['', '/sq']) {
      const res = await request.get(`${prefix}${path}`);
      expect(res.status(), `${prefix}${path}`).toBe(200);
      expect(await res.text(), `${prefix}${path}`).toContain(`href="${prefix}/shop/suits"`);
    }
  }
});
