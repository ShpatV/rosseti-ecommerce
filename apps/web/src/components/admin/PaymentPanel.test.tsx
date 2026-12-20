import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaymentPanel } from './PaymentPanel';
import type { AdminOrder } from '@/lib/admin-api';

const order = (over: Partial<AdminOrder> = {}) =>
  ({
    id: 'o1',
    totalCents: 20200,
    paymentMethod: 'CARD_POS',
    paymentStatus: 'AWAITING',
    paidAt: null,
    payments: [],
    ...over,
  }) as AdminOrder;

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('PaymentPanel', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the status, the history and only the next possible steps', () => {
    render(
      <PaymentPanel
        order={order({
          paymentStatus: 'FAILED',
          payments: [
            {
              id: 'p1',
              status: 'FAILED',
              method: 'CARD_POS',
              amountCents: 20200,
              reason: 'Card declined by bank',
              reference: 'POS-1',
              provider: null,
              actor: 'shop@rosseti-ks.com',
              createdAt: '2026-12-19T10:00:00.000Z',
            },
          ],
        })}
        isAdmin={false}
        onChange={vi.fn()}
      />,
    );
    const panel = screen.getByRole('region', { name: 'Payment' });
    expect(within(panel).getAllByText('Payment failed')).toHaveLength(2); // badge + history
    const item = within(panel).getByRole('listitem');
    expect(item).toHaveTextContent('Card declined by bank');
    expect(item).toHaveTextContent('202,00 €');
    expect(item).toHaveTextContent('shop@rosseti-ks.com');
    expect(within(panel).getByRole('button', { name: 'Mark as paid' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Card in progress' })).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: /refund/i })).not.toBeInTheDocument();
  });

  it('records a failed payment with the reason', async () => {
    const updated = order({ paymentStatus: 'FAILED' });
    const fetchMock = vi.fn((_u: string, _i?: RequestInit) => reply(updated));
    vi.stubGlobal('fetch', fetchMock);
    const onChange = vi.fn();
    render(<PaymentPanel order={order()} isAdmin={false} onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Payment failed…' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Say what happened.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('What happened'), 'Bank error');
    await userEvent.type(screen.getByLabelText('Reference (optional)'), 'POS-9');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onChange).toHaveBeenCalledWith(updated);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain('/v1/admin/orders/o1/payments');
    expect(JSON.parse(String(init!.body))).toEqual({
      status: 'FAILED',
      reason: 'Bank error',
      reference: 'POS-9',
    });
  });

  it('lets admins refund a paid order, part or all', async () => {
    const fetchMock = vi.fn((_u: string, _i?: RequestInit) =>
      reply(order({ paymentStatus: 'REFUNDED' })),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(
      <PaymentPanel
        order={order({ paymentStatus: 'PAID', paidAt: '2026-12-19T10:00:00.000Z' })}
        isAdmin
        onChange={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Refund…' }));
    await userEvent.type(screen.getByLabelText('What happened'), 'Returned');
    const amount = screen.getByLabelText('Amount (€)');
    expect(amount).toHaveValue('202,00');
    await userEvent.clear(amount);
    await userEvent.type(amount, '50');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toEqual({
      status: 'REFUNDED',
      reason: 'Returned',
      amountCents: 5000,
    });
  });

  it('shows the API error next to the form', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        reply(
          { code: 'INVALID_TRANSITION', message: 'This payment was just changed by someone else.' },
          409,
        ),
      ),
    );
    render(<PaymentPanel order={order()} isAdmin={false} onChange={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mark as paid' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('changed by someone else');
  });
});
