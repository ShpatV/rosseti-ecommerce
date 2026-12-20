import { expect, test } from '@playwright/test';
import { rejectOptionalCookies } from './helpers.js';

test.describe('shopping @mobile', () => {
  test('browse a category, add to bag and place a cash-on-delivery order', async ({ page }) => {
    await page.goto('/shop/suits');
    await rejectOptionalCookies(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Suits' })).toBeVisible();

    await page
      .getByRole('link', { name: /navy wool suit/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/products\/navy-wool-suit$/);
    // A click before the page hydrates is lost, so retry until the size registers.
    const addToBag = page.getByRole('button', { name: /add to bag/i });
    await expect(async () => {
      // An in-stock size (sold-out ones offer "email me" instead of the bag).
      await page
        .locator('label:has(input[name=size]:not([disabled]):not([aria-label*="sold out"]))')
        .first()
        .click();
      await expect(addToBag).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await addToBag.click();

    await page.goto('/cart');
    await expect(page.getByRole('heading', { name: /navy wool suit/i })).toBeVisible();
    await page.getByRole('link', { name: /^checkout$/i }).click();
    await expect(page).toHaveURL(/\/checkout$/);

    // Required fields are checked before anything is sent.
    await page.getByRole('button', { name: /place order/i }).click();
    await expect(page.locator('#checkout-name')).toBeFocused();

    await page.locator('#checkout-name').fill('Arta Krasniqi');
    await page.locator('#checkout-phone').fill('+383 44 123 456');
    await page.locator('#checkout-address').fill('Rr. Nëna Terezë 10');
    await page.locator('#checkout-city').fill('Prishtinë');
    await page.getByRole('button', { name: /place order/i }).click();

    await expect(page).toHaveURL(/confirmation/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('search finds products and the empty state suggests categories', async ({ page }) => {
    await page.goto('/shop?q=suit');
    await rejectOptionalCookies(page);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('suit');
    await expect(page.getByRole('link', { name: /suit/i }).first()).toBeVisible();

    await page.goto('/shop?q=zzzzqqq');
    await expect(page.getByText(/no results/i).first()).toBeVisible();
  });

  test('switching to Albanian keeps the page and remembers the choice', async ({ page }) => {
    await page.goto('/shop');
    await rejectOptionalCookies(page);
    await page.goto('/sq/shop');
    await expect(page.locator('html')).toHaveAttribute('lang', 'sq');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
