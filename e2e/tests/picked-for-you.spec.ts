import { expect, test } from '@playwright/test';

test.describe('picked for you @mobile', () => {
  test('a guest who looks at shirts gets shirts, once they allow it', async ({ page }) => {
    await page.goto('/products/navy-poplin-shirt');
    await page.getByRole('button', { name: 'Accept all' }).click();
    // Allowed on this page: it is remembered from here on.
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('rks_recent')))
      .toContain('navy-poplin-shirt');

    await page.goto('/');
    const row = page.getByRole('region', { name: 'Picked for you' });
    await expect(row.getByRole('listitem').first()).toContainText('Shirt');

    // The row moves sideways only: nothing inside may be taller than the row.
    const list = row.getByRole('list');
    expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);

    await page.getByRole('button', { name: 'Cookie settings' }).click();
    await page.getByRole('button', { name: 'Reject optional' }).click();
    await expect(row).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('rks_recent'))).toBe('[]');
  });
});
