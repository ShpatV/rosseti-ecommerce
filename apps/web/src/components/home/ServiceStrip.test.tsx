import { render, screen } from '@testing-library/react';
import { ServiceStrip } from './ServiceStrip';

const pages = [
  { slug: 'delivery', title: 'Delivery & payment' },
  { slug: 'returns', title: 'Returns & exchanges' },
];
const shop = { name: 'Rosseti', address: 'Albi Mall, Kati III', city: 'Prishtinë' };
const options = {
  feeCents: 250,
  freeFromCents: 5000,
  paymentMethods: ['COD', 'CARD_POS'] as ('COD' | 'CARD_POS')[],
};

describe('ServiceStrip', () => {
  it('tells how delivery, payment, returns and the store work', () => {
    render(<ServiceStrip options={options} pages={pages} shop={shop} />);
    expect(screen.getByRole('link', { name: /2,50 €, free from 50,00 €/ })).toHaveAttribute(
      'href',
      '/pages/delivery',
    );
    expect(screen.getByText('Cash or card at your door')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /returns/i })).toHaveAttribute(
      'href',
      '/pages/returns',
    );
    expect(screen.getByText('Albi Mall, Kati III')).toBeInTheDocument();
  });

  it('only promises what the shop settings say', () => {
    render(
      <ServiceStrip
        options={{ feeCents: 0, freeFromCents: 0, paymentMethods: ['COD'] }}
        pages={[]}
        shop={shop}
        locale="sq"
      />,
    );
    expect(screen.getByText('Falas në gjithë Kosovën')).toBeInTheDocument();
    expect(screen.getByText('Me para në derë')).toBeInTheDocument();
    expect(screen.queryByText(/kthim/i)).not.toBeInTheDocument();
  });

  it('leaves delivery and payment out when the settings cannot be read', () => {
    render(<ServiceStrip options={null} pages={pages} shop={null} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByText(/at your door/)).not.toBeInTheDocument();
  });
});
