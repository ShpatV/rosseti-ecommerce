import { RECENT, WISHLIST } from './saved';

describe('saved product lists', () => {
  beforeEach(() => {
    localStorage.clear();
    WISHLIST.reset();
    RECENT.reset();
  });

  it('toggles wishlist items, newest first, and keeps them across reloads', () => {
    WISHLIST.toggle('navy-suit');
    WISHLIST.toggle('white-shirt');
    expect(WISHLIST.get()).toEqual(['white-shirt', 'navy-suit']);
    expect(JSON.parse(localStorage.getItem('rks_wishlist')!)).toEqual(['white-shirt', 'navy-suit']);
    WISHLIST.toggle('navy-suit');
    expect(WISHLIST.has('navy-suit')).toBe(false);
  });

  it('moves a re-viewed product to the front and caps the history', () => {
    for (let i = 0; i < 12; i++) RECENT.add(`p-${i}`);
    RECENT.add('p-5');
    expect(RECENT.get()[0]).toBe('p-5');
    expect(RECENT.get()).toHaveLength(8);
    expect(new Set(RECENT.get()).size).toBe(8);
  });

  it('ignores junk in storage instead of crashing', () => {
    localStorage.setItem('rks_wishlist', '{"not":"a list"}');
    WISHLIST.reset();
    expect(WISHLIST.get()).toEqual([]);
    localStorage.setItem('rks_wishlist', JSON.stringify(['ok-slug', 42, 'Bad Slug!']));
    WISHLIST.reset();
    expect(WISHLIST.get()).toEqual(['ok-slug']);
  });

  it('tells listeners when the list changes, including from another tab', () => {
    const seen: string[][] = [];
    const stop = WISHLIST.subscribe(() => seen.push(WISHLIST.get()));
    WISHLIST.toggle('a');
    localStorage.setItem('rks_wishlist', JSON.stringify(['b']));
    window.dispatchEvent(new StorageEvent('storage', { key: 'rks_wishlist' }));
    stop();
    WISHLIST.toggle('c');
    expect(seen).toEqual([['a'], ['b']]);
  });
});
