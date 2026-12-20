/** Colour names used in the catalogue mapped to a swatch shade (filters, pickers, cards). */
const SWATCHES: Record<string, string> = {
  black: '#1f1a17',
  white: '#fbf8f2',
  'off white': '#f4efe4',
  ivory: '#f3ecdc',
  cream: '#efe4cf',
  ecru: '#e8dcc3',
  beige: '#d9c6a5',
  stone: '#c8bba6',
  sand: '#cdb894',
  taupe: '#8f7e6c',
  camel: '#a9825a',
  tan: '#b48a5f',
  cognac: '#8a4f26',
  brown: '#5b3d2b',
  'dark brown': '#3e2a1e',
  chocolate: '#4a3428',
  burgundy: '#6b2230',
  wine: '#5a1f2b',
  red: '#a42d22',
  rust: '#9a4a2a',
  orange: '#c46a2b',
  mustard: '#c49a2c',
  yellow: '#e0c050',
  pink: '#d8a7a7',
  'dusty pink': '#c99a95',
  purple: '#5b3a5e',
  navy: '#1d2633',
  'midnight blue': '#18223a',
  blue: '#3a5a83',
  'royal blue': '#2c4f9e',
  'sky blue': '#9cc3e4',
  'light blue': '#a9c1dc',
  teal: '#2f6468',
  green: '#3f5a40',
  'bottle green': '#1f3d2c',
  olive: '#5f6340',
  khaki: '#a49a6c',
  mint: '#b9d3c0',
  grey: '#8a8580',
  gray: '#8a8580',
  'light grey': '#c4c0bb',
  'light gray': '#c4c0bb',
  'dark grey': '#4b4744',
  charcoal: '#3b3835',
  'charcoal grey': '#3b3835',
  silver: '#bfc1c2',
  gold: '#b8954a',
};

/** Albanian names the team may type in the admin. */
const ALBANIAN: Record<string, string> = {
  'e zezë': 'black',
  'e zeze': 'black',
  zezë: 'black',
  zi: 'black',
  'e bardhë': 'white',
  'e bardhe': 'white',
  bardhë: 'white',
  blu: 'blue',
  'blu e errët': 'navy',
  'blu e lehtë': 'light blue',
  kafe: 'brown',
  'kafe e errët': 'dark brown',
  bezhë: 'beige',
  bezhe: 'beige',
  gri: 'grey',
  'gri e errët': 'dark grey',
  'e kuqe': 'red',
  bordo: 'burgundy',
  'e gjelbër': 'green',
  jeshile: 'green',
  'e verdhë': 'yellow',
  rozë: 'pink',
  roze: 'pink',
  krem: 'cream',
  kamel: 'camel',
  vjollcë: 'purple',
  portokalli: 'orange',
  ari: 'gold',
  argjend: 'silver',
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Swatch colour for an exact colour name (English or Albanian), or undefined. */
export const swatchFor = (name: string): string | undefined => {
  const key = norm(name);
  return SWATCHES[key] ?? SWATCHES[ALBANIAN[key] ?? ''];
};

/** Best guess inside a descriptive name: "Navy Pinstripe" -> navy. */
function findIn(name: string): string | undefined {
  const exact = swatchFor(name);
  if (exact) return exact;
  const words = norm(name).split(' ');
  // Longest run of words first, so "sky blue" beats "blue".
  for (let len = Math.min(3, words.length); len >= 1; len--) {
    for (let i = 0; i + len <= words.length; i++) {
      const hit = swatchFor(words.slice(i, i + len).join(' '));
      if (hit) return hit;
    }
  }
  return undefined;
}

/**
 * CSS background for a colour swatch: a solid colour, a diagonal split for
 * two-colour names ("Black/White"), or undefined when the name is a pattern.
 */
export function swatchBackground(name: string): string | undefined {
  const parts = name.split(/\s*(?:\/|&|\+|,|\band\b|\bdhe\b)\s*/i).filter(Boolean);
  if (parts.length >= 2) {
    const [a, b] = [findIn(parts[0]!), findIn(parts[1]!)];
    if (a && b) return `linear-gradient(135deg, ${a} 50%, ${b} 50%)`;
  }
  return findIn(name);
}
