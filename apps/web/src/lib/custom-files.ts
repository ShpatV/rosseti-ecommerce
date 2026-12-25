import { MAX_FILE_BYTES } from './custom-made';

const LOGO_TYPES = /\.(png|jpe?g|webp|svg|pdf)$/i;
const PHOTO_TYPES = /\.(png|jpe?g|webp|heic|heif)$/i;
export const LOGO_ACCEPT = '.png,.jpg,.jpeg,.webp,.svg,.pdf';
export const PHOTO_ACCEPT = '.png,.jpg,.jpeg,.webp,.heic,.heif';

/** Checked by name here for a quick answer; the API checks the content itself. */
export function fileProblem(file: File, kind: 'logo' | 'photo'): 'type' | 'size' | null {
  if (!(kind === 'logo' ? LOGO_TYPES : PHOTO_TYPES).test(file.name)) return 'type';
  return file.size > MAX_FILE_BYTES ? 'size' : null;
}

export interface LogoFile {
  file: File;
  /** data: URL for the drawing (the site's CSP does not allow blob:); none for a PDF. */
  src?: string;
}

/** Below this many pixels on the long side an embroidered logo turns out rough. */
const SMALL_LOGO_PX = 400;

/** Whether a loaded picture has too few pixels to sew cleanly. A drawing (SVG) never has. */
export const isSmallLogo = (file: File, img: HTMLImageElement) =>
  !/\.svg$/i.test(file.name) && Math.max(img.naturalWidth, img.naturalHeight) < SMALL_LOGO_PX;

export async function readLogo(file: File): Promise<LogoFile> {
  if (/\.pdf$/i.test(file.name)) return { file };
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ file, src: String(reader.result) });
    reader.onerror = () => resolve({ file });
    reader.readAsDataURL(file);
  });
}
