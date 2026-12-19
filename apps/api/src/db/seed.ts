import 'dotenv/config';
import { createPrismaClient } from './client.js';

const prisma = createPrismaClient(process.env.DATABASE_URL ?? '');

const sizes = ['S', 'M', 'L', 'XL'];
const product = await prisma.product.upsert({
  where: { slug: 'oversized-tee-black' },
  update: {},
  create: {
    slug: 'oversized-tee-black',
    name: 'Oversized Tee',
    description: 'Heavyweight cotton tee.',
    priceCents: 2490,
    status: 'ACTIVE',
    variants: {
      create: sizes.map((size) => ({
        sku: `RKS-TEE-BLK-${size}`,
        size,
        color: 'Black',
        stockQty: 25,
      })),
    },
  },
});
console.warn(`Seeded product ${product.slug}`);
await prisma.$disconnect();
