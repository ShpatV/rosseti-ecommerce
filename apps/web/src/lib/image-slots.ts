/**
 * Photo slots on the homepage: the size to upload, the shape, and the frames
 * the storefront crops it into (used for the admin's crop preview).
 */
export interface ImageSlot {
  label: string;
  width: number;
  height: number;
  /** Where it is shown, for the crop preview: screen name and frame size. */
  frames: { label: string; width: number; height: number }[];
  hint: string;
}

export const IMAGE_SLOTS = {
  /** Every product photo in the shop has this shape: --ratio-product in tokens.css. */
  product: {
    label: 'Product photo',
    width: 1800,
    height: 2400,
    frames: [
      { label: 'Product page', width: 630, height: 840 },
      { label: 'Shop', width: 360, height: 480 },
    ],
    hint: 'Portrait. Keep the whole garment inside the frame.',
  },
  heroDesktop: {
    label: 'Hero, desktop',
    width: 2400,
    height: 1200,
    frames: [
      { label: 'Laptop', width: 1440, height: 820 },
      { label: 'Wide screen', width: 1920, height: 820 },
    ],
    hint: 'Landscape. Text sits on the left, so keep the subject centre or right.',
  },
  heroMobile: {
    label: 'Hero, phone',
    width: 1080,
    height: 1920,
    frames: [
      { label: 'Phone', width: 390, height: 675 },
      { label: 'Small phone', width: 360, height: 560 },
    ],
    hint: 'Portrait. Text sits at the bottom, so keep the face in the upper half.',
  },
  promo: {
    label: 'Promo block',
    width: 1600,
    height: 1200,
    frames: [
      { label: 'Desktop', width: 720, height: 560 },
      { label: 'Phone', width: 390, height: 420 },
    ],
    hint: 'Half the page on desktop, nearly square on phones.',
  },
  categoryTile: {
    label: 'Category tile',
    width: 1200,
    height: 1500,
    frames: [
      { label: 'Desktop', width: 640, height: 400 },
      { label: 'Phone', width: 320, height: 400 },
    ],
    hint: 'Portrait on phones, wider on desktop: keep the garment in the middle.',
  },
} satisfies Record<string, ImageSlot>;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export function ratioLabel(slot: Pick<ImageSlot, 'width' | 'height'>) {
  const d = gcd(slot.width, slot.height);
  return `${slot.width / d}:${slot.height / d}`;
}

export type SizeAdvice = { level: 'ok' } | { level: 'warn' | 'info'; message: string };

/** Plain-language advice on an uploaded photo for this slot. */
export function sizeAdvice(slot: ImageSlot, img: { width: number; height: number }): SizeAdvice {
  const size = `${img.width}×${img.height}`;
  // 75% of the recommended size still looks sharp on most screens.
  const minW = Math.round(slot.width * 0.75);
  const minH = Math.round(slot.height * 0.75);
  if (img.width < minW || img.height < minH) {
    return {
      level: 'warn',
      message: `This photo is ${size}. Use at least ${minW}×${minH} so it stays sharp on large screens.`,
    };
  }
  const want = slot.width / slot.height;
  const got = img.width / img.height;
  if (Math.abs(got - want) / want > 0.25) {
    const shape = got > 1.05 ? 'landscape' : got < 0.95 ? 'portrait' : 'square';
    const cut = got > want ? 'left and right' : 'top and bottom';
    return {
      level: 'info',
      message: `This photo is ${shape} (${size}) but the slot is ${ratioLabel(slot)}, so the ${cut} will be cropped. Set the focus point on the subject.`,
    };
  }
  return { level: 'ok' };
}
