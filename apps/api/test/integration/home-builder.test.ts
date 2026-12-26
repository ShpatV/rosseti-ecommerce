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

const DEFAULT_KEYS = [
  'HERO',
  'CATEGORY_RIBBON',
  'SERVICES',
  'NEW_IN',
  'CATEGORY_TILES',
  'FEATURED',
  'PROMO',
];

describe('homepage builder', () => {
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

  const layout = async () => (await staff.get('/v1/admin/home')).body;

  it('starts with every section on, in the default order', async () => {
    const res = await request(app.server).get('/v1/home');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('s-maxage=60');
    expect(res.body.sections.map((s: { key: string }) => s.key)).toEqual(DEFAULT_KEYS);
    expect((await layout()).version).toBe(0);
  });

  it('lets staff reorder, hide and retitle sections, in both languages', async () => {
    const { version } = await layout();
    const saved = await staff.put('/v1/admin/home').send({
      version,
      sections: [
        { key: 'PROMO', enabled: true },
        { key: 'HERO', enabled: true },
        { key: 'NEW_IN', enabled: true, titleEn: 'Bajram edit', titleSq: 'Koleksioni i Bajramit' },
        { key: 'CATEGORY_TILES', enabled: true },
        { key: 'CATEGORY_RIBBON', enabled: false },
        { key: 'SERVICES', enabled: false },
        { key: 'FEATURED', enabled: false },
      ],
    });
    expect(saved.status).toBe(200);
    expect(saved.body.version).toBe(1);

    const en = await request(app.server).get('/v1/home');
    expect(en.body.sections).toEqual([
      { key: 'PROMO', title: null },
      { key: 'HERO', title: null },
      { key: 'NEW_IN', title: 'Bajram edit' },
      { key: 'CATEGORY_TILES', title: null },
    ]);
    const sq = await request(app.server).get('/v1/home?locale=sq');
    expect(sq.body.sections[2]).toEqual({ key: 'NEW_IN', title: 'Koleksioni i Bajramit' });
  });

  it('keeps a layout saved before a section existed and slots the new one in', async () => {
    const old = (key: string, enabled = true, titleEn: string | null = null) => ({
      key,
      enabled,
      titleEn,
      titleSq: null,
    });
    await admin.homePage.create({
      data: {
        id: 1,
        version: 4,
        sections: [
          old('HERO'),
          old('PROMO', false),
          old('CATEGORY_TILES'),
          old('NEW_IN', true, 'Bajram edit'),
          old('CATEGORY_RIBBON'),
        ],
      },
    });
    const { version, sections } = await layout();
    expect(version).toBe(4);
    expect(sections.map((s: { key: string }) => s.key)).toEqual([
      'HERO',
      'PROMO',
      'CATEGORY_TILES',
      'FEATURED',
      'NEW_IN',
      'CATEGORY_RIBBON',
      'SERVICES',
    ]);
    expect(sections[1].enabled).toBe(false);
    expect(sections[4].titleEn).toBe('Bajram edit');
  });

  it('refuses a save made from an old copy', async () => {
    const sections = DEFAULT_KEYS.map((key) => ({ key, enabled: true }));
    expect((await staff.put('/v1/admin/home').send({ version: 0, sections })).status).toBe(200);
    const stale = await staff.put('/v1/admin/home').send({ version: 0, sections });
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('STALE_EDIT');
  });

  it('rejects missing, duplicate or unknown sections', async () => {
    const base = DEFAULT_KEYS.map((key) => ({ key, enabled: true }));
    for (const sections of [
      base.slice(1),
      [...base.slice(1), { key: 'PROMO', enabled: true }],
      [...base, { key: 'POPUP', enabled: true }],
      base.map((s) => ({ ...s, html: '<script>' })),
    ]) {
      const res = await staff.put('/v1/admin/home').send({ version: 0, sections });
      expect(res.status).toBe(400);
    }
  });

  it('is staff only and audited', async () => {
    const anon = await request(app.server).put('/v1/admin/home').send({ version: 0, sections: [] });
    expect(anon.status).toBe(401);
    await staff
      .put('/v1/admin/home')
      .send({ version: 0, sections: DEFAULT_KEYS.map((key) => ({ key, enabled: true })) });
    expect(await admin.auditLog.count({ where: { action: 'home.update' } })).toBe(1);
  });
});

describe('banners in two languages with a focus point', () => {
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
  afterAll(() => app.close());

  it('serves the Albanian copy under /sq and falls back to English', async () => {
    const created = await staff.post('/v1/admin/banners').send({
      placement: 'HERO',
      title: 'Eid Mubarak',
      titleSq: 'Urime Bajrami',
      subtitle: 'Gifts for the holiday',
      ctaLabel: 'Shop gifts',
      ctaLabelSq: 'Shiko dhuratat',
      ctaHref: '/shop',
      imageUrl: '/media/products/eid.webp',
      alt: 'Rosseti holiday campaign',
      focusX: 30,
      focusY: 40,
    });
    expect(created.status).toBe(201);

    const en = (await request(app.server).get('/v1/banners?placement=HERO')).body[0];
    expect(en).toMatchObject({ title: 'Eid Mubarak', ctaLabel: 'Shop gifts', focusX: 30 });
    const sq = (await request(app.server).get('/v1/banners?placement=HERO&locale=sq')).body[0];
    expect(sq).toMatchObject({
      title: 'Urime Bajrami',
      ctaLabel: 'Shiko dhuratat',
      subtitle: 'Gifts for the holiday',
      alt: 'Rosseti holiday campaign',
      focusY: 40,
    });
    expect(sq).not.toHaveProperty('titleSq');
  });

  it('rejects a focus point outside the photo', async () => {
    const res = await staff.post('/v1/admin/banners').send({
      placement: 'PROMO',
      title: 'x',
      imageUrl: '/media/products/x.webp',
      focusX: 120,
    });
    expect(res.status).toBe(400);
  });
});
