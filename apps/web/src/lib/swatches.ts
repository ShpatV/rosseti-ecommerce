/** Colour names used in the catalogue mapped to a swatch shade (filters, pickers). */
const SWATCHES: Record<string, string> = {
  black: '#1f1a17',
  white: '#fbf8f2',
  ivory: '#f3ecdc',
  cream: '#efe4cf',
  beige: '#d9c6a5',
  sand: '#cdb894',
  camel: '#a9825a',
  tan: '#b48a5f',
  brown: '#5b3d2b',
  chocolate: '#4a3428',
  burgundy: '#6b2230',
  red: '#a42d22',
  pink: '#d8a7a7',
  navy: '#1d2633',
  blue: '#3a5a83',
  'light blue': '#a9c1dc',
  grey: '#8a8580',
  gray: '#8a8580',
  charcoal: '#3b3835',
  green: '#3f5a40',
  olive: '#5f6340',
  khaki: '#a49a6c',
};

/** Swatch colour for a colour name, or undefined when it is not a plain colour. */
export const swatchFor = (name: string) => SWATCHES[name.trim().toLowerCase()];
