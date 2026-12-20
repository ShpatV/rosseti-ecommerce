import type { Prisma, PrismaClient, TransactionClient } from '../../db/client.js';

const ID = 1;

export class HomeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  find() {
    return this.prisma.homePage.findUnique({ where: { id: ID } });
  }

  /** First save. False when someone else created the row first. */
  async create(tx: TransactionClient, sections: Prisma.InputJsonValue): Promise<boolean> {
    const { count } = await tx.homePage.createMany({
      data: [{ id: ID, sections }],
      skipDuplicates: true,
    });
    return count === 1;
  }

  /** Optimistic lock: writes only if the version is still the one the editor loaded. */
  async update(
    tx: TransactionClient,
    version: number,
    sections: Prisma.InputJsonValue,
  ): Promise<boolean> {
    const { count } = await tx.homePage.updateMany({
      where: { id: ID, version },
      data: { sections, version: { increment: 1 } },
    });
    return count === 1;
  }
}
