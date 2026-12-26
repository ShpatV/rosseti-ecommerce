import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';
const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);

describe('sales, search, fit, looks and reviews', () => {
  let app: FastifyInstance;
  let boss: TestAgent;
  let staff: TestAgent;
  const get = (path: string) => request(app.server).get(path);
  const slugs = (res: request.Response) =>
    (res.body.items as { slug: string }[]).map((i) => i.slug).sort();

  const product = (
    slug: string,
    data: {
      name?: string;
      nameSq?: string;
      priceCents?: number;
      categoryId?: string;
      color?: string;
      variantPrice?: number;
      status?: 'DRAFT' | 'ACTIVE';
      salePriceCents?: number;
      saleStartsAt?: Date;
      saleEndsAt?: Date;
      createdAt?: Date;
    } = {},
  ) => {
    const { color, variantPrice, ...rest } = data;
    return admin.product.create({
      data: {
        slug,
        name: slug,
        priceCents: 10000,
        status: 'ACTIVE',
        ...rest,
        variants: {
          create: [
            {
              sku: `${slug}-M`,
              size: 'M',
              color: color ?? 'Black',
              stockQty: 5,
              priceCents: variantPrice ?? null,
            },
          ],
        },
      },
      include: { variants: true },
    });
  };

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  const customer = {
    name: 'Arta',
    phone: '+383 44 111 222',
    address: 'Rr. B 1',
    city: 'Prishtinë',
  };
  const order = (variantId: string, extra: object = {}) =>
    request(app.server)
      .post('/v1/orders')
      .send({ items: [{ variantId, quantity: 1 }], paymentMethod: 'COD', customer, ...extra });

  describe('sale prices', () => {
    it('shows both prices everywhere and charges the sale price', async () => {
      const p = await product('suit', {
        priceCents: 24900,
        salePriceCents: 19920,
        saleEndsAt: inDays(3),
      });
      const both = { priceCents: 19920, wasPriceCents: 24900 };
      const detail = (await get('/v1/products/suit')).body;
      expect(detail).toMatchObject({ ...both, variants: [both] });
      expect(detail.saleEndsAt).toBe(p.saleEndsAt!.toISOString());
      expect((await get('/v1/products')).body.items[0]).toMatchObject(both);
      expect((await get('/v1/product-cards?slugs=suit')).body[0]).toMatchObject(both);

      const variantId = p.variants[0]!.id;
      const quote = await request(app.server)
        .post('/v1/cart/quote')
        .send({ items: [{ variantId, quantity: 2 }] });
      expect(quote.body.lines[0]).toMatchObject({
        unitPriceCents: 19920,
        wasUnitPriceCents: 24900,
      });
      expect(quote.body.subtotalCents).toBe(39840);
      const placed = await order(variantId);
      expect(placed.status).toBe(201);
      expect(placed.body.subtotalCents).toBe(19920);
    });

    it('ignores sales that are over or have not started', async () => {
      const over = await product('over', { salePriceCents: 5000, saleEndsAt: inDays(-1) });
      await product('soon', { salePriceCents: 5000, saleStartsAt: inDays(1) });
      for (const slug of ['over', 'soon']) {
        expect((await get(`/v1/products/${slug}`)).body).toMatchObject({
          priceCents: 10000,
          wasPriceCents: null,
          saleEndsAt: null,
        });
      }
      expect((await order(over.variants[0]!.id)).body.subtotalCents).toBe(10000);
      expect((await get('/v1/sale')).body).toEqual({ count: 0 });
      expect((await get('/v1/products?sale=true')).body.total).toBe(0);
    });

    it('takes the same share off a size with its own price', async () => {
      await product('coat', { salePriceCents: 8000, variantPrice: 15000 });
      expect((await get('/v1/products/coat')).body.variants[0]).toMatchObject({
        priceCents: 12000,
        wasPriceCents: 15000,
      });
    });

    it('filters and sorts by what the shopper pays', async () => {
      await product('cheap', { priceCents: 6000 });
      await product('reduced', { priceCents: 20000, salePriceCents: 5000 });
      await product('dear', { priceCents: 15000 });
      const order = async (sort: string, qs = '') =>
        (await get(`/v1/products?sort=${sort}${qs}`)).body.items.map(
          (i: { slug: string }) => i.slug,
        );
      expect(await order('price-asc')).toEqual(['reduced', 'cheap', 'dear']);
      expect(await order('price-desc')).toEqual(['dear', 'cheap', 'reduced']);
      expect(await order('price-asc', '&pageSize=1&page=2')).toEqual(['cheap']);
      expect(slugs(await get('/v1/products?max=5500'))).toEqual(['reduced']);
      expect(slugs(await get('/v1/products?min=16000'))).toEqual([]);
      const res = await get('/v1/products?sale=true');
      expect(slugs(res)).toEqual(['reduced']);
      const { facets } = (await get('/v1/products')).body;
      expect(facets.priceCents).toEqual({ min: 5000, max: 15000 });
      expect(facets.sale).toBe(1);
      // Counts go by the current price, like the list.
      const cheapOnes = (await get('/v1/products?max=5500')).body.facets;
      expect(cheapOnes.sizes.map((s: { count: number }) => s.count)).toEqual([1]);
      expect((await get('/v1/products?min=5500')).body.facets.sale).toBe(0);
      expect((await get('/v1/sale')).body).toEqual({ count: 1 });
    });

    it('is set on one product by staff, and must be a real reduction', async () => {
      const p = await product('polo');
      const patch = (body: object) => staff.patch(`/v1/admin/products/${p.id}`).send(body);
      expect((await patch({ salePriceCents: 10000, version: 1 })).status).toBe(400);
      expect(
        (await patch({ saleStartsAt: inDays(2), saleEndsAt: inDays(1), version: 1 })).status,
      ).toBe(400);
      const ok = await patch({ salePriceCents: 8000, version: 1 });
      expect(ok.status).toBe(200);
      expect(ok.body.salePriceCents).toBe(8000);
      // Lowering the regular price under a running sale is refused too, not a 500.
      expect((await patch({ priceCents: 7000, version: 2 })).status).toBe(400);
      expect((await patch({ salePriceCents: null, version: 2 })).body.salePriceCents).toBeNull();
    });

    it('covers a category with its sub-categories, and ends again', async () => {
      const suits = await admin.category.create({ data: { slug: 'suits', name: 'Suits' } });
      const tux = await admin.category.create({
        data: { slug: 'tux', name: 'Tuxedos', parentId: suits.id },
      });
      const a = await product('a', { priceCents: 24900, categoryId: suits.id });
      await product('b', { priceCents: 4999, categoryId: tux.id });
      await product('c');
      expect((await staff.post('/v1/admin/sales').send({ percent: 20 })).status).toBe(403);
      expect((await boss.post('/v1/admin/sales').send({ percent: 95 })).status).toBe(400);
      expect(
        (await boss.post('/v1/admin/sales').send({ percent: 20, endsAt: inDays(-1) })).status,
      ).toBe(400);
      const res = await boss
        .post('/v1/admin/sales')
        .send({ percent: 20, categoryId: suits.id, endsAt: inDays(7) });
      expect(res.body).toEqual({ count: 2 });
      const price = async (slug: string) => (await get(`/v1/products/${slug}`)).body.priceCents;
      expect([await price('a'), await price('b'), await price('c')]).toEqual([19920, 3999, 10000]);
      expect((await staff.get('/v1/admin/products?sale=true')).body.total).toBe(2);
      // An editor opened before the sale cannot overwrite it.
      expect(
        (await staff.patch(`/v1/admin/products/${a.id}`).send({ name: 'x', version: 1 })).status,
      ).toBe(409);
      expect((await boss.delete(`/v1/admin/sales?categoryId=${suits.id}`)).body).toEqual({
        count: 2,
      });
      expect(await price('a')).toBe(24900);
      expect((await boss.post('/v1/admin/sales').send({ percent: 10 })).body).toEqual({ count: 3 });
    });
  });

  describe('search', () => {
    beforeEach(async () => {
      const shirts = await admin.category.create({
        data: { slug: 'shirts', name: 'Shirts', nameSq: 'Këmisha' },
      });
      await product('navy-wool-suit', {
        name: 'Navy Wool Suit',
        nameSq: 'Kostum leshi blu marine',
        color: 'Navy',
      });
      await product('oxford', {
        name: 'Oxford',
        nameSq: 'Këmishë Oxford',
        categoryId: shirts.id,
        color: 'White',
      });
      await product('boot', { name: 'Chelsea Boot', nameSq: 'Çizme Chelsea', color: 'Black' });
      await product('hidden', { name: 'Navy Suit draft', status: 'DRAFT' });
    });
    const find = async (q: string) => slugs(await get(`/v1/products?q=${encodeURIComponent(q)}`));

    it.each([
      ['kemishe', ['oxford']],
      ['KËMISHA', ['oxford']],
      ['shirts', ['oxford']],
      ['cizme', ['boot']],
      ['navy suit', ['navy-wool-suit']],
      ['suit navy', ['navy-wool-suit']],
      ['kostum blu', ['navy-wool-suit']],
      ['cizme te zeza', ['boot']],
      ['kemishe e bardhe', ['oxford']],
      ['kemishe e zeze', []],
      ['suit m', ['navy-wool-suit']],
      ['kostim', ['navy-wool-suit']],
      ['chelsae', ['boot']],
      ['jeans', []],
      ['%', []],
    ])('"%s"', async (q, expected) => expect(await find(q)).toEqual(expected));
  });

  it('saves fit, model, photo colours and the look, and shows live products only', async () => {
    const p = await product('blazer');
    const shirt = await product('shirt');
    const draft = await product('draft', { status: 'DRAFT' });
    const body = {
      fit: 'SLIM',
      modelHeightCm: 187,
      modelSize: 'M',
      images: [
        { url: '/a.webp', alt: 'a', color: 'Black' },
        { url: '/b.webp', alt: 'b' },
      ],
      lookIds: [draft.id, shirt.id],
      version: 1,
    };
    const res = await staff.patch(`/v1/admin/products/${p.id}`).send(body);
    expect(res.status).toBe(200);
    expect(res.body.look.map((l: { id: string }) => l.id)).toEqual([draft.id, shirt.id]);
    const shown = (await get('/v1/products/blazer')).body;
    expect(shown).toMatchObject({ fit: 'SLIM', modelHeightCm: 187, modelSize: 'M', isNew: true });
    expect(shown.images.map((i: { color: string | null }) => i.color)).toEqual(['Black', null]);
    expect(shown.look.map((l: { slug: string }) => l.slug)).toEqual(['shirt']);

    const again = (b: object) =>
      staff.patch(`/v1/admin/products/${p.id}`).send({ ...b, version: 2 });
    expect((await again({ lookIds: [p.id] })).status).toBe(400);
    expect((await again({ lookIds: ['0b0f2f5e-0000-4000-8000-000000000000'] })).status).toBe(400);
    expect((await again({ fit: 'BAGGY' })).status).toBe(400);
  });

  it('marks products as new for two weeks', async () => {
    await product('old', { createdAt: inDays(-15) });
    expect((await get('/v1/products/old')).body.isNew).toBe(false);
  });

  it('offers the delivery time only once the shop has set it', async () => {
    const days = async () => (await get('/v1/settings/checkout')).body.deliveryDays;
    expect(await days()).toBeNull();
    const base = { deliveryFeeCents: 200, freeDeliveryFromCents: 5000 };
    const put = (b: object) => boss.put('/v1/admin/settings').send({ ...base, ...b });
    expect((await put({ deliveryDaysMin: 3, deliveryDaysMax: 1 })).status).toBe(400);
    expect((await put({ deliveryDaysMin: 1 })).status).toBe(400);
    expect((await put({ deliveryDaysMin: 1, deliveryDaysMax: 3 })).status).toBe(200);
    expect(await days()).toEqual({ min: 1, max: 3 });
    // A save that does not mention it keeps it.
    await put({});
    expect(await days()).toEqual({ min: 1, max: 3 });
  });

  describe('reviews', () => {
    const review = (slug: string, body: object) =>
      request(app.server).post(`/v1/products/${slug}/reviews`).send(body);

    it('takes one per delivered order, shows it once approved, and never leaks the order', async () => {
      const p = await product('knit');
      await product('other');
      const placed = await order(p.variants[0]!.id);
      const mine = {
        orderNumber: placed.body.orderNumber,
        contact: customer.phone,
        name: 'Arta',
        rating: 4,
        body: 'Shumë e mirë',
      };
      expect((await review('knit', mine)).status).toBe(409);
      await admin.order.update({ where: { id: placed.body.id }, data: { status: 'DELIVERED' } });
      expect((await review('knit', { ...mine, contact: '+383 44 999 999' })).status).toBe(404);
      expect((await review('other', mine)).status).toBe(404);
      expect((await review('knit', { ...mine, rating: 6 })).status).toBe(400);
      expect((await review('knit', { ...mine, body: '<script>x' })).status).toBe(400);
      expect((await review('knit', mine)).status).toBe(202);
      const twice = await review('knit', mine);
      expect(twice.status).toBe(409);
      expect(twice.body.code).toBe('CONFLICT');

      expect((await get('/v1/products/knit/reviews')).body).toEqual({ rating: null, items: [] });
      const queue = (await staff.get('/v1/admin/reviews')).body;
      expect(queue.counts.PENDING).toBe(1);
      const id = queue.items[0].id;
      expect(
        (await staff.patch(`/v1/admin/reviews/${id}`).send({ status: 'APPROVED' })).status,
      ).toBe(200);

      const shown = await get('/v1/products/knit/reviews');
      expect(shown.body.rating).toEqual({ average: 4, count: 1 });
      expect(Object.keys(shown.body.items[0]).sort()).toEqual([
        'authorName',
        'body',
        'createdAt',
        'id',
        'rating',
      ]);
      expect((await get('/v1/products/knit')).body.rating).toEqual({ average: 4, count: 1 });

      await staff.patch(`/v1/admin/reviews/${id}`).send({ status: 'HIDDEN' });
      expect((await get('/v1/products/knit')).body.rating).toBeNull();
    });
  });
});
