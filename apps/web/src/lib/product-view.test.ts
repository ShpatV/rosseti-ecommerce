import { writeConsent } from './consent';
import { resetVisit, trackProductView } from './product-view';

describe('trackProductView', () => {
  const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
    Promise.resolve(new Response(null, { status: 204 })),
  );
  const sent = () => fetchMock.mock.calls.map((c) => JSON.parse(String(c[1].body)) as unknown);

  beforeEach(() => {
    resetVisit();
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends each product once per visit, with the ones opened before it', () => {
    writeConsent({ analytics: true, marketing: false });
    for (const slug of ['a', 'b', 'a', 'c']) trackProductView(slug);
    expect(sent()).toEqual([
      { slug: 'a', previous: [] },
      { slug: 'b', previous: ['a'] },
      { slug: 'c', previous: ['b', 'a'] },
    ]);
    expect(fetchMock.mock.calls[0]![0]).toContain('/v1/telemetry/product-views');
  });

  it('sends at most five earlier products', () => {
    writeConsent({ analytics: true, marketing: false });
    for (let i = 0; i < 8; i++) trackProductView(`p-${i}`);
    expect(sent().at(-1)).toEqual({ slug: 'p-7', previous: ['p-6', 'p-5', 'p-4', 'p-3', 'p-2'] });
  });

  it('sends nothing without analytics consent', () => {
    writeConsent({ analytics: false, marketing: true });
    trackProductView('a');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
