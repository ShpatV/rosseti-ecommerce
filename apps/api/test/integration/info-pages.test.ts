import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';
import { INFO_PAGE_SLUGS } from '../../src/modules/pages/pages.schemas.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

describe('info pages', () => {
  let app: FastifyInstance;
  let staff: TestAgent;

  const edit = (slug: string, body: object) => staff.put(`/v1/admin/pages/${slug}`).send(body);
  const fullBody = (version: number, extra: object = {}) => ({
    titleEn: 'Delivery',
    titleSq: 'Dërgesa',
    bodyEn: '## Kosovo\nNext day in Prishtina.\n\n- Free over €100',
    bodySq: '## Kosova\nDitën tjetër në Prishtinë.',
    published: true,
    version,
    ...extra,
  });

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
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

  describe('storefront', () => {
    it('has a built-in text for every page in both languages before anyone edits it', async () => {
      for (const slug of INFO_PAGE_SLUGS) {
        const en = await request(app.server).get(`/v1/pages/${slug}`);
        const sq = await request(app.server).get(`/v1/pages/${slug}?locale=sq`);
        expect(en.status, slug).toBe(200);
        expect(en.body.title).toBeTruthy();
        expect(en.body.body.length).toBeGreaterThan(40);
        expect(sq.body.title).not.toBe(en.body.title);
        expect(en.headers['cache-control']).toContain('s-maxage');
      }
    });

    it('lists the published pages for the footer', async () => {
      const res = await request(app.server).get('/v1/pages?locale=sq');
      expect(res.status).toBe(200);
      expect(res.body.map((p: { slug: string }) => p.slug)).toEqual([...INFO_PAGE_SLUGS]);
      expect(res.body[0]).toEqual({ slug: INFO_PAGE_SLUGS[0], title: expect.any(String) });
    });

    it('hides an unpublished page and 404s on unknown slugs', async () => {
      const { body } = await staff.get('/v1/admin/pages/terms');
      expect((await edit('terms', fullBody(body.version, { published: false }))).status).toBe(200);
      expect((await request(app.server).get('/v1/pages/terms')).status).toBe(404);
      const list = await request(app.server).get('/v1/pages');
      expect(list.body.map((p: { slug: string }) => p.slug)).not.toContain('terms');
      expect((await request(app.server).get('/v1/pages/secret')).status).toBe(404);
    });
  });

  describe('admin', () => {
    it('lets staff edit a page, shows it right away, and audits it', async () => {
      const list = await staff.get('/v1/admin/pages');
      expect(list.status).toBe(200);
      expect(list.headers['cache-control']).toBe('no-store');
      const delivery = list.body.find((p: { slug: string }) => p.slug === 'delivery');
      expect(delivery).toMatchObject({ published: true, version: 0, edited: false });

      const res = await edit('delivery', fullBody(0));
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ version: 1, edited: true, titleSq: 'Dërgesa' });

      const sq = await request(app.server).get('/v1/pages/delivery?locale=sq');
      expect(sq.body).toMatchObject({
        title: 'Dërgesa',
        body: '## Kosova\nDitën tjetër në Prishtinë.',
      });
      const audit = await admin.auditLog.findFirst({ where: { action: 'page.update' } });
      expect(audit).toMatchObject({ entityId: 'delivery' });
    });

    it('refuses a save made from an old copy instead of overwriting the newer one', async () => {
      const [a, b] = await Promise.all([
        edit('delivery', fullBody(0)),
        edit('delivery', fullBody(0, { titleEn: 'Shipping' })),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);
      const loser = a.status === 409 ? a : b;
      expect(loser.body.code).toBe('STALE_EDIT');
      expect((await staff.get('/v1/admin/pages/delivery')).body.version).toBe(1);
    });

    it.each([
      ['an empty title', { titleEn: ' ' }],
      ['a script tag in the body', { bodyEn: '<script>alert(1)</script>' }],
      ['a huge body', { bodyEn: 'x'.repeat(20_001) }],
      ['unknown fields', { slug: 'other' }],
    ])('rejects %s', async (_name, extra) => {
      expect((await edit('delivery', fullBody(0, extra))).status).toBe(400);
    });

    it('needs a signed-in staff member', async () => {
      expect((await request(app.server).get('/v1/admin/pages')).status).toBe(401);
      expect(
        (await request(app.server).put('/v1/admin/pages/delivery').send(fullBody(0))).status,
      ).toBe(401);
      expect((await edit('nope', fullBody(0))).status).toBe(404);
    });
  });
});
