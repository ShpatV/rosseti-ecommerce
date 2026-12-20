import type { Prisma, PrismaClient, TransactionClient } from '../../db/client.js';

const publicSelect = {
  id: true,
  title: true,
  subtitle: true,
  ctaLabel: true,
  ctaHref: true,
  imageUrl: true,
  mobileImageUrl: true,
  alt: true,
  titleSq: true,
  subtitleSq: true,
  ctaLabelSq: true,
  altSq: true,
  focusX: true,
  focusY: true,
} satisfies Prisma.BannerSelect;

export class BannersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /** Active and inside its schedule window right now. */
  listLive(placement: 'HERO' | 'PROMO' | 'ANNOUNCEMENT', now: Date) {
    return this.prisma.banner.findMany({
      where: {
        placement,
        active: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        ],
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      take: 10,
      select: publicSelect,
    });
  }

  listAll() {
    return this.prisma.banner.findMany({ orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }] });
  }

  create(tx: TransactionClient, data: Prisma.BannerCreateInput) {
    return tx.banner.create({ data });
  }

  update(tx: TransactionClient, id: string, data: Prisma.BannerUpdateInput) {
    return tx.banner.update({ where: { id }, data });
  }

  delete(tx: TransactionClient, id: string) {
    return tx.banner.delete({ where: { id } });
  }
}
