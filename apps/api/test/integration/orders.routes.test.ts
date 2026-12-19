import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();

const validBody = (variantId: string, quantity = 1) => ({
  items: [{ variantId, quantity }],
  paymentMethod: 'COD',
  customer: {
    name: 'Arta Krasniqi',
    phone: '+38344123456',
    address: 'Rr. Nëna Terezë 10',
    city: 'Prishtina',
  },
});

describe('POST /v1/orders', () => {
  let app: FastifyInstance;
  let jobs: RecordingPublisher;

  beforeAll(async () => {
    jobs = new RecordingPublisher();
    app = await buildTestApp(prisma, { jobs });
  });
  beforeEach(async () => {
    jobs.jobs = [];
    await resetDatabase(admin);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('returns 201 with the order number for a valid COD checkout', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 3, priceCents: 2000 });

    const res = await request(app.server).post('/v1/orders').send(validBody(variant.id, 2));

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      orderNumber: 'RKS-10001',
      status: 'CONFIRMED',
      totalCents: 4000,
    });
    expect(jobs.jobs).toHaveLength(1);
  });

  it('returns 409 OUT_OF_STOCK when the variant is sold out', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 0 });

    const res = await request(app.server).post('/v1/orders').send(validBody(variant.id));

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'OUT_OF_STOCK', variantId: variant.id });
  });

  it.each([
    ['empty items', { ...validBody('00000000-0000-0000-0000-000000000000'), items: [] }],
    ['zero quantity', validBody('00000000-0000-0000-0000-000000000000', 0)],
    ['non-uuid variant', validBody('not-a-uuid')],
    [
      'unknown payment method',
      { ...validBody('00000000-0000-0000-0000-000000000000'), paymentMethod: 'BTC' },
    ],
    [
      'missing customer',
      { ...validBody('00000000-0000-0000-0000-000000000000'), customer: undefined },
    ],
  ])('returns 400 VALIDATION_ERROR for %s', async (_label, body) => {
    const res = await request(app.server).post('/v1/orders').send(body);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('only sells available stock when many shoppers check out at once over HTTP', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });

    const responses = await Promise.all(
      Array.from({ length: 25 }, () =>
        request(app.server).post('/v1/orders').send(validBody(variant.id)),
      ),
    );

    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(5);
    expect(statuses.filter((s) => s === 409)).toHaveLength(20);
    const after = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    expect(after.stockQty).toBe(0);
  });
});
