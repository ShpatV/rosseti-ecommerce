import { fold, similar, tokens, words } from './text.js';

export interface Vocabulary {
  categories: { slug: string; name: string; nameSq: string | null }[];
  /** Colours and sizes of live products, as saved. */
  colors: string[];
  sizes: string[];
}

export interface ProductQuery {
  category?: string;
  /** A garment that is not a category: any of these in the product name. */
  names?: string[];
  colors: string[];
  /** The shopper named a colour no product has. */
  missingColor?: boolean;
  size?: string;
  min?: number;
  max?: number;
  cheapest?: boolean;
}

/**
 * Words for the same garment. Looked up in the shop's own category names first,
 * then in product names; `kind` is the wider garment to fall back on.
 */
const GARMENTS: { words: string[]; kind?: string[] }[] = [
  { words: ['suit', 'kostum'] },
  { words: ['shirt', 'kemishe'] },
  { words: ['shoe', 'kepuce', 'kpuce', 'footwear', 'sneaker', 'trainers', 'patika', 'atlete'] },
  { words: ['coat', 'pallto', 'mantel', 'overcoat', 'kaput', 'kapute'] },
  { words: ['jacket', 'xhakete', 'jakne', 'jakete'] },
  { words: ['knitwear', 'triko', 'pulover', 'xhemper', 'sweater', 'jumper', 'bluze', 'dukser'] },
  { words: ['trouser', 'pantallona', 'pants', 'pantollona', 'pantolla'] },
  { words: ['tie', 'kravate'] },
  { words: ['belt', 'rrip'] },
  { words: ['blazer', 'sako'], kind: ['jacket', 'xhakete'] },
  { words: ['tuxedo', 'smoking', 'smokingje'], kind: ['suit', 'kostum'] },
  { words: ['tshirt', 't-shirt', 'maice', 'fanelle'], kind: ['knitwear', 'triko'] },
  { words: ['polo'], kind: ['knitwear', 'triko'] },
  { words: ['boot', 'cizme', 'qizme'], kind: ['shoe', 'kepuce'] },
  { words: ['loafer', 'mokasina'], kind: ['shoe', 'kepuce'] },
];

/** Every garment word we know. */
export const GARMENT_WORDS = GARMENTS.flatMap((g) => g.words);

/** What a shopper means without naming a garment. */
const OCCASIONS: { words: string[]; garment: string[] }[] = [
  {
    words: [
      'dasem',
      'dasme',
      'martese',
      'dhender',
      'wedding',
      'groom',
      'mature',
      'fejese',
      'prom',
      'elegant',
      'formal',
    ],
    garment: ['suit', 'kostum'],
  },
  { words: ['dimer', 'winter', 'warm', 'ngrohte'], garment: ['coat', 'pallto', 'mantel'] },
];

/** `ask`: words for the colour. `also`: shades that count when only the plain colour is asked. */
const COLORS: { ask: string[]; also?: string[] }[] = [
  { ask: ['black', 'zi', 'zeze', 'zeza', 'zez', 'zinj'] },
  { ask: ['white', 'bardhe', 'bardha', 'bardh'] },
  { ask: ['blue', 'blu', 'kalter', 'kaltra', 'kaltert'], also: ['navy'] },
  { ask: ['red', 'kuqe', 'kuq', 'kuqja'], also: ['burgundy', 'bordo'] },
  { ask: ['burgundy', 'bordo'] },
  { ask: ['brown', 'kafe', 'kafenj'], also: ['camel', 'chocolate', 'tan'] },
  { ask: ['grey', 'gray', 'gri', 'hiri', 'hirte'], also: ['charcoal'] },
  { ask: ['beige', 'bezhe', 'bezh', 'krem', 'cream'], also: ['camel', 'sand', 'ivory'] },
  { ask: ['green', 'gjelber', 'gjelbert', 'jeshil', 'jeshile'], also: ['olive', 'khaki'] },
  { ask: ['yellow', 'verdhe', 'verdha'] },
  { ask: ['pink', 'roze', 'roz'] },
  { ask: ['purple', 'vjollce', 'lejla'] },
];

const SIZE_WORD = /(?:masa|mase|masen|size|sizes|madhesi|madhesia|numri|numer|nr|no)\.?$/;
const MAX_WORD = /(?:nen|under|deri|deri ne|below|max|maksimum|up to|less than|until|to)$/;
const MIN_WORD = /(?:mbi|over|above|nga|from|min|minimum|more than|at least)$/;
const CHEAP = ['lire', 'lira', 'cheap', 'cheaper', 'cheapest', 'lirat'];

/** "T-shirt" is one word here, or its "shirt" would find dress shirts. */
const joinTshirt = (s: string) => s.replace(/\bt[\s-]?shirt/gi, 'tshirt');

interface Numbers {
  size?: string;
  min?: number;
  max?: number;
}

/** Tells sizes, prices and body measurements apart by the words around each number. */
function readNumbers(question: string, sizes: Set<string>): Numbers {
  const text = fold(question);
  const out: Numbers = {};
  const re =
    /(€\s*)?(\d+(?:[.,]\d+)?)(\s*(?:€|euro|eur)(?![a-z])|\s*(?:kg|kile|cm|m|vjec|years)(?![a-z]))?/g;
  const found = [...text.matchAll(re)].map((m) => ({
    value: Number(m[2]!.replace(',', '.')),
    raw: m[2]!,
    money: !!m[1] || /€|eur/.test(m[3] ?? ''),
    otherUnit: !!m[3] && !/€|eur/.test(m[3]),
    before: text.slice(0, m.index).trimEnd(),
    end: m.index + m[0].length,
    start: m.index,
  }));
  found.forEach((n, i) => {
    if (n.otherUnit) return;
    const next = found[i + 1];
    const rangeStart = !!next && /^\s*[-–]\s*$/.test(text.slice(n.end, next.start));
    const money = n.money || (rangeStart && next.money);
    const cents = Math.round(n.value * 100);
    const sized = SIZE_WORD.test(n.before);
    if (!sized && (rangeStart ? money : MIN_WORD.test(n.before))) out.min ??= cents;
    else if (!sized && (money || MAX_WORD.test(n.before))) out.max ??= cents;
    else if (sized || sizes.has(n.raw) || /^(?:3[4-9]|[45]\d|6[0-6])$/.test(n.raw)) {
      out.size ??= n.raw;
    }
  });
  return out;
}

function readLetterSize(question: string): string | undefined {
  const sure = /(?<![\p{L}\d'’])(xxs|xs|x{1,3}l|[2-3]xl)(?![\p{L}\d])/iu.exec(question)?.[1];
  if (sure) return sure.toUpperCase().replace(/^([23])XL$/, (_, n) => `${'X'.repeat(Number(n))}L`);
  // S, M and L alone are also letters of a sentence: capitals, or after "size".
  const named = /(?:masa|mase|masë|masën|size)\s+([sml])(?![\p{L}\d'’])/iu.exec(question)?.[1];
  if (named) return named.toUpperCase();
  if (question === question.toUpperCase()) return undefined;
  return /(?<![\p{L}\d'’])([SML])(?![\p{L}\d'’])/u.exec(question)?.[1];
}

/** What a shopper is looking for, in the shop's own categories, colours and sizes. Null = no product. */
export function parseProductQuery(question: string, vocab: Vocabulary): ProductQuery | null {
  const asked = words(joinTshirt(question));
  const isOneOf = (list: string[]) => asked.some((w) => list.some((x) => similar(w, x)));
  const query: ProductQuery = { colors: [] };

  const categoryFor = (names: string[]) =>
    vocab.categories.find((c) =>
      tokens(joinTshirt(`${c.name} ${c.nameSq ?? ''}`)).some((t) =>
        names.some((n) => similar(t, n)),
      ),
    )?.slug;

  // "Shoes for a suit" is about shoes: the garment named first. "Polo shirts" are polos.
  const garments = asked.flatMap((w) => GARMENTS.filter((g) => g.words.some((x) => similar(w, x))));
  const garment = garments.find((g) => g.kind) ?? garments[0];
  query.category =
    (garment && categoryFor(garment.words)) ??
    // A category the shop added itself, e.g. "Accessories".
    (garment ? undefined : categoryFor(tokens(joinTshirt(question))));
  if (!garment && !query.category) {
    const occasion = OCCASIONS.find((o) => isOneOf(o.words));
    if (occasion) query.category = categoryFor(occasion.garment);
  }
  if (!query.category) delete query.category;
  if (garment && !query.category) query.names = garment.words;

  const colorWords = vocab.colors.map((color) => ({ color, words: words(color) }));
  const plain = COLORS.filter((c) => asked.some((w) => c.ask.includes(w)));
  // "navy" means navy; "blue" means every blue the shop has.
  const exact = colorWords.filter((c) => c.words.some((w) => w.length > 2 && asked.includes(w)));
  const shades = colorWords.filter((c) =>
    plain.some((p) => c.words.some((w) => p.ask.includes(w) || p.also?.includes(w))),
  );
  query.colors = [...new Set([...exact, ...shades].map((c) => c.color))].sort(
    (a, b) => vocab.colors.indexOf(a) - vocab.colors.indexOf(b),
  );
  if (plain.length && !query.colors.length) query.missingColor = true;

  const numbers = readNumbers(question, new Set(vocab.sizes));
  Object.assign(query, numbers);
  query.size ??= readLetterSize(question);
  if (!query.size) delete query.size;
  if (asked.some((w) => CHEAP.includes(w))) query.cheapest = true;

  const about =
    query.category ||
    query.names ||
    query.colors.length ||
    query.missingColor ||
    query.size ||
    query.min !== undefined ||
    query.max !== undefined;
  return about ? query : null;
}

/** For a garment found neither as a category nor by name: the wider category, if any. */
export function widerCategory(names: string[], vocab: Vocabulary): string | undefined {
  const kind = GARMENTS.find((g) => g.words === names)?.kind;
  return kind && parseProductQuery(kind[0]!, vocab)?.category;
}
