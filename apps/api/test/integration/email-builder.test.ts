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
import { EmailTemplatesRepository } from '../../src/modules/email-templates/email-templates.repository.js';
import { EmailTemplatesService } from '../../src/modules/email-templates/email-templates.service.js';
import { SettingsRepository } from '../../src/modules/settings/settings.repository.js';
import { SettingsService } from '../../src/modules/settings/settings.service.js';
import { settingsDefaults } from '../../src/modules/settings/settings.schemas.js';
import { AuditRepository } from '../../src/modules/audit/audit.repository.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

class FakeMailer implements Mailer {
  sent: MailMessage[] = [];
  async send(m: MailMessage) {
    this.sent.push(m);
  }
}

describe('email builder', () => {
  let app: FastifyInstance;
  let jobs: RecordingPublisher;
  let boss: TestAgent;
  let clerk: TestAgent;
  let mailer: FakeMailer;
  let notifications: NotificationService;

  const order = async (locale = 'en') => {
    const { variant } = await createProductWithVariant(admin, { stockQty: 5, priceCents: 9900 });
    const res = await request(app.server)
      .post('/v1/orders')
      .send({
        items: [{ variantId: variant.id, quantity: 1 }],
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
    jobs = new RecordingPublisher();
    app = await buildTestApp(prisma, { jobs });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    jobs.jobs = [];
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    clerk = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    mailer = new FakeMailer();
    const settings = new SettingsService(
      prisma,
      new SettingsRepository(),
      new AuditRepository(),
      settingsDefaults({ DELIVERY_FEE_CENTS: 0, FREE_DELIVERY_FROM_CENTS: 0 }),
    );
    const templates = new EmailTemplatesService(
      prisma,
      new EmailTemplatesRepository(),
      settings,
      new AuditRepository(),
      new RecordingPublisher(),
      'https://rosseti-ks.com',
    );
    notifications = new NotificationService(prisma, mailer, {
      shopUrl: 'https://rosseti-ks.com',
      shopEmail: 'orders@rosseti-ks.com',
      emails: templates,
    });
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('lists every customer email in both languages with defaults and placeholders', async () => {
    const res = await clerk.get('/v1/admin/emails');

    expect(res.status).toBe(200);
    expect(res.body.look).toEqual({
      design: 'classic',
      accentColor: '#141414',
      footerNote: null,
      disabled: [],
    });
    expect(res.body.templates).toHaveLength(16);
    expect(res.body.templates).toContainEqual({
      kind: 'PASSWORD_RESET',
      locale: 'en',
      subject: 'Reset your {shop} password',
      body: expect.stringContaining('{name}'),
      custom: false,
      placeholders: ['name', 'shop'],
    });
    expect(res.body.templates).toContainEqual({
      kind: 'ORDER_SHIPPED',
      locale: 'sq',
      subject: 'Porosia {order} është në rrugë',
      body: expect.stringContaining('{name}'),
      custom: false,
      placeholders: ['name', 'order', 'total', 'shop'],
    });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('saves custom wording that the next email uses, and can reset it', async () => {
    const saved = await boss.put('/v1/admin/emails/templates/ORDER_CONFIRMATION/en').send({
      subject: 'We got it, {name}! ({order})',
      body: 'Thanks for choosing {shop}.\nTotal: {total}',
    });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect(saved.body).toEqual(expect.objectContaining({ custom: true }));

    const o = await order();
    await notifications.orderCreated(o.id);
    const toShopper = mailer.sent.find((m) => m.to === 'arta@example.com')!;
    expect(toShopper.subject).toBe(`We got it, Arta! (${o.orderNumber})`);
    expect(toShopper.text).toContain('Thanks for choosing Rosseti.\nTotal: 99,00 €');

    expect((await boss.delete('/v1/admin/emails/templates/ORDER_CONFIRMATION/en')).status).toBe(
      204,
    );
    const list = await boss.get('/v1/admin/emails');
    expect(
      list.body.templates.find(
        (t: { kind: string; locale: string }) =>
          t.kind === 'ORDER_CONFIRMATION' && t.locale === 'en',
      ),
    ).toEqual(expect.objectContaining({ custom: false, subject: 'Order {order} confirmed' }));
    expect(await admin.auditLog.count({ where: { action: { startsWith: 'email.' } } })).toBe(2);
  });

  it('applies the chosen look and shop details, and skips switched-off emails', async () => {
    expect(
      (
        await boss.put('/v1/admin/emails/look').send({
          design: 'bold',
          accentColor: '#7a1f2b',
          footerNote: 'Free alterations in store.',
          disabled: ['ORDER_SHIPPED'],
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await boss.put('/v1/admin/settings/shop').send({
          name: 'Rosseti KS',
          address: 'Rr. Garibaldi 5',
          city: 'Prishtinë',
          phone: '+383 49 000 000',
          email: 'info@rosseti-ks.com',
          vatNumber: '330000000',
          businessNumber: '811000000',
          website: 'https://rosseti-ks.com',
          instagram: 'https://www.instagram.com/rosseti.ks/',
        })
      ).status,
    ).toBe(200);

    const o = await order();
    await notifications.orderCreated(o.id);
    const m = mailer.sent.find((x) => x.to === 'arta@example.com')!;
    expect(m.html).toContain('background:#7a1f2b;color:#ffffff');
    expect(m.html).toContain('ROSSETI KS');
    expect(m.text).toContain('Free alterations in store.');
    expect(m.text).toContain('Rosseti KS · Rr. Garibaldi 5, Prishtinë');

    await notifications.statusChanged(o.id, 'SHIPPED');
    expect(mailer.sent.filter((x) => /on its way/.test(x.subject))).toEqual([]);
  });

  it('previews unsaved changes with a sample order', async () => {
    const res = await clerk.post('/v1/admin/emails/preview').send({
      kind: 'ORDER_DELIVERED',
      locale: 'sq',
      subject: 'Gëzojeni, {name}',
      body: 'Porosia {order}: {total}',
      look: { design: 'minimal', accentColor: '#0b3d2e' },
    });

    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.subject).toMatch(/^Gëzojeni, /);
    expect(res.body.html).toContain('#0b3d2e');
    expect(res.body.html).toContain('RKS-10001');

    const reward = await clerk
      .post('/v1/admin/emails/preview')
      .send({ kind: 'LOYALTY_REWARD', locale: 'en' });
    expect(reward.body.html).toContain('ROS-');
  });

  it('sends a test email to the signed-in admin through the job queue', async () => {
    const res = await boss
      .post('/v1/admin/emails/test')
      .send({ kind: 'ORDER_SHIPPED', locale: 'en' });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({ to: 'boss@rosseti-ks.com' });
    expect(jobs.jobs).toContainEqual({
      name: 'email.test',
      data: { kind: 'ORDER_SHIPPED', locale: 'en', to: 'boss@rosseti-ks.com' },
    });

    await notifications.testEmail('ORDER_SHIPPED', 'en', 'boss@rosseti-ks.com');
    expect(mailer.sent[0]).toEqual(
      expect.objectContaining({
        to: 'boss@rosseti-ks.com',
        subject: '[Test] Order RKS-10001 is on its way',
      }),
    );
  });

  it('rejects unknown placeholders, HTML-unsafe looks and bad input; changes are admin-only', async () => {
    const put = (path: string, body: object) => boss.put(path).send(body);
    for (const [path, body] of [
      ['/v1/admin/emails/templates/ORDER_SHIPPED/en', { subject: 'Hi {secret}', body: 'x' }],
      ['/v1/admin/emails/templates/ORDER_SHIPPED/en', { subject: '', body: 'x' }],
      ['/v1/admin/emails/templates/ORDER_SHIPPED/de', { subject: 'Hi', body: 'x' }],
      ['/v1/admin/emails/templates/SHOP_NEW_ORDER/en', { subject: 'Hi', body: 'x' }],
      ['/v1/admin/emails/templates/LOYALTY_REWARD/en', { subject: 'Hi {order}', body: 'x' }],
      ['/v1/admin/emails/look', { design: 'neon', accentColor: '#000000' }],
      ['/v1/admin/emails/look', { design: 'bold', accentColor: 'red;background:url(x)' }],
      ['/v1/admin/settings/shop', { name: '' }],
      ['/v1/admin/settings/shop', { name: 'R', website: 'javascript:alert(1)' }],
    ] as const) {
      expect((await put(path, body)).status, `${path} ${JSON.stringify(body)}`).toBe(400);
    }
    expect(
      (
        await clerk
          .put('/v1/admin/emails/templates/ORDER_SHIPPED/en')
          .send({ subject: 'a', body: 'b' })
      ).status,
    ).toBe(403);
    expect(
      (await clerk.put('/v1/admin/emails/look').send({ design: 'bold', accentColor: '#000000' }))
        .status,
    ).toBe(403);
    expect(
      (await clerk.post('/v1/admin/emails/test').send({ kind: 'ORDER_SHIPPED', locale: 'en' }))
        .status,
    ).toBe(403);
    expect((await clerk.put('/v1/admin/settings/shop').send({ name: 'X' })).status).toBe(403);
    expect((await request(app.server).get('/v1/admin/emails')).status).toBe(401);
  });

  it('shows the shop profile publicly for the storefront footer', async () => {
    expect((await request(app.server).get('/v1/settings/shop')).body).toEqual(
      expect.objectContaining({ instagram: 'https://www.instagram.com/rosseti.ks/' }),
    );
    await boss
      .put('/v1/admin/settings/shop')
      .send({ name: 'Rosseti', phone: '+383 49 000 000', hours: ' 10:00 – 22:00 ' });
    const res = await request(app.server).get('/v1/settings/shop');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        name: 'Rosseti',
        phone: '+383 49 000 000',
        hours: '10:00 – 22:00',
      }),
    );
    expect(res.headers['cache-control']).toContain('s-maxage=60');
  });
});
