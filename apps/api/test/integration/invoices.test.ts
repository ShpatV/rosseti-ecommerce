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

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';
const customer = { name: 'Arta', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtinë' };

describe('invoices', () => {
  let app: FastifyInstance;
  let boss: TestAgent;
  let clerk: TestAgent;
  let variantId: string;

  const order = async (agent: TestAgent | ReturnType<typeof request> = request(app.server)) => {
    const res = await (agent as TestAgent)
      .post('/v1/orders')
      .send({ items: [{ variantId, quantity: 1 }], paymentMethod: 'COD', customer });
    expect(res.status).toBe(201);
    return res.body.id as string;
  };
  const setStatus = (id: string, status: string) =>
    boss.post(`/v1/admin/orders/${id}/status`).send({ status });

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await admin.$executeRawUnsafe('ALTER SEQUENCE invoice_number_seq RESTART WITH 1');
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    clerk = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    ({
      variant: { id: variantId },
    } = await createProductWithVariant(admin, { stockQty: 50, priceCents: 4900 }));
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('issues one number per order, in sequence, and keeps it', async () => {
    const a = await order();
    const b = await order();

    const first = await clerk.get(`/v1/admin/orders/${b}/invoice`);
    expect(first.status).toBe(200);
    const year = new Date().getUTCFullYear();
    expect(first.body.invoiceNumber).toBe(`INV-${year}-00001`);
    expect(first.body.html).toContain(`INV-${year}-00001`);
    expect(first.headers['cache-control']).toBe('no-store');

    expect((await clerk.get(`/v1/admin/orders/${a}/invoice`)).body.invoiceNumber).toBe(
      `INV-${year}-00002`,
    );
    const again = await clerk.get(`/v1/admin/orders/${b}/invoice`);
    expect(again.body.invoiceNumber).toBe(`INV-${year}-00001`);
    expect(again.body.issuedAt).toBe(first.body.issuedAt);
    expect(await admin.auditLog.count({ where: { action: 'invoice.issue' } })).toBe(2);
  });

  it('does not issue an invoice for a cancelled order, but shows an issued one marked cancelled', async () => {
    const a = await order();
    await setStatus(a, 'CANCELLED');
    expect((await clerk.get(`/v1/admin/orders/${a}/invoice`)).status).toBe(409);

    const b = await order();
    await clerk.get(`/v1/admin/orders/${b}/invoice`);
    await setStatus(b, 'CANCELLED');
    const res = await clerk.get(`/v1/admin/orders/${b}/invoice`);
    expect(res.status).toBe(200);
    expect(res.body.html).toMatch(/ANULUAR|CANCELLED/);
  });

  it('follows the invoice settings the admin saves', async () => {
    const saved = await boss.put('/v1/admin/settings/invoice').send({
      template: 'modern',
      language: 'en',
      accentColor: '#7a1f2b',
      prefix: 'RKS-',
      vatRatePercent: 18,
      footerText: 'Exchanges within 14 days with receipt.',
      show: {
        logo: true,
        shopAddress: true,
        shopContact: true,
        vatNumber: true,
        businessNumber: false,
        customerPhone: false,
        customerEmail: true,
        sku: false,
        variant: true,
        paymentMethod: true,
        orderNumber: true,
        vatBreakdown: true,
        signatures: false,
      },
    });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect((await clerk.get('/v1/admin/settings/invoice')).body.template).toBe('modern');

    const id = await order();
    const res = await clerk.get(`/v1/admin/orders/${id}/invoice`);
    expect(res.body.invoiceNumber).toMatch(/^RKS-\d{4}-00001$/);
    expect(res.body.html).toContain('Exchanges within 14 days with receipt.');
    expect(res.body.html).toContain('#7a1f2b');
    expect(res.body.html).toContain('VAT 18%');
    expect(res.body.html).not.toContain('+38344123456');
  });

  it('previews unsaved settings with a sample order', async () => {
    const res = await clerk.post('/v1/admin/invoices/preview').send({
      template: 'compact',
      language: 'sq',
      accentColor: '#0b3d2e',
      prefix: 'F-',
      vatRatePercent: 0,
      footerText: null,
      show: { logo: true, sku: true },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.html).toContain('size: A5');
    expect(res.body.html).toContain('#0b3d2e');
  });

  it('lets a signed-in customer get the invoice of their delivered order only', async () => {
    const shopper = request.agent(app.server);
    await shopper
      .post('/v1/auth/register')
      .send({ name: 'Arta', email: 'arta@example.com', password: 'correct horse battery' });
    const mine = await order(shopper as unknown as TestAgent);
    const theirs = await order();

    expect((await shopper.get(`/v1/account/orders/${mine}/invoice`)).status).toBe(409);
    await setStatus(mine, 'SHIPPED');
    await setStatus(mine, 'DELIVERED');
    const res = await shopper.get(`/v1/account/orders/${mine}/invoice`);
    expect(res.status).toBe(200);
    expect(res.body.invoiceNumber).toMatch(/^INV-/);

    await setStatus(theirs, 'SHIPPED');
    await setStatus(theirs, 'DELIVERED');
    expect((await shopper.get(`/v1/account/orders/${theirs}/invoice`)).status).toBe(404);
    expect((await request(app.server).get(`/v1/account/orders/${mine}/invoice`)).status).toBe(401);
  });

  it('validates settings and keeps changes admin-only', async () => {
    for (const body of [
      { template: 'fancy' },
      { template: 'classic', language: 'de' },
      { template: 'classic', accentColor: 'red' },
      { template: 'classic', vatRatePercent: 120 },
      { template: 'classic', prefix: '<script>' },
      { template: 'classic', show: { hacker: true } },
    ]) {
      expect(
        (await boss.put('/v1/admin/settings/invoice').send(body)).status,
        JSON.stringify(body),
      ).toBe(400);
    }
    expect(
      (await clerk.put('/v1/admin/settings/invoice').send({ template: 'classic' })).status,
    ).toBe(403);
    expect((await request(app.server).get('/v1/admin/settings/invoice')).status).toBe(401);
    expect(
      (await clerk.get('/v1/admin/orders/7f1c3a52-6a3a-4c3e-9d1a-0b1b2c3d4e5f/invoice')).status,
    ).toBe(404);
  });
});
