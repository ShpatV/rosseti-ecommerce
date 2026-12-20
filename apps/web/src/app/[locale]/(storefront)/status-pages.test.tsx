import { fireEvent, render, screen } from '@testing-library/react';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import NotFound from './not-found';
import StorefrontError from './error';

describe('storefront status pages', () => {
  it('404 offers a way home and to the shop, in the visitor language', () => {
    render(
      <I18nProvider locale="sq">
        <NotFound />
      </I18nProvider>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links).toEqual(expect.arrayContaining(['/sq', '/sq/shop']));
  });

  it('error page retries with a real button and links home', () => {
    const reset = vi.fn();
    render(<StorefrontError error={new Error('x')} reset={reset} />);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(reset).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /home/i })).toHaveAttribute('href', '/');
  });
});
