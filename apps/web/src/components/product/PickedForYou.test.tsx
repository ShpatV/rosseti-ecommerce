import { render, screen, waitFor } from '@testing-library/react';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { writeConsent } from '@/lib/consent';
import { RECENT } from '@/lib/saved';
import { PickedForYou } from './PickedForYou';

const card = (slug: string) => ({
  id: slug,
  slug,
  name: `Name ${slug}`,
  nameSq: `Emri ${slug}`,
  priceCents: 9900,
  imageUrl: null,
  hoverImageUrl: null,
  inStock: true,
  sizes: ['M'],
  colors: ['Navy'],
  category: { slug: 'shirts', name: 'Shirts' },
});

describe('PickedForYou', () => {
  const fetchMock = vi.fn((_url: string) =>
    Promise.resolve(new Response(JSON.stringify([card('x'), card('y')]))),
  );
  beforeEach(() => {
    localStorage.clear();
    RECENT.reset();
    writeConsent({ analytics: false, marketing: true });
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('suggests products from what this browser viewed, no account needed', async () => {
    RECENT.add('older');
    RECENT.add('newer');
    render(<PickedForYou />);
    expect(await screen.findByText('Name x')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Picked for you' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view all/i })).toHaveAttribute('href', '/shop/shirts');
    expect(fetchMock.mock.calls[0]![0]).toContain('/v1/recommendations?recent=newer%2Colder');
  });

  it('puts the open product first and leaves out what the page already shows', async () => {
    RECENT.add('older');
    render(<PickedForYou current="open" exclude={['x']} />);
    expect(await screen.findByText('Name y')).toBeInTheDocument();
    expect(screen.queryByText('Name x')).toBeNull();
    expect(fetchMock.mock.calls[0]![0]).toContain('recent=open%2Colder');
    // Recording the open product changes nothing here, so nothing is loaded twice.
    RECENT.add('open');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it('stays away on a first visit, without permission and when loading fails', async () => {
    const first = render(<PickedForYou current="open" />);
    expect(first.container).toBeEmptyDOMElement();
    first.unmount();

    RECENT.add('older');
    writeConsent({ analytics: true, marketing: false });
    const refused = render(<PickedForYou />);
    expect(refused.container).toBeEmptyDOMElement();
    refused.unmount();
    expect(fetchMock).not.toHaveBeenCalled();

    writeConsent({ analytics: true, marketing: true });
    fetchMock.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    const failed = render(<PickedForYou />);
    await waitFor(() => expect(failed.container).toBeEmptyDOMElement());
  });

  it('speaks Albanian under /sq', async () => {
    RECENT.add('older');
    render(
      <I18nProvider locale="sq">
        <PickedForYou />
      </I18nProvider>,
    );
    expect(await screen.findByText('Emri x')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Zgjedhur për ju' })).toBeInTheDocument();
  });
});
