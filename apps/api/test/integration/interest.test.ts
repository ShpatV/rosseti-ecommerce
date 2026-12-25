import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import {
  createAdminPrisma,
  createProductWithVariant,
  createStaff,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';
import { InterestRepository } from '../../src/modules/interest/interest.repository.js';
import { InterestService } from '../../src/modules/interest/interest.service.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

async function product(
  opts: {
    category?: string;
    color?: string;
    priceCents?: number;
    ageMin?: number;
    stockQty?: number;
    status?: 'DRAFT' | 'ACTIVE';
  } = {},
) {
  const { product: p } = await createProductWithVariant(admin, {
    stockQty: opts.stockQty ?? 2,
    color: opts.color,
    priceCents: opts.priceCents,
  });
  return admin.product.update({
    where: { id: p.id },
    data: {
      categoryId: opts.category ?? null,
      status: opts.status ?? 'ACTIVE',
      createdAt: new Date(Date.now() - (opts.ageMin ?? 0) * 60_000),
    },
  });
}

const category = (slug: string) => admin.category.create({ data: { slug, name: slug } });

describe('shopper interest', () => {
  let app: FastifyInstance;
  const tracker = () => new InterestService(prisma, new InterestRepository());

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(() => resetDatabase(admin));
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  const recommend = async (recent: string[], extra = '') => {
    const res = await request(app.server).get(
      `/v1/recommendations?recent=${recent.join(',')}${extra}`,
    );
    expect(res.status).toBe(200);
    return res.body.map((p: { slug: string }) => p.slug) as string[];
  };

  describe('counting views', () => {
    it('adds views up per product and hour, and pairs seen together', async () => {
      const a = await product();
      const b = await product();
      const draft = await product({ status: 'DRAFT' });
      const interest = tracker();
      const at = new Date('2026-12-10T10:20:00Z');
      interest.record({ slug: a.slug, previous: [] }, at);
      interest.record({ slug: b.slug, previous: [a.slug, b.slug] }, at);
      interest.record({ slug: a.slug, previous: [b.slug] }, new Date('2026-12-10T10:59:00Z'));
      interest.record({ slug: draft.slug, previous: [a.slug] }, at);
      interest.record({ slug: 'no-such-product', previous: [a.slug] }, at);
      await interest.flush();
      // A second flush adds to the same rows and has nothing left over.
      interest.record({ slug: a.slug, previous: [] }, at);
      await interest.flush();
      await interest.flush();

      const views = await admin.productViewHourly.findMany();
      expect(views).toHaveLength(2);
      expect(views).toEqual(
        expect.arrayContaining([
          { productId: a.id, hour: new Date('2026-12-10T10:00:00Z'), views: 3 },
          { productId: b.id, hour: new Date('2026-12-10T10:00:00Z'), views: 1 },
        ]),
      );
      const pairs = await admin.productCoView.findMany();
      expect(pairs).toHaveLength(1);
      expect([pairs[0]!.productAId, pairs[0]!.productBId].sort()).toEqual([a.id, b.id].sort());
      expect(pairs[0]!.count).toBe(2);
    });

    it('takes anonymous beacons, refuses anything extra and saves them on shutdown', async () => {
      const a = await product();
      const own = await buildTestApp(prisma);
      const send = (body: object) =>
        request(own.server).post('/v1/telemetry/product-views').send(body);
      expect((await send({ slug: a.slug, previous: [] })).status).toBe(204);
      expect((await send({ slug: a.slug, previous: [], customerId: 'x' })).status).toBe(400);
      expect((await send({ slug: 'Bad Slug!', previous: [] })).status).toBe(400);
      expect(
        (await send({ slug: a.slug, previous: Array.from({ length: 6 }, (_, i) => `p-${i}`) }))
          .status,
      ).toBe(400);
      await own.close();
      expect(await admin.productViewHourly.findMany()).toMatchObject([
        { productId: a.id, views: 1 },
      ]);
    });
  });

  describe('picked for you', () => {
    it('shows more of the category being browsed, with one place for another', async () => {
      const shirts = await category('shirts');
      const shoes = await category('shoes');
      const seen = await product({ category: shirts.id });
      const more = [];
      for (let i = 1; i <= 4; i++) more.push(await product({ category: shirts.id, ageMin: i }));
      const shoe = await product({ category: shoes.id });
      await product({ category: shirts.id, stockQty: 0 });
      await product({ category: shirts.id, status: 'DRAFT' });

      expect(await recommend([seen.slug])).toEqual([
        more[0]!.slug,
        more[1]!.slug,
        more[2]!.slug,
        shoe.slug,
        more[3]!.slug,
      ]);
    });

    it('counts newer views more', async () => {
      const shirts = await category('shirts');
      const shoes = await category('shoes');
      const oldShirt = await product({ category: shirts.id });
      const newShoe = await product({ category: shoes.id });
      const shirt = await product({ category: shirts.id });
      const shoe = await product({ category: shoes.id, ageMin: 60 });
      expect((await recommend([newShoe.slug, oldShirt.slug]))[0]).toBe(shoe.slug);
      expect((await recommend([oldShirt.slug, newShoe.slug]))[0]).toBe(shirt.slug);
    });

    it('prefers the same colours and a similar price', async () => {
      const shirts = await category('shirts');
      const seen = await product({ category: shirts.id, color: 'Navy', priceCents: 5000 });
      const red = await product({ category: shirts.id, color: 'Red', priceCents: 5000 });
      const navy = await product({
        category: shirts.id,
        color: 'Navy',
        priceCents: 5000,
        ageMin: 60,
      });
      const dear = await product({ category: shirts.id, color: 'Red', priceCents: 30000 });
      expect(await recommend([seen.slug])).toEqual([navy.slug, red.slug, dear.slug]);
    });

    it('learns from what shoppers view together, once enough of them did', async () => {
      const shirts = await category('shirts');
      const seen = await product({ category: shirts.id });
      const newer = await product({ category: shirts.id });
      const together = await product({ category: shirts.id, ageMin: 60 });
      const view = async (times: number) => {
        const interest = tracker();
        for (let i = 0; i < times; i++)
          interest.record({ slug: together.slug, previous: [seen.slug] });
        await interest.flush();
      };
      await view(2);
      expect((await recommend([seen.slug]))[0]).toBe(newer.slug);
      await view(3);
      expect((await recommend([seen.slug]))[0]).toBe(together.slug);
      const related = await request(app.server).get(`/v1/products/${seen.slug}/related`);
      expect(related.body[0].slug).toBe(together.slug);
    });

    it('is cacheable, never shows stock, and has nothing for unknown products', async () => {
      const seen = await product();
      await product();
      const res = await request(app.server).get(`/v1/recommendations?recent=${seen.slug}`);
      expect(res.headers['cache-control']).toContain('s-maxage');
      expect(res.body[0]).toMatchObject({ inStock: true });
      expect(JSON.stringify(res.body)).not.toContain('stockQty');
      expect(await recommend(['gone'])).toEqual([]);
    });

    it.each(['', 'recent=', 'recent=Bad!', 'recent=a&x=1', 'recent=a,b,c,d,e,f,g,h,i'])(
      'rejects "%s"',
      async (query) => {
        expect((await request(app.server).get(`/v1/recommendations?${query}`)).status).toBe(400);
      },
    );
  });

  describe('admin heatmap', () => {
    const report = async (from: string, to: string) => {
      await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
      const staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
      return staff.get('/v1/admin/reports/interest').query({ from, to });
    };

    it('shows views per product, category, day and hour in shop time', async () => {
      const shirts = await category('shirts');
      const shirt = await product({ category: shirts.id });
      const loose = await product();
      const interest = tracker();
      const see = (slug: string, at: string) =>
        interest.record({ slug, previous: [] }, new Date(at));
      // 23:30 UTC on Sunday 6 Dec is 00:30 on Monday 7 Dec in Prishtina.
      see(shirt.slug, '2026-12-06T23:30:00Z');
      see(shirt.slug, '2026-12-08T10:00:00Z');
      see(shirt.slug, '2026-12-08T10:30:00Z');
      see(loose.slug, '2026-12-08T10:10:00Z');
      see(loose.slug, '2026-12-05T10:10:00Z'); // the period before
      await interest.flush();

      const res = await report('2026-12-07', '2026-12-09');
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.body.periods).toEqual([
        { from: '2026-12-07', to: '2026-12-07' },
        { from: '2026-12-08', to: '2026-12-08' },
        { from: '2026-12-09', to: '2026-12-09' },
      ]);
      expect(res.body.totalViews).toBe(4);
      expect(res.body.previousViews).toBe(1);
      expect(res.body.products).toEqual([
        { id: shirt.id, name: shirt.name, views: [1, 2, 0], total: 3 },
        { id: loose.id, name: loose.name, views: [0, 1, 0], total: 1 },
      ]);
      expect(res.body.categories).toEqual([
        { id: shirts.id, name: 'shirts', views: [1, 2, 0], total: 3 },
        { id: null, name: 'No category', views: [0, 1, 0], total: 1 },
      ]);
      expect(res.body.hours).toHaveLength(7);
      expect(res.body.hours[0][0]).toBe(1); // Monday, 00:00
      expect(res.body.hours[1][11]).toBe(3); // Tuesday, 11:00
    });

    it('groups long periods into weeks and months, and checks the dates', async () => {
      const res = await report('2026-10-01', '2026-12-09');
      expect(res.body.periods).toHaveLength(10);
      expect(res.body.periods[0]).toEqual({ from: '2026-10-01', to: '2026-10-07' });
      const staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
      const year = await staff
        .get('/v1/admin/reports/interest')
        .query({ from: '2026-01-01', to: '2026-12-31' });
      expect(year.body.periods).toHaveLength(13);
      expect(year.body.periods.at(-1).to).toBe('2026-12-31');
      expect(
        (
          await staff
            .get('/v1/admin/reports/interest')
            .query({ from: '2026-12-09', to: '2026-12-01' })
        ).status,
      ).toBe(400);
    });
  });
});
