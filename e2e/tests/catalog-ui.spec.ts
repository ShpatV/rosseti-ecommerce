import { expect, test } from '@playwright/test';
import { rejectOptionalCookies } from './helpers.js';

test.describe('catalog UI @mobile', () => {
  test('colour swatches and the full-screen photo viewer', async ({ page }) => {
    await page.goto('/products/navy-wool-suit');
    await rejectOptionalCookies(page);
    await expect(page.getByRole('radio', { name: 'Navy' })).toBeAttached();

    await page.getByRole('button', { name: 'View photo 1 full screen' }).click();
    const viewer = page.getByRole('dialog', { name: 'Navy Wool Suit' });
    await expect(viewer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
  });

  test('filters by price from the filter panel', async ({ page, isMobile }) => {
    await page.goto('/shop');
    await rejectOptionalCookies(page);
    if (isMobile) {
      await page.getByRole('button', { name: /filter & sort/i }).click();
      await expect(page.getByRole('dialog', { name: /filter & sort/i })).toBeVisible();
    }
    await page.getByLabel('Maximum price (€)').fill('100');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page).toHaveURL(/max=10000/);
    await expect(page.getByRole('button', { name: /remove filter: under €100/i })).toBeAttached();
  });

  test('no page scrolls sideways', async ({ page }) => {
    for (const path of ['/', '/sq', '/shop', '/products/navy-wool-suit', '/custom']) {
      await page.goto(path);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra, path).toBe(0);
    }
  });
});
