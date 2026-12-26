import { expect, test } from '@playwright/test';

test.describe('cookie consent @mobile', () => {
  test('asks once, remembers a refusal and can be reopened from the footer', async ({ page }) => {
    await page.goto('/');
    const banner = page.getByRole('region', { name: 'Cookies at Rosseti' });
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: 'Reject optional' }).click();
    await expect(banner).toBeHidden();

    const cookies = await page.context().cookies();
    const consent = cookies.find((c) => c.name === 'rks_consent');
    expect(JSON.parse(decodeURIComponent(consent!.value))).toMatchObject({ v: 2, a: 0, m: 0 });

    await page.reload();
    await expect(banner).toBeHidden();

    await page.getByRole('button', { name: 'Cookie settings' }).click();
    await expect(banner.getByRole('checkbox', { name: /analytics/i })).not.toBeChecked();
  });

  test('speaks Albanian under /sq', async ({ page }) => {
    await page.goto('/sq');
    await expect(page.getByRole('button', { name: 'Prano të gjitha' })).toBeVisible();
  });
});
