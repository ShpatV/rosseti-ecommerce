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
const DAY = 86_400_000;

const hero = (over: object = {}) => ({
  placement: 'HERO',
  title: 'Spring Drop',
  subtitle: 'New silhouettes for the season',
  ctaLabel: 'Shop now',
  ctaHref: '/shop?sort=newest',
  imageUrl: 'https://media.rosseti-ks.com/hero.jpg',
  mobileImageUrl: 'https://media.rosseti-ks.com/hero-m.jpg',
  alt: 'Model in a satin dress',
  ...over,
});

describe('banners', () => {
  let app: FastifyInstance;
  let staff: TestAgent;

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  const publicBanners = (placement: string) =>
    request(app.server).get(`/v1/banners?placement=${placement}`);

  it('lets staff create a banner that then shows on the storefront', async () => {
    const created = await staff.post('/v1/admin/banners').send(hero());

    expect(created.status).toBe(201);
    const res = await publicBanners('HERO');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      expect.objectContaining({
        title: 'Spring Drop',
        ctaHref: '/shop?sort=newest',
        imageUrl: 'https://media.rosseti-ks.com/hero.jpg',
        mobileImageUrl: 'https://media.rosseti-ks.com/hero-m.jpg',
      }),
    ]);
    expect(res.headers['cache-control']).toContain('s-maxage=60');
  });

  it('hides inactive and out-of-schedule banners, and orders the rest', async () => {
    const now = Date.now();
    await staff.post('/v1/admin/banners').send(hero({ title: 'Second', sortOrder: 2 }));
    await staff.post('/v1/admin/banners').send(hero({ title: 'First', sortOrder: 1 }));
    await staff.post('/v1/admin/banners').send(hero({ title: 'Off', active: false }));
    await staff
      .post('/v1/admin/banners')
      .send(hero({ title: 'Future', startsAt: new Date(now + DAY).toISOString() }));
    await staff
      .post('/v1/admin/banners')
      .send(hero({ title: 'Expired', endsAt: new Date(now - DAY).toISOString() }));
    await staff
      .post('/v1/admin/banners')
      .send({ placement: 'ANNOUNCEMENT', title: 'Cash on delivery across Kosovo' });

    const heroes = await publicBanners('HERO');
    const bar = await publicBanners('ANNOUNCEMENT');

    expect(heroes.body.map((b: { title: string }) => b.title)).toEqual(['First', 'Second']);
    expect(bar.body.map((b: { title: string }) => b.title)).toEqual([
      'Cash on delivery across Kosovo',
    ]);
  });

  it('requires an image for hero and promo banners but not announcements', async () => {
    expect((await staff.post('/v1/admin/banners').send(hero({ imageUrl: undefined }))).status).toBe(
      400,
    );
    expect(
      (await staff.post('/v1/admin/banners').send({ placement: 'ANNOUNCEMENT', title: 'Hi' }))
        .status,
    ).toBe(201);
  });

  it('only allows internal or https links and images', async () => {
    for (const bad of [
      hero({ ctaHref: 'javascript:alert(1)' }),
      hero({ ctaHref: '//evil.example' }),
      hero({ imageUrl: 'http://insecure.example/x.jpg' }),
    ]) {
      expect((await staff.post('/v1/admin/banners').send(bad)).status).toBe(400);
    }
  });

  it('rejects an end date before the start date', async () => {
    const res = await staff
      .post('/v1/admin/banners')
      .send(hero({ startsAt: '2027-02-01T00:00:00.000Z', endsAt: '2027-01-01T00:00:00.000Z' }));

    expect(res.status).toBe(400);
  });

  it('lists every banner for staff, updates and deletes them', async () => {
    const { body } = await staff.post('/v1/admin/banners').send(hero({ active: false }));

    const list = await staff.get('/v1/admin/banners');
    const updated = await staff
      .patch(`/v1/admin/banners/${body.id}`)
      .send({ active: true, title: 'Live', version: body.version });
    const deleted = await staff.delete(`/v1/admin/banners/${body.id}`);

    expect(list.body).toHaveLength(1);
    expect(updated.body).toMatchObject({ active: true, title: 'Live' });
    expect(deleted.status).toBe(204);
    expect(await admin.auditLog.count({ where: { entity: 'Banner' } })).toBe(3);
  });

  it('rejects an unknown placement', async () => {
    expect((await publicBanners('POPUP')).status).toBe(400);
  });

  it('requires a staff session to manage banners', async () => {
    expect((await request(app.server).post('/v1/admin/banners').send(hero())).status).toBe(401);
  });
});
