import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { CONSENT_COOKIE, openConsentSettings, readConsent } from '@/lib/consent';
import { RECENT } from '@/lib/saved';
import { ConsentBanner } from './ConsentBanner';

const clearCookie = () => {
  document.cookie = `${CONSENT_COOKIE}=; path=/; max-age=0`;
};

describe('ConsentBanner', () => {
  beforeEach(clearCookie);

  it('asks first-time visitors, with reject as easy as accept', async () => {
    render(<ConsentBanner />);
    const dialog = await screen.findByRole('region', { name: /cookies/i });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept all' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject optional' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /privacy & cookie policy/i })).toHaveAttribute(
      'href',
      '/pages/privacy',
    );
  });

  it('rejecting stores a refusal and hides the banner', async () => {
    render(<ConsentBanner />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reject optional' }));
    expect(readConsent()).toMatchObject({ analytics: false, marketing: false });
    expect(screen.queryByRole('region', { name: /cookies/i })).not.toBeInTheDocument();
  });

  it('forgets the viewing history when personal suggestions are refused', async () => {
    RECENT.add('navy-suit');
    render(<ConsentBanner />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reject optional' }));
    expect(RECENT.get()).toEqual([]);
  });

  it('lets the shopper choose categories, with necessary always on', async () => {
    render(<ConsentBanner />);
    await userEvent.click(await screen.findByRole('button', { name: 'Choose' }));
    const necessary = screen.getByRole('checkbox', { name: /strictly necessary/i });
    expect(necessary).toBeChecked();
    expect(necessary).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: /analytics/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Save choices' }));
    expect(readConsent()).toMatchObject({ analytics: true, marketing: false });
  });

  it('stays hidden once answered and reopens from cookie settings', async () => {
    render(<ConsentBanner />);
    await userEvent.click(await screen.findByRole('button', { name: 'Accept all' }));
    expect(screen.queryByRole('region', { name: /cookies/i })).not.toBeInTheDocument();
    act(() => openConsentSettings());
    expect(await screen.findByRole('checkbox', { name: /analytics/i })).toBeChecked();
  });

  it('speaks Albanian under /sq', async () => {
    render(
      <I18nProvider locale="sq">
        <ConsentBanner />
      </I18nProvider>,
    );
    expect(await screen.findByRole('button', { name: 'Prano të gjitha' })).toBeInTheDocument();
  });
});
