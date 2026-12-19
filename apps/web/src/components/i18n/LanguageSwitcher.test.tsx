import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from './I18nProvider';
import { LanguageSwitcher } from './LanguageSwitcher';

let pathname = '/shop/suits';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    document.cookie = 'rks_locale=; max-age=0; path=/';
  });

  it('links the current page in each language and marks the active one', () => {
    pathname = '/shop/suits';
    render(
      <I18nProvider locale="en">
        <LanguageSwitcher />
      </I18nProvider>,
    );

    const en = screen.getByRole('link', { name: /english/i });
    const sq = screen.getByRole('link', { name: /shqip/i });
    expect(en).toHaveAttribute('href', '/shop/suits');
    expect(en).toHaveAttribute('aria-current', 'true');
    expect(sq).toHaveAttribute('href', '/sq/shop/suits');
    expect(sq).toHaveAttribute('hreflang', 'sq');
  });

  it('works from an Albanian page too', () => {
    pathname = '/sq/shop/suits';
    render(
      <I18nProvider locale="sq">
        <LanguageSwitcher />
      </I18nProvider>,
    );

    expect(screen.getByRole('link', { name: /english/i })).toHaveAttribute('href', '/shop/suits');
    expect(screen.getByRole('link', { name: /shqip/i })).toHaveAttribute('aria-current', 'true');
  });

  it('remembers the choice in a cookie', async () => {
    pathname = '/';
    render(
      <I18nProvider locale="en">
        <LanguageSwitcher />
      </I18nProvider>,
    );

    const sq = screen.getByRole('link', { name: /shqip/i });
    sq.addEventListener('click', (e) => e.preventDefault()); // jsdom cannot navigate
    await userEvent.click(sq);

    expect(document.cookie).toContain('rks_locale=sq');
  });
});
