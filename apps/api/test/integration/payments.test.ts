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
import { PaymentsService } from '../../src/modules/payments/payments.service.js';
import { PaymentsRepository } from '../../src/modules/payments/payments.repository.js';
import { AuditRepository } from '../../src/modules/audit/audit.repository.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

interface Detail {
  status: string;
  paymentStatus: string;
  paidAt: string | null;
  totalCents: number;
  payments: {
    status: string;
    method: string;
    amountCents: number;
    reason: string | null;
    reference: string | null;
    actor: string | null;
  }[];
}

describe('payment tracking', () => {
  let app: FastifyInstance;
  let staff: TestAgent;
  let boss: TestAgent;
  let variantId: string;

  const placeOrder = async (paymentMethod: 'COD' | 'CARD_POS' = 'COD') => {
    const res = await request(app.server)
      .post('/v1/orders')
      .send({
        items: [{ variantId, quantity: 1 }],
        paymentMethod,
        customer: { name: 'Arta', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtinë' },
      });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.id as string;
  };
  const pay = (id: string, body: object, agent: TestAgent = staff) =>
    agent.post(`/v1/admin/orders/${id}/payments`).send(body);
  const detail = async (id: string) => {
    const res = await staff.get(`/v1/admin/orders/${id}`);
    expect(res.status).toBe(200);
    return res.body as Detail;
  };
  const move = (id: string, status: string) =>
    staff.post(`/v1/admin/orders/${id}/status`).send({ status });

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    ({
      variant: { id: variantId },
    } = await createProductWithVariant(admin, { stockQty: 50, priceCents: 5000 }));
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('starts every order as awaiting payment, with an empty history', async () => {
    const id = await placeOrder();
    const d = await detail(id);
    expect(d.paymentStatus).toBe('AWAITING');
    expect(d.paidAt).toBeNull();
    expect(d.payments).toEqual([]);
  });

  it('records a declined card at the door, a retry and the payment', async () => {
    const id = await placeOrder('CARD_POS');

    const trying = await pay(id, { status: 'ATTEMPTING', reference: 'POS-778' });
    expect(trying.status).toBe(200);
    expect(trying.body.paymentStatus).toBe('ATTEMPTING');

    const declined = await pay(id, { status: 'FAILED', reason: 'Card declined by bank' });
    expect(declined.body.paymentStatus).toBe('FAILED');

    const paid = await pay(id, { status: 'PAID', reference: 'POS-779' });
    expect(paid.body).toMatchObject({ paymentStatus: 'PAID', paidAt: expect.any(String) });
    expect(paid.body.payments.map((p: { status: string }) => p.status)).toEqual([
      'ATTEMPTING',
      'FAILED',
      'PAID',
    ]);
    expect(paid.body.payments[1]).toMatchObject({
      method: 'CARD_POS',
      amountCents: paid.body.totalCents,
      reason: 'Card declined by bank',
      actor: 'shop@rosseti-ks.com',
    });
    const audit = await admin.auditLog.findMany({ where: { action: 'payment.record' } });
    expect(audit).toHaveLength(3);
  });

  it('refuses impossible payment changes', async () => {
    const id = await placeOrder();
    const refund = await pay(id, { status: 'REFUNDED', reason: 'Nothing was paid' }, boss);
    expect(refund.status).toBe(409);
    expect(refund.body.code).toBe('INVALID_TRANSITION');

    await pay(id, { status: 'PAID' });
    expect((await pay(id, { status: 'FAILED', reason: 'x' })).status).toBe(409);
    expect((await pay(id, { status: 'PAID' })).status).toBe(409);
  });

  it('validates input: reasons for failures, amounts within the order, strict body', async () => {
    const id = await placeOrder();
    expect((await pay(id, { status: 'FAILED' })).status).toBe(400);
    expect((await pay(id, { status: 'BOGUS' })).status).toBe(400);
    expect((await pay(id, { status: 'PAID', extra: 1 })).status).toBe(400);
    const { totalCents } = await detail(id);
    expect((await pay(id, { status: 'PAID', amountCents: totalCents + 1 })).status).toBe(400);
    expect((await pay(id, { status: 'PAID', amountCents: 0 })).status).toBe(400);
    expect((await pay('00000000-0000-4000-8000-000000000000', { status: 'PAID' })).status).toBe(
      404,
    );
  });

  it('lets only admins refund, for up to what was paid', async () => {
    const id = await placeOrder();
    await pay(id, { status: 'PAID' });
    const { totalCents } = await detail(id);
    expect((await pay(id, { status: 'REFUNDED', reason: 'Wrong size' })).status).toBe(403);
    expect(
      (await pay(id, { status: 'REFUNDED', reason: 'x', amountCents: totalCents + 1 }, boss))
        .status,
    ).toBe(400);
    const r = await pay(id, { status: 'REFUNDED', reason: 'Wrong size' }, boss);
    expect(r.status).toBe(200);
    expect(r.body.paymentStatus).toBe('REFUNDED');
  });

  it('treats delivery as paid on the doorstep, unless a payment problem is open', async () => {
    const cod = await placeOrder();
    await move(cod, 'SHIPPED');
    const delivered = await move(cod, 'DELIVERED');
    expect(delivered.body.paymentStatus).toBe('PAID');
    expect(delivered.body.payments).toEqual([
      expect.objectContaining({ status: 'PAID', method: 'COD', reason: 'Collected on delivery' }),
    ]);

    // A failed card must be sorted out (paid or cancelled) before delivery.
    const card = await placeOrder('CARD_POS');
    await pay(card, { status: 'FAILED', reason: 'Card declined' });
    await move(card, 'SHIPPED');
    const blocked = await move(card, 'DELIVERED');
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('PAYMENT_OPEN');
  });

  it('closes an unpaid payment when the order is cancelled, keeps a paid one for refund', async () => {
    const unpaid = await placeOrder();
    expect((await move(unpaid, 'CANCELLED')).body.paymentStatus).toBe('CANCELLED');

    const paid = await placeOrder();
    await pay(paid, { status: 'PAID' });
    expect((await move(paid, 'CANCELLED')).body.paymentStatus).toBe('PAID');
  });

  it('filters and counts orders by payment status', async () => {
    const a = await placeOrder();
    const b = await placeOrder();
    await placeOrder();
    await pay(a, { status: 'FAILED', reason: 'Declined' });
    await pay(b, { status: 'PAID' });

    const failed = await staff.get('/v1/admin/orders?payment=FAILED');
    expect(failed.status).toBe(200);
    expect(failed.body.items.map((o: { id: string }) => o.id)).toEqual([a]);
    expect(failed.body.items[0].paymentStatus).toBe('FAILED');
    expect(failed.body.paymentCounts).toMatchObject({ AWAITING: 1, FAILED: 1, PAID: 1 });
    expect((await staff.get('/v1/admin/orders?payment=NOPE')).status).toBe(400);
  });

  it('puts payment problems in the admin bell', async () => {
    const a = await placeOrder();
    await pay(a, { status: 'FAILED', reason: 'Declined' });
    const b = await placeOrder();
    await pay(b, { status: 'ATTEMPTING' });
    await admin.paymentAttempt.updateMany({
      where: { status: 'ATTEMPTING' },
      data: { createdAt: new Date(Date.now() - 45 * 60_000) },
    });
    const feed = await staff.get('/v1/admin/alerts');
    expect(feed.body.payments).toEqual({ failed: 1, stuck: 1 });
  });

  it('keeps payment history away from other customers (RLS)', async () => {
    const id = await placeOrder();
    await pay(id, { status: 'PAID' });
    const rows = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.role', 'customer', true), set_config('app.customer_id', '00000000-0000-4000-8000-000000000000', true)`;
      return tx.paymentAttempt.findMany();
    });
    expect(rows).toHaveLength(0);
  });

  describe('online card provider (ready for later)', () => {
    let payments: PaymentsService;
    beforeEach(() => {
      payments = new PaymentsService(prisma, new PaymentsRepository(), new AuditRepository());
    });

    it('applies provider events once each, in any order of retries', async () => {
      const id = await placeOrder('CARD_POS');
      const event = {
        provider: 'test',
        eventId: 'evt_1',
        orderId: id,
        status: 'FAILED' as const,
        amountCents: 5000,
        reference: 'pi_123',
        reason: 'insufficient_funds',
      };
      await payments.applyProviderEvent(event);
      await payments.applyProviderEvent(event); // webhook retried
      await payments.applyProviderEvent({
        ...event,
        eventId: 'evt_2',
        status: 'PAID',
        reason: undefined,
      });

      const d = await detail(id);
      expect(d.paymentStatus).toBe('PAID');
      expect(d.payments.map((p) => [p.status, p.reference, p.actor])).toEqual([
        ['FAILED', 'pi_123', null],
        ['PAID', 'pi_123', null],
      ]);
    });

    it('ignores events that would move a payment backwards', async () => {
      const id = await placeOrder('CARD_POS');
      await payments.applyProviderEvent({
        provider: 'test',
        eventId: 'evt_paid',
        orderId: id,
        status: 'PAID',
        amountCents: 5000,
      });
      // A late "attempting" from before the payment went through.
      await payments.applyProviderEvent({
        provider: 'test',
        eventId: 'evt_old',
        orderId: id,
        status: 'ATTEMPTING',
        amountCents: 5000,
      });
      expect((await detail(id)).paymentStatus).toBe('PAID');
    });
  });
});
