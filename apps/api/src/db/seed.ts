import 'dotenv/config';
import { createPrismaClient } from './client.js';

/** Local demo data. Idempotent: safe to run repeatedly. */
const prisma = createPrismaClient(process.env.DATABASE_URL ?? '');

const categories = [
  { slug: 'women', name: 'Women', sortOrder: 1 },
  { slug: 'men', name: 'Men', sortOrder: 2 },
  { slug: 'accessories', name: 'Accessories', sortOrder: 3 },
];

const products = [
  {
    slug: 'oversized-tee-black',
    name: 'Oversized Tee',
    cat: 'men',
    price: 2490,
    colors: ['Black', 'White'],
  },
  { slug: 'linen-shirt', name: 'Linen Shirt', cat: 'men', price: 3990, colors: ['Beige', 'White'] },
  {
    slug: 'satin-midi-dress',
    name: 'Satin Midi Dress',
    cat: 'women',
    price: 5990,
    colors: ['Black', 'Champagne'],
  },
  {
    slug: 'tailored-blazer',
    name: 'Tailored Blazer',
    cat: 'women',
    price: 7990,
    colors: ['Black'],
  },
  {
    slug: 'wide-leg-trousers',
    name: 'Wide Leg Trousers',
    cat: 'women',
    price: 4490,
    colors: ['Cream', 'Black'],
  },
  {
    slug: 'leather-belt',
    name: 'Leather Belt',
    cat: 'accessories',
    price: 1990,
    colors: ['Brown'],
  },
];
const sizes = ['XS', 'S', 'M', 'L', 'XL'];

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
      images: { create: [{ url: '/placeholder.svg', alt: p.name, position: 0 }] },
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

console.warn(`Seeded ${categories.length} categories and ${products.length} products`);
await prisma.$disconnect();
