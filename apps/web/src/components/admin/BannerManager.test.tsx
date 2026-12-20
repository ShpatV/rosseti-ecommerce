import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BannerManager, bannerStatus } from './BannerManager';

const listBanners = vi.fn();
const createBanner = vi.fn();
const updateBanner = vi.fn();
const upload = vi.fn();
vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    listBanners: () => listBanners(),
    createBanner: (b: unknown) => createBanner(b),
    updateBanner: (id: string, v: number, b: unknown) => updateBanner(id, v, b),
    deleteBanner: vi.fn(),
  },
  uploadProductImage: (f: File) => upload(f),
}));

const existing = {
  id: 'b1',
  version: 2,
  placement: 'HERO',
  title: 'Winter coats',
  subtitle: null,
  ctaLabel: null,
  ctaHref: '/shop/coats-jackets',
  imageUrl: '/media/products/coat.webp',
  mobileImageUrl: null,
  alt: null,
  titleSq: null,
  subtitleSq: null,
  ctaLabelSq: null,
  altSq: null,
  focusX: 50,
  focusY: 50,
  active: true,
  sortOrder: 0,
  startsAt: null,
  endsAt: null,
};

describe('BannerManager', () => {
  beforeEach(() => {
    listBanners.mockReset().mockResolvedValue([existing]);
    createBanner.mockReset().mockResolvedValue({});
    updateBanner.mockReset().mockResolvedValue({});
    upload
      .mockReset()
      .mockResolvedValue({ url: '/media/products/eid.webp', width: 2400, height: 1200 });
  });

  it('creates a scheduled hero campaign in both languages with an uploaded photo', async () => {
    render(<BannerManager />);
    await userEvent.click(await screen.findByRole('button', { name: /new banner/i }));
    const form = screen.getByRole('form', { name: /new banner/i });
    await userEvent.type(within(form).getByLabelText('Headline (English)'), 'Eid Mubarak');
    await userEvent.type(within(form).getByLabelText('Headline (Albanian)'), 'Urime Bajrami');
    await userEvent.upload(
      within(form).getByLabelText(/upload hero, desktop/i),
      new File(['x'], 'eid.jpg', { type: 'image/jpeg' }),
    );
    await userEvent.type(within(form).getByLabelText('Starts'), '2027-03-19T00:00');
    await userEvent.type(within(form).getByLabelText('Ends'), '2027-03-23T00:00');
    await userEvent.click(within(form).getByRole('button', { name: /add banner/i }));

    expect(createBanner).toHaveBeenCalledWith(
      expect.objectContaining({
        placement: 'HERO',
        title: 'Eid Mubarak',
        titleSq: 'Urime Bajrami',
        imageUrl: '/media/products/eid.webp',
        focusX: 50,
        startsAt: new Date('2027-03-19T00:00').toISOString(),
        endsAt: new Date('2027-03-23T00:00').toISOString(),
      }),
    );
  });

  it('edits an existing banner with its version', async () => {
    render(<BannerManager />);
    const row = await screen.findByRole('listitem', { name: /winter coats/i });
    await userEvent.click(within(row).getByRole('button', { name: /edit/i }));
    const form = screen.getByRole('form', { name: /edit banner/i });
    const title = within(form).getByLabelText('Headline (English)');
    await userEvent.clear(title);
    await userEvent.type(title, 'Coats from €149');
    await userEvent.click(within(form).getByRole('button', { name: /save banner/i }));
    expect(updateBanner).toHaveBeenCalledWith(
      'b1',
      2,
      expect.objectContaining({ title: 'Coats from €149' }),
    );
  });

  it('labels each banner live, scheduled, ended or hidden', () => {
    const now = new Date('2027-03-20T12:00:00Z');
    expect(bannerStatus({ ...existing }, now)).toBe('Live');
    expect(bannerStatus({ ...existing, active: false }, now)).toBe('Hidden');
    expect(bannerStatus({ ...existing, startsAt: '2027-04-01T00:00:00Z' }, now)).toBe('Scheduled');
    expect(bannerStatus({ ...existing, endsAt: '2027-03-01T00:00:00Z' }, now)).toBe('Ended');
  });
});
