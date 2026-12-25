import {
  estimate,
  newDraft,
  parseCm,
  requestSteps,
  restoreDraft,
  sendRequest,
  stepsFor,
  toRequest,
  validateStep,
  withGarment,
} from './custom-made';
import { customOptions as o } from '@/test/custom-options';

const today = '2026-12-25';
const contact = { name: 'Arben Krasniqi', phone: '+383 44 123 456', noReturns: true };

describe('custom made design', () => {
  it('starts with the first garment, fabric and choices', () => {
    expect(newDraft(o)).toMatchObject({
      garment: 'JACKET',
      fabricId: 'navy-wool',
      styles: { lapel: 'notch', vents: 'side' },
      logoPlace: 'chest',
      method: 'SHOP',
    });
  });

  it('keeps what still fits when the garment changes', () => {
    const jacket = { ...newDraft(o), name: 'Arben', logoPlace: 'back' as const };
    const shirt = withGarment(o, jacket, 'SHIRT');
    expect(shirt).toMatchObject({
      garment: 'SHIRT',
      fabricId: 'white-cotton',
      styles: { collar: 'classic' },
      logoPlace: 'chest',
      name: 'Arben',
    });
  });

  it('adds up the same price as the server', () => {
    const d = {
      ...newDraft(o),
      fabricId: 'grey-check',
      styles: { lapel: 'peak', vents: 'none' },
      initials: 'AK',
      quantity: '2',
    };
    expect(estimate(o, d, true)).toBe((24900 + 3000 + 1500 + 1000 + 1500) * 2);
    expect(estimate(o, withGarment(o, d, 'OTHER'), true)).toBeNull();
  });

  it('skips steps with nothing to choose', () => {
    expect(stepsFor(o, 'JACKET')).toEqual([
      'garment',
      'fabric',
      'style',
      'personal',
      'measure',
      'review',
    ]);
    expect(stepsFor(o, 'OTHER')).toEqual(['garment', 'personal', 'measure', 'review']);
  });

  it('reads centimetres with a comma or a point', () => {
    expect(parseCm(' 65,5 ')).toBe(65.5);
    expect(parseCm('65.25')).toBe(65.3);
    expect(parseCm('')).toBeUndefined();
    expect(parseCm('abc')).toBeNaN();
  });

  it('brings a stored draft in line with the current menu', () => {
    const stored = JSON.stringify({
      ...newDraft(o),
      garment: 'JACKET',
      fabricId: 'discontinued',
      styles: { lapel: 'shawl' },
      name: 'Arben',
      quantity: 3,
    });
    expect(restoreDraft(o, stored)).toMatchObject({
      fabricId: 'navy-wool',
      styles: { lapel: 'notch', vents: 'side' },
      name: 'Arben',
      quantity: '1',
    });
    expect(
      restoreDraft(o, JSON.stringify({ ...newDraft(o), fabricId: null }))!.fabricId,
    ).toBeNull();
    expect(restoreDraft(o, '{broken')).toBeNull();
    expect(restoreDraft(o, null)).toBeNull();
  });
});

describe('checks per step', () => {
  it('needs the logo rights and clean initials', () => {
    const d = { ...newDraft(o), initials: 'A<K' };
    expect(validateStep('personal', o, d, true, today)).toEqual({
      initials: 'initials',
      logoRights: 'rights',
    });
    expect(validateStep('personal', o, { ...d, initials: 'A.K.' }, false, today)).toEqual({});
  });

  it('needs every measurement only when measuring at home', () => {
    const d = { ...newDraft(o), values: { chest: '300' } };
    expect(validateStep('measure', o, d, false, today)).toEqual({});
    expect(validateStep('measure', o, { ...d, method: 'SELF' }, false, today)).toEqual({
      chest: 'range',
      sleeve: 'required',
    });
    expect(validateStep('measure', o, { ...d, method: 'SIZE', values: {} }, false, today)).toEqual({
      usualSize: 'required',
    });
  });

  it('checks contact, date and quantity before sending', () => {
    const d = { ...newDraft(o), quantity: '0', wantedBy: '2026-12-24', phone: 'x', email: 'a@b' };
    expect(validateStep('review', o, d, false, today)).toEqual({
      quantity: 'quantity',
      wantedBy: 'date',
      name: 'required',
      phone: 'phone',
      email: 'email',
      noReturns: 'noReturns',
    });
    expect(validateStep('review', o, { ...newDraft(o), ...contact }, false, today)).toEqual({});
  });
});

describe('sending', () => {
  it('sends only the fields of this garment and method', () => {
    const d = {
      ...newDraft(o),
      ...contact,
      method: 'SELF' as const,
      values: { chest: '101,5', sleeve: '64', neck: '39' },
      height: '182',
      usualSize: '50',
    };
    const body = toRequest(o, d, { idempotencyKey: 'k', locale: 'sq', hasLogo: false });
    expect(body.measurements).toEqual({
      fit: 'regular',
      heightCm: 182,
      weightKg: undefined,
      values: { chest: 101.5, sleeve: 64 },
    });
    expect(body).not.toHaveProperty('logo');
    expect(body.customer.email).toBeUndefined();
  });

  it('posts a form with the data before the files, and lets the browser set its type', async () => {
    const fetch = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ accessKey: 'k' }), { status: 201 })),
    );
    vi.stubGlobal('fetch', fetch);
    const logo = new File(['x'], 'logo.png', { type: 'image/png' });
    await sendRequest({ a: 1 }, { logo, photos: [new File(['y'], 'p.jpg')] });
    const init = fetch.mock.calls[0]![1];
    expect([...(init.body as FormData).keys()]).toEqual(['data', 'logo', 'inspiration']);
    expect(init.headers).toMatchObject({ 'x-rks-upload': '1' });
    expect(init.headers).not.toHaveProperty('content-type');
    vi.unstubAllGlobals();
  });
});

describe('progress of a request', () => {
  const states = (status: Parameters<typeof requestSteps>[0]['status'], depositCents = 5000) =>
    requestSteps({ status, depositCents })?.map((s) => `${s.step}:${s.state}`);

  it('shows what is done and what comes next', () => {
    expect(states('PRICED')).toEqual([
      'sent:done',
      'price:current',
      'deposit:todo',
      'making:todo',
      'ready:todo',
    ]);
    expect(states('DELIVERED')!.every((s) => s.endsWith('done'))).toBe(true);
    expect(states('CANCELLED')).toBeUndefined();
  });

  it('leaves out the deposit when none is asked for', () => {
    expect(states('ACCEPTED', 0)).toEqual([
      'sent:done',
      'price:done',
      'making:current',
      'ready:todo',
    ]);
  });
});
