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
import { buildTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';
import type { Mailer, MailMessage } from '../../src/modules/notifications/mailer.js';
import { NotificationService } from '../../src/modules/notifications/notification.service.js';
import { SettingsService } from '../../src/modules/settings/settings.service.js';
import { SettingsRepository } from '../../src/modules/settings/settings.repository.js';
import { AuditRepository } from '../../src/modules/audit/audit.repository.js';
import { settingsDefaults } from '../../src/modules/settings/settings.schemas.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

class FakeMailer implements Mailer {
  sent: MailMessage[] = [];
  async send(m: MailMessage) {
    this.sent.push(m);
  }
}

interface Feed {
  unread: number;
  seenAt: string | null;
  orders: {
    id: string;
    number: string;
    customerName: string;
    totalCents: number;
    unread: boolean;
  }[];
  stock: {
    low: number;
    out: number;
    items: { variantId: string; productId: string; productName: string; stockQty: number }[];
  };
  loyalty: { suggested: number };
}

describe('admin alerts', () => {
  let app: FastifyInstance;
  let boss: TestAgent;
  let clerk: TestAgent;
  let variantId: string;

  const order = (name = 'Arta Krasniqi', phone = '+383 44 123 456') =>
    request(app.server)
      .post('/v1/orders')
      .send({
        items: [{ variantId, quantity: 1 }],
        paymentMethod: 'COD',
        customer: { name, phone, address: 'Rr. 1', city: 'Prishtinë' },
      });
  const feed = async (agent: TestAgent = boss) => {
    const res = await agent.get('/v1/admin/alerts');
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body as Feed;
  };

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    clerk = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    ({
      variant: { id: variantId },
    } = await createProductWithVariant(admin, { stockQty: 50, priceCents: 5000 }));
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('needs a staff session', async () => {
    expect((await request(app.server).get('/v1/admin/alerts')).status).toBe(401);
    expect((await request(app.server).post('/v1/admin/alerts/seen')).status).toBe(401);
  });

  it('counts new orders until each staff member opens the bell', async () => {
    const first = await feed();
    expect(first.unread).toBe(0);
    expect(first.seenAt).toBeNull();

    await order();
    await order('Besnik Gashi', '049 555 666');
    const before = await feed();
    expect(before.unread).toBe(2);
    expect(before.orders).toHaveLength(2);
    expect(before.orders[0]).toMatchObject({
      number: 'RKS-10002',
      customerName: 'Besnik Gashi',
      totalCents: expect.any(Number),
      unread: true,
    });

    const seen = await boss.post('/v1/admin/alerts/seen');
    expect(seen.status).toBe(200);
    expect(seen.body.seenAt).toEqual(expect.any(String));
    const after = await feed();
    expect(after.unread).toBe(0);
    expect(after.orders.every((o) => !o.unread)).toBe(true);

    // Each person has their own marker.
    expect((await feed(clerk)).unread).toBe(2);

    await order();
    expect((await feed()).unread).toBe(1);
  });

  it('lists sizes that are running out, worst first, and never archived products', async () => {
    const { variant: out } = await createProductWithVariant(admin, { stockQty: 0 });
    const { variant: low } = await createProductWithVariant(admin, { stockQty: 2 });
    const { product: gone } = await createProductWithVariant(admin, { stockQty: 0 });
    await admin.product.update({ where: { id: gone.id }, data: { status: 'ARCHIVED' } });

    const f = await feed();
    expect(f.stock).toMatchObject({ low: 1, out: 1 });
    expect(f.stock.items.map((i) => i.variantId)).toEqual([out.id, low.id]);
    expect(f.stock.items[1]).toMatchObject({ stockQty: 2, productName: expect.any(String) });

    // The admin's low-stock level applies.
    await boss.put('/v1/admin/settings').send({
      deliveryFeeCents: 200,
      freeDeliveryFromCents: 0,
      lowStockThreshold: 1,
    });
    expect((await feed()).stock).toMatchObject({ low: 0, out: 1 });
  });

  it('tells the admin when a customer is due a loyalty reward', async () => {
    for (let i = 0; i < 3; i++) expect((await order()).status).toBe(201);
    expect((await feed()).loyalty.suggested).toBe(1);
  });

  it('keeps alert settings: who gets emails and which ones (admins only)', async () => {
    const res = await boss.get('/v1/admin/settings/alerts');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ notifyEmail: null, newOrderEmail: true, stockDigest: true });

    const body = { notifyEmail: 'owner@rosseti-ks.com', newOrderEmail: false, stockDigest: true };
    expect((await clerk.put('/v1/admin/settings/alerts').send(body)).status).toBe(403);
    expect(
      (await boss.put('/v1/admin/settings/alerts').send({ ...body, notifyEmail: 'nope' })).status,
    ).toBe(400);
    expect(
      (await boss.put('/v1/admin/settings/alerts').send({ ...body, extra: true })).status,
    ).toBe(400);
    const saved = await boss.put('/v1/admin/settings/alerts').send(body);
    expect(saved.status).toBe(200);
    expect((await boss.get('/v1/admin/settings/alerts')).body).toEqual(body);
    const audit = await admin.auditLog.findFirst({ where: { action: 'settings.alerts' } });
    expect(audit).not.toBeNull();
  });

  describe('emails to the shop', () => {
    let mailer: FakeMailer;
    let notifications: NotificationService;

    beforeEach(() => {
      mailer = new FakeMailer();
      const settings = new SettingsService(
        prisma,
        new SettingsRepository(),
        new AuditRepository(),
        settingsDefaults({ DELIVERY_FEE_CENTS: 200, FREE_DELIVERY_FROM_CENTS: 0 }),
      );
      notifications = new NotificationService(prisma, mailer, {
        shopUrl: 'https://rosseti-ks.com',
        shopEmail: 'orders@rosseti-ks.com',
        alerts: settings,
      });
    });

    it('sends a morning stock digest only when something is running out', async () => {
      await notifications.stockDigest();
      expect(mailer.sent).toHaveLength(0);

      await createProductWithVariant(admin, { stockQty: 0, size: 'L' });
      await createProductWithVariant(admin, { stockQty: 1, size: 'S' });
      await notifications.stockDigest();
      expect(mailer.sent).toHaveLength(1);
      const [m] = mailer.sent;
      expect(m!.to).toBe('orders@rosseti-ks.com');
      expect(m!.subject).toBe('Stock check: 1 sold out, 1 running low');
      expect(m!.html).toContain('Sold out');
      expect(m!.html).toContain('https://rosseti-ks.com/admin/inventory');
      expect(m!.text).toContain('Size L');
    });

    it('follows the alert settings for the recipient and switched-off emails', async () => {
      await createProductWithVariant(admin, { stockQty: 0 });
      await boss.put('/v1/admin/settings/alerts').send({
        notifyEmail: 'owner@rosseti-ks.com',
        newOrderEmail: false,
        stockDigest: true,
      });
      await notifications.stockDigest();
      expect(mailer.sent.map((m) => m.to)).toEqual(['owner@rosseti-ks.com']);

      // New-order alert is off; the customer email still goes out.
      const res = await request(app.server)
        .post('/v1/orders')
        .send({
          items: [{ variantId, quantity: 1 }],
          paymentMethod: 'COD',
          customer: {
            name: 'Arta',
            phone: '+38344123456',
            email: 'arta@example.com',
            address: 'Rr. 1',
            city: 'Prishtinë',
          },
        });
      mailer.sent = [];
      await notifications.orderCreated(res.body.id);
      expect(mailer.sent.map((m) => m.to)).toEqual(['arta@example.com']);

      await boss.put('/v1/admin/settings/alerts').send({
        notifyEmail: null,
        newOrderEmail: true,
        stockDigest: false,
      });
      mailer.sent = [];
      await notifications.stockDigest();
      expect(mailer.sent).toHaveLength(0);
    });
  });
});
