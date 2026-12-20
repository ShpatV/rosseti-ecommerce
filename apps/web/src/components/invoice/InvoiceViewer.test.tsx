import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/lib/api';
import { InvoiceViewer } from './InvoiceViewer';

const labels = {
  print: 'Print or save as PDF',
  loading: 'Loading invoice…',
  failed: 'Could not load',
};

describe('InvoiceViewer', () => {
  it('shows the invoice and prints only the invoice', async () => {
    render(
      <InvoiceViewer
        labels={labels}
        load={() => Promise.resolve({ invoiceNumber: 'INV-2026-00001', html: '<p>invoice</p>' })}
      />,
    );

    const frame = (await screen.findByTitle('INV-2026-00001')) as HTMLIFrameElement;
    expect(frame).toHaveAttribute('srcdoc', '<p>invoice</p>');
    const print = vi.fn();
    Object.defineProperty(frame, 'contentWindow', { value: { print, focus: vi.fn() } });
    await userEvent.click(screen.getByRole('button', { name: 'Print or save as PDF' }));
    expect(print).toHaveBeenCalled();
  });

  it('shows the reason when there is no invoice', async () => {
    render(
      <InvoiceViewer
        labels={labels}
        load={() =>
          Promise.reject(new ApiError(409, 'CONFLICT', 'Cancelled orders get no invoice'))
        }
      />,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Cancelled orders get no invoice');
  });

  it('uses the friendly fallback for other failures', async () => {
    render(<InvoiceViewer labels={labels} load={() => Promise.reject(new Error('offline'))} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
  });
});
