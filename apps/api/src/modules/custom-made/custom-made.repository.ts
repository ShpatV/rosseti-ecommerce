import type { Prisma, PrismaClient, TransactionClient } from '../../db/client.js';
import type { StoredFile } from './custom-files.js';
import { CUSTOM_GROUPS, type CustomStatus, type ListRequestsQuery } from './custom-made.schemas.js';

const OPTIONS_ID = 1;
/** Everything about a file except its bytes. */
const fileInfo = {
  orderBy: { createdAt: 'asc' },
  select: {
    id: true,
    kind: true,
    originalName: true,
    contentType: true,
    bytes: true,
    width: true,
    height: true,
  },
} as const;

/** Custom-made requests, their files and the options row. Callers set the RLS context. */
export class CustomMadeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findOptions() {
    return this.prisma.customMadeOptions.findUnique({ where: { id: OPTIONS_ID } });
  }

  /** Optimistic lock; version 0 is the first save. False when someone else saved first. */
  async saveOptions(tx: TransactionClient, version: number, options: Prisma.InputJsonValue) {
    const { count } =
      version === 0
        ? await tx.customMadeOptions.createMany({
            data: [{ id: OPTIONS_ID, options }],
            skipDuplicates: true,
          })
        : await tx.customMadeOptions.updateMany({
            where: { id: OPTIONS_ID, version },
            data: { options, version: { increment: 1 } },
          });
    return count === 1;
  }

  create(
    tx: TransactionClient,
    data: Prisma.CustomRequestUncheckedCreateInput,
    files: StoredFile[],
  ) {
    return tx.customRequest.create({
      data: {
        ...data,
        files: {
          create: files.map((f) => ({
            ...f,
            content: new Uint8Array(f.content),
            bytes: f.content.length,
          })),
        },
      },
      select: { id: true, number: true, accessKey: true, estimateCents: true },
    });
  }

  findByIdempotencyKey(tx: TransactionClient, idempotencyKey: string) {
    return tx.customRequest.findUnique({
      where: { idempotencyKey },
      select: { id: true, number: true, accessKey: true, estimateCents: true },
    });
  }

  findByAccessKey(tx: TransactionClient, accessKey: string) {
    return tx.customRequest.findUnique({ where: { accessKey }, include: { files: fileInfo } });
  }

  find(tx: TransactionClient, id: string) {
    return tx.customRequest.findUnique({ where: { id }, include: { files: fileInfo } });
  }

  findFile(tx: TransactionClient, requestId: string, id: string) {
    return tx.customRequestFile.findFirst({ where: { id, requestId } });
  }

  /** Conditional write: false when the request changed since it was read. */
  async update(
    tx: TransactionClient,
    where: { id: string; version: number },
    data: Prisma.CustomRequestUncheckedUpdateManyInput,
  ) {
    const { count } = await tx.customRequest.updateMany({
      where,
      data: { ...data, version: { increment: 1 } },
    });
    return count === 1;
  }

  remove(tx: TransactionClient, id: string) {
    return tx.customRequest.delete({ where: { id }, select: { id: true } });
  }

  async list(tx: TransactionClient, q: ListRequestsQuery) {
    const digits = q.q?.replace(/\D/g, '');
    const number = q.q && /^(rkm-?)?\d{1,9}$/i.test(q.q) ? Number(digits) : undefined;
    const search: Prisma.CustomRequestWhereInput = q.q
      ? {
          OR: [
            { customerName: { contains: q.q, mode: 'insensitive' } },
            { customerPhone: { contains: q.q } },
            ...(number ? [{ number }] : []),
          ],
        }
      : {};
    const where: Prisma.CustomRequestWhereInput = {
      ...search,
      ...(q.group ? { status: { in: [...CUSTOM_GROUPS[q.group]] } } : {}),
    };
    const [rows, total, grouped] = await Promise.all([
      tx.customRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: {
          id: true,
          number: true,
          status: true,
          garment: true,
          quantity: true,
          customerName: true,
          customerPhone: true,
          measureMethod: true,
          estimateCents: true,
          priceCents: true,
          wantedBy: true,
          changeRequest: true,
          createdAt: true,
        },
      }),
      tx.customRequest.count({ where }),
      tx.customRequest.groupBy({ by: ['status'], where: search, _count: { _all: true } }),
    ]);
    return {
      rows,
      total,
      counts: new Map<CustomStatus, number>(grouped.map((g) => [g.status, g._count._all])),
    };
  }

  countNew(tx: TransactionClient) {
    return tx.customRequest.count({ where: { status: 'NEW' } });
  }

  history(tx: TransactionClient, id: string) {
    return tx.auditLog.findMany({
      where: { entity: 'CustomRequest', entityId: id },
      orderBy: { createdAt: 'asc' },
      select: { action: true, actorId: true, data: true, createdAt: true },
    });
  }

  async staffNames(tx: TransactionClient, ids: string[]) {
    if (!ids.length) return new Map<string, string>();
    const rows = await tx.staffUser.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    return new Map(rows.map((s) => [s.id, s.name]));
  }
}
