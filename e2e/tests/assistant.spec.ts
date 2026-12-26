import { expect, test, type Page } from '@playwright/test';
import { rejectOptionalCookies } from './helpers.js';

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';

/** Signs staff in, adds the first answers if there are none, and switches the chat on. */
async function switchOn(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel(/email/i).fill(process.env.E2E_STAFF_EMAIL!);
  await page.getByLabel(/password/i).fill(process.env.E2E_STAFF_PASSWORD!);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.getByRole('link', { name: 'Chat assistant' }).click();
  const first = page.getByRole('button', { name: 'Add the first answers' });
  const toggle = page.getByRole('switch', { name: 'Show the chat to shoppers' });
  await expect(first.or(page.getByRole('columnheader', { name: 'In Albanian' }))).toBeVisible();
  if (await first.isVisible()) await first.click();
  await expect(toggle).toBeEnabled();
  if (!(await toggle.isChecked())) await toggle.click();
  await expect(toggle).toBeChecked();
}

/** The shop keeps "is the chat on" for a minute, so the page is reloaded until it is there. */
async function openChat(page: Page, path: string, button: string) {
  const launcher = page.getByRole('button', { name: button });
  await expect(async () => {
    await page.goto(path);
    await expect(launcher).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 100_000, intervals: [3000] });
  await rejectOptionalCookies(page);
  await launcher.click();
}

test('staff switch the chat on, a shopper gets answers, and a missed question reaches staff', async ({
  page,
}) => {
  test.skip(!process.env.E2E_STAFF_PASSWORD, 'needs a staff account');
  test.setTimeout(150_000);
  await switchOn(page);

  await openChat(page, '/sq', 'Na pyetni');
  const chat = page.getByRole('dialog', { name: 'Keni pyetje?' });
  const ask = async (q: string) => {
    await chat.getByRole('textbox').fill(q);
    await page.keyboard.press('Enter');
  };
  await ask('sa kushton posta');
  await expect(chat.getByText(/dërges/i).last()).toBeVisible();
  await ask('kostum');
  await expect(chat.locator('a[href^="/sq/products/"]').first()).toBeVisible();

  const odd = `a keni parking per kamion ${Date.now().toString(36).replace(/\d/g, 'x')}`;
  await ask(odd);
  await expect(chat.getByRole('link', { name: 'Na shkruani në Instagram' })).toBeVisible();

  await page.goto('/admin/chatbot');
  const row = page.getByRole('row', { name: new RegExp(odd) });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: /ignore/i }).click();
  await expect(row).toBeHidden();
});

test('the chat button leaves the way forward in Custom made free', async ({ page }) => {
  test.skip(!process.env.E2E_STAFF_PASSWORD, 'needs a staff account');
  test.setTimeout(150_000);
  await switchOn(page);
  await openChat(page, '/custom', 'Ask us');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  const chat = page.getByRole('button', { name: 'Ask us' });
  await expect(async () => {
    const button = (await chat.boundingBox())!;
    const next = (await page.getByRole('button', { name: 'Continue' }).boundingBox())!;
    expect(button.y + button.height).toBeLessThanOrEqual(next.y);
  }).toPass({ timeout: 5000 });
});

test('the API gives nothing away about stock counts', async ({ request }) => {
  const res = await request.post(`${API}/v1/assistant/ask`, {
    data: { question: 'suit', locale: 'en' },
  });
  expect(await res.text()).not.toMatch(/stockQty/);
});
