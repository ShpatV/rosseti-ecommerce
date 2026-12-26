import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReviewForm } from './ReviewForm';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const fill = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Write a review' }));
  await userEvent.click(screen.getByRole('radio', { name: '5: Excellent' }));
  await userEvent.type(screen.getByLabelText('Name to show'), 'Arta');
  await userEvent.type(screen.getByLabelText('Order number'), 'RKS-10001');
  await userEvent.type(screen.getByLabelText('Phone or email from the order'), 'arta@example.com');
};
const send = () => userEvent.click(screen.getByRole('button', { name: 'Send review' }));

describe('ReviewForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the rating with the proof of purchase', async () => {
    const fetch = vi.fn((_url: string, _init?: RequestInit) => reply({ ok: true }, 201));
    vi.stubGlobal('fetch', fetch);
    render(<ReviewForm slug="navy-suit" />);
    await fill();
    await send();
    expect(await screen.findByRole('status')).toHaveTextContent('Thank you');
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toContain('/v1/products/navy-suit/reviews');
    expect(JSON.parse(String(init!.body))).toEqual({
      rating: 5,
      name: 'Arta',
      orderNumber: 'RKS-10001',
      contact: 'arta@example.com',
      locale: 'en',
    });
  });

  it('asks for a rating before sending anything', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    render(<ReviewForm slug="navy-suit" />);
    await userEvent.click(screen.getByRole('button', { name: 'Write a review' }));
    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a rating');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('explains why a review was refused', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ code: 'INVALID_TRANSITION', message: 'x' }, 409)),
    );
    render(<ReviewForm slug="navy-suit" />);
    await fill();
    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent('once it has been delivered');
  });
});
