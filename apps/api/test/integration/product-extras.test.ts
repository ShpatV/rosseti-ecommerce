import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import {
  createAdminPrisma,
  createProductWithVariant,
  createStaff,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

describe('product page extras', () => {
  let app: FastifyInstance;
  let staff: TestAgent;
  const get = (path: string) => request(app.server).get(path);

  async function product(
    opts: { category?: string; status?: 'DRAFT' | 'ACTIVE'; ageMin?: number } = {},
  ) {
    const { product: p } = await createProductWithVariant(admin, { stockQty: 2 });
    return admin.product.update({
      where: { id: p.id },
      data: {
        categoryId: opts.category ?? null,
        status: opts.status ?? 'ACTIVE',
        createdAt: new Date(Date.now() - (opts.ageMin ?? 0) * 60_000),
      },
    });
  }

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  describe('fabric & care', () => {
    it('is edited in the admin and shown on the product', async () => {
      const p = await product();
      const res = await staff
        .patch(`/v1/admin/products/${p.id}`)
        .send({ details: '- 100% wool\n- Dry clean only', version: 1 });
      expect(res.status).toBe(200);
      expect((await get(`/v1/products/${p.slug}`)).body.details).toBe(
        '- 100% wool\n- Dry clean only',
      );
      const cleared = await staff
        .patch(`/v1/admin/products/${p.id}`)
        .send({ details: null, version: 2 });
      expect(cleared.status).toBe(200);
      expect((await get(`/v1/products/${p.slug}`)).body.details).toBeNull();
    });

    it('refuses HTML and very long text', async () => {
      const p = await product();
      for (const details of ['<b>wool</b>', 'x'.repeat(3001)]) {
        expect(
          (await staff.patch(`/v1/admin/products/${p.id}`).send({ details, version: 1 })).status,
        ).toBe(400);
      }
    });
  });

  describe('you may also like', () => {
    it('suggests the same category first, newest first, then others; never itself or drafts', async () => {
      const suits = await admin.category.create({ data: { slug: 'suits', name: 'Suits' } });
      const shirts = await admin.category.create({ data: { slug: 'shirts', name: 'Shirts' } });
      const self = await product({ category: suits.id, ageMin: 1 });
      const olderSuit = await product({ category: suits.id, ageMin: 30 });
      const newerSuit = await product({ category: suits.id, ageMin: 5 });
      await product({ category: suits.id, status: 'DRAFT' });
      const shirtA = await product({ category: shirts.id, ageMin: 2 });
      const shirtB = await product({ category: shirts.id, ageMin: 3 });
      await product({ category: shirts.id, ageMin: 4 });

      const res = await get(`/v1/products/${self.slug}/related`);
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toContain('s-maxage');
      expect(res.body.map((p: { slug: string }) => p.slug)).toEqual([
        newerSuit.slug,
        olderSuit.slug,
        shirtA.slug,
        shirtB.slug,
      ]);
      expect(res.body[0]).toMatchObject({
        name: expect.any(String),
        priceCents: 2500,
        inStock: true,
      });
      expect(res.body[0]).not.toHaveProperty('stockQty');
    });

    it('404s for an unknown or hidden product', async () => {
      const draft = await product({ status: 'DRAFT' });
      expect((await get('/v1/products/nope/related')).status).toBe(404);
      expect((await get(`/v1/products/${draft.slug}/related`)).status).toBe(404);
    });
  });

  describe('cards by slug (wishlist, recently viewed)', () => {
    it('returns live cards in the order asked, skipping removed products', async () => {
      const a = await product();
      const b = await product();
      const hidden = await product({ status: 'DRAFT' });
      const res = await get(
        `/v1/product-cards?slugs=${b.slug},missing-one,${hidden.slug},${a.slug}`,
      );
      expect(res.status).toBe(200);
      expect(res.body.map((p: { slug: string }) => p.slug)).toEqual([b.slug, a.slug]);
      expect(res.headers['cache-control']).toContain('s-maxage');
    });

    it.each([
      ['no slugs', ''],
      ['a bad slug', 'Bad_Slug!'],
      ['too many', Array.from({ length: 25 }, (_, i) => `p-${i}`).join(',')],
    ])('rejects %s', async (_name, slugs) => {
      expect((await get(`/v1/product-cards?slugs=${encodeURIComponent(slugs)}`)).status).toBe(400);
    });
  });
});
