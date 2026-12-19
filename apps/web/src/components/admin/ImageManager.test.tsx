import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { ImageManager, type ImageItem } from './ImageManager';

function Harness({ initial, spy }: { initial: ImageItem[]; spy?: (v: ImageItem[]) => void }) {
  const [images, setImages] = useState(initial);
  return (
    <ImageManager
      images={images}
      defaultAlt="Navy Wool Suit"
      onChange={(v) => {
        setImages(v);
        spy?.(v);
      }}
    />
  );
}

const two = [
  { url: '/media/products/a.webp', alt: 'Front' },
  { url: '/media/products/b.webp', alt: 'Back' },
];

describe('ImageManager', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reorders, edits alt text and removes photos', async () => {
    const spy = vi.fn();
    render(<Harness initial={two} spy={spy} />);

    await userEvent.click(screen.getByRole('button', { name: 'Move photo 2 earlier' }));
    expect(spy).toHaveBeenLastCalledWith([two[1], two[0]]);
    expect(screen.getAllByRole('img')[0]).toHaveAttribute('alt', 'Back');

    const alt = screen.getAllByLabelText(/description for screen readers/i)[0]!;
    await userEvent.clear(alt);
    await userEvent.type(alt, 'Jacket back');
    expect(spy.mock.lastCall![0][0]).toEqual({ url: two[1]!.url, alt: 'Jacket back' });

    await userEvent.click(screen.getByRole('button', { name: 'Remove photo 2' }));
    expect(spy.mock.lastCall![0]).toHaveLength(1);
    expect(screen.getByText('Main photo')).toBeInTheDocument();
  });

  it('uploads photos with the upload header and adds them in order', async () => {
    let n = 0;
    const fetch = vi.fn((_url: string, _init?: RequestInit) => {
      n += 1;
      return Promise.resolve(
        new Response(
          JSON.stringify({ url: `/media/products/new${n}.webp`, width: 900, height: 1200 }),
          { status: 201 },
        ),
      );
    });
    vi.stubGlobal('fetch', fetch);
    const spy = vi.fn();
    render(<Harness initial={[]} spy={spy} />);

    const files = [
      new File(['a'], 'front.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'back.jpg', { type: 'image/jpeg' }),
    ];
    await userEvent.upload(screen.getByLabelText(/upload photos/i), files);

    await waitFor(() => expect(spy.mock.lastCall?.[0]).toHaveLength(2));
    expect(spy.mock.lastCall![0]).toEqual([
      { url: '/media/products/new1.webp', alt: 'Navy Wool Suit' },
      { url: '/media/products/new2.webp', alt: 'Navy Wool Suit' },
    ]);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toMatch(/\/v1\/admin\/uploads\/images$/);
    expect(init!.method).toBe('POST');
    expect(init!.body).toBeInstanceOf(FormData);
    expect((init!.headers as Record<string, string>)['x-rks-upload']).toBe('1');
    expect(init!.credentials).toBe('include');
  });

  it('explains a rejected file and keeps going with the rest', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 'UNSUPPORTED_IMAGE',
            message: 'Upload a JPEG, PNG, WebP, AVIF or HEIC photo',
          }),
          { status: 415 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ url: '/media/products/ok.webp', width: 1, height: 1 }), {
          status: 201,
        }),
      );
    vi.stubGlobal('fetch', fetch);
    const spy = vi.fn();
    render(<Harness initial={[]} spy={spy} />);

    await userEvent.upload(screen.getByLabelText(/upload photos/i), [
      new File(['x'], 'notes.jpg', { type: 'image/jpeg' }),
      new File(['y'], 'ok.jpg', { type: 'image/jpeg' }),
    ]);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'notes.jpg: Upload a JPEG, PNG, WebP, AVIF or HEIC photo',
    );
    await waitFor(() => expect(spy.mock.lastCall?.[0]).toHaveLength(1));
  });

  it('still accepts a photo by https link', async () => {
    const spy = vi.fn();
    render(<Harness initial={[]} spy={spy} />);
    await userEvent.type(screen.getByLabelText(/add by link/i), 'https://cdn.example.com/x.webp');
    await userEvent.click(screen.getByRole('button', { name: 'Add link' }));
    expect(spy).toHaveBeenLastCalledWith([
      { url: 'https://cdn.example.com/x.webp', alt: 'Navy Wool Suit' },
    ]);
  });
});
