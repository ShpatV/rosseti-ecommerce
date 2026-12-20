import { expect, type Page } from '@playwright/test';

/** Answers the cookie banner (if shown) so it does not cover the page. */
export async function rejectOptionalCookies(page: Page) {
  const reject = page.getByRole('button', { name: /reject optional|refuzo opsionalet/i });
  // The banner appears once the page is interactive (it reads the saved choice
  // in the browser). Waiting for it, and for it to close, also means the test
  // never types into the page before React has taken it over.
  const shown = await reject
    .waitFor({ state: 'visible', timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return;
  await expect(async () => {
    if (await reject.isVisible()) await reject.click();
    await expect(reject).toBeHidden({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
}
