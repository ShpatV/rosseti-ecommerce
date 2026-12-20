import { expect, test } from '@playwright/test';
import { rejectOptionalCookies } from './helpers.js';

// Desktop only: phones use the slide-in menu, covered in shopping.spec.ts.
test.describe('header', () => {
  test('a category opens its dropdown on hover, and its links work', async ({ page }) => {
    await page.goto('/');
    await rejectOptionalCookies(page);
    const nav = page.getByRole('navigation', { name: 'Main' });
    const suits = nav.getByRole('link', { name: 'Suits', exact: true });
    await suits.hover();
    await expect(suits).toHaveAttribute('aria-expanded', 'true');
    await nav.getByRole('link', { name: 'New arrivals' }).click();
    await expect(page).toHaveURL(/\/shop\/suits\?sort=newest$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Suits');
  });

  test('the search panel opens, searches and closes with Escape', async ({ page }) => {
    await page.goto('/');
    await rejectOptionalCookies(page);
    const toggle = page.getByRole('button', { name: 'Search', exact: true });
    await toggle.click();
    const box = page.getByRole('searchbox', { name: 'Search products' });
    await expect(box).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.click();
    await box.fill('loafer');
    await box.press('Enter');
    await expect(page).toHaveURL(/\/shop\?q=loafer/);
    await expect(page.getByText('Horsebit Loafer').first()).toBeVisible();
  });
});
