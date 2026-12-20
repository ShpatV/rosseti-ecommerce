import { en } from '@/i18n/dictionaries/en';
import { sq } from '@/i18n/dictionaries/sq';
import { promoErrorText } from './PromoCodeField';

describe('promoErrorText', () => {
  it('explains personal codes bound to another phone', () => {
    expect(promoErrorText(en, 'NOT_ELIGIBLE')).toMatch(/phone number it was sent to/);
    expect(promoErrorText(sq, 'NOT_ELIGIBLE')).toMatch(/numrin e telefonit/);
  });

  it('falls back to "not valid" for unknown reasons', () => {
    expect(promoErrorText(en, 'SOMETHING_NEW')).toBe(en.promo.NOT_FOUND);
  });
});
