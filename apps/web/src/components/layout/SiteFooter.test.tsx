import { render, screen } from '@testing-library/react';
import { SiteFooter } from './SiteFooter';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

describe('SiteFooter', () => {
  it('shows the shop details saved in the admin', () => {
    render(
      <SiteFooter
        categories={[]}
        locale="en"
        shop={{
          name: 'Rosseti',
          address: 'Albi Mall, Kati III',
          city: 'Prishtinë',
          phone: '+383 49 123 456',
          email: 'info@rosseti-ks.com',
          instagram: 'https://www.instagram.com/rosseti.ks/',
          facebook: 'https://facebook.com/rosseti',
        }}
      />,
    );

    expect(screen.getByText('Albi Mall, Kati III')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+383 49 123 456' })).toHaveAttribute(
      'href',
      'tel:+38349123456',
    );
    expect(screen.getByRole('link', { name: 'info@rosseti-ks.com' })).toHaveAttribute(
      'href',
      'mailto:info@rosseti-ks.com',
    );
    expect(screen.getByRole('link', { name: 'Facebook' })).toHaveAttribute(
      'href',
      'https://facebook.com/rosseti',
    );
    expect(screen.getByRole('button', { name: 'Cookie settings' })).toBeInTheDocument();
  });

  it('falls back to the built-in details when none are saved', () => {
    render(<SiteFooter categories={[]} locale="en" shop={null} />);
    expect(screen.getByText('Albi Mall, Kati III')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Instagram/ })).toHaveAttribute(
      'href',
      'https://www.instagram.com/rosseti.ks/',
    );
  });
});
