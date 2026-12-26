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
import type { Mailer, MailMessage } from '../../src/modules/notifications/mailer.js';
import { NotificationService } from '../../src/modules/notifications/notification.service.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';
const EN = 'Merino Polo Knit';
const SQ = 'Triko polo merino';

class FakeMailer implements Mailer {
  sent: MailMessage[] = [];
  async send(m: MailMessage) {
    this.sent.push(m);
  }
}

describe('Albanian product names after the product page', () => {
  let app: FastifyInstance;
  let mailer: FakeMailer;
  let notifications: NotificationService;
  let productId: string;
  let variantId: string;

  const checkout = async (locale: 'en' | 'sq', agent = request(app.server)) => {
    const res = await agent.post('/v1/orders').send({
      items: [{ variantId, quantity: 1 }],
      paymentMethod: 'COD',
      locale,
      customer: {
        name: 'Arta',
        phone: '+38344123456',
        email: 'arta@example.com',
        address: 'Rr. 1',
        city: 'Prishtinë',
      },
    });
    expect(res.status).toBe(201);
    return res.body as { id: string; orderNumber: string };
  };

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
    const { product, variant } = await createProductWithVariant(admin, { stockQty: 20 });
    productId = product.id;
    variantId = variant.id;
    await admin.product.update({ where: { id: productId }, data: { name: EN, nameSq: SQ } });
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('quotes the bag with both names', async () => {
    const res = await request(app.server)
      .post('/v1/cart/quote')
      .send({ items: [{ variantId, quantity: 1 }] });
    expect(res.body.lines[0]).toMatchObject({ name: EN, nameSq: SQ });
  });

  it('keeps both names on the order, as they were at checkout', async () => {
    const { id, orderNumber } = await checkout('sq');
    await admin.product.update({
      where: { id: productId },
      data: { name: 'Renamed', nameSq: 'Riemëruar' },
    });

    expect(await admin.orderItem.findFirstOrThrow({ where: { orderId: id } })).toMatchObject({
      productName: EN,
      productNameSq: SQ,
    });
    const tracked = await request(app.server)
      .post('/v1/orders/track')
      .send({ orderNumber, contact: '044 123 456' });
    expect(tracked.body.items[0]).toMatchObject({ productName: EN, productNameSq: SQ });
  });

  it('shows both names in the shopper account', async () => {
    const agent = request.agent(app.server);
    await agent
      .post('/v1/auth/register')
      .send({ name: 'Arta', email: 'arta@example.com', password: 'a long enough password' })
      .expect(201);
    const { id } = await checkout('sq', agent);
    const res = await agent.get(`/v1/account/orders/${id}`);
    expect(res.body.items[0]).toMatchObject({ productName: EN, productNameSq: SQ });
  });

  it('emails the shopper in their language and the shop in English', async () => {
    await notifications.orderCreated((await checkout('sq')).id);
    await notifications.orderCreated((await checkout('en')).id);

    const [sq, shop, en] = mailer.sent;
    for (const body of [sq!.html, sq!.text]) {
      expect(body).toContain(SQ);
      expect(body).not.toContain(EN);
    }
    expect(shop!.to).toBe('orders@rosseti-ks.com');
    expect(shop!.html).toContain(EN);
    expect(en!.html).toContain(EN);
    expect(en!.html).not.toContain(SQ);
  });

  it('names the product in the back-in-stock email in the language of the sign-up', async () => {
    await admin.stockAlert.createMany({
      data: [
        { variantId, email: 'a@example.com', locale: 'sq' },
        { variantId, email: 'b@example.com', locale: 'en' },
      ],
    });
    await notifications.backInStock(variantId);
    const to = (email: string) => mailer.sent.find((m) => m.to === email)!;
    expect(to('a@example.com').html).toContain(SQ);
    expect(to('b@example.com').html).toContain(EN);
  });

  it('prints the Albanian name on an Albanian invoice', async () => {
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD });
    const clerk = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    const { id } = await checkout('sq');
    const res = await clerk.get(`/v1/admin/orders/${id}/invoice`);
    expect(res.body.html).toContain(SQ);
    expect(res.body.html).not.toContain(EN);
  });

  it('falls back to the English name when there is no Albanian one', async () => {
    await admin.product.update({ where: { id: productId }, data: { nameSq: null } });
    await notifications.orderCreated((await checkout('sq')).id);
    expect(mailer.sent[0]!.html).toContain(EN);
  });
});
