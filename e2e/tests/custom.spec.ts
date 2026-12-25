import { expect, test } from '@playwright/test';
import { rejectOptionalCookies } from './helpers.js';

test('a shopper designs a shirt with a logo and sends it to the tailor @mobile', async ({
  page,
}) => {
  await page.goto('/custom');
  const next = page.getByRole('button', { name: 'Continue' });
  await rejectOptionalCookies(page);

  await page.getByText('Shirt', { exact: true }).click();
  await next.click();
  await expect(page.getByRole('heading', { name: 'Choose the fabric' })).toBeFocused();
  await next.click();
  await next.click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'logo.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>',
      ),
    });
  await expect(page.getByTestId('logo-mark')).toBeVisible();
  await page.getByLabel('I have the right to use this logo.').check();
  await next.click();
  await next.click(); // measured in the shop
  await page.getByLabel('Full name').fill('E2E Shopper');
  await page.getByLabel('Phone').fill('+383 44 000 000');
  await page.getByLabel(/cannot be returned/).check();
  await page.getByRole('button', { name: 'Send to the tailor' }).click();

  await expect(page).toHaveURL(/\/custom\/request\/[0-9a-f-]{36}/);
  await expect(page.getByText(/RKM-\d+/)).toBeVisible();
  await expect(page.getByText('The tailor is checking your request.')).toBeVisible();
});

test('a company starts from a ready look and sends a list of people @mobile', async ({ page }) => {
  await page.goto('/custom?builder=improved');
  await rejectOptionalCookies(page);
  const next = page.getByRole('button', { name: 'Continue' });

  await page.getByRole('button', { name: /Business/ }).click();
  await page
    .getByRole('button', { name: /^Look closer/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await next.click();
  await next.click();
  await next.click();
  await page.getByText('Company or team', { exact: true }).click();
  await page.getByText('Paste a list').first().click();
  await page.locator('#custom-paste').fill('Arta, M, 2\nIlir, XL, 1');
  await page.getByRole('button', { name: 'Add these people' }).click();
  await expect(page.getByText('2 people, 3 pieces')).toBeVisible();
  await next.click();
  await page.getByLabel('Full name').fill('E2E Company');
  await page.getByLabel('Phone').fill('+383 44 000 001');
  await page.getByLabel(/cannot be returned/).check();
  await page.getByRole('button', { name: 'Send to the tailor' }).click();
  await expect(page).toHaveURL(/\/custom\/request\/[0-9a-f-]{36}/);
  await expect(page.getByText('Company or team')).toBeVisible();
});

test('the classic builder stays available', async ({ page }) => {
  await page.goto('/custom?builder=classic');
  await expect(page.getByRole('heading', { name: 'What shall we make?' })).toBeVisible();
  await expect(page.getByText('Start from a ready look')).toHaveCount(0);
});
