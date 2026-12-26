import type { Locale } from '@/i18n/config';

/** Albanian for the colour names the shop uses. Keys are lower case. */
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
  camel: 'Kamel',
  tan: 'Kafe e çelët',
  cognac: 'Konjak',
  brown: 'Kafe',
  'dark brown': 'Kafe e errët',
  chocolate: 'Çokollatë',
  burgundy: 'Bordo',
  red: 'E kuqe',
  orange: 'Portokalli',
  mustard: 'Mustardë',
  yellow: 'E verdhë',
  pink: 'Rozë',
  purple: 'Vjollcë',
  navy: 'Blu e errët',
  blue: 'Blu',
  'royal blue': 'Blu mbretërore',
  'sky blue': 'Blu qielli',
  'light blue': 'Blu e çelët',
  green: 'E gjelbër',
  olive: 'Ulliri',
  khaki: 'Kaki',
  mint: 'Mente',
  grey: 'Gri',
  gray: 'Gri',
  'light grey': 'Gri e çelët',
  'light gray': 'Gri e çelët',
  'dark grey': 'Gri e errët',
  'dark gray': 'Gri e errët',
  charcoal: 'Gri antracit',
  silver: 'Argjend',
  gold: 'Ari',
};

/** A colour's name for the shopper; names we don't know are shown as saved. */
export function colorName(name: string, locale: Locale): string {
  if (locale !== 'sq') return name;
  return SQ[name.trim().toLowerCase().replace(/\s+/g, ' ')] ?? name;
}
