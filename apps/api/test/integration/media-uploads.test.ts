import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, testConfig } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

const UPLOAD_HEADER = 'x-rks-upload';
const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

const photo = () =>
  sharp({ create: { width: 900, height: 1200, channels: 3, background: '#223355' } })
    .jpeg()
    .withExif({ IFD0: { Make: 'TestCam' } })
    .toBuffer();

describe('product photo uploads', () => {
  let app: FastifyInstance;
  let dir: string;
  let staff: TestAgent;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'rks-media-'));
    app = await buildTestApp(prisma, {
      config: testConfig({ MEDIA_DIR: dir, MEDIA_MAX_BYTES: String(2 * 1024 * 1024) }),
    });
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
    await rm(dir, { recursive: true, force: true });
  });

  it('needs a staff session', async () => {
    const res = await request(app.server)
      .post('/v1/admin/uploads/images')
      .set(UPLOAD_HEADER, '1')
      .attach('file', await photo(), 'suit.jpg');
    expect(res.status).toBe(401);
  });

  it('accepts form uploads only with the upload header, so other sites cannot post them', async () => {
    const res = await staff
      .post('/v1/admin/uploads/images')
      .attach('file', await photo(), 'suit.jpg');
    expect(res.status).toBe(415);
    const elsewhere = await staff
      .post('/v1/admin/products')
      .set(UPLOAD_HEADER, '1')
      .attach('file', await photo(), 'suit.jpg');
    expect(elsewhere.status).toBe(415);
  });

  it('stores a cleaned WebP, serves it with long caching, and audits the upload', async () => {
    const res = await staff
      .post('/v1/admin/uploads/images')
      .set(UPLOAD_HEADER, '1')
      .attach('file', await photo(), { filename: 'suit.jpg', contentType: 'image/jpeg' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ width: 900, height: 1200 });
    expect(res.body.url).toMatch(/^\/media\/products\/[0-9a-f-]{36}\.webp$/);
    expect(await readdir(join(dir, 'products'))).toHaveLength(1);

    const file = await request(app.server).get(res.body.url);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('image/webp');
    expect(file.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    expect((await sharp(file.body).metadata()).exif).toBeUndefined();

    const audit = await admin.auditLog.findMany({ where: { action: 'media.upload' } });
    expect(audit).toHaveLength(1);
  });

  it('rejects files that are not photos, even when they claim to be', async () => {
    const res = await staff
      .post('/v1/admin/uploads/images')
      .set(UPLOAD_HEADER, '1')
      .attach('file', Buffer.from('<svg onload="alert(1)"/>'), {
        filename: 'x.jpg',
        contentType: 'image/jpeg',
      });
    expect(res.status).toBe(415);
    expect(res.body.code).toBe('UNSUPPORTED_IMAGE');
  });

  it('rejects oversized uploads and requests without a file', async () => {
    const big = await sharp({
      create: {
        width: 3000,
        height: 3000,
        channels: 3,
        background: '#000',
        noise: { type: 'gaussian', mean: 128, sigma: 60 },
      },
    })
      .png()
      .toBuffer();
    expect(big.length).toBeGreaterThan(2 * 1024 * 1024);
    const res = await staff
      .post('/v1/admin/uploads/images')
      .set(UPLOAD_HEADER, '1')
      .attach('file', big, 'big.png');
    expect(res.status).toBe(413);

    const none = await staff
      .post('/v1/admin/uploads/images')
      .set(UPLOAD_HEADER, '1')
      .field('x', 'y');
    expect(none.status).toBe(400);
  });

  it('only serves stored files, never paths outside the media folder', async () => {
    for (const path of [
      '/media/products/..%2F..%2Fpackage.json',
      '/media/../package.json',
      '/media/products/nope.webp',
      '/media/products/x.php',
    ]) {
      expect((await request(app.server).get(path)).status).toBe(404);
    }
  });
});
