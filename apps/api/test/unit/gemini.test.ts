import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiReader } from '../../src/modules/assistant/gemini.js';

const vocab = {
  categories: [{ slug: 'suits', name: 'Suits', nameSq: 'Kostume' }],
  colors: ['Black', 'Navy'],
  sizes: ['50'],
};
const nothing = {
  about: 'neither',
  saved_question: null,
  category: null,
  name_words: [],
  colors: [],
  size: null,
  min_euro: null,
  max_euro: null,
  cheapest_first: false,
};

function read(reading: unknown, status = 200) {
  const text = typeof reading === 'string' ? reading : JSON.stringify(reading);
  const fetch = vi.fn((_url: string, _init: RequestInit) =>
    Promise.resolve(
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), {
        status,
      }),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  const result = new GeminiReader('secret-key', 'gemini-3.5-flash-lite').read({
    question: 'dicka per dasem',
    savedQuestions: ['How much is delivery?', 'Where is the store?'],
    vocab,
  });
  return { fetch, result };
}

describe('GeminiReader', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the question and our lists, with the key in a header and nothing stored', async () => {
    const { fetch, result } = read(nothing);
    await result;
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
    expect(init.headers).toMatchObject({ 'x-goog-api-key': 'secret-key' });
    const body = JSON.parse(String(init.body));
    expect(body.store).toBe(false);
    expect(body.contents[0].parts[0].text).toBe('dicka per dasem');
    expect(body.systemInstruction.parts[0].text).toContain('1. Where is the store?');
    expect(body.systemInstruction.parts[0].text).toContain('suits: Suits / Kostume');
  });

  it('turns the reading into our own search', async () => {
    const { result } = read({
      ...nothing,
      about: 'products',
      category: 'suits',
      colors: ['Navy', 'Purple'],
      size: '50',
      max_euro: 250,
    });
    expect(await result).toEqual({
      kind: 'products',
      query: { category: 'suits', colors: ['Navy'], size: '50', max: 25000 },
    });
  });

  it('picks a saved question by number, and only one that exists', async () => {
    const pick = (n: number) =>
      read({ ...nothing, about: 'saved_question', saved_question: n }).result;
    expect(await pick(1)).toEqual({ kind: 'answer', index: 1 });
    expect(await pick(2)).toEqual({ kind: 'none' });
  });

  it('drops a category we do not have', async () => {
    const { result } = read({
      ...nothing,
      about: 'products',
      category: 'watches',
      name_words: ['watch', 'ore'],
    });
    expect(await result).toEqual({
      kind: 'products',
      query: { names: ['watch', 'ore'], colors: [] },
    });
  });

  it.each([
    ['an error status', nothing, 429],
    ['text instead of JSON', 'Sure! Here you go', 200],
    ['another shape', { hello: 1 }, 200],
  ])('fails on %s, without repeating key or question', async (_n, body, status) => {
    const err = await read(body, status).result.catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect(String(err)).not.toMatch(/secret-key|dasem/);
  });
});
