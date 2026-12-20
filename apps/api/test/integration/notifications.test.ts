import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp } from '../helpers/app.js';
import type { Mailer, MailMessage } from '../../src/modules/notifications/mailer.js';
import { NotificationService } from '../../src/modules/notifications/notification.service.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();

class FakeMailer implements Mailer {
  sent: MailMessage[] = [];
  failNext = false;
  async send(m: MailMessage) {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('smtp down');
    }
    this.sent.push(m);
  }
}

describe('order emails', () => {
  let app: FastifyInstance;
  let mailer: FakeMailer;
  let notifications: NotificationService;
  let variantId: string;

  const checkout = (
    extra: Record<string, unknown> = {},
    customer: Record<string, unknown> = {},
    agent = request(app.server),
  ) =>
    agent.post('/v1/orders').send({
      items: [{ variantId, quantity: 1 }],
      paymentMethod: 'COD',
      customer: {
        name: 'Arta Krasniqi',
        phone: '+38344123456',
        address: 'Rr. 1',
        city: 'Prishtinë',
        ...customer,
      },
      ...extra,
    });

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    mailer = new FakeMailer();
    notifications = new NotificationService(prisma, mailer, {
      shopUrl: 'https://rosseti-ks.com',
      shopEmail: 'orders@rosseti-ks.com',
    });
    ({
      variant: { id: variantId },
    } = await createProductWithVariant(admin, { stockQty: 20, priceCents: 24900 }));
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('remembers the checkout language and accepts only en or sq', async () => {
    const res = await checkout({ locale: 'sq' });
    expect(res.status).toBe(201);
    expect((await admin.order.findUniqueOrThrow({ where: { id: res.body.id } })).locale).toBe('sq');
    expect((await checkout({ locale: 'de' })).status).toBe(400);
    const plain = await checkout();
    expect((await admin.order.findUniqueOrThrow({ where: { id: plain.body.id } })).locale).toBe(
      'en',
    );
  });

  it('sends the shopper a confirmation in their language and alerts the shop, once', async () => {
    const { body } = await checkout({ locale: 'sq' }, { email: 'arta@example.com' });

    await notifications.orderCreated(body.id);
    await notifications.orderCreated(body.id); // retried job

    expect(mailer.sent.map((m) => [m.to, m.subject])).toEqual([
      ['arta@example.com', `Porosia ${body.orderNumber} u konfirmua`],
      ['orders@rosseti-ks.com', `New order ${body.orderNumber} · 249,00 €`],
    ]);
  });

  it('only alerts the shop when a guest leaves no email', async () => {
    const { body } = await checkout();
    await notifications.orderCreated(body.id);
    expect(mailer.sent.map((m) => m.to)).toEqual(['orders@rosseti-ks.com']);
  });

  it("uses the account email for signed-in shoppers who don't type one", async () => {
    const agent = request.agent(app.server);
    await agent
      .post('/v1/auth/register')
      .send({ name: 'Besnik', email: 'besnik@example.com', password: 'a long enough password' })
      .expect(201);
    const { body } = await checkout({}, {}, agent);
    await notifications.orderCreated(body.id);
    expect(mailer.sent[0]).toMatchObject({ to: 'besnik@example.com' });
    expect(mailer.sent[0]!.html).toContain(`/account/orders/${body.id}`);
  });

  it('tells the shopper when the order ships, arrives or is cancelled, but not for other steps', async () => {
    const { body } = await checkout({}, { email: 'arta@example.com' });
    await notifications.orderCreated(body.id);
    mailer.sent = [];
    await notifications.statusChanged(body.id, 'CONFIRMED');
    await notifications.statusChanged(body.id, 'SHIPPED');
    await notifications.statusChanged(body.id, 'SHIPPED');
    await notifications.statusChanged(body.id, 'DELIVERED');
    expect(mailer.sent.map((m) => m.subject)).toEqual([
      `Order ${body.orderNumber} is on its way`,
      `Order ${body.orderNumber} delivered`,
    ]);
  });

  it('never sends a status email before the confirmation', async () => {
    const { body } = await checkout({}, { email: 'arta@example.com' });
    await notifications.statusChanged(body.id, 'SHIPPED'); // ran before the created job
    await notifications.orderCreated(body.id);
    expect(mailer.sent.map((m) => m.subject)).toEqual([
      `Order ${body.orderNumber} confirmed`,
      `Order ${body.orderNumber} is on its way`,
      `New order ${body.orderNumber} · 249,00 €`,
    ]);
  });

  it('retries a failed send instead of marking it done', async () => {
    const { body } = await checkout({}, { email: 'arta@example.com' });
    await notifications.orderCreated(body.id);
    mailer.sent = [];
    mailer.failNext = true;
    await expect(notifications.statusChanged(body.id, 'CANCELLED')).rejects.toThrow('smtp down');
    await notifications.statusChanged(body.id, 'CANCELLED');
    expect(mailer.sent).toHaveLength(1);
    expect(await admin.notification.count({ where: { kind: 'ORDER_CANCELLED' } })).toBe(1);
  });

  it('ignores orders that no longer exist', async () => {
    await notifications.orderCreated('7f1c3a52-6a3a-4c3e-9d1a-0b1b2c3d4e5f');
    expect(mailer.sent).toHaveLength(0);
  });

  it('emails a loyalty code once, in the shopper language, and retries after a failure', async () => {
    const { body } = await checkout({ locale: 'sq' }, { email: 'arta@example.com' });
    const promo = await admin.promotion.create({
      data: {
        code: 'ROS-ABCDEFGH',
        type: 'PERCENT',
        value: 15,
        maxRedemptions: 1,
        phoneKey: '38344123456',
        locale: 'sq',
        emailTo: 'arta@example.com',
        endsAt: new Date('2027-01-20T12:00:00Z'),
      },
    });
    expect(body.id).toBeTruthy();

    mailer.failNext = true;
    await expect(notifications.loyaltyReward(promo.id)).rejects.toThrow('smtp down');
    await notifications.loyaltyReward(promo.id);
    await notifications.loyaltyReward(promo.id); // duplicate job

    expect(mailer.sent).toHaveLength(1);
    const [m] = mailer.sent;
    expect(m!.to).toBe('arta@example.com');
    expect(m!.subject).toBe('Një falënderim nga Rosseti: 15% zbritje');
    expect(m!.text).toContain('Faleminderit që blini te Rosseti, Arta Krasniqi');
    expect(m!.text).toContain('ROS-ABCDEFGH');
    expect(m!.text).toContain('20.01.2027');
    expect(m!.html).toContain('https://rosseti-ks.com/sq/shop');
  });
});
