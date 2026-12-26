/**
 * Albanian names for the colours products are saved with (keys lower case).
 * The same list as the storefront's lib/color-names.ts; a test keeps them equal.
 */
const SQ: Record<string, string> = {
  black: 'E zezë',
  white: 'E bardhë',
  'off white': 'E bardhë e thyer',
  ivory: 'Fildish',
  cream: 'Krem',
  ecru: 'Ekru',
  beige: 'Bezhë',
  stone: 'Gur',
  sand: 'Rërë',
  taupe: 'Kafe në gri',
  camel: 'Kamel',
  tan: 'Kafe e çelët',
  cognac: 'Konjak',
  brown: 'Kafe',
  'light brown': 'Kafe e çelët',
  'dark brown': 'Kafe e errët',
  chocolate: 'Çokollatë',
  burgundy: 'Bordo',
  wine: 'Verë',
  red: 'E kuqe',
  'dark red': 'E kuqe e errët',
  rust: 'Ndryshk',
  orange: 'Portokalli',
  mustard: 'Mustardë',
  yellow: 'E verdhë',
  pink: 'Rozë',
  'dusty pink': 'Rozë e zbehtë',
  'light pink': 'Rozë e çelët',
  purple: 'Vjollcë',
  navy: 'Blu marine',
  'midnight blue': 'Blu nate',
  blue: 'Blu',
  'dark blue': 'Blu e errët',
  'royal blue': 'Blu mbretërore',
  'sky blue': 'E kaltër qielli',
  'light blue': 'E kaltër',
  teal: 'Blu në të gjelbër',
  green: 'E gjelbër',
  'dark green': 'E gjelbër e errët',
  'light green': 'E gjelbër e çelët',
  'bottle green': 'E gjelbër shishe',
  olive: 'Ulliri',
  khaki: 'Kaki',
  mint: 'Mente',
  grey: 'Gri',
  gray: 'Gri',
  'light grey': 'Gri e çelët',
  'light gray': 'Gri e çelët',
  'dark grey': 'Gri e errët',
  'dark gray': 'Gri e errët',
  charcoal: 'Antracit',
  'charcoal grey': 'Antracit',
  silver: 'Argjend',
  gold: 'Ari',
};

/**
 * A colour's name for the reader's language, in emails and invoices. Two-colour names ("Black/White") are translated
 * part by part; a name we do not know ("Prince of Wales") stays as the team saved it.
 * For display only: orders keep the saved value.
 */
export function colorName(name: string, locale: string): string {
  if (locale !== 'sq') return name;
  return name
    .split(/(\s*[/&+,]\s*)/)
    .map((part) => SQ[part.trim().toLowerCase().replace(/\s+/g, ' ')] ?? part)
    .join('');
}
