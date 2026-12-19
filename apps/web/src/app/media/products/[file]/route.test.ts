// @vitest-environment node
import { GET } from './route';

const FILE = 'e28ec8c6-9e66-4971-b5c0-3207345f7a6e.webp';
const call = (file: string) =>
  GET(new Request(`http://localhost:3000/media/products/${file}`), {
    params: Promise.resolve({ file }),
  });

describe('GET /media/products/[file]', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('streams a stored photo from the API with long caching', async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(new Response(new Uint8Array([1, 2, 3]), { status: 200 })),
    );
    vi.stubGlobal('fetch', fetch);

    const res = await call(FILE);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/webp');
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toMatch(
      new RegExp(`/media/products/${FILE}$`),
    );
  });

  it('never forwards anything that is not a stored photo name', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    for (const file of ['..%2F..%2Fetc%2Fpasswd', 'x.php', `${FILE}?a=1`, 'abc.webp']) {
      expect((await call(file)).status).toBe(404);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('passes a missing photo through as 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('x', { status: 404 }))),
    );
    expect((await call(FILE)).status).toBe(404);
  });
});
