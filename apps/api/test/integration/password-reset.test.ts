import { createHash } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import { createAdminPrisma, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher, testConfig } from '../helpers/app.js';
import type { Mailer, MailMessage } from '../../src/modules/notifications/mailer.js';
import { NotificationService } from '../../src/modules/notifications/notification.service.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'a long enough password';
const NEW_PASSWORD = 'a brand new password';

class FakeMailer implements Mailer {
  sent: MailMessage[] = [];
  async send(m: MailMessage) {
    this.sent.push(m);
  }
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

describe('welcome email and password reset', () => {
  let app: FastifyInstance;
  let jobs: RecordingPublisher;
  let mailer: FakeMailer;
  let notifications: NotificationService;

  const register = (email = 'arta@example.com', extra: object = {}) =>
    request(app.server)
      .post('/v1/auth/register')
      .send({ email, password: PASSWORD, name: 'Arta Krasniqi', ...extra });
  const forgot = (email: string) =>
    request(app.server).post('/v1/auth/password/forgot').send({ email });
  const reset = (token: string, password = NEW_PASSWORD) =>
    request(app.server).post('/v1/auth/password/reset').send({ token, password });
  const login = (password: string) =>
    request(app.server).post('/v1/auth/login').send({ email: 'arta@example.com', password });
  const resetJobs = () =>
    jobs.jobs.filter((j) => j.name === 'customer.password-reset') as {
      data: { customerId: string; token: string };
    }[];

  beforeAll(async () => {
    jobs = new RecordingPublisher();
    app = await buildTestApp(prisma, { jobs });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    jobs.jobs = [];
    mailer = new FakeMailer();
    notifications = new NotificationService(prisma, mailer, { shopUrl: 'https://rosseti-ks.com' });
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  describe('welcome', () => {
    it('queues a welcome email with the sign-up and remembers the language', async () => {
      const res = await register('arta@example.com', { locale: 'sq' });
      expect(res.status).toBe(201);
      expect(jobs.jobs).toEqual([{ name: 'customer.welcome', data: { customerId: res.body.id } }]);
      const row = await admin.customer.findUniqueOrThrow({ where: { id: res.body.id } });
      expect(row.locale).toBe('sq');
      expect((await register('b@example.com', { locale: 'de' })).status).toBe(400);
    });

    it('sends the welcome once, in the customer language', async () => {
      const { body } = await register('arta@example.com', { locale: 'sq' });
      await notifications.welcome(body.id);
      await notifications.welcome(body.id); // retried job
      expect(mailer.sent).toHaveLength(1);
      const [m] = mailer.sent;
      expect(m!.to).toBe('arta@example.com');
      expect(m!.subject).toBe('Mirë se vini te Rosseti');
      expect(m!.html).toContain('https://rosseti-ks.com/sq/shop');
    });
  });

  describe('forgot password', () => {
    it('answers the same for known and unknown emails, and only emails real accounts', async () => {
      const { body } = await register();
      jobs.jobs = [];

      const unknown = await forgot('nobody@example.com');
      expect(unknown.status).toBe(202);
      expect(resetJobs()).toHaveLength(0);

      const known = await forgot(' Arta@Example.com ');
      expect(known.status).toBe(202);
      expect(known.body).toEqual(unknown.body);
      const [job] = resetJobs();
      expect(job!.data.customerId).toBe(body.id);
      expect(job!.data.token).toMatch(/^[A-Za-z0-9_-]{43}$/);

      // Only a hash is stored, so a database leak cannot reset passwords.
      const rows = await admin.passwordResetToken.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]!.tokenHash).toBe(sha256(job!.data.token));
      expect(rows[0]!.expiresAt.getTime() - Date.now()).toBeGreaterThan(55 * 60_000);
      expect(rows[0]!.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(60 * 60_000);
    });

    it('emails a reset link in the customer language', async () => {
      const { body } = await register('arta@example.com', { locale: 'sq' });
      await forgot('arta@example.com');
      const [job] = resetJobs();
      await notifications.passwordReset(body.id, job!.data.token);
      const [m] = mailer.sent;
      expect(m!.to).toBe('arta@example.com');
      expect(m!.subject).toBe('Ndryshoni fjalëkalimin te Rosseti');
      expect(m!.html).toContain(
        `https://rosseti-ks.com/sq/reset-password?token=${job!.data.token}`,
      );
      expect(m!.text).toContain('1 orë');
    });

    it('validates input and is rate limited', async () => {
      expect((await forgot('not-an-email')).status).toBe(400);
      expect(
        (await request(app.server).post('/v1/auth/password/forgot').send({ email: 'a@b.co', x: 1 }))
          .status,
      ).toBe(400);

      const strict = await buildTestApp(prisma, {
        config: testConfig({ LOGIN_RATE_LIMIT_MAX: '2' }),
      });
      try {
        const hit = () =>
          request(strict.server).post('/v1/auth/password/forgot').send({ email: 'a@b.co' });
        expect((await hit()).status).toBe(202);
        expect((await hit()).status).toBe(202);
        expect((await hit()).status).toBe(429);
      } finally {
        await strict.close();
      }
    });
  });

  describe('reset password', () => {
    let token: string;
    beforeEach(async () => {
      await register();
      await forgot('arta@example.com');
      token = resetJobs().at(-1)!.data.token;
    });

    it('sets the new password, signs the customer in and unlocks the account', async () => {
      await admin.customer.update({
        where: { email: 'arta@example.com' },
        data: { failedLogins: 9, lockedUntil: new Date(Date.now() + 3600_000) },
      });
      const agent = request.agent(app.server);
      const res = await agent
        .post('/v1/auth/password/reset')
        .send({ token, password: NEW_PASSWORD });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ email: 'arta@example.com' });
      expect(String(res.headers['set-cookie'])).toMatch(/rks_customer=/);
      expect((await agent.get('/v1/account/me')).status).toBe(200);

      expect((await login(PASSWORD)).status).toBe(401);
      expect((await login(NEW_PASSWORD)).status).toBe(200);
    });

    it('signs out every other device (e.g. a stolen session) once the password is reset', async () => {
      const laptop = request.agent(app.server);
      await laptop.post('/v1/auth/login').send({ email: 'arta@example.com', password: PASSWORD });
      expect((await laptop.get('/v1/account/me')).status).toBe(200);

      const phone = request.agent(app.server);
      expect(
        (await phone.post('/v1/auth/password/reset').send({ token, password: NEW_PASSWORD }))
          .status,
      ).toBe(200);

      expect((await laptop.get('/v1/account/me')).status).toBe(401);
      expect((await laptop.get('/v1/account/orders')).status).toBe(401);
      expect((await phone.get('/v1/account/me')).status).toBe(200);
      const fresh = request.agent(app.server);
      await fresh
        .post('/v1/auth/login')
        .send({ email: 'arta@example.com', password: NEW_PASSWORD });
      expect((await fresh.get('/v1/account/me')).status).toBe(200);
    });

    it('works once only, and a newer link cancels older ones', async () => {
      await forgot('arta@example.com');
      const newer = resetJobs().at(-1)!.data.token;
      expect((await reset(token)).body).toMatchObject({ code: 'INVALID_RESET_LINK' });
      expect((await reset(newer)).status).toBe(200);
      const again = await reset(newer);
      expect(again.status).toBe(400);
      expect(again.body.code).toBe('INVALID_RESET_LINK');
    });

    it('rejects expired and made-up links, and short passwords', async () => {
      expect((await reset('x'.repeat(43))).body.code).toBe('INVALID_RESET_LINK');
      const short = await reset(token, 'short');
      expect(short.status).toBe(400);
      expect(short.body.code).toBe('VALIDATION_ERROR');

      await admin.passwordResetToken.updateMany({
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      expect((await reset(token)).body.code).toBe('INVALID_RESET_LINK');
      expect((await login(PASSWORD)).status).toBe(200);
    });

    it('lets a guest-checkout customer set a first password', async () => {
      await admin.customer.create({ data: { email: 'guest@example.com', name: 'Guest' } });
      await forgot('guest@example.com');
      const t = resetJobs().at(-1)!.data.token;
      expect((await reset(t)).status).toBe(200);
      expect(
        (
          await request(app.server)
            .post('/v1/auth/login')
            .send({ email: 'guest@example.com', password: NEW_PASSWORD })
        ).status,
      ).toBe(200);
    });

    it('keeps reset tokens away from shopper sessions (RLS)', async () => {
      const rows = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT set_config('app.role', 'customer', true)`;
        return tx.passwordResetToken.findMany();
      });
      expect(rows).toHaveLength(0);
    });
  });
});
