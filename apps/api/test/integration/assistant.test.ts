import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher, testConfig } from '../helpers/app.js';
import type { QuestionReader } from '../../src/modules/assistant/question-reader.js';
import { loginAs } from '../helpers/session.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

describe('shop assistant', () => {
  let app: FastifyInstance;
  let boss: TestAgent;

  const ask = (question: string, locale = 'sq') =>
    request(app.server).post('/v1/assistant/ask').send({ question, locale });
  const turnOn = () => boss.put('/v1/admin/assistant/settings').send({ enabled: true });

  async function product(
    slug: string,
    opts: { name: string; cat?: string; price: number; variants: [string, string, number][] },
  ) {
    await admin.product.create({
      data: {
        slug,
        name: opts.name,
        priceCents: opts.price,
        status: 'ACTIVE',
        ...(opts.cat ? { category: { connect: { slug: opts.cat } } } : {}),
        variants: {
          create: opts.variants.map(([color, size, stockQty]) => ({
            sku: `${slug}-${color}-${size}`,
            color,
            size,
            stockQty,
          })),
        },
      },
    });
  }

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    await admin.category.createMany({
      data: [
        { slug: 'suits', name: 'Suits', nameSq: 'Kostume' },
        { slug: 'shirts', name: 'Shirts', nameSq: 'Këmisha' },
      ],
    });
    await product('black-suit', {
      name: 'Black Suit',
      cat: 'suits',
      price: 19900,
      variants: [
        ['Black', '50', 2],
        ['Black', '52', 0],
      ],
    });
    await product('navy-suit', {
      name: 'Navy Suit',
      cat: 'suits',
      price: 29900,
      variants: [['Navy', '52', 7]],
    });
    await product('white-tuxedo-jacket', {
      name: 'White Tuxedo Jacket',
      cat: 'suits',
      price: 21900,
      variants: [['White', '48', 1]],
    });
    await product('white-shirt', {
      name: 'White Shirt',
      cat: 'shirts',
      price: 4900,
      variants: [['White', 'M', 3]],
    });
    expect((await boss.post('/v1/admin/assistant/starters').send({})).status).toBe(201);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('is off until an admin switches it on, but staff can try it', async () => {
    expect((await request(app.server).get('/v1/assistant')).body).toEqual({
      enabled: false,
      ai: false,
      suggestions: [],
    });
    expect((await ask('Sa kushton dërgesa?')).status).toBe(404);
    const tried = await boss
      .post('/v1/admin/assistant/try')
      .send({ question: 'Sa kushton dërgesa?', locale: 'sq' });
    expect(tried.body.reply.kind).toBe('answer');

    await turnOn();
    const info = await request(app.server).get('/v1/assistant?locale=sq');
    expect(info.body.enabled).toBe(true);
    expect(info.body.suggestions).toContain('Sa kushton dërgesa?');
    expect(info.headers['cache-control']).toContain('s-maxage');
  });

  describe('switched on', () => {
    beforeEach(async () => {
      expect((await turnOn()).status).toBe(200);
    });

    it('answers with the delivery price of this moment', async () => {
      const settings = (deliveryFeeCents: number, freeDeliveryFromCents: number) =>
        boss.put('/v1/admin/settings').send({ deliveryFeeCents, freeDeliveryFromCents });
      await settings(250, 10000);
      const res = await ask('Sa kushton posta?');
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.body).toMatchObject({
        kind: 'answer',
        locale: 'sq',
        linkHref: '/pages/delivery',
      });
      expect(res.body.text).toContain('2,50 €');
      expect(res.body.text).toContain('100,00 €');

      await settings(0, 0);
      const free = (await ask('Sa kushton posta?')).body.text;
      expect(free).toContain('falas');
      expect(free).not.toContain('{');
      expect(free).not.toContain('100,00');
    });

    it('answers in the language of the question, whatever the page', async () => {
      expect((await ask('where is your shop', 'sq')).body.locale).toBe('en');
      expect((await ask('ku e keni dyqanin', 'en')).body.text).toContain('Albi Mall');
    });

    it('finds products by garment, colour and size, without revealing stock counts', async () => {
      const res = await ask('Kostum i zi 50');
      expect(res.body).toMatchObject({
        kind: 'products',
        exact: true,
        total: 1,
        filters: { category: 'suits', colors: ['Black'], sizes: ['50'] },
      });
      expect(res.body.items[0]).toMatchObject({ slug: 'black-suit', priceCents: 19900 });
      expect(res.text).not.toMatch(/stockQty/);
    });

    it('offers the closest when a size is sold out, and says it is not exact', async () => {
      const res = await ask('Kostum i zi 52');
      expect(res.body).toMatchObject({ kind: 'products', exact: false });
      expect(res.body.items.map((i: { slug: string }) => i.slug)).toEqual(['black-suit']);
    });

    it.each([
      ['kostum nën 200 euro', ['black-suit']],
      ['kostumi më i lirë', ['black-suit', 'white-tuxedo-jacket', 'navy-suit']],
      ['do you have a tuxedo?', ['white-tuxedo-jacket']],
      ['këmisha të bardha', ['white-shirt']],
    ])('"%s"', async (q, slugs) => {
      const { body } = await ask(q);
      expect(body.items?.map((i: { slug: string }) => i.slug)).toEqual(slugs);
      expect(body.exact).toBe(true);
    });

    it('finds a T-shirt by its name, and never a dress shirt instead', async () => {
      expect((await ask('find me tshirt', 'en')).body.kind).toBe('unknown');
      await product('basic-tee', {
        name: 'Cotton T-Shirt',
        price: 1900,
        variants: [['White', 'M', 4]],
      });
      for (const q of ['find me tshirt', 'find me a t-shirt', 'maica te bardha']) {
        const { body } = await ask(q, 'en');
        expect(body.items.map((i: { slug: string }) => i.slug)).toEqual(['basic-tee']);
        expect(body.exact).toBe(true);
      }
    });

    it('never offers another garment or a hidden product instead', async () => {
      await admin.product.updateMany({ where: { slug: 'white-shirt' }, data: { status: 'DRAFT' } });
      expect((await ask('këmisha të bardha')).body.kind).toBe('unknown');
    });

    it('admits it does not know and counts the question once per wording', async () => {
      const res = await ask('A bëni ndonjë punësim? tel 049 123 456');
      expect(res.body).toMatchObject({ kind: 'unknown' });
      expect(res.body.suggestions.length).toBeGreaterThan(0);
      await ask('a beni ndonje PUNESIM tel 044 999 888');

      const misses = (await boss.get('/v1/admin/assistant/misses')).body;
      expect(misses).toHaveLength(1);
      expect(misses[0]).toMatchObject({ count: 2, locale: 'sq' });
      expect(misses[0].question).not.toMatch(/123/);
    });

    it('survives many shoppers missing the same question at once', async () => {
      const all = await Promise.all(Array.from({ length: 20 }, () => ask('punësim te ju')));
      expect(all.every((r) => r.status === 200)).toBe(true);
      expect((await boss.get('/v1/admin/assistant/misses')).body[0].count).toBe(20);
    });

    it('learns a missed wording from staff', async () => {
      const q = 'a ka parkim afer';
      expect((await ask(q)).body.kind).toBe('unknown');
      const [miss] = (await boss.get('/v1/admin/assistant/misses')).body;
      const answers = (await boss.get('/v1/admin/assistant/answers')).body;
      const store = answers.find((a: { linkHref: string }) => a.linkHref === '/pages/about');
      const taught = await boss
        .post(`/v1/admin/assistant/misses/${miss.id}/teach`)
        .send({ answerId: store.id, locale: 'sq' });
      expect(taught.status).toBe(204);
      expect((await ask(q)).body).toMatchObject({ kind: 'answer', linkHref: '/pages/about' });
      expect((await boss.get('/v1/admin/assistant/misses')).body).toEqual([]);
    });

    it('keeps a question the shopper says was answered wrongly', async () => {
      const res = await request(app.server)
        .post('/v1/assistant/wrong')
        .send({ question: 'Kostum i zi 50', locale: 'sq' });
      expect(res.status).toBe(204);
      expect((await boss.get('/v1/admin/assistant/misses')).body[0].question).toBe(
        'Kostum i zi 50',
      );
    });

    it('forgets missed questions after 90 days', async () => {
      await ask('a ka parkim afer');
      await admin.assistantMiss.updateMany({ data: { lastAt: new Date(Date.now() - 91 * 864e5) } });
      await ask('punësim te ju');
      expect(await admin.assistantMiss.count()).toBe(1);
    });

    it.each([
      ['nothing', { question: '  ' }],
      ['an essay', { question: 'a'.repeat(301) }],
      ['unknown fields', { question: 'hi', role: 'system' }],
    ])('refuses %s', async (_n, body) => {
      expect((await request(app.server).post('/v1/assistant/ask').send(body)).status).toBe(400);
    });

    it('limits how fast one visitor can ask', async () => {
      const strict = await buildTestApp(prisma, {
        config: testConfig({ ASSISTANT_RATE_LIMIT_MAX: '2' }),
      });
      const send = () =>
        request(strict.server).post('/v1/assistant/ask').send({ question: 'hello', locale: 'en' });
      expect([(await send()).status, (await send()).status, (await send()).status]).toEqual([
        200, 200, 429,
      ]);
      await strict.close();
    });
  });

  describe('with Gemini', () => {
    const read = vi.fn<QuestionReader['read']>();
    let ai: FastifyInstance;
    const askAi = (question: string, ip = '10.0.0.1') =>
      request(ai.server)
        .post('/v1/assistant/ask')
        .set('x-forwarded-for', ip)
        .send({ question, locale: 'sq' });
    const configure = (over: object = {}) =>
      boss.put('/v1/admin/assistant/settings').send({ enabled: true, aiEnabled: true, ...over });
    // Nothing in our own answers or products matches this.
    const HARD = 'zvogelojeni pak ju lutem';

    beforeAll(async () => {
      ai = await buildTestApp(prisma, {
        questionReader: { read },
        config: testConfig({ TRUST_PROXY: 'true' }),
      });
    });
    beforeEach(async () => {
      read.mockReset();
      read.mockResolvedValue({ kind: 'products', query: { category: 'suits', colors: [] } });
      expect((await configure()).status).toBe(200);
    });
    afterAll(() => ai.close());

    it('is asked only when our own answers and products miss', async () => {
      await askAi('Sa kushton posta?');
      await askAi('Kostum i zi 50');
      await askAi('pantallona te zeza');
      expect(read).not.toHaveBeenCalled();
      const res = await askAi(HARD);
      expect(res.body).toMatchObject({ kind: 'products', filters: { category: 'suits' } });
      expect(read).toHaveBeenCalledTimes(1);
      expect((await boss.get('/v1/admin/assistant/misses')).body).toHaveLength(1); // pantallona
    });

    it('answers with our saved text, never its own', async () => {
      read.mockImplementation(({ savedQuestions }) =>
        Promise.resolve({
          kind: 'answer',
          index: savedQuestions.indexOf('How much is delivery?'),
        }),
      );
      const res = await askAi(HARD);
      expect(res.body).toMatchObject({ kind: 'answer', linkHref: '/pages/delivery' });
    });

    it('never sends contact details', async () => {
      await askAi(`${HARD} 049 123 456 a@b.com`);
      expect(read.mock.calls[0]![0].question).not.toMatch(/123|a@b/);
    });

    it('stays off until an admin switches it on', async () => {
      await configure({ aiEnabled: false });
      expect((await askAi(HARD)).body.kind).toBe('unknown');
      expect(read).not.toHaveBeenCalled();
      expect((await request(ai.server).get('/v1/assistant')).body.ai).toBe(false);
      await configure();
      expect((await request(ai.server).get('/v1/assistant')).body.ai).toBe(true);
    });

    it('works on without Google, and keeps the question for staff', async () => {
      read.mockRejectedValue(new Error('Gemini answered 503'));
      const res = await askAi(HARD);
      expect(res.status).toBe(200);
      expect(res.body.kind).toBe('unknown');
      expect((await boss.get('/v1/admin/assistant/misses')).body).toHaveLength(1);
    });

    it('remembers what Gemini understood: the same question costs nothing again', async () => {
      await configure({ aiPerVisitorDay: 1 });
      await askAi(HARD);
      const again = await askAi(`${HARD.toUpperCase()}!`);
      expect(again.body).toMatchObject({ kind: 'products', filters: { category: 'suits' } });
      expect(read).toHaveBeenCalledTimes(1);
      expect((await boss.get('/v1/admin/assistant/ai')).body.usedThisMonth).toBe(1);

      // Until a shopper says it was wrong.
      await request(ai.server).post('/v1/assistant/wrong').send({ question: HARD, locale: 'sq' });
      expect(await admin.assistantReading.count()).toBe(0);
    });

    it('asks again when the remembered answer is gone', async () => {
      read.mockImplementation(({ savedQuestions }) =>
        Promise.resolve({ kind: 'answer', index: savedQuestions.indexOf('How can I pay?') }),
      );
      expect((await askAi(HARD)).body.kind).toBe('answer');
      await admin.assistantAnswer.deleteMany({ where: { questionEn: 'How can I pay?' } });
      read.mockResolvedValue({ kind: 'products', query: { category: 'suits', colors: [] } });
      expect((await askAi(HARD)).body.kind).toBe('products');
      expect(read).toHaveBeenCalledTimes(2);
    });

    it('lets Gemini correct an unsure guess, and gives the guess when Gemini is down', async () => {
      const unsure = 'vellai i nuses vjen me neve'; // looks a little like delivery time
      read.mockRejectedValueOnce(new Error('Gemini answered 503'));
      await askAi(unsure);
      expect((await askAi(unsure)).body.kind).toBe('products');
      expect(read).toHaveBeenCalledTimes(2);
    });

    it('stops at the limit per visitor, also when questions arrive together', async () => {
      await configure({ aiPerVisitorDay: 3 });
      const all = await Promise.all(
        Array.from({ length: 8 }, (_, i) => askAi(`${HARD} ${'abcdefgh'[i]!.repeat(3)}`)),
      );
      expect(all.filter((r) => r.body.kind === 'products')).toHaveLength(3);
      expect((await askAi(HARD, '10.0.0.2')).body.kind).toBe('products');
    });

    it('stops at the limit for the month, across days', async () => {
      await configure({ aiPerMonth: 2 });
      await askAi(`${HARD} aaa`, '10.0.0.1');
      await askAi(`${HARD} bbb`, '10.0.0.2');
      expect((await askAi(HARD, '10.0.0.3')).body.kind).toBe('unknown');
      expect(read).toHaveBeenCalledTimes(2);
      expect((await boss.get('/v1/admin/assistant/ai')).body.usedThisMonth).toBe(2);
      // Last month does not count.
      await admin.$executeRaw`UPDATE "AssistantAiUse" SET "day" = "day" - 40`;
      expect((await askAi(HARD, '10.0.0.3')).body.kind).toBe('products');
    });

    it('keeps no IP address, and forgets visitors after the day', async () => {
      await askAi(HARD, '203.0.113.9');
      const rows = await admin.assistantAiUse.findMany();
      expect(rows).toHaveLength(2);
      expect(JSON.stringify(rows)).not.toContain('203.0.113.9');
      await admin.$executeRaw`UPDATE "AssistantAiUse" SET "day" = "day" - 1`;
      await askAi(`${HARD} aaa`, '10.0.0.1');
      expect(await admin.assistantAiUse.count({ where: { visitor: { not: '*' } } })).toBe(1);
    });

    it('tells staff what Gemini did when they try it', async () => {
      const staff = await loginAs(ai, 'boss@rosseti-ks.com', PASSWORD);
      const tryIt = async (question: string) =>
        (await staff.post('/v1/admin/assistant/try').send({ question, locale: 'sq' })).body.ai;
      expect(await tryIt('Sa kushton posta?')).toBe('not-needed');
      expect(await tryIt(HARD)).toBe('understood');
      expect(await tryIt(HARD)).toBe('remembered');
      read.mockRejectedValue(new Error('x'));
      expect(await tryIt(`${HARD} aaa`)).toBe('failed');
      expect((await staff.get('/v1/admin/assistant/ai')).body).toEqual({
        hasKey: true,
        usedThisMonth: 2,
      });
      expect((await boss.get('/v1/admin/assistant/ai')).body.hasKey).toBe(false);
    });
  });

  describe('admin', () => {
    const body = (extra: object = {}) => ({
      questionEn: 'Do you have parking?',
      questionSq: 'A keni parking?',
      wordingsEn: [],
      wordingsSq: ['ku me parku'],
      answerEn: 'Yes, under the mall.',
      answerSq: 'Po, nën qendrën tregtare.',
      linkHref: null,
      suggested: false,
      published: true,
      ...extra,
    });

    it('loads the first answers only once, even on a double click', async () => {
      expect((await boss.post('/v1/admin/assistant/starters').send({})).status).toBe(409);
      await admin.assistantAnswer.deleteMany();
      const both = await Promise.all([
        boss.post('/v1/admin/assistant/starters').send({}),
        boss.post('/v1/admin/assistant/starters').send({}),
      ]);
      expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    });

    it('creates, edits with a lock, hides and deletes an answer, and audits it', async () => {
      await turnOn();
      const created = await boss.post('/v1/admin/assistant/answers').send(body());
      expect(created.status).toBe(201);
      expect((await ask('ku me parku')).body.text).toBe('Po, nën qendrën tregtare.');

      const url = `/v1/admin/assistant/answers/${created.body.id}`;
      const saves = await Promise.all([
        boss.put(url).send(body({ version: 1, published: false })),
        boss.put(url).send(body({ version: 1, published: false })),
      ]);
      expect(saves.map((r) => r.status).sort()).toEqual([200, 409]);
      expect((await ask('ku me parku')).body.kind).not.toBe('answer');

      expect((await boss.delete(url)).status).toBe(204);
      expect((await boss.delete(url)).status).toBe(404);
      const actions = (await admin.auditLog.findMany()).map((a) => a.action);
      expect(actions).toEqual(
        expect.arrayContaining([
          'assistant.answer.create',
          'assistant.answer.update',
          'assistant.answer.delete',
          'settings.assistant',
        ]),
      );
    });

    describe('questions CSV', () => {
      const load = (csv: string) => boss.post('/v1/admin/assistant/questions/import').send({ csv });

      it('teaches the questions staff matched to an answer', async () => {
        await turnOn();
        expect((await ask('gjyshja e ka ditelindjen')).body.kind).toBe('unknown');
        const file = (await boss.get('/v1/admin/assistant/questions.csv')).text;
        expect(file).toContain('How much is delivery?,sq,sa eshte posta,saved');
        const row = ',sq,gjyshja e ka ditelindjen,"no answer yet, asked 1x"';
        expect(file).toContain(row);

        const res = await load(file.replace(row, `How can I pay?${row}`));
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ added: 1, unanswered: 0, invalid: 0, missingAnswers: [] });
        expect((await ask('Gjyshja e ka ditëlindjen!')).body.kind).toBe('answer');
        expect((await boss.get('/v1/admin/assistant/misses')).body).toEqual([]);
        expect((await admin.auditLog.findMany()).map((a) => a.action)).toContain(
          'assistant.questions.import',
        );
      });

      it('moves a question to the answer in the file, and adds nothing twice', async () => {
        const csv = 'answer;language;question\nHow can I pay?;SQ;sa eshte posta';
        expect((await load(csv)).body).toMatchObject({ added: 1, known: 0 });
        expect((await load(csv)).body).toMatchObject({ added: 0, known: 1 });
        const holders = await admin.assistantAnswer.findMany({
          where: { wordingsSq: { has: 'sa eshte posta' } },
        });
        expect(holders.map((a) => a.questionEn)).toEqual(['How can I pay?']);
      });

      it('says which lines it could not use', async () => {
        const res = await load(
          'answer,language,question\nParking,sq,ku me parku\n,sq,pa pergjigje\nHow can I pay?,de,x y',
        );
        expect(res.body).toEqual({
          added: 0,
          known: 0,
          unanswered: 1,
          invalid: 1,
          full: 0,
          missingAnswers: ['Parking'],
        });
        expect((await load('a,b\n1,2')).status).toBe(400);
        expect((await load('')).status).toBe(400);
      });

      it('loads the whole ready set, and both servers of the shop can do it at once', async () => {
        const csv = readFileSync(
          new URL('../../data/assistant-questions.csv', import.meta.url),
          'utf8',
        );
        const both = await Promise.all([load(csv), load(csv)]);
        expect(both.map((r) => r.status)).toEqual([200, 200]);
        const [first, second] = both.map((r) => r.body).sort((a, b) => b.added - a.added);
        expect(first.added).toBeGreaterThan(1400);
        expect(first).toMatchObject({ invalid: 0, full: 0, unanswered: 0, missingAnswers: [] });
        expect(second.added).toBe(0);
        await turnOn();
        expect((await ask('kostumi me rri shume i madh')).body.kind).toBe('answer');
      });
    });

    it('takes the missed question off the list when a new answer is written for it', async () => {
      await turnOn();
      await ask('a ka parkim afer');
      const [miss] = (await boss.get('/v1/admin/assistant/misses')).body;
      await boss.post('/v1/admin/assistant/answers').send(body({ missId: miss.id }));
      expect((await boss.get('/v1/admin/assistant/misses')).body).toEqual([]);
    });

    it.each([
      ['HTML', { answerEn: '<b>hi</b>' }],
      ['an unknown live value', { answerSq: 'Stoku: {stock}' }],
      ['a link to another site', { linkHref: 'https://evil.example' }],
      ['a protocol-relative link', { linkHref: '//evil.example' }],
      ['a script link', { linkHref: 'javascript:alert(1)' }],
    ])('refuses %s', async (_n, extra) => {
      expect((await boss.post('/v1/admin/assistant/answers').send(body(extra))).status).toBe(400);
    });
  });
});
