import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InvoiceBuilder } from './InvoiceBuilder';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const saved = {
  template: 'classic',
  language: 'sq',
  accentColor: '#141414',
  prefix: 'INV-',
  vatRatePercent: 0,
  footerText: null,
  show: {
    logo: true,
    shopAddress: true,
    shopContact: true,
    vatNumber: true,
    businessNumber: true,
    customerPhone: true,
    customerEmail: true,
    sku: true,
    variant: true,
    paymentMethod: true,
    orderNumber: true,
    vatBreakdown: false,
    signatures: true,
  },
};

const server = () =>
  vi.fn((url: string, init?: RequestInit) => {
    if (url.endsWith('/invoices/preview')) return reply({ html: '<p>preview</p>' });
    if (init?.method === 'PUT') return reply(JSON.parse(String(init.body)));
    return reply(saved);
  });

describe('InvoiceBuilder', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('chooses a template and fields, previews live, and saves', async () => {
    const fetchMock = server();
    vi.stubGlobal('fetch', fetchMock);
    render(<InvoiceBuilder />);

    await userEvent.click(await screen.findByRole('radio', { name: /Modern/ }));
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'customer');
    await userEvent.click(screen.getByLabelText('Product code (SKU)'));
    await userEvent.click(screen.getByLabelText('VAT breakdown'));
    await userEvent.clear(screen.getByLabelText('VAT rate (%)'));
    await userEvent.type(screen.getByLabelText('VAT rate (%)'), '18');
    await userEvent.type(screen.getByLabelText('Footer text'), 'Exchanges within 14 days.');

    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(screen.getByTitle('Invoice preview')).toHaveAttribute('srcdoc', '<p>preview</p>');
    const preview = fetchMock.mock.calls.filter(([u]) => u.endsWith('/preview')).at(-1)!;
    expect(JSON.parse(String(preview[1]!.body))).toEqual(
      expect.objectContaining({ template: 'modern', language: 'customer', vatRatePercent: 18 }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save invoice settings' }));
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(JSON.parse(String(put[1]!.body))).toEqual({
      ...saved,
      template: 'modern',
      language: 'customer',
      vatRatePercent: 18,
      footerText: 'Exchanges within 14 days.',
      show: { ...saved.show, sku: false, vatBreakdown: true },
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
  });

  it('checks the number prefix before saving', async () => {
    const fetchMock = server();
    vi.stubGlobal('fetch', fetchMock);
    render(<InvoiceBuilder />);
    const prefix = await screen.findByLabelText('Number prefix');

    await userEvent.clear(prefix);
    await userEvent.type(prefix, 'INV 2026!');
    await userEvent.click(screen.getByRole('button', { name: 'Save invoice settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('letters, numbers');
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PUT')).toBe(false);
  });
});
