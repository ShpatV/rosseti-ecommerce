import type { TransactionClient } from '../../db/client.js';
import type { RegisterInput, UpdateProfileInput } from './customers.schemas.js';

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export const profileSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  address: true,
  city: true,
  createdAt: true,
} as const;

/** Customer data access. Callers set the RLS context (system or customer) on `tx`. */
export class CustomersRepository {
  findByEmail(tx: TransactionClient, email: string) {
    return tx.customer.findUnique({ where: { email } });
  }

  create(tx: TransactionClient, input: Omit<RegisterInput, 'password'>, passwordHash: string) {
    return tx.customer.create({
      data: {
        email: input.email,
        name: input.name,
        phone: input.phone ?? null,
        locale: input.locale ?? 'en',
        passwordHash,
        lastLoginAt: new Date(), // registering starts a session
      },
      select: profileSelect,
    });
  }

  findProfile(tx: TransactionClient, id: string) {
    return tx.customer.findUnique({ where: { id }, select: profileSelect });
  }

  updateProfile(tx: TransactionClient, id: string, data: UpdateProfileInput) {
    return tx.customer.update({ where: { id }, data, select: profileSelect });
  }

  async recordFailure(tx: TransactionClient, id: string) {
    const { failedLogins } = await tx.customer.update({
      where: { id },
      data: { failedLogins: { increment: 1 } },
      select: { failedLogins: true },
    });
    if (failedLogins >= MAX_FAILED_LOGINS) {
      await tx.customer.update({
        where: { id },
        data: { lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000), failedLogins: 0 },
      });
    }
  }

  findByGoogleSub(tx: TransactionClient, googleSub: string) {
    return tx.customer.findUnique({ where: { googleSub } });
  }

  linkGoogle(tx: TransactionClient, id: string, googleSub: string) {
    return tx.customer.update({
      where: { id },
      data: { googleSub, failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
  }

  /** A shopper who signed up with Google: no password until they set one by reset link. */
  createFromGoogle(
    tx: TransactionClient,
    input: { email: string; name: string; googleSub: string; locale: string },
  ) {
    return tx.customer.create({
      data: { ...input, passwordHash: null, lastLoginAt: new Date() },
      select: profileSelect,
    });
  }

  recordSuccess(tx: TransactionClient, id: string) {
    return tx.customer.update({
      where: { id },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
  }

  /** Scoped in the query as well as by RLS, so a misconfigured role cannot leak orders. */
  listOrders(tx: TransactionClient, customerId: string) {
    return tx.order.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        number: true,
        status: true,
        paymentMethod: true,
        totalCents: true,
        createdAt: true,
        items: { select: { quantity: true } },
      },
    });
  }

  findOrder(tx: TransactionClient, customerId: string, id: string) {
    return tx.order.findFirst({
      where: { id, customerId },
      select: {
        id: true,
        number: true,
        status: true,
        paymentMethod: true,
        subtotalCents: true,
        discountCents: true,
        deliveryCents: true,
        totalCents: true,
        promotionCode: true,
        shippingAddress: true,
        shippingCity: true,
        createdAt: true,
        items: {
          select: {
            id: true,
            productName: true,
            productNameSq: true,
            size: true,
            color: true,
            quantity: true,
            unitPriceCents: true,
          },
        },
      },
    });
  }

  /** Cancels any open links for the customer, then stores the new one's hash. */
  async createResetToken(
    tx: TransactionClient,
    customerId: string,
    tokenHash: string,
    expiresAt: Date,
  ) {
    await tx.passwordResetToken.updateMany({
      where: { customerId, usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.passwordResetToken.create({ data: { customerId, tokenHash, expiresAt } });
  }

  /** Marks a live token used; returns its customer, or null if invalid/used/expired. */
  async consumeResetToken(tx: TransactionClient, tokenHash: string) {
    const rows = await tx.$queryRaw<{ customerId: string }[]>`
      UPDATE "PasswordResetToken" SET "usedAt" = now()
      WHERE "tokenHash" = ${tokenHash} AND "usedAt" IS NULL AND "expiresAt" > now()
      RETURNING "customerId"`;
    return rows[0]?.customerId ?? null;
  }

  async sessionVersion(tx: TransactionClient, id: string) {
    const row = await tx.customer.findUnique({ where: { id }, select: { sessionVersion: true } });
    return row?.sessionVersion ?? null;
  }

  async setPassword(tx: TransactionClient, id: string, passwordHash: string) {
    await tx.customer.update({
      where: { id },
      data: {
        passwordHash,
        failedLogins: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    });
    await tx.passwordResetToken.updateMany({
      where: { customerId: id, usedAt: null },
      data: { usedAt: new Date() },
    });
  }
}
