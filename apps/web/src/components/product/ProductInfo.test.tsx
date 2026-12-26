import { render, screen } from '@testing-library/react';
import type { CheckoutOptions } from '@/lib/checkout';
import { DeliveryInfo } from './DeliveryInfo';
import { FitNote } from './FitNote';

const options: CheckoutOptions = {
  feeCents: 200,
  freeFromCents: 5000,
  paymentMethods: ['COD', 'CARD_POS'],
  deliveryDays: { min: 1, max: 3 },
};
const lines = () => screen.getAllByRole('listitem').map((li) => li.textContent);

describe('DeliveryInfo', () => {
  it('says what delivery costs, how long it takes and how to pay', () => {
    render(<DeliveryInfo options={options} priceCents={3000} />);
    const [cost, days, pay] = lines();
    expect(cost).toMatch(/2,00 €.*50,00 €/);
    expect(days).toBe('Usually arrives in 1–3 working days');
    expect(pay).toMatch(/cash/i);
  });

  it('leaves the days out until the shop has set them', () => {
    render(<DeliveryInfo options={{ ...options, deliveryDays: null }} priceCents={3000} />);
    expect(lines()).toHaveLength(2);
  });

  it('shows nothing when the settings cannot be read', () => {
    const { container } = render(<DeliveryInfo options={null} priceCents={3000} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('FitNote', () => {
  it('shows the fit and what the model wears', () => {
    render(<FitNote product={{ fit: 'SLIM', modelHeightCm: 187, modelSize: 'M' }} />);
    expect(screen.getByText(/close to the body/)).toBeInTheDocument();
    expect(screen.getByText('The model is 187 cm tall and wears size M.')).toBeInTheDocument();
  });

  it('shows nothing until it is filled in', () => {
    const { container } = render(
      <FitNote product={{ fit: null, modelHeightCm: null, modelSize: null }} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
