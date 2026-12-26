import { describe, expect, it } from 'vitest';
import { csvCell, parseCsv } from '../../src/lib/csv.js';

describe('parseCsv', () => {
  it('reads quotes, commas and line breaks inside a field', () => {
    expect(parseCsv('a,b\r\n"x, ""y""\nz",2\r\n')).toEqual([{ a: 'x, "y"\nz', b: '2' }]);
  });

  it('reads what Excel saves in Europe: semicolons and a byte order mark', () => {
    expect(parseCsv('\uFEFFAnswer;Language\nSa kushton, posta?;sq')).toEqual([
      { answer: 'Sa kushton, posta?', language: 'sq' },
    ]);
  });

  it('skips empty lines and fills in missing cells', () => {
    expect(parseCsv('a,b\n\n,\n1')).toEqual([{ a: '1', b: '' }]);
    expect(parseCsv('')).toEqual([]);
  });

  it('gets back what csvCell wrote, formulas made harmless included', () => {
    for (const text of ['=1+1', '-5 euro', 'a "b", c', "'quoted'", 'ë ç']) {
      expect(parseCsv(`t\n${csvCell(text)}`)).toEqual([{ t: text }]);
    }
  });
});
