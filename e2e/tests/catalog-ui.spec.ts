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
      await page.getByRole('button', { name: 'Filters' }).click();
      await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
    }
    await page.getByLabel('Maximum price (€)').fill('100');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page).toHaveURL(/max=10000/);
    if (isMobile) await page.getByRole('button', { name: /^show \d+ product/i }).click();
    await expect(page.getByRole('button', { name: /remove filter: under €100/i })).toBeVisible();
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

  test('active filters never push the filter column over the products', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'phones show the filters in a drawer');
    const query = '?min=20000&size=S&size=XL&color=Navy&inStock=true&sort=price-desc';
    for (const width of [900, 1280, 1700]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/shop/suits', '/sq/shop/suits']) {
        for (const qs of ['', '?min=20000', query]) {
          await page.goto(path + qs);
          // The panel streams in just after the products.
          const panel = page.locator('aside:has(#filter-body)');
          await expect(panel).toBeVisible();
          const over = await panel.evaluate((panel) => {
            // Option rows reach 8px past the column for their hover background.
            const edge = panel.getBoundingClientRect().right + 8;
            return [...panel.querySelectorAll('*')]
              .filter((el) => el.getBoundingClientRect().right > edge + 0.5)
              .map((el) => `${el.tagName} ${el.textContent.slice(0, 30)}`);
          });
          expect(over, `${width}px ${path}${qs}`).toEqual([]);
        }
      }
    }
  });

  test('quick clicks on several filters add up', async ({ page, isMobile }) => {
    test.skip(isMobile, 'same code as on computers');
    // Tall enough that the dev server's corner badge covers no size.
    await page.setViewportSize({ width: 1280, height: 1100 });
    await page.goto('/shop/suits');
    await rejectOptionalCookies(page);
    await page.getByRole('checkbox', { name: /^M \(/ }).click({ force: true });
    await page.getByRole('checkbox', { name: /^XL \(/ }).click({ force: true });
    await expect(page).toHaveURL(/size=M&size=XL/);
  });

  test('the Filters button stays in reach while scrolling on phones', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'computers have the filters beside the products');
    await page.goto('/shop');
    await rejectOptionalCookies(page);
    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect(page.getByRole('button', { name: 'Filters' })).toBeInViewport();
  });

  test('the sort menu opens in the shop style and works from the keyboard', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/shop');
    await rejectOptionalCookies(page);
    const sort = page.getByRole('combobox', { name: 'Sort' });
    const look = await sort.evaluate((el) => getComputedStyle(el).appearance);
    // Phones keep their own picker.
    expect(look).toBe(isMobile ? 'none' : 'base-select');
    if (isMobile) return;
    await sort.focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('option', { name: 'Price: low to high' })).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/sort=price-asc/);
    await expect(sort).toHaveValue('price-asc');
  });
});
