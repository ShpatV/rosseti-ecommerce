import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

/**
 * Optimistic locking on every admin edit: each editable record carries a
 * version; a save must send the version it was loaded at. Two people saving
 * from the same copy: the first wins, the second gets 409 STALE_EDIT instead
 * of silently overwriting.
 */
const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';
const MISSING = '00000000-0000-0000-0000-000000000000';

describe('optimistic locking on admin edits', () => {
  let app: FastifyInstance;
  let boss: TestAgent;

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  type Case = {
    name: string;
    create: () => Promise<{ id: string; version: number }>;
    path: (id: string) => string;
    a: object;
    b: object;
  };

  const cases: Case[] = [
    {
      name: 'product',
      create: async () =>
        (
          await boss.post('/v1/admin/products').send({
            slug: 'navy-suit',
            name: 'Navy Suit',
            priceCents: 24900,
            variants: [{ sku: 'NS-M', size: 'M', color: 'Navy', stockQty: 3 }],
          })
        ).body,
      path: (id) => `/v1/admin/products/${id}`,
      a: { name: 'Navy Wool Suit' },
      b: { priceCents: 19900 },
    },
    {
      name: 'variant',
      create: async () => {
        const p = await boss.post('/v1/admin/products').send({
          slug: 'white-shirt',
          name: 'White Shirt',
          priceCents: 4900,
          variants: [{ sku: 'WS-M', size: 'M', color: 'White', stockQty: 3 }],
        });
        return p.body.variants[0];
      },
      path: (id) => `/v1/admin/variants/${id}`,
      a: { priceCents: 5900 },
      b: { color: 'Ivory' },
    },
    {
      name: 'category',
      create: async () =>
        (await boss.post('/v1/admin/categories').send({ slug: 'suits', name: 'Suits' })).body,
      path: (id) => `/v1/admin/categories/${id}`,
      a: { name: 'Suits & Tailoring' },
      b: { sortOrder: 4 },
    },
    {
      name: 'banner',
      create: async () =>
        (
          await boss
            .post('/v1/admin/banners')
            .send({ placement: 'ANNOUNCEMENT', title: 'Cash on delivery' })
        ).body,
      path: (id) => `/v1/admin/banners/${id}`,
      a: { title: 'Free delivery over €100' },
      b: { active: false },
    },
    {
      name: 'promotion',
      create: async () =>
        (
          await boss
            .post('/v1/admin/promotions')
            .send({ code: 'WINTER', type: 'PERCENT', value: 10 })
        ).body,
      path: (id) => `/v1/admin/promotions/${id}`,
      a: { description: 'Winter sale' },
      b: { active: false },
    },
  ];

  describe.each(cases)('$name', ({ create, path, a, b }) => {
    it('starts at version 1 and moves on with each save', async () => {
      const row = await create();
      expect(row.version).toBe(1);
      const res = await boss.patch(path(row.id)).send({ ...a, version: 1 });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(res.body.version).toBe(2);
    });

    it('lets only one of two saves from the same copy through', async () => {
      const row = await create();
      const [r1, r2] = await Promise.all([
        boss.patch(path(row.id)).send({ ...a, version: row.version }),
        boss.patch(path(row.id)).send({ ...b, version: row.version }),
      ]);
      expect([r1.status, r2.status].sort()).toEqual([200, 409]);
      expect((r1.status === 409 ? r1 : r2).body.code).toBe('STALE_EDIT');
    });

    it('refuses a save from an old copy', async () => {
      const row = await create();
      await boss.patch(path(row.id)).send({ ...a, version: 1 });
      const stale = await boss.patch(path(row.id)).send({ ...b, version: 1 });
      expect(stale.status).toBe(409);
      expect(stale.body.code).toBe('STALE_EDIT');
    });

    it('requires the version and still 404s an unknown id', async () => {
      const row = await create();
      expect((await boss.patch(path(row.id)).send(a)).status).toBe(400);
      expect((await boss.patch(path(MISSING)).send({ ...a, version: 1 })).status).toBe(404);
    });
  });
});
