import { IMAGE_SLOTS, ratioLabel, sizeAdvice } from './image-slots';

describe('image slots', () => {
  it('describes each homepage photo slot with a size and ratio', () => {
    expect(IMAGE_SLOTS.heroDesktop).toMatchObject({ width: 2400, height: 1200 });
    expect(ratioLabel(IMAGE_SLOTS.heroDesktop)).toBe('2:1');
    expect(ratioLabel(IMAGE_SLOTS.heroMobile)).toBe('9:16');
    expect(ratioLabel(IMAGE_SLOTS.product)).toBe('3:4');
    expect(ratioLabel(IMAGE_SLOTS.promo)).toBe('4:3');
    expect(ratioLabel(IMAGE_SLOTS.categoryTile)).toBe('4:5');
  });

  it('says when a photo is too small or the wrong shape', () => {
    const slot = IMAGE_SLOTS.heroDesktop;
    expect(sizeAdvice(slot, { width: 2400, height: 1200 })).toEqual({ level: 'ok' });
    expect(sizeAdvice(slot, { width: 1200, height: 600 })).toEqual({
      level: 'warn',
      message: 'This photo is 1200×600. Use at least 1800×900 so it stays sharp on large screens.',
    });
    expect(sizeAdvice(slot, { width: 2400, height: 3000 })).toEqual({
      level: 'info',
      message:
        'This photo is portrait (2400×3000) but the slot is 2:1, so the top and bottom will be cropped. Set the focus point on the subject.',
    });
  });
});
