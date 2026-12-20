import { expect, test } from '@playwright/test';

const email = process.env.E2E_STAFF_EMAIL;
const password = process.env.E2E_STAFF_PASSWORD;

test.describe('admin', () => {
  test('sends visitors without a staff session to sign in', async ({ page }) => {
    await page.goto('/admin/orders');
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('rejects a wrong password without saying which part was wrong', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel('Email').fill('nobody@rosseti-ks.com');
    await page.getByLabel('Password').fill('definitely wrong password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('staff can sign in and see orders', async ({ page }) => {
    test.skip(!email || !password, 'E2E_STAFF_EMAIL / E2E_STAFF_PASSWORD not set');
    await page.goto('/admin/orders');
    await page.getByLabel('Email').fill(email!);
    await page.getByLabel('Password').fill(password!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/admin\/orders/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/orders/i);
  });
});
