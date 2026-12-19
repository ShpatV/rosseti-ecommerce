import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';
import { AUTH_COOKIE } from '../../src/plugins/auth.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

describe('staff authentication', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  const login = (body: object) => request(app.server).post('/v1/admin/auth/login').send(body);

  it('stores passwords as argon2id hashes, never in plain text', async () => {
    const staff = await admin.staffUser.findUniqueOrThrow({
      where: { email: 'boss@rosseti-ks.com' },
    });

    expect(staff.passwordHash).toMatch(/^\$argon2id\$/);
    expect(staff.passwordHash).not.toContain(PASSWORD);
  });

  it('logs in with an HttpOnly session cookie and returns the profile without the hash', async () => {
    const res = await login({ email: 'Boss@Rosseti-KS.com ', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: 'boss@rosseti-ks.com', role: 'ADMIN' });
    expect(JSON.stringify(res.body)).not.toContain('argon2');
    expect(String(res.headers['set-cookie'])).toMatch(new RegExp(`${AUTH_COOKIE}=.+HttpOnly`));
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await login({ email: 'boss@rosseti-ks.com', password: 'nope-nope-nope' });
    const unknown = await login({ email: 'ghost@rosseti-ks.com', password: 'nope-nope-nope' });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('locks the account for 15 minutes after 5 failed attempts', async () => {
    for (let i = 0; i < 5; i++)
      await login({ email: 'boss@rosseti-ks.com', password: 'bad-password' });

    const res = await login({ email: 'boss@rosseti-ks.com', password: PASSWORD });

    expect(res.status).toBe(423);
    expect(res.body.code).toBe('ACCOUNT_LOCKED');
    const staff = await admin.staffUser.findUniqueOrThrow({
      where: { email: 'boss@rosseti-ks.com' },
    });
    expect(staff.lockedUntil!.getTime() - Date.now()).toBeGreaterThan(14 * 60_000);
  });

  it('resets the failure counter after a successful login', async () => {
    await login({ email: 'boss@rosseti-ks.com', password: 'bad-password' });
    await login({ email: 'boss@rosseti-ks.com', password: PASSWORD });

    const staff = await admin.staffUser.findUniqueOrThrow({
      where: { email: 'boss@rosseti-ks.com' },
    });
    expect(staff.failedLogins).toBe(0);
    expect(staff.lastLoginAt).not.toBeNull();
  });

  it('refuses deactivated staff', async () => {
    await createStaff(admin, { email: 'old@rosseti-ks.com', password: PASSWORD, active: false });

    expect((await login({ email: 'old@rosseti-ks.com', password: PASSWORD })).status).toBe(401);
  });

  it('returns the current staff member from /me', async () => {
    const agent = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);

    const res = await agent.get('/v1/admin/auth/me');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: 'boss@rosseti-ks.com', role: 'ADMIN' });
  });

  it('cuts off a session as soon as the staff member is deactivated', async () => {
    const agent = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    await admin.staffUser.update({
      where: { email: 'boss@rosseti-ks.com' },
      data: { active: false },
    });

    expect((await agent.get('/v1/admin/auth/me')).status).toBe(401);
  });

  it('logs out by clearing the cookie', async () => {
    const agent = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);

    const out = await agent.post('/v1/admin/auth/logout').send({});

    expect(out.status).toBe(204);
    expect((await agent.get('/v1/admin/auth/me')).status).toBe(401);
  });

  it('rejects state-changing requests that are not JSON (CSRF hardening)', async () => {
    const res = await request(app.server)
      .post('/v1/admin/auth/login')
      .set('content-type', 'text/plain')
      .send(JSON.stringify({ email: 'boss@rosseti-ks.com', password: PASSWORD }));

    expect(res.status).toBe(415);
  });
});
