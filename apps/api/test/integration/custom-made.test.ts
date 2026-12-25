import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';
import { setRlsContext } from '../../src/db/rls.js';
import { DEFAULT_OPTIONS } from '../../src/modules/custom-made/custom-made.options.js';
import type { MailMessage } from '../../src/modules/notifications/mailer.js';
import { NotificationService } from '../../src/modules/notifications/notification.service.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

const design = () => ({
  idempotencyKey: randomUUID(),
  locale: 'sq',
  garment: 'SHIRT',
  quantity: 1,
  fabricId: 'white-cotton',
  styles: { collar: 'classic', cuffs: 'french' },
  measureMethod: 'SIZE',
  measurements: { usualSize: 'L', values: { sleeve: 65.5 } },
  noReturnsAccepted: true,
  customer: { name: 'Arta Krasniqi', phone: '+383 44 123 456', email: 'arta@example.com' },
});
const png = () =>
  sharp({ create: { width: 400, height: 300, channels: 4, background: '#a00' } })
    .png()
    .toBuffer();

describe('custom-made requests', () => {
  let app: FastifyInstance;
  let jobs: RecordingPublisher;
  let staff: TestAgent;

  const send = (
    data: object,
    files: { field: string; content: Buffer; name: string }[] = [],
    agent: TestAgent | ReturnType<typeof request> = request(app.server),
  ) => {
    let r = (agent as TestAgent)
      .post('/v1/custom-made/requests')
      .set('x-rks-upload', '1')
      .field('data', JSON.stringify(data));
    for (const f of files) r = r.attach(f.field, f.content, f.name);
    return r;
  };
  const view = (key: string) => request(app.server).get(`/v1/custom-made/requests/${key}`);
  const detail = async () => {
    const list = await staff.get('/v1/admin/custom-made/requests');
    return (await staff.get(`/v1/admin/custom-made/requests/${list.body.items[0].id}`)).body;
  };

  beforeAll(async () => {
    jobs = new RecordingPublisher();
    app = await buildTestApp(prisma, { jobs });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    jobs.jobs = [];
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('publishes the menu in the page language, cacheable', async () => {
    const res = await request(app.server).get('/v1/custom-made/options?locale=sq');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('s-maxage');
    expect(res.body.enabled).toBe(true);
    const shirt = res.body.garments.find((g: { key: string }) => g.key === 'SHIRT');
    expect(shirt.styles.map((s: { key: string }) => s.key)).toEqual(['collar', 'cuffs']);
    expect(shirt.measurements).toContainEqual({ key: 'wrist', min: 11, max: 30 });
    expect(res.body.fabrics.find((f: { id: string }) => f.id === 'white-cotton').name).toBe(
      'Pambuk i bardhë',
    );
  });

  it('takes a request with a logo, prices it on the server and queues both emails', async () => {
    const res = await send(
      { ...design(), logo: { place: 'chest', size: 'small' }, logoRights: true },
      [{ field: 'logo', content: await png(), name: 'firma.png' }],
    );
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ requestNumber: 'RKM-1001', estimateCents: 6900 + 800 + 1500 });
    expect(jobs.jobs.map((j) => (j.data as { kind: string }).kind).sort()).toEqual([
      'RECEIVED',
      'SHOP_NEW',
    ]);

    const seen = await view(res.body.accessKey);
    expect(seen.status).toBe(200);
    expect(seen.headers['cache-control']).toBe('no-store');
    expect(seen.body).toMatchObject({ requestNumber: 'RKM-1001', status: 'NEW', garment: 'SHIRT' });
    // The link shows the piece, not who ordered it or their body.
    expect(JSON.stringify(seen.body)).not.toMatch(/Arta|44 123|arta@|65\.5/);
  });

  it('takes a visit day, and a team list whose names stay out of the public link', async () => {
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    const visit = { on: day(3), time: 'morning' };
    const copy = { ...design(), measureMethod: 'COPY', measurements: {}, visit };
    const sent = await send(copy);
    expect(sent.status).toBe(201);
    expect((await view(sent.body.accessKey)).body).toMatchObject({
      visitTime: 'morning',
      visitOn: `${visit.on}T00:00:00.000Z`,
    });
    expect((await send({ ...copy, visit: { ...visit, on: day(200) } })).status).toBe(400);
    expect((await send({ ...design(), visit })).status).toBe(400);

    const people = [
      { name: 'Besa', size: 'M', quantity: 2 },
      { name: 'Ilir', size: 'XL', quantity: 1 },
    ];
    const team = { ...design(), measureMethod: 'TEAM', measurements: {}, people };
    expect((await send({ ...team, quantity: 2 })).status).toBe(400);
    expect((await send({ ...team, people: undefined })).status).toBe(400);
    await admin.customRequest.deleteMany();
    const ok = await send({ ...team, idempotencyKey: randomUUID(), quantity: 3 });
    expect(ok.body.estimateCents).toBe((6900 + 800) * 3);
    expect((await detail()).people).toEqual(people);
    expect(JSON.stringify((await view(ok.body.accessKey)).body)).not.toContain('Besa');
  });

  it('offers ready looks with a price, only while everything in them is on offer', async () => {
    const looks = async () =>
      (await request(app.server).get('/v1/custom-made/options')).body.looks as {
        id: string;
        name: string;
        priceCents: number;
      }[];
    expect(await looks()).toHaveLength(6);
    expect((await looks())[0]).toMatchObject({ id: 'wedding', name: 'Wedding' });
    const o = structuredClone(DEFAULT_OPTIONS);
    o.fabrics.find((f) => f.id === 'black-wool')!.enabled = false;
    o.builder = 'CLASSIC';
    o.fabrics[0]!.imageUrl = '/media/products/navy.webp';
    await admin.customMadeOptions.create({ data: { options: o } });
    expect((await looks()).map((l) => l.id)).toEqual([
      'business',
      'double-breasted',
      'smart-casual',
      'office-shirt',
    ]);
    const { body } = await request(app.server).get('/v1/custom-made/options');
    expect(body.builder).toBe('CLASSIC');
    expect(body.fabrics[0].imageUrl).toBe('/media/products/navy.webp');
  });

  it('still reads options saved before looks and photos existed', async () => {
    const old: Partial<typeof DEFAULT_OPTIONS> = structuredClone(DEFAULT_OPTIONS);
    delete old.looks;
    delete old.builder;
    const fabrics = old.fabrics!.map(({ imageUrl: _url, ...f }) => f);
    await admin.customMadeOptions.create({ data: { options: { ...old, fabrics } } });
    const { body } = await request(app.server).get('/v1/custom-made/options');
    expect(body).toMatchObject({ enabled: true, builder: 'IMPROVED', looks: [] });
  });

  it('returns the same request when the phone retries', async () => {
    const d = design();
    const a = await send(d);
    const b = await send(d);
    expect([a.status, b.status]).toEqual([201, 200]);
    expect(b.body.accessKey).toBe(a.body.accessKey);
    expect(await admin.customRequest.count()).toBe(1);
  });

  it('refuses bad files, options no longer offered, and form posts from other sites', async () => {
    const logo = { ...design(), logo: { place: 'chest', size: 'small' }, logoRights: true };
    const bad = await send(logo, [
      { field: 'logo', content: Buffer.from('MZ not a logo'), name: 'logo.png' },
    ]);
    expect(bad.status).toBe(415);
    expect(bad.body).toMatchObject({ code: 'UNSUPPORTED_FILE', field: 'logo' });
    expect((await send(logo)).body.code).toBe('LOGO_REQUIRED');
    expect((await send({ ...design(), fabricId: 'gone' })).body.code).toBe('OPTION_UNAVAILABLE');
    expect((await send({ ...design(), noReturnsAccepted: false })).status).toBe(400);
    const crossSite = await request(app.server)
      .post('/v1/custom-made/requests')
      .field('data', JSON.stringify(design()));
    expect(crossSite.status).toBe(415);
    const big = await send(logo, [
      { field: 'logo', content: Buffer.alloc(10 * 1024 * 1024 + 1), name: 'big.png' },
    ]);
    expect(big.status).toBe(413);
    expect(await admin.customRequest.count()).toBe(0);
  });

  it('gives files to staff only: logos as sent, photos cleaned, never inline', async () => {
    const logo = await png();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>');
    const photo = await sharp(await png())
      .jpeg()
      .withExif({ IFD0: { Make: 'TestCam' } })
      .toBuffer();
    const withLogo = { logo: { place: 'chest', size: 'small' }, logoRights: true };
    await send({ ...design(), ...withLogo }, [
      { field: 'logo', content: logo, name: 'firma.png' },
      { field: 'inspiration', content: photo, name: 'idea.jpg' },
    ]);
    const d = await detail();
    const file = (kind: string) =>
      `/v1/admin/custom-made/requests/${d.id}/files/${d.files.find((f: { kind: string }) => f.kind === kind).id}`;

    const original = await staff.get(file('LOGO'));
    expect(original.body.equals(logo)).toBe(true);
    expect(original.headers['content-disposition']).toMatch(/^attachment/);
    expect(original.headers['x-content-type-options']).toBe('nosniff');
    const cleaned = await staff.get(file('INSPIRATION'));
    expect(cleaned.headers['content-type']).toBe('image/webp');
    expect((await sharp(cleaned.body).metadata()).exif).toBeUndefined();
    expect((await request(app.server).get(file('LOGO'))).status).toBe(401);

    await admin.customRequest.deleteMany();
    await send({ ...design(), ...withLogo }, [{ field: 'logo', content: svg, name: 'l.svg' }]);
    expect((await detail()).files[0].contentType).toBe('image/svg+xml');
  });

  it('walks from price to handover, with the customer accepting the price they saw', async () => {
    const { accessKey } = (await send(design())).body;
    let d = await detail();
    const url = `/v1/admin/custom-made/requests/${d.id}`;
    const move = (status: string) =>
      staff.post(`${url}/status`).send({ version: d.version, status });
    expect((await move('IN_PROGRESS')).body.code).toBe('INVALID_TRANSITION');

    const priced = await staff
      .put(`${url}/price`)
      .send({ version: d.version, priceCents: 8500, depositCents: 2500, message: 'Gati më 10.' });
    expect(priced.body).toMatchObject({ status: 'PRICED', priceCents: 8500 });
    const stale = await staff
      .put(`${url}/price`)
      .send({ version: d.version, priceCents: 1, depositCents: 0 });
    expect(stale.body.code).toBe('STALE_EDIT');

    const post = (path: string, body: object) =>
      request(app.server).post(`/v1/custom-made/requests/${accessKey}/${path}`).send(body);
    expect((await post('accept', { priceCents: 7000 })).body.code).toBe('PRICE_CHANGED');
    const change = await post('change', { message: 'Mund ta bëni me jakë tjetër?' });
    expect(change.body.status).toBe('NEW');
    expect((await post('accept', { priceCents: 8500 })).status).toBe(409);

    d = await detail();
    expect(d.changeRequest).toContain('jakë');
    await staff
      .put(`${url}/price`)
      .send({ version: d.version, priceCents: 9000, depositCents: 2500 });
    expect((await post('accept', { priceCents: 9000 })).body.status).toBe('ACCEPTED');
    // A double tap is fine.
    expect((await post('accept', { priceCents: 9000 })).status).toBe(200);

    for (const s of ['DEPOSIT_PAID', 'IN_PROGRESS', 'READY', 'IN_PROGRESS', 'READY', 'DELIVERED']) {
      d = await detail();
      const res = await move(s);
      expect(res.status, s).toBe(200);
      expect(res.body.status).toBe(s);
    }
    d = await detail();
    expect(d.depositPaidAt).not.toBeNull();
    expect(d.nextStatuses).toEqual([]);
    expect(d.history.map((h: { status?: string }) => h.status).filter(Boolean)).toContain(
      'DEPOSIT_PAID',
    );
  });

  it('lets staff fill in measurements taken in the shop, and find requests', async () => {
    await send({ ...design(), measureMethod: 'SHOP', measurements: {} });
    const d = await detail();
    const res = await staff.patch(`/v1/admin/custom-made/requests/${d.id}`).send({
      version: d.version,
      measurements: { fit: 'slim', values: { chest: 101.5, neck: 40 } },
      staffNote: 'Supi i djathtë më i ulët',
    });
    expect(res.body.measurements.values.chest).toBe(101.5);
    for (const q of ['krasniqi', 'RKM-1001', '44 123']) {
      const list = await staff.get('/v1/admin/custom-made/requests').query({ q, group: 'review' });
      expect(list.body.total, q).toBe(1);
      expect(list.body.counts.NEW).toBe(1);
    }
    expect((await staff.get('/v1/admin/alerts')).body.custom).toEqual({ waiting: 1 });
  });

  it('only an admin changes the menu; hiding the section stops new requests', async () => {
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    const boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    const url = '/v1/admin/custom-made/options';
    expect((await staff.get(url)).body.version).toBe(0);
    const options = { ...DEFAULT_OPTIONS, enabled: false };
    expect((await staff.put(url).send({ version: 0, options })).status).toBe(403);
    expect((await boss.put(url).send({ version: 0, options })).body.version).toBe(1);
    expect((await boss.put(url).send({ version: 0, options })).body.code).toBe('STALE_EDIT');
    expect((await request(app.server).get('/v1/custom-made/options')).body.enabled).toBe(false);
    expect((await send(design())).body.code).toBe('OPTION_UNAVAILABLE');
  });

  it('deletes only closed requests, files included', async () => {
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    const boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    await send(design(), [{ field: 'inspiration', content: await png(), name: 'a.png' }]);
    const d = await detail();
    const url = `/v1/admin/custom-made/requests/${d.id}`;
    expect((await boss.delete(url)).status).toBe(409);
    await staff.post(`${url}/status`).send({ version: d.version, status: 'CANCELLED' });
    expect((await boss.delete(url)).status).toBe(204);
    expect(await admin.customRequestFile.count()).toBe(0);
  });

  it('keeps requests and files invisible without a privileged context (RLS)', async () => {
    await send(design(), [{ field: 'inspiration', content: await png(), name: 'a.png' }]);
    expect(await prisma.customRequest.count()).toBe(0);
    expect(await prisma.customRequestFile.count()).toBe(0);
    await prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: 'customer', customerId: randomUUID() });
      expect(await tx.customRequest.count()).toBe(0);
    });
  });

  it('writes the emails in the customer language, with their private link', async () => {
    const { accessKey } = (
      await send({
        ...design(),
        measureMethod: 'SHOP',
        measurements: {},
        visit: {
          on: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
          time: 'morning',
        },
      })
    ).body;
    const { id } = await admin.customRequest.findFirstOrThrow();
    const sent: MailMessage[] = [];
    const n = new NotificationService(
      prisma,
      { send: async (m) => void sent.push(m) },
      { shopUrl: 'https://rosseti-ks.com', shopEmail: 'shop@rosseti-ks.com' },
    );
    await n.customRequest(id, 'RECEIVED');
    await n.customRequest(id, 'SHOP_NEW');
    expect(sent[0]).toMatchObject({ to: 'arta@example.com' });
    expect(sent[0]!.subject).toContain('RKM-1001');
    expect(sent[0]!.text).toContain(`https://rosseti-ks.com/sq/custom/request/${accessKey}`);
    expect(sent[0]!.text).toContain('paradite');
    expect(sent[1]!.text).toMatch(/Wants to visit: .*, morning/);
    expect(sent[1]).toMatchObject({ to: 'shop@rosseti-ks.com' });
    expect(sent[1]!.text).toContain(`/admin/custom/${id}`);
  });
});
