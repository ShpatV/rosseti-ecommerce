import { describe, expect, it } from 'vitest';
import { fillLiveValues, redact, similar, tokens } from '../../src/modules/assistant/text.js';

describe('tokens', () => {
  it('folds ë and ç, lower-cases and drops filler words', () => {
    expect(tokens('Çfarë këpucë keni?')).toEqual(['kepuce']);
    expect(tokens('How much is the DELIVERY?!')).toEqual(['much', 'delivery']);
  });
  it('is empty for nothing but punctuation', () => expect(tokens('?? ... 👍')).toEqual([]));
});

describe('similar', () => {
  it.each([
    ['dergesa', 'dergesen'],
    ['masa', 'mase'],
    ['kostumi', 'kostumet'],
    ['shirt', 'shirts'],
    ['xhaketa', 'xhaket'],
    ['nderroj', 'ndrroj'],
  ])('treats %s and %s as one word', (a, b) => expect(similar(a, b)).toBe(true));
  it.each([
    ['kosto', 'kostum'],
    ['ku', 'kur'],
    ['suit', 'size'],
    ['paguaj', 'pantallona'],
  ])('keeps %s and %s apart', (a, b) => expect(similar(a, b)).toBe(false));
});

describe('redact', () => {
  it('takes out emails, phones and order numbers but keeps sizes and prices', () => {
    expect(redact('Porosia RKS-10482, tel +383 49 123 456, arta@example.com')).toBe(
      'Porosia RKS-[number], tel [number], [email]',
    );
    expect(redact('Kostum 50 nën 200 euro')).toBe('Kostum 50 nën 200 euro');
  });
});

describe('fillLiveValues', () => {
  it('fills values and leaves out a line whose value is not set', () => {
    expect(
      fillLiveValues('Delivery: {deliveryFee}.\nFree from {freeDeliveryFrom}.\nWe call first.', {
        deliveryFee: '2,00 €',
        freeDeliveryFrom: null,
      }),
    ).toBe('Delivery: 2,00 €.\nWe call first.');
  });
  it('is null when nothing is left to say', () => {
    expect(fillLiveValues('Call {phone}.', { phone: null })).toBeNull();
  });
});
