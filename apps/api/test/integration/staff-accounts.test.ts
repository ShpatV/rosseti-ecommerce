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
const NEW_PASSWORD = 'a different long passphrase';

interface Member {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
  active: boolean;
  lastLoginAt: string | null;
  locked: boolean;
}

describe('staff accounts', () => {
  let app: FastifyInstance;
  let boss: TestAgent;
  let clerk: TestAgent;
  let bossId: string;
  let clerkId: string;

  const login = (email: string, password: string) =>
    request(app.server).post('/v1/admin/auth/login').send({ email, password });

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    ({ id: bossId } = await createStaff(admin, {
      email: 'boss@rosseti-ks.com',
      password: PASSWORD,
      role: 'ADMIN',
    }));
    ({ id: clerkId } = await createStaff(admin, {
      email: 'shop@rosseti-ks.com',
      password: PASSWORD,
      role: 'STAFF',
    }));
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    clerk = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('is for admins only', async () => {
    expect((await request(app.server).get('/v1/admin/staff')).status).toBe(401);
    expect((await clerk.get('/v1/admin/staff')).status).toBe(403);
    expect(
      (
        await clerk
          .post('/v1/admin/staff')
          .send({ email: 'x@y.co', name: 'X', role: 'ADMIN', password: PASSWORD })
      ).status,
    ).toBe(403);
    expect((await clerk.patch(`/v1/admin/staff/${clerkId}`).send({ role: 'ADMIN' })).status).toBe(
      403,
    );
    expect(
      (await clerk.post(`/v1/admin/staff/${bossId}/password`).send({ password: NEW_PASSWORD }))
        .status,
    ).toBe(403);
  });

  it('lists the team without secrets', async () => {
    const res = await boss.get('/v1/admin/staff');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const list = res.body as Member[];
    expect(list.map((m) => m.email)).toEqual(['boss@rosseti-ks.com', 'shop@rosseti-ks.com']);
    expect(list[0]).toMatchObject({ role: 'ADMIN', active: true, locked: false });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/);
  });

  it('adds a team member who can then sign in', async () => {
    const res = await boss.post('/v1/admin/staff').send({
      email: ' Drita@Rosseti-ks.com ',
      name: 'Drita',
      role: 'STAFF',
      password: PASSWORD,
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: 'drita@rosseti-ks.com', role: 'STAFF', active: true });
    expect(res.body.passwordHash).toBeUndefined();
    expect((await login('drita@rosseti-ks.com', PASSWORD)).status).toBe(200);

    const audit = await admin.auditLog.findFirstOrThrow({ where: { action: 'staff.create' } });
    expect(JSON.stringify(audit.data)).not.toContain(PASSWORD);

    const again = await boss
      .post('/v1/admin/staff')
      .send({ email: 'drita@rosseti-ks.com', name: 'D', role: 'STAFF', password: PASSWORD });
    expect(again.status).toBe(409);
    expect(
      (
        await boss
          .post('/v1/admin/staff')
          .send({ email: 'a@b.co', name: 'A', role: 'STAFF', password: 'short' })
      ).status,
    ).toBe(400);
    expect(
      (
        await boss
          .post('/v1/admin/staff')
          .send({ email: 'a@b.co', name: 'A', role: 'OWNER', password: PASSWORD })
      ).status,
    ).toBe(400);
  });

  it('changes roles and switches people off, effective on their next click', async () => {
    const promoted = await boss.patch(`/v1/admin/staff/${clerkId}`).send({ role: 'ADMIN' });
    expect(promoted.status).toBe(200);
    expect((await clerk.get('/v1/admin/staff')).status).toBe(200);

    const off = await boss.patch(`/v1/admin/staff/${clerkId}`).send({ active: false });
    expect(off.body.active).toBe(false);
    expect((await clerk.get('/v1/admin/auth/me')).status).toBe(401);
    expect((await login('shop@rosseti-ks.com', PASSWORD)).status).toBe(401);

    await boss.patch(`/v1/admin/staff/${clerkId}`).send({ active: true });
    expect((await login('shop@rosseti-ks.com', PASSWORD)).status).toBe(200);
    expect(await admin.auditLog.count({ where: { action: 'staff.update' } })).toBe(3);
  });

  it('never leaves the shop without an active admin, and admins cannot lock themselves out', async () => {
    const self = await boss.patch(`/v1/admin/staff/${bossId}`).send({ active: false });
    expect(self.status).toBe(400);
    expect((await boss.patch(`/v1/admin/staff/${bossId}`).send({ role: 'STAFF' })).status).toBe(
      400,
    );
    // Renaming yourself is fine.
    expect((await boss.patch(`/v1/admin/staff/${bossId}`).send({ name: 'Owner' })).status).toBe(
      200,
    );

    // A second admin can be demoted while another admin remains.
    await boss.patch(`/v1/admin/staff/${clerkId}`).send({ role: 'ADMIN' });
    const other = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    expect((await other.patch(`/v1/admin/staff/${bossId}`).send({ role: 'STAFF' })).status).toBe(
      200,
    );
    expect(
      (await other.patch(`/v1/admin/staff/${clerkId}`).send({ name: 'x', extra: 1 })).status,
    ).toBe(400);
    expect(
      (await boss.patch('/v1/admin/staff/00000000-0000-4000-8000-000000000000').send({ name: 'x' }))
        .status,
    ).toBe(403); // boss is no longer an admin
  });

  it('lets an admin set a new password: unlocks and signs out old sessions', async () => {
    await admin.staffUser.update({
      where: { id: clerkId },
      data: { lockedUntil: new Date(Date.now() + 3600_000), failedLogins: 3 },
    });
    expect((await boss.get('/v1/admin/staff')).body[1].locked).toBe(true);

    const res = await boss
      .post(`/v1/admin/staff/${clerkId}/password`)
      .send({ password: NEW_PASSWORD });
    expect(res.status).toBe(204);
    expect((await clerk.get('/v1/admin/auth/me')).status).toBe(401);
    expect((await login('shop@rosseti-ks.com', PASSWORD)).status).toBe(401);
    expect((await login('shop@rosseti-ks.com', NEW_PASSWORD)).status).toBe(200);
    expect(
      (await boss.post(`/v1/admin/staff/${clerkId}/password`).send({ password: 'short' })).status,
    ).toBe(400);
  });

  it('lets anyone change their own password, keeping this session and ending the others', async () => {
    const otherDevice = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    const wrong = await clerk
      .post('/v1/admin/auth/password')
      .send({ currentPassword: 'nope nope nope', newPassword: NEW_PASSWORD });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('WRONG_PASSWORD');

    const ok = await clerk
      .post('/v1/admin/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(ok.status).toBe(204);
    expect((await clerk.get('/v1/admin/auth/me')).status).toBe(200);
    expect((await otherDevice.get('/v1/admin/auth/me')).status).toBe(401);
    expect((await login('shop@rosseti-ks.com', NEW_PASSWORD)).status).toBe(200);
    expect(
      (
        await clerk
          .post('/v1/admin/auth/password')
          .send({ currentPassword: NEW_PASSWORD, newPassword: NEW_PASSWORD })
      ).body.code,
    ).toBe('BAD_REQUEST');
  });
});
