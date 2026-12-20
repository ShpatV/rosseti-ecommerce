import { expect, test } from '@playwright/test';

test.describe('SEO', () => {
  test('robots.txt hides private pages and points at the sitemap', async ({ request }) => {
    const body = await (await request.get('/robots.txt')).text();
    expect(body).toContain('Disallow: /checkout');
    expect(body).toContain('Disallow: /sq/account');
    expect(body).toMatch(/Sitemap: .*\/sitemap\.xml/);
  });

  test('sitemap lists products with hreflang alternates', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.ok()).toBeTruthy();
    const xml = await res.text();
    expect(xml).toContain('/products/navy-wool-suit');
    expect(xml).toContain('hreflang="sq"');
  });

  test('product pages carry canonical, hreflang, Open Graph and valid JSON-LD', async ({
    page,
  }) => {
    await page.goto('/products/navy-wool-suit');
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      /\/products\/navy-wool-suit$/,
    );
    await expect(page.locator('link[rel=alternate][hreflang=sq]')).toHaveAttribute(
      'href',
      /\/sq\/products\/navy-wool-suit$/,
    );
    await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
      'content',
      /^https?:\/\//,
    );

    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = blocks.flatMap((b) => {
      const data: unknown = JSON.parse(b);
      return (Array.isArray(data) ? data : [data]).map((d) => (d as { '@type': string })['@type']);
    });
    expect(types).toEqual(expect.arrayContaining(['Product', 'BreadcrumbList']));
  });

  test('search results are not indexed', async ({ page }) => {
    await page.goto('/shop?q=suit');
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
    await page.goto('/shop');
    await expect(page.locator('meta[name=robots]')).toHaveCount(0);
  });

  test('the home page describes the store', async ({ page }) => {
    await page.goto('/');
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join();
    expect(ld).toContain('"ClothingStore"');
    expect(ld).toContain('"SearchAction"');
  });
});
