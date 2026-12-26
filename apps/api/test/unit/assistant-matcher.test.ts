import { describe, expect, it } from 'vitest';
import { LOOSE, rank, STRONG } from '../../src/modules/assistant/matcher.js';
import { STARTER_ANSWERS } from '../../src/modules/assistant/starters.js';
import { answerSchema } from '../../src/modules/assistant/assistant.schemas.js';

const answers = STARTER_ANSWERS.map((a) => ({ ...a, id: a.key }));
const best = (q: string) => rank(q, answers)[0];

/** Real ways shoppers write, dialect and typos included. None is a saved wording letter for letter. */
const ASKED: [string, string][] = [
  ['Sa kushton dërgesa?', 'delivery-price'],
  ['sa eshte posta', 'delivery-price'],
  ['how much is shipping', 'delivery-price'],
  ['sa dite vonon porosia me ardh', 'delivery-time'],
  ['when will my order arrive?', 'delivery-time'],
  ['a dergoni ne gjakove', 'delivery-where'],
  ['do you ship to albania', 'delivery-where'],
  ['si mundem me pagu', 'payment'],
  ['can i pay by card', 'payment'],
  ['a mundem me kthy', 'returns'],
  ['can I return it if I dont like it', 'returns'],
  ['dua ta nderroj masen', 'exchange'],
  ['ku eshte porosia ime', 'track'],
  ['track my order', 'track'],
  ['ku e keni dyqanin', 'store'],
  ['where is your shop', 'store'],
  ['deri kur jeni hapur sot', 'hours'],
  ['numri i telefonit', 'phone'],
  ['cila mase me bon mu', 'size-suits'],
  ['which size should i take', 'size-suits'],
  ['a qepni kostume me porosi', 'custom'],
  ['kam harru fjalkalimin', 'password'],
  ['pershendetje', 'hello'],
  ['flm shume', 'thanks'],
];

describe('starter answers', () => {
  it('are valid, in both languages, with unique keys', () => {
    expect(STARTER_ANSWERS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(answers.map((a) => a.id)).size).toBe(answers.length);
    for (const { key, ...a } of STARTER_ANSWERS) {
      expect(answerSchema.safeParse(a).error, key).toBeUndefined();
    }
  });

  it.each(ASKED)('"%s" -> %s', (q, id) => {
    const top = best(q);
    expect(top?.answer.id).toBe(id);
    expect(top!.score).toBeGreaterThanOrEqual(LOOSE);
  });

  it('is certain about a wording staff saved', () => {
    for (const a of answers) {
      for (const w of [a.questionEn, a.questionSq, ...a.wordingsEn, ...a.wordingsSq]) {
        const top = best(w)!;
        expect(top.answer.id, w).toBe(a.id);
        expect(top.score, w).toBeGreaterThanOrEqual(STRONG);
      }
    }
  });

  it.each([
    'Kostum i zi 50',
    'sa kushton kostumi i zi',
    'black suit size 50',
    'Kam dasmë të shtunën, jam 1.85 dhe 90 kg, çka më sugjeron?',
    'who won the football match yesterday',
    'a shitni kerr',
  ])('is not certain about "%s"', (q) => expect(best(q)?.score ?? 0).toBeLessThan(STRONG));

  it.each(['who won the football match yesterday', 'a shitni kerr', 'ku me parku', '???'])(
    'has no answer at all for "%s"',
    (q) => expect(best(q)?.score ?? 0).toBeLessThan(LOOSE),
  );

  it('says which language the question matched', () => {
    expect(best('ku e keni dyqanin')!.locale).toBe('sq');
    expect(best('where is your shop')!.locale).toBe('en');
  });
});
