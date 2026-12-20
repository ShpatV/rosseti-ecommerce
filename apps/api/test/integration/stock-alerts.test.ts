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
import type { Mailer, MailMessage } from '../../src/modules/notifications/mailer.js';
import { NotificationService } from '../../src/modules/notifications/notification.service.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

class FakeMailer implements Mailer {
  sent: MailMessage[] = [];
  async send(m: MailMessage) {
    this.sent.push(m);
  }
}

describe('back-in-stock alerts', () => {
  let app: FastifyInstance;
  let jobs: RecordingPublisher;
  let staff: TestAgent;
  let soldOut: { id: string; productId: string };
  let inStock: { id: string };

  const subscribe = (body: object) => request(app.server).post('/v1/stock-alerts').send(body);
  const restock = (variantId: string, delta = 5) =>
    staff
      .post(`/v1/admin/variants/${variantId}/stock-adjustments`)
      .send({ delta, reason: 'restock' });
  const restockJobs = () => jobs.jobs.filter((j) => j.name === 'stock.back-in-stock');

  beforeAll(async () => {
    jobs = new RecordingPublisher();
    app = await buildTestApp(prisma, { jobs });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    jobs.jobs = [];
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    ({ variant: soldOut } = await createProductWithVariant(admin, {
      stockQty: 0,
      size: '50',
      color: 'Navy',
    }));
    ({ variant: inStock } = await createProductWithVariant(admin, { stockQty: 4 }));
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  describe('signing up', () => {
    it('remembers an email once per size, in the shop language', async () => {
      const body = { variantId: soldOut.id, email: ' Arta@Example.com ', locale: 'sq' };
      expect((await subscribe(body)).status).toBe(202);
      expect((await subscribe(body)).status).toBe(202);
      const rows = await admin.stockAlert.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ email: 'arta@example.com', locale: 'sq', notifiedAt: null });
    });

    it('rejects bad input, unknown sizes and sizes that are in stock', async () => {
      expect((await subscribe({ variantId: soldOut.id, email: 'nope' })).status).toBe(400);
      expect((await subscribe({ variantId: soldOut.id, email: 'a@b.co', x: 1 })).status).toBe(400);
      expect(
        (await subscribe({ variantId: '00000000-0000-4000-8000-000000000000', email: 'a@b.co' }))
          .status,
      ).toBe(404);
      const live = await subscribe({ variantId: inStock.id, email: 'a@b.co' });
      expect(live.status).toBe(409);
      expect(live.body.code).toBe('IN_STOCK');
    });

    it('does not take sign-ups for archived products', async () => {
      await admin.product.update({
        where: { id: soldOut.productId },
        data: { status: 'ARCHIVED' },
      });
      expect((await subscribe({ variantId: soldOut.id, email: 'a@b.co' })).status).toBe(404);
    });

    it('keeps the waiting list away from shopper sessions (RLS)', async () => {
      await subscribe({ variantId: soldOut.id, email: 'arta@example.com' });
      const rows = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT set_config('app.role', 'customer', true)`;
        return tx.stockAlert.findMany();
      });
      expect(rows).toHaveLength(0);
    });
  });

  describe('restocking', () => {
    it('queues the alert when a waited-for size is restocked, not otherwise', async () => {
      await restock(inStock.id);
      expect(restockJobs()).toHaveLength(0);

      await subscribe({ variantId: soldOut.id, email: 'arta@example.com' });
      expect((await restock(soldOut.id)).status).toBe(200);
      expect(restockJobs()).toEqual([
        { name: 'stock.back-in-stock', data: { variantId: soldOut.id } },
      ]);
    });

    it('queues it when a cancelled order puts the last pieces back', async () => {
      const { variant } = await createProductWithVariant(admin, { stockQty: 1 });
      const order = await request(app.server)
        .post('/v1/orders')
        .send({
          items: [{ variantId: variant.id, quantity: 1 }],
          paymentMethod: 'COD',
          customer: { name: 'Arta', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtinë' },
        });
      expect(order.status).toBe(201);
      await subscribe({ variantId: variant.id, email: 'besa@example.com' });
      jobs.jobs = [];
      const res = await staff
        .post(`/v1/admin/orders/${order.body.id}/status`)
        .send({ status: 'CANCELLED' });
      expect(res.status).toBe(200);
      expect(restockJobs()).toEqual([
        { name: 'stock.back-in-stock', data: { variantId: variant.id } },
      ]);
    });

    it('shows the waiting count to staff and filters sizes people are waiting for', async () => {
      await subscribe({ variantId: soldOut.id, email: 'a@example.com' });
      await subscribe({ variantId: soldOut.id, email: 'b@example.com' });
      const all = await staff.get('/v1/admin/inventory');
      expect(all.status).toBe(200);
      const row = all.body.items.find((i: { id: string }) => i.id === soldOut.id);
      expect(row.waiting).toBe(2);
      expect(all.body.items.find((i: { id: string }) => i.id === inStock.id).waiting).toBe(0);
      expect(all.body.counts.wanted).toBe(1);

      const wanted = await staff.get('/v1/admin/inventory?filter=wanted');
      expect(wanted.body.items.map((i: { id: string }) => i.id)).toEqual([soldOut.id]);
    });
  });

  describe('the email', () => {
    let mailer: FakeMailer;
    let notifications: NotificationService;
    beforeEach(() => {
      mailer = new FakeMailer();
      notifications = new NotificationService(prisma, mailer, {
        shopUrl: 'https://rosseti-ks.com',
      });
    });

    it('tells everyone waiting, in their language, once', async () => {
      await subscribe({ variantId: soldOut.id, email: 'arta@example.com', locale: 'sq' });
      await subscribe({ variantId: soldOut.id, email: 'ben@example.com' });
      await restock(soldOut.id);

      await notifications.backInStock(soldOut.id);
      await notifications.backInStock(soldOut.id); // retried job
      expect(mailer.sent.map((m) => m.to).sort()).toEqual(['arta@example.com', 'ben@example.com']);

      const product = await admin.product.findUniqueOrThrow({ where: { id: soldOut.productId } });
      const sq = mailer.sent.find((m) => m.to === 'arta@example.com')!;
      expect(sq.subject).toBe(`Sërish në stok: ${product.name}`);
      expect(sq.html).toContain(`https://rosseti-ks.com/sq/products/${product.slug}`);
      expect(sq.text).toContain('50');
      const en = mailer.sent.find((m) => m.to === 'ben@example.com')!;
      expect(en.subject).toBe(`Back in stock: ${product.name}`);
      expect(en.html).toContain(`https://rosseti-ks.com/products/${product.slug}`);

      const rows = await admin.stockAlert.findMany();
      expect(rows.every((r) => r.notifiedAt)).toBe(true);
    });

    it('waits if the size sold out again before the email went out', async () => {
      await subscribe({ variantId: soldOut.id, email: 'arta@example.com' });
      await notifications.backInStock(soldOut.id);
      expect(mailer.sent).toHaveLength(0);
      expect((await admin.stockAlert.findFirstOrThrow()).notifiedAt).toBeNull();
    });

    it('lets the same email sign up again after being told', async () => {
      await subscribe({ variantId: soldOut.id, email: 'arta@example.com' });
      await restock(soldOut.id);
      await notifications.backInStock(soldOut.id);
      await restock(soldOut.id, -5);
      expect((await subscribe({ variantId: soldOut.id, email: 'arta@example.com' })).status).toBe(
        202,
      );
      expect((await admin.stockAlert.findFirstOrThrow()).notifiedAt).toBeNull();
    });
  });
});
