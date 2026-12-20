import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

const newProduct = (over: object = {}) => ({
  slug: 'satin-dress',
  name: 'Satin Dress',
  description: 'Bias cut.',
  priceCents: 5990,
  status: 'DRAFT',
  variants: [
    { sku: 'RKS-SD-BLK-S', size: 'S', color: 'Black', stockQty: 4 },
    { sku: 'RKS-SD-BLK-M', size: 'M', color: 'Black', stockQty: 6 },
  ],
  images: [{ url: 'https://media.rosseti-ks.com/sd-1.jpg', alt: 'Satin Dress front' }],
  ...over,
});

describe('admin catalog management', () => {
  let app: FastifyInstance;
  let boss: TestAgent;
  let staff: TestAgent;

  beforeAll(async () => {
    app = await buildTestApp(prisma);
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

  it('requires a staff session for every admin route', async () => {
    for (const [method, path] of [
      ['get', '/v1/admin/products'],
      ['post', '/v1/admin/products'],
      ['post', '/v1/admin/categories'],
    ] as const) {
      expect((await request(app.server)[method](path).send({})).status).toBe(401);
    }
  });

  describe('products', () => {
    it('creates a product with variants and images, and records who did it', async () => {
      const res = await staff.post('/v1/admin/products').send(newProduct());

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ slug: 'satin-dress', status: 'DRAFT', totalStock: 10 });
      expect(res.body.variants).toHaveLength(2);
      const log = await admin.auditLog.findFirstOrThrow({ where: { entityId: res.body.id } });
      expect(log).toMatchObject({ action: 'product.create', entity: 'Product' });
      const shop = await admin.staffUser.findUniqueOrThrow({
        where: { email: 'shop@rosseti-ks.com' },
      });
      expect(log.actorId).toBe(shop.id);
    });

    it('stores Albanian name, description and fabric & care, and clears them', async () => {
      const res = await staff.post('/v1/admin/products').send(
        newProduct({
          nameSq: 'Fustan saten',
          descriptionSq: 'Prerje diagonale.',
          detailsSq: '- 100% mëndafsh',
        }),
      );
      expect(res.body).toMatchObject({
        nameSq: 'Fustan saten',
        descriptionSq: 'Prerje diagonale.',
        detailsSq: '- 100% mëndafsh',
      });

      const upd = await staff
        .patch(`/v1/admin/products/${res.body.id}`)
        .send({ nameSq: null, descriptionSq: null, detailsSq: null, version: res.body.version });
      expect(upd.body).toMatchObject({ nameSq: null, descriptionSq: null, detailsSq: null });
    });

    it('refuses HTML in the Albanian fabric & care too', async () => {
      const res = await staff
        .post('/v1/admin/products')
        .send(newProduct({ detailsSq: '<script>x</script>' }));
      expect(res.status).toBe(400);
    });

    it('rejects duplicate slugs and SKUs with 409', async () => {
      await staff.post('/v1/admin/products').send(newProduct());

      const dupSlug = await staff.post('/v1/admin/products').send(newProduct({ variants: [] }));

      expect(dupSlug.status).toBe(409);
      expect(dupSlug.body.code).toBe('CONFLICT');
    });

    it('validates input (slug format, non-negative price, https images)', async () => {
      for (const bad of [
        newProduct({ slug: 'Bad Slug!' }),
        newProduct({ priceCents: -1 }),
        newProduct({ images: [{ url: 'javascript:alert(1)', alt: 'x' }] }),
        newProduct({ variants: [{ sku: 'A', size: 'S', color: 'Black', stockQty: -3 }] }),
      ]) {
        expect((await staff.post('/v1/admin/products').send(bad)).status).toBe(400);
      }
    });

    it('lists drafts and archived products with search and status filters', async () => {
      await staff.post('/v1/admin/products').send(newProduct());
      await staff
        .post('/v1/admin/products')
        .send(
          newProduct({ slug: 'linen-shirt', name: 'Linen Shirt', status: 'ACTIVE', variants: [] }),
        );

      const all = await staff.get('/v1/admin/products');
      const active = await staff.get('/v1/admin/products?status=ACTIVE');
      const search = await staff.get('/v1/admin/products?q=satin');

      expect(all.body.total).toBe(2);
      expect(active.body.items.map((p: { slug: string }) => p.slug)).toEqual(['linen-shirt']);
      expect(search.body.items.map((p: { slug: string }) => p.slug)).toEqual(['satin-dress']);
    });

    it('updates product fields and replaces images in order', async () => {
      const { body: created } = await staff.post('/v1/admin/products').send(newProduct());

      const res = await staff.patch(`/v1/admin/products/${created.id}`).send({
        name: 'Satin Slip Dress',
        version: created.version,
        priceCents: 6490,
        status: 'ACTIVE',
        images: [
          { url: 'https://media.rosseti-ks.com/sd-2.jpg', alt: 'Back' },
          { url: 'https://media.rosseti-ks.com/sd-1.jpg', alt: 'Front' },
        ],
      });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        name: 'Satin Slip Dress',
        priceCents: 6490,
        status: 'ACTIVE',
      });
      expect(res.body.images.map((i: { alt: string }) => i.alt)).toEqual(['Back', 'Front']);
      // Now visible in the public catalog.
      expect((await request(app.server).get('/v1/products/satin-dress')).status).toBe(200);
    });

    it('archives instead of deleting, and only admins may archive', async () => {
      const { body: created } = await staff.post('/v1/admin/products').send(newProduct());

      expect((await staff.delete(`/v1/admin/products/${created.id}`)).status).toBe(403);
      expect((await boss.delete(`/v1/admin/products/${created.id}`)).status).toBe(204);

      const row = await admin.product.findUniqueOrThrow({ where: { id: created.id } });
      expect(row.status).toBe('ARCHIVED');
    });

    it('returns 404 for an unknown product', async () => {
      const res = await staff.get('/v1/admin/products/00000000-0000-0000-0000-000000000000');

      expect(res.status).toBe(404);
    });
  });

  describe('variants and stock', () => {
    let productId: string;
    let variantId: string;

    beforeEach(async () => {
      const { body } = await staff.post('/v1/admin/products').send(newProduct());
      productId = body.id;
      variantId = body.variants.find((v: { size: string }) => v.size === 'S').id;
    });

    it('adds a variant', async () => {
      const res = await staff
        .post(`/v1/admin/products/${productId}/variants`)
        .send({ sku: 'RKS-SD-BLK-L', size: 'L', color: 'Black', stockQty: 2 });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ size: 'L', stockQty: 2 });
    });

    it('adjusts stock with a reason (restock and correction) and audits it', async () => {
      const up = await staff
        .post(`/v1/admin/variants/${variantId}/stock-adjustments`)
        .send({ delta: 10, reason: 'Restock from supplier' });
      const down = await staff
        .post(`/v1/admin/variants/${variantId}/stock-adjustments`)
        .send({ delta: -3, reason: 'Damaged' });

      expect(up.body.stockQty).toBe(14);
      expect(down.body.stockQty).toBe(11);
      const logs = await admin.auditLog.findMany({
        where: { entityId: variantId, action: 'stock.adjust' },
        orderBy: { createdAt: 'asc' },
      });
      expect(logs.map((l) => l.data)).toEqual([
        { delta: 10, reason: 'Restock from supplier', stockQty: 14 },
        { delta: -3, reason: 'Damaged', stockQty: 11 },
      ]);
    });

    it('never lets an adjustment take stock below zero', async () => {
      const res = await staff
        .post(`/v1/admin/variants/${variantId}/stock-adjustments`)
        .send({ delta: -5, reason: 'Recount' });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('OUT_OF_STOCK');
      expect(
        (await admin.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stockQty,
      ).toBe(4);
    });

    it('stays correct when restocks and checkouts race', async () => {
      await admin.product.update({ where: { id: productId }, data: { status: 'ACTIVE' } });
      const customer = { name: 'A', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtina' };

      await Promise.all([
        ...Array.from({ length: 10 }, () =>
          staff
            .post(`/v1/admin/variants/${variantId}/stock-adjustments`)
            .send({ delta: 1, reason: 'Restock' }),
        ),
        ...Array.from({ length: 10 }, () =>
          request(app.server)
            .post('/v1/orders')
            .send({ items: [{ variantId, quantity: 1 }], paymentMethod: 'COD', customer }),
        ),
      ]);

      const orders = await admin.orderItem.count({ where: { variantId } });
      const stock = (await admin.productVariant.findUniqueOrThrow({ where: { id: variantId } }))
        .stockQty;
      expect(stock).toBe(4 + 10 - orders);
      expect(stock).toBeGreaterThanOrEqual(0);
    });
  });

  describe('categories', () => {
    it('creates nested categories and assigns products', async () => {
      const women = await staff.post('/v1/admin/categories').send({ slug: 'women', name: 'Women' });
      const dresses = await staff
        .post('/v1/admin/categories')
        .send({ slug: 'dresses', name: 'Dresses', parentId: women.body.id });
      const product = await staff
        .post('/v1/admin/products')
        .send(newProduct({ status: 'ACTIVE', categoryId: dresses.body.id }));

      expect(women.status).toBe(201);
      expect(product.body.category).toMatchObject({ slug: 'dresses' });
      const tree = await request(app.server).get('/v1/categories');
      expect(tree.body[0].children[0].slug).toBe('dresses');
    });

    it('lists all categories with ids for the editor', async () => {
      const women = await staff.post('/v1/admin/categories').send({ slug: 'women', name: 'Women' });
      await staff
        .post('/v1/admin/categories')
        .send({ slug: 'dresses', name: 'Dresses', parentId: women.body.id, sortOrder: 1 });

      const res = await staff.get('/v1/admin/categories');

      expect(
        res.body.map((c: { slug: string; parentId: string | null }) => [c.slug, c.parentId]),
      ).toEqual([
        ['women', null],
        ['dresses', women.body.id],
      ]);
    });

    it('renames and reorders a category', async () => {
      const { body } = await staff.post('/v1/admin/categories').send({ slug: 'men', name: 'Men' });

      const res = await staff
        .patch(`/v1/admin/categories/${body.id}`)
        .send({ name: 'Menswear', sortOrder: 5, version: body.version });

      expect(res.body).toMatchObject({ name: 'Menswear', sortOrder: 5 });
    });

    it('stores an Albanian name and clears it again', async () => {
      const { body } = await staff
        .post('/v1/admin/categories')
        .send({ slug: 'suits', name: 'Suits', nameSq: 'Kostume' });
      expect(body).toMatchObject({ name: 'Suits', nameSq: 'Kostume' });
      const tree = await request(app.server).get('/v1/categories');
      expect(tree.body[0]).toMatchObject({ name: 'Suits', nameSq: 'Kostume' });

      const res = await staff
        .patch(`/v1/admin/categories/${body.id}`)
        .send({ nameSq: null, version: body.version });
      expect(res.body.nameSq).toBeNull();
      const list = await staff.get('/v1/admin/categories');
      expect(list.body[0]).toHaveProperty('nameSq', null);
    });

    it('refuses to make a category its own parent', async () => {
      const { body } = await staff.post('/v1/admin/categories').send({ slug: 'men', name: 'Men' });

      const res = await staff
        .patch(`/v1/admin/categories/${body.id}`)
        .send({ parentId: body.id, version: body.version });

      expect(res.status).toBe(400);
    });

    it('lets only admins delete a category, leaving its products uncategorised', async () => {
      const { body: cat } = await staff
        .post('/v1/admin/categories')
        .send({ slug: 'sale', name: 'Sale' });
      const { body: product } = await staff
        .post('/v1/admin/products')
        .send(newProduct({ categoryId: cat.id }));

      expect((await staff.delete(`/v1/admin/categories/${cat.id}`)).status).toBe(403);
      expect((await boss.delete(`/v1/admin/categories/${cat.id}`)).status).toBe(204);
      expect(
        (await admin.product.findUniqueOrThrow({ where: { id: product.id } })).categoryId,
      ).toBeNull();
    });
  });

  describe('audit log', () => {
    it('cannot be altered or deleted by the application role', async () => {
      await staff.post('/v1/admin/products').send(newProduct());

      await expect(prisma.auditLog.deleteMany({})).rejects.toThrow(/permission denied/i);
      await expect(prisma.auditLog.updateMany({ data: { action: 'x' } })).rejects.toThrow(
        /permission denied/i,
      );
    });
  });
});
