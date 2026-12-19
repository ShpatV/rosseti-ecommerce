import 'dotenv/config';
import { createPrismaClient } from './client.js';

/** Local demo data (Rosseti menswear). Idempotent: safe to run repeatedly. */
const prisma = createPrismaClient(process.env.DATABASE_URL ?? '');

const categories = [
  { slug: 'suits', name: 'Suits', sortOrder: 1 },
  { slug: 'coats-jackets', name: 'Coats & Jackets', sortOrder: 2 },
  { slug: 'knitwear', name: 'Knitwear', sortOrder: 3 },
  { slug: 'shirts', name: 'Shirts', sortOrder: 4 },
  { slug: 'shoes', name: 'Shoes', sortOrder: 5 },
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
];
const sizes = ['S', 'M', 'L', 'XL', 'XXL'];

for (const c of categories) {
  await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
}

for (const [i, p] of products.entries()) {
  const category = await prisma.category.findUniqueOrThrow({ where: { slug: p.cat } });
  await prisma.product.upsert({
    where: { slug: p.slug },
    update: {},
    create: {
      slug: p.slug,
      name: p.name,
      description: 'Placeholder description. Replace with real copy from the Rosseti team.',
      priceCents: p.price,
      status: 'ACTIVE',
      categoryId: category.id,
      images: {
        create: [
          { url: '/placeholder.svg', alt: p.name, position: 0 },
          { url: '/placeholder.svg', alt: p.name, position: 1 },
        ],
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

if ((await prisma.banner.count()) === 0) {
  await prisma.banner.create({
    data: { placement: 'ANNOUNCEMENT', title: 'Cash or card on delivery across Kosovo' },
  });
}

console.warn(`Seeded ${categories.length} categories and ${products.length} products`);
await prisma.$disconnect();
