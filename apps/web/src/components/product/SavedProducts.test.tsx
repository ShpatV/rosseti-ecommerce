import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CONSENT_COOKIE, writeConsent } from '@/lib/consent';
import { RECENT, WISHLIST } from '@/lib/saved';
import { RecentlyViewed, WishlistView } from './SavedProducts';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const card = (slug: string) => ({
  id: slug,
  slug,
  name: `Name ${slug}`,
  priceCents: 9900,
  imageUrl: null,
  hoverImageUrl: null,
  inStock: true,
  sizes: ['M'],
  colors: ['Navy'],
  category: null,
});

describe('WishlistView', () => {
  beforeEach(() => {
    localStorage.clear();
    WISHLIST.reset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows an empty state with a way back to the shop', () => {
    render(<WishlistView />);
    expect(screen.getByText(/Nothing saved yet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse the shop' })).toHaveAttribute('href', '/shop');
  });

  it('loads live cards, drops products no longer for sale and lets you remove one', async () => {
    WISHLIST.toggle('a');
    WISHLIST.toggle('gone');
    WISHLIST.toggle('b');
    const fetchMock = vi.fn((_u: string) => reply([card('b'), card('a')]));
    vi.stubGlobal('fetch', fetchMock);
    render(<WishlistView />);

    expect(await screen.findByText('Name b')).toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/v1/product-cards?slugs=b%2Cgone%2Ca');
    expect(screen.getByText(/no longer for sale were removed/)).toBeInTheDocument();
    expect(WISHLIST.get()).toEqual(['b', 'a']);

    await userEvent.click(screen.getByRole('button', { name: 'Remove Name b from your wishlist' }));
    expect(screen.queryByText('Name b')).toBeNull();
    expect(WISHLIST.get()).toEqual(['a']);
  });

  it('offers a retry when loading fails', async () => {
    WISHLIST.toggle('a');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementationOnce(() => reply({}, 500))
        .mockImplementationOnce(() => reply([card('a')])),
    );
    render(<WishlistView />);
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Name a')).toBeInTheDocument();
  });
});

describe('RecentlyViewed', () => {
  beforeEach(() => {
    localStorage.clear();
    RECENT.reset();
    writeConsent({ analytics: false, marketing: true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('remembers this product and shows the others viewed before it', async () => {
    RECENT.add('older');
    RECENT.add('old');
    const fetchMock = vi.fn((_u: string) => reply([card('old'), card('older')]));
    vi.stubGlobal('fetch', fetchMock);
    render(<RecentlyViewed current="current" />);

    expect(await screen.findByRole('heading', { name: 'Recently viewed' })).toBeInTheDocument();
    expect(screen.getByText('Name old')).toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0]![0])).toContain('slugs=old%2Colder');
    expect(RECENT.get()[0]).toBe('current');
  });

  it('remembers nothing until personal suggestions are allowed', async () => {
    document.cookie = `${CONSENT_COOKIE}=; path=/; max-age=0`;
    RECENT.add('from-before');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { container } = render(<RecentlyViewed current="current" />);
    expect(RECENT.get()).toEqual(['from-before']);
    expect(container).toBeEmptyDOMElement();
    expect(fetchMock).not.toHaveBeenCalled();

    RECENT.clear();
    act(() => void writeConsent({ analytics: false, marketing: true }));
    expect(RECENT.get()).toEqual(['current']);
  });

  it('shows nothing on a first visit', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { container } = render(<RecentlyViewed current="current" />);
    await waitFor(() => expect(RECENT.get()).toEqual(['current']));
    expect(container).toBeEmptyDOMElement();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
