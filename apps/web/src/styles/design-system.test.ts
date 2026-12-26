import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Keeps every page on the shared parts described in docs/frontend-standards.md. */
const SRC = join(__dirname, '..');
const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).map((f) =>
  f.replace(/\\/g, '/'),
);
const read = (f: string) => readFileSync(join(SRC, f), 'utf8');
const isAdmin = (f: string) => /(^|\/)admin[/-]/.test(f);
const components = files.filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx'));
const shopStyles = files.filter((f) => f.endsWith('.css') && !isAdmin(f));
const tokens = read('styles/tokens.css');

const token = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{6})`).exec(tokens)![1]!;
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('design system', () => {
  it('has one dropdown', () => {
    expect(components.filter((f) => read(f).includes('<select'))).toEqual([
      'components/ui/Select.tsx',
    ]);
  });

  it('lets the dropdown style its own list, in the admin too', () => {
    // `appearance` on a stronger selector would bring the browser's blue list back.
    const css = read('components/admin/admin.module.css');
    const rules = [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)];
    expect(
      rules.filter(([, sel, body]) => /select/.test(sel!) && /appearance/.test(body!)),
    ).toEqual([]);
  });

  it('draws icons instead of typing them', () => {
    const typed = components.filter((f) =>
      /^\s*(<span aria-hidden>)?[×‹›✓✕−+](<\/span>)?\s*$/m.test(read(f)),
    );
    expect(typed).toEqual([]);
  });

  it('has one text field: no part of the shop draws its own box', () => {
    // The search drawer is a headline with a line under it, on purpose.
    const own = shopStyles.filter((f) => {
      if (f.startsWith('styles/') || f.endsWith('SearchPanel.module.css')) return false;
      return [...read(f).matchAll(/([^{}]*)\{([^{}]*)\}/g)].some(
        ([, selector, body]) =>
          /\b(input|textarea)\s*(,|$)/.test(selector!.trim()) && /border: 1px/.test(body!),
      );
    });
    expect(own).toEqual([]);
  });

  it('uses only tokens that exist', () => {
    const defined = new Set(
      [...files.filter((f) => f.endsWith('.css') && !isAdmin(f)), ...components].flatMap((f) =>
        [...read(f).matchAll(/(--[\w-]+)['"]?\s*[:\]]/g)].map((m) => m[1]),
      ),
    );
    // Set at run time by next/font and the photo zoom.
    for (const name of ['--font-jakarta', '--font-instrument', '--zx', '--zy']) defined.add(name);
    const missing = shopStyles.flatMap((f) =>
      [...read(f).matchAll(/var\((--[\w-]+)/g)]
        .filter((m) => !defined.has(m[1]))
        .map((m) => `${relative('.', f)}: ${m[1]}`),
    );
    expect(missing).toEqual([]);
  });

  it('outlines fields clearly enough to see (WCAG 1.4.11, 3:1)', () => {
    for (const behind of ['--color-paper', '--color-surface'])
      expect(contrast(token('--color-control'), token(behind))).toBeGreaterThanOrEqual(3);
    expect(read('styles/globals.css')).toMatch(
      /\.input \{[^}]*border: 1px solid var\(--color-control\)/,
    );
  });
});
