import { describe, expect, it } from 'vitest';
import {
  DEFAULT_OPTIONS,
  optionsSchema,
  priceDesign,
  stylesFor,
  GARMENTS,
  type CustomOptions,
  type DesignInput,
} from '../../src/modules/custom-made/custom-made.options.js';
import {
  createRequestSchema,
  nextStatuses,
  setPriceSchema,
} from '../../src/modules/custom-made/custom-made.schemas.js';

const styles = (g: DesignInput['garment'], o = DEFAULT_OPTIONS) =>
  Object.fromEntries(stylesFor(o, g).map((s) => [s.key, s.choices[0]!.key]));
const suit = (extra: Partial<DesignInput> = {}): DesignInput => ({
  garment: 'SUIT',
  quantity: 1,
  fabricId: 'navy-wool',
  styles: styles('SUIT'),
  ...extra,
});

describe('custom-made price estimate', () => {
  it('the sample options are valid and offer every garment', () => {
    expect(optionsSchema.parse(DEFAULT_OPTIONS)).toEqual(DEFAULT_OPTIONS);
    for (const g of GARMENTS) {
      expect(
        priceDesign(DEFAULT_OPTIONS, { ...suit(), garment: g, fabricId: null, styles: styles(g) }),
        g,
      ).not.toBeNull();
    }
  });

  it('adds fabric, style, initials and logo to the base, times the quantity', () => {
    expect(priceDesign(DEFAULT_OPTIONS, suit())?.estimateCents).toBe(34900);
    const full = suit({
      quantity: 2,
      fabricId: 'burgundy-wool',
      styles: { ...styles('SUIT'), lapel: 'peak', closure: 'double' },
      initials: 'A.K.',
      logo: { place: 'inside', size: 'small' },
    });
    expect(priceDesign(DEFAULT_OPTIONS, full)?.estimateCents).toBe(
      (34900 + 2000 + 1000 + 3000 + 1000 + 1500) * 2,
    );
  });

  it('leaves free-form pieces to the tailor', () => {
    const d = suit({ garment: 'OTHER', fabricId: null, styles: {} });
    expect(priceDesign(DEFAULT_OPTIONS, d)).toEqual({ fabric: null, estimateCents: null });
  });

  it('refuses anything that is not on offer', () => {
    const off = (o: Partial<CustomOptions>): CustomOptions => ({ ...DEFAULT_OPTIONS, ...o });
    expect(priceDesign(off({ enabled: false }), suit())).toBeNull();
    expect(priceDesign(DEFAULT_OPTIONS, suit({ fabricId: 'white-cotton' }))).toBeNull();
    expect(priceDesign(DEFAULT_OPTIONS, suit({ fabricId: 'nope' }))).toBeNull();
    expect(priceDesign(DEFAULT_OPTIONS, suit({ styles: {} }))).toBeNull();
    expect(
      priceDesign(DEFAULT_OPTIONS, suit({ styles: { ...styles('SUIT'), collar: 'band' } })),
    ).toBeNull();
    expect(
      priceDesign(DEFAULT_OPTIONS, suit({ logo: { place: 'pocket', size: 'small' } })),
    ).toBeNull();
    const noPeak = off({ choices: { 'lapel.peak': { enabled: false, extraCents: 0 } } });
    expect(priceDesign(noPeak, suit({ styles: { ...styles('SUIT'), lapel: 'peak' } }))).toBeNull();
  });
});

describe('custom-made request input', () => {
  const body = {
    idempotencyKey: '3f0f6c1e-6f0b-4a55-9b0e-0d5f1d1f0a01',
    garment: 'TROUSERS',
    quantity: 1,
    fabricId: null,
    styles: {},
    measureMethod: 'SHOP',
    measurements: {},
    noReturnsAccepted: true,
    customer: { name: 'Arta', phone: '+383 44 123 456' },
  };
  const paths = (b: object) =>
    createRequestSchema.safeParse(b).error?.issues.map((i) => i.path.join('.')) ?? [];

  it('needs every measurement of the garment only when measured at home', () => {
    expect(paths(body)).toEqual([]);
    const self = { ...body, measureMethod: 'SELF' };
    expect(paths(self)).toHaveLength(5);
    const values = { trouserWaist: 84, hips: 98.5, thigh: 58, rise: 66, trouserLength: 104 };
    expect(paths({ ...self, measurements: { values } })).toEqual([]);
    expect(paths({ ...self, measurements: { values: { ...values, hips: 985 } } })).toContain(
      'measurements.values.hips',
    );
  });

  it('needs a usual size, a description, logo rights and the no-returns tick where they apply', () => {
    expect(paths({ ...body, measureMethod: 'SIZE' })).toEqual(['measurements.usualSize']);
    expect(paths({ ...body, garment: 'OTHER' })).toEqual(['notes']);
    expect(paths({ ...body, logo: { place: 'pocket', size: 'small' } })).toEqual(['logoRights']);
    expect(paths({ ...body, noReturnsAccepted: false })).toEqual(['noReturnsAccepted']);
    expect(paths({ ...body, wantedBy: '2020-01-01' })).toEqual(['wantedBy']);
  });
});

describe('custom-made steps', () => {
  it('needs the deposit before work starts, unless there is none', () => {
    expect(nextStatuses('ACCEPTED', 10000)).toEqual(['DEPOSIT_PAID', 'CANCELLED']);
    expect(nextStatuses('ACCEPTED', 0)).toEqual(['IN_PROGRESS', 'CANCELLED']);
    expect(nextStatuses('READY', 10000)).toContain('IN_PROGRESS');
    expect(nextStatuses('DELIVERED', 0)).toEqual([]);
  });
  it('keeps the deposit within the price', () => {
    expect(
      setPriceSchema.safeParse({ version: 1, priceCents: 100, depositCents: 101 }).success,
    ).toBe(false);
  });
});
