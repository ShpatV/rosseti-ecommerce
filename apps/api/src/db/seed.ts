import './load-env.js';
import { createPrismaClient } from './client.js';
import { demoCopy } from './demo-copy.js';

/** Local demo data (Rosseti menswear). Idempotent: safe to run repeatedly. */
const prisma = createPrismaClient(process.env.DATABASE_URL ?? '');

// Photos are Rosseti's own (apps/web/public/images), compressed to WebP;
// the storefront serves AVIF/WebP sizes from them.
const img = (slug: string) => `/images/products/${slug}.webp`;

const categories = [
  {
    slug: 'suits',
    name: 'Suits',
    nameSq: 'Kostume',
    sortOrder: 1,
    imageUrl: img('burgundy-wool-suit'),
  },
  {
    slug: 'coats-jackets',
    name: 'Coats & Jackets',
    nameSq: 'Pallto & xhaketa',
    sortOrder: 2,
    imageUrl: img('burgundy-velvet-blazer'),
  },
  {
    slug: 'knitwear',
    name: 'Knitwear',
    nameSq: 'Triko',
    sortOrder: 3,
    imageUrl: img('striped-knit-polo'),
  },
  {
    slug: 'shirts',
    name: 'Shirts',
    nameSq: 'Këmisha',
    sortOrder: 4,
    imageUrl: img('striped-cotton-shirt'),
  },
  {
    slug: 'shoes',
    name: 'Shoes',
    nameSq: 'Këpucë',
    sortOrder: 5,
    imageUrl: img('horsebit-loafer'),
  },
];

const products = [
  { slug: 'navy-wool-suit', name: 'Navy Wool Suit', cat: 'suits', price: 24900, colors: ['Navy'] },
  {
    slug: 'white-tuxedo-jacket',
    name: 'White Tuxedo Jacket',
    cat: 'suits',
    price: 21900,
    colors: ['White'],
  },
  {
    slug: 'camel-overcoat',
    name: 'Camel Overcoat',
    cat: 'coats-jackets',
    price: 18900,
    colors: ['Camel'],
  },
  {
    slug: 'shearling-collar-coat',
    name: 'Shearling Collar Coat',
    cat: 'coats-jackets',
    price: 22900,
    colors: ['Grey', 'Brown'],
  },
  {
    slug: 'merino-polo-knit',
    name: 'Merino Polo Knit',
    cat: 'knitwear',
    price: 6900,
    colors: ['Grey', 'Navy', 'Cream'],
  },
  {
    slug: 'striped-cotton-shirt',
    name: 'Striped Cotton Shirt',
    cat: 'shirts',
    price: 4900,
    colors: ['Blue'],
  },
  {
    slug: 'leather-chelsea-boot',
    name: 'Leather Chelsea Boot',
    cat: 'shoes',
    price: 12900,
    colors: ['Black'],
  },
  {
    slug: 'horsebit-loafer',
    name: 'Horsebit Loafer',
    cat: 'shoes',
    price: 11900,
    colors: ['Black', 'Brown'],
  },
  {
    slug: 'burgundy-wool-suit',
    name: 'Burgundy Wool Suit',
    cat: 'suits',
    price: 26900,
    colors: ['Burgundy'],
  },
  {
    slug: 'pinstripe-double-breasted-suit',
    name: 'Pinstripe Double-Breasted Suit',
    cat: 'suits',
    price: 28900,
    colors: ['Charcoal'],
  },
  {
    slug: 'burgundy-velvet-blazer',
    name: 'Burgundy Velvet Blazer',
    cat: 'coats-jackets',
    price: 17900,
    colors: ['Burgundy'],
  },
  {
    slug: 'houndstooth-blazer',
    name: 'Houndstooth Blazer',
    cat: 'coats-jackets',
    price: 16900,
    colors: ['Grey'],
  },
  {
    slug: 'striped-knit-polo',
    name: 'Striped Knit Polo',
    cat: 'knitwear',
    price: 5900,
    colors: ['Light Blue'],
  },
  {
    slug: 'casual-layering-set',
    name: 'Knit Polo & Trousers',
    cat: 'knitwear',
    price: 9900,
    colors: ['Black'],
  },
  {
    slug: 'navy-poplin-shirt',
    name: 'Navy Poplin Shirt',
    cat: 'shirts',
    price: 4500,
    colors: ['Navy'],
  },
  {
    slug: 'sky-blue-oxford-shirt',
    name: 'Sky Blue Oxford Shirt',
    cat: 'shirts',
    price: 4500,
    colors: ['Light Blue'],
  },
];
// Albanian names for /sq.
const nameSq: Record<string, string> = {
  'navy-wool-suit': 'Kostum leshi blu marine',
  'white-tuxedo-jacket': 'Xhaketë smokingu e bardhë',
  'camel-overcoat': 'Pallto ngjyrë kamel',
  'shearling-collar-coat': 'Pallto me jakë leshi',
  'merino-polo-knit': 'Triko polo merino',
  'striped-cotton-shirt': 'Këmishë pambuku me vija',
  'leather-chelsea-boot': 'Çizme Chelsea prej lëkure',
  'horsebit-loafer': 'Mokasina me tokëz',
  'burgundy-wool-suit': 'Kostum leshi bordo',
  'pinstripe-double-breasted-suit': 'Kostum me vija, me dy rreshta kopsash',
  'burgundy-velvet-blazer': 'Xhaketë kadifeje bordo',
  'houndstooth-blazer': 'Xhaketë me motiv pied-de-poule',
  'striped-knit-polo': 'Polo e thurur me vija',
  'casual-layering-set': 'Polo e thurur & pantallona',
  'navy-poplin-shirt': 'Këmishë poplini blu marine',
  'sky-blue-oxford-shirt': 'Këmishë Oxford e kaltër',
};
/** What demo products said before demo-copy.ts; only this exact text is ever replaced. */
const PLACEHOLDER = 'Placeholder description. Replace with real copy from the Rosseti team.';
const sizes = ['S', 'M', 'L', 'XL', 'XXL'];

for (const c of categories) {
  await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
  // Give older demo data the photos, without overriding an image an admin set.
  await prisma.category.updateMany({
    where: { slug: c.slug, imageUrl: null },
    data: { imageUrl: c.imageUrl },
  });
  // Same for the Albanian name: fill it in, never overwrite an admin's.
  await prisma.category.updateMany({
    where: { slug: c.slug, nameSq: null },
    data: { nameSq: c.nameSq },
  });
}

for (const [i, p] of products.entries()) {
  const category = await prisma.category.findUniqueOrThrow({ where: { slug: p.cat } });
  await prisma.product.upsert({
    where: { slug: p.slug },
    update: {},
    create: {
      slug: p.slug,
      name: p.name,
      description: PLACEHOLDER,
      priceCents: p.price,
      status: 'ACTIVE',
      categoryId: category.id,
      images: {
        create: [{ url: img(p.slug), alt: p.name, position: 0 }],
      },
      variants: {
        create: p.colors.flatMap((color) =>
          sizes.map((size, j) => ({
            sku: `RKS-${p.slug}-${color}-${size}`.toUpperCase(),
            size,
            color,
            // Some sold-out and low-stock sizes to exercise the UI.
            stockQty: (i + j) % 4 === 0 ? 0 : (i + j) % 3 === 0 ? 2 : 15,
          })),
        ),
      },
    },
  });
}

// Older demo data still on placeholders: swap in the photo.
for (const p of products) {
  // Albanian name: fill it in, never overwrite an admin's.
  await prisma.product.updateMany({
    where: { slug: p.slug, nameSq: null },
    data: { nameSq: nameSq[p.slug] ?? null },
  });
  await prisma.productImage.updateMany({
    where: { product: { slug: p.slug }, url: '/placeholder.svg', position: 0 },
    data: { url: img(p.slug) },
  });
  const product = await prisma.product.findUnique({
    where: { slug: p.slug },
    select: { id: true, _count: { select: { images: true } } },
  });
  if (product && product._count.images === 0) {
    await prisma.productImage.create({
      data: { productId: product.id, url: img(p.slug), alt: p.name, position: 0 },
    });
  }
  await prisma.productImage.deleteMany({
    where: { product: { slug: p.slug }, url: '/placeholder.svg', position: { gt: 0 } },
  });
}

// Demo texts and looks, once per product: never over what the team has written.
for (const { slug } of products) {
  const product = await prisma.product.findUnique({
    where: { slug },
    select: {
      id: true,
      description: true,
      descriptionSq: true,
      details: true,
      detailsSq: true,
      _count: { select: { look: true } },
    },
  });
  const copy = demoCopy[slug];
  if (!product || !copy || product.description !== PLACEHOLDER) continue;
  const items = await prisma.product.findMany({
    where: { slug: { in: copy.look } },
    select: { id: true, slug: true },
  });
  await prisma.product.update({
    where: { id: product.id },
    data: {
      description: copy.description,
      descriptionSq: product.descriptionSq ?? copy.descriptionSq,
      details: product.details ?? copy.details,
      detailsSq: product.detailsSq ?? copy.detailsSq,
      ...(product._count.look === 0
        ? {
            look: {
              create: items.map((i) => ({ itemId: i.id, position: copy.look.indexOf(i.slug) })),
            },
          }
        : {}),
    },
  });
}

if ((await prisma.banner.count()) === 0) {
  await prisma.banner.create({
    data: {
      placement: 'ANNOUNCEMENT',
      title: 'Cash or card on delivery across Kosovo',
      titleSq: 'Pagesë me para ose kartelë në dorëzim, në gjithë Kosovën',
    },
  });
}

// Privacy and cookie policy, linked from the consent banner's footer settings. Created
// once; later edits belong to the admin (Pages).
await prisma.infoPage.upsert({
  where: { slug: 'privacy' },
  update: {},
  create: {
    slug: 'privacy',
    titleEn: 'Privacy & cookies',
    titleSq: 'Privatësia dhe cookies',
    bodyEn: [
      'We only use your details to take, deliver and support your orders, and never sell them. We keep cookies to a minimum. You can change your choice at any time from "Cookie settings" at the bottom of every page.',
      '',
      '## Strictly necessary (always on)',
      '- rks_locale: remembers your language (1 year)',
      '- rks_consent: remembers your cookie choice (180 days)',
      '- Sign-in session for your account (HTTP-only, secure)',
      '- Your bag and saved items are kept in your browser storage, not sent to anyone',
      '',
      '## Analytics (only with your permission)',
      'Anonymous visit statistics that help us improve the shop.',
      '',
      '## Marketing (only with your permission)',
      'Offers and ads that match your interests.',
    ].join('\n'),
    bodySq: [
      'Të dhënat tuaja i përdorim vetëm për të marrë, dorëzuar dhe mbështetur porositë tuaja dhe nuk i shesim kurrë. I mbajmë cookies në minimum. Mund ta ndryshoni zgjedhjen në çdo kohë nga "Cilësimet e cookies" në fund të çdo faqeje.',
      '',
      '## Të domosdoshme (gjithmonë aktive)',
      '- rks_locale: mban mend gjuhën tuaj (1 vit)',
      '- rks_consent: mban mend zgjedhjen tuaj për cookies (180 ditë)',
      '- Sesioni i hyrjes në llogari (HTTP-only, i sigurt)',
      '- Shporta dhe artikujt e ruajtur mbahen në shfletuesin tuaj, nuk i dërgohen askujt',
      '',
      '## Analitika (vetëm me lejen tuaj)',
      'Statistika anonime të vizitave që na ndihmojnë ta përmirësojmë dyqanin.',
      '',
      '## Marketing (vetëm me lejen tuaj)',
      'Oferta dhe reklama sipas interesave tuaja.',
    ].join('\n'),
  },
});

console.warn(`Seeded ${categories.length} categories and ${products.length} products`);
await prisma.$disconnect();
