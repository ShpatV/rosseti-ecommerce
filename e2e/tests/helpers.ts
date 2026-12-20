import type { Page } from '@playwright/test';

/** Answers the cookie banner (if shown) so it does not cover the page. */
export async function rejectOptionalCookies(page: Page) {
  const reject = page.getByRole('button', { name: /reject optional|refuzo opsionalet/i });
  if (await reject.isVisible().catch(() => false)) await reject.click();
}
