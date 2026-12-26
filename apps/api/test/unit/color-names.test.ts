import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colorName } from '../../src/lib/color-names.js';

describe('colorName', () => {
  it('translates known colours for Albanian readers, part by part', () => {
    expect(colorName('Navy', 'sq')).toBe('Blu marine');
    expect(colorName('Black / White', 'sq')).toBe('E zezë / E bardhë');
    expect(colorName('Navy', 'en')).toBe('Navy');
    expect(colorName('Prince of Wales', 'sq')).toBe('Prince of Wales');
  });

  it('uses the same names as the storefront', () => {
    const names = (file: string) =>
      /const SQ[^{]*\{([\s\S]*?)\n\};/.exec(
        readFileSync(new URL(file, import.meta.url), 'utf8'),
      )![1];
    expect(names('../../src/lib/color-names.ts')).toBe(
      names('../../../web/src/lib/color-names.ts'),
    );
  });
});
