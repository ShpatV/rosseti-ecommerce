import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp, RecordingPublisher, testConfig } from '../helpers/app.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();

describe('guest order tracking', () => {
  let app: FastifyInstance;
  let orderNumber: string;

  const track = (body: object) => request(app.server).post('/v1/orders/track').send(body);

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    const { variant } = await createProductWithVariant(admin, { stockQty: 3, priceCents: 2500 });
    const res = await request(app.server)
      .post('/v1/orders')
      .send({
        items: [{ variantId: variant.id, quantity: 2 }],
        paymentMethod: 'COD',
        customer: {
          name: 'Arta Krasniqi',
          phone: '+383 44 123 456',
          email: 'arta@example.com',
          address: 'Rr. Nëna Terezë 10',
          city: 'Prishtina',
        },
      });
    expect(res.status).toBe(201);
    orderNumber = res.body.orderNumber;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('finds an order by number and the phone typed any common way', async () => {
    for (const contact of ['+38344123456', '044 123 456', '00383 44 123 456']) {
      const res = await track({ orderNumber, contact });
      expect(res.status, contact).toBe(200);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.body).toMatchObject({
        orderNumber,
        status: 'CONFIRMED',
        paymentStatus: 'AWAITING',
        paymentMethod: 'COD',
        totalCents: res.body.subtotalCents + res.body.deliveryCents - res.body.discountCents,
        shippingCity: 'Prishtina',
      });
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0]).toMatchObject({ quantity: 2, unitPriceCents: 2500 });
    }
  });

  it('accepts the email instead, case-insensitive, and the number without its prefix', async () => {
    const bare = orderNumber.replace('RKS-', '');
    const res = await track({ orderNumber: bare.toLowerCase(), contact: ' ARTA@example.com ' });
    expect(res.status).toBe(200);
    expect(res.body.orderNumber).toBe(orderNumber);
  });

  it('never shows the name, address, phone or email of the shopper', async () => {
    const res = await track({ orderNumber, contact: '044123456' });
    const text = JSON.stringify(res.body);
    for (const secret of ['Arta', 'Nëna Terezë', '123456', 'arta@example.com']) {
      expect(text).not.toContain(secret);
    }
    expect(res.body).not.toHaveProperty('id');
  });

  it('answers the same 404 for a wrong number and for a wrong contact', async () => {
    const wrongContact = await track({ orderNumber, contact: '044 999 999' });
    const wrongNumber = await track({ orderNumber: 'RKS-99999', contact: '044 123 456' });
    const wrongEmail = await track({ orderNumber, contact: 'someone@example.com' });
    for (const res of [wrongContact, wrongNumber, wrongEmail]) {
      expect(res.status).toBe(404);
      expect(res.body).toEqual(wrongContact.body);
    }
  });

  it.each([
    ['missing contact', { orderNumber: 'RKS-10001' }],
    ['too short a phone', { orderNumber: 'RKS-10001', contact: '12' }],
    ['not an order number', { orderNumber: 'hello', contact: '044123456' }],
    ['extra fields', { orderNumber: 'RKS-10001', contact: '044123456', admin: true }],
  ])('rejects %s', async (_name, body) => {
    expect((await track(body)).status).toBe(400);
  });

  it('is rate limited so order numbers cannot be guessed', async () => {
    const limited = await buildTestApp(prisma, {
      jobs: new RecordingPublisher(),
      config: testConfig({ LOGIN_RATE_LIMIT_MAX: '3' }),
    });
    try {
      const codes: number[] = [];
      for (let i = 0; i < 5; i++) {
        const res = await request(limited.server)
          .post('/v1/orders/track')
          .send({ orderNumber: `RKS-${20000 + i}`, contact: '044123456' });
        codes.push(res.status);
      }
      expect(codes.slice(0, 3)).toEqual([404, 404, 404]);
      expect(codes.slice(3)).toEqual([429, 429]);
    } finally {
      await limited.close();
    }
  });
});
