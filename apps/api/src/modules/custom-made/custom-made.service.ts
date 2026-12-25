import { Prisma, type PrismaClient, type TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { JOBS, type JobPublisher } from '../../jobs/queue.js';
import {
  AppError,
  ConflictError,
  InvalidTransitionError,
  NotFoundError,
  StaleEditError,
} from '../../lib/errors.js';
import type { StaffActor } from '../admin/admin-orders.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { CustomEmailKind } from './custom-emails.js';
import { prepareFile, type StoredFile, type UploadedFile } from './custom-files.js';
import {
  DEFAULT_OPTIONS,
  GARMENT_MEASUREMENTS,
  LOGO_PLACES,
  MEASUREMENTS,
  optionsSchema,
  priceDesign,
  stylesFor,
  type CustomOptions,
  type Garment,
} from './custom-made.options.js';
import type { CustomMadeRepository } from './custom-made.repository.js';
import {
  CUSTOM_STATUSES,
  formatRequestNumber,
  nextStatuses,
  type CreateRequestInput,
  type CustomStatus,
  type ListRequestsQuery,
  type SetPriceInput,
  type UpdateRequestInput,
} from './custom-made.schemas.js';

export class OptionUnavailableError extends AppError {
  readonly statusCode = 422;
  readonly code = 'OPTION_UNAVAILABLE';
  constructor() {
    super('One of these options is no longer offered. Reload the page and check your choices.');
  }
}
export class LogoRequiredError extends AppError {
  readonly statusCode = 400;
  readonly code = 'LOGO_REQUIRED';
  constructor() {
    super('Add the logo file');
  }
}
export class PriceChangedError extends AppError {
  readonly statusCode = 409;
  readonly code = 'PRICE_CHANGED';
  constructor() {
    super('The price has changed. Reload to see the new one.');
  }
}

/** Status changes the customer hears about by email. */
const STATUS_EMAIL: Partial<Record<CustomStatus, CustomEmailKind>> = {
  READY: 'READY',
  CANCELLED: 'CANCELLED',
};

type RequestRow = NonNullable<Awaited<ReturnType<CustomMadeRepository['find']>>>;

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

/** Made-to-measure requests, from the builder to handover. */
export class CustomMadeService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: CustomMadeRepository,
    private readonly audit: AuditRepository,
    private readonly jobs: JobPublisher,
  ) {}

  private run<T>(
    role: 'system' | 'admin' | 'staff',
    fn: (tx: TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role });
      return fn(tx);
    });
  }
  private asStaff<T>(actor: StaffActor, fn: (tx: TransactionClient) => Promise<T>) {
    return this.run(actor.role === 'ADMIN' ? 'admin' : 'staff', fn);
  }
  private email(tx: TransactionClient, requestId: string, kind: CustomEmailKind) {
    return this.jobs.publish(tx, JOBS.customRequestEmail, { requestId, kind });
  }

  // --- Options -------------------------------------------------------------

  /** Saved options, or the samples (version 0) before the first save. */
  async options(): Promise<{ version: number; options: CustomOptions }> {
    const row = await this.repo.findOptions();
    if (!row) return { version: 0, options: DEFAULT_OPTIONS };
    const parsed = optionsSchema.safeParse(row.options);
    // Unreadable after a code change: hide the section rather than sell at sample prices.
    return {
      version: row.version,
      options: parsed.success ? parsed.data : { ...DEFAULT_OPTIONS, enabled: false },
    };
  }

  /** The builder's menu: only what is on offer, names in the shopper's language. */
  async publicOptions(locale: 'en' | 'sq') {
    const { options: o } = await this.options();
    return {
      enabled: o.enabled,
      builder: o.builder,
      depositPercent: o.depositPercent,
      logoCents: o.logoCents,
      initialsCents: o.initialsCents,
      garments: o.garments
        .filter((g) => o.enabled && g.enabled)
        .map((g) => ({
          key: g.key,
          baseCents: g.key === 'OTHER' ? null : g.baseCents,
          styles: stylesFor(o, g.key),
          logoPlaces: LOGO_PLACES[g.key],
          measurements: GARMENT_MEASUREMENTS[g.key].map((key) => ({ key, ...MEASUREMENTS[key] })),
        })),
      fabrics: o.fabrics
        .filter((f) => f.enabled)
        .map((f) => ({
          id: f.id,
          name: locale === 'sq' ? f.nameSq : f.nameEn,
          color: f.color,
          pattern: f.pattern,
          garments: f.garments,
          extraCents: f.extraCents,
          imageUrl: f.imageUrl,
        })),
      looks: o.looks.flatMap((l) => {
        const priced = l.enabled && priceDesign(o, { ...l, quantity: 1 });
        if (!priced || priced.estimateCents === null) return [];
        return {
          id: l.id,
          name: locale === 'sq' ? l.nameSq : l.nameEn,
          garment: l.garment,
          fabricId: l.fabricId,
          styles: l.styles,
          priceCents: priced.estimateCents,
        };
      }),
    };
  }

  async saveOptions(actor: StaffActor, version: number, options: CustomOptions) {
    await this.prisma.$transaction(async (tx) => {
      if (!(await this.repo.saveOptions(tx, version, options))) throw new StaleEditError();
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'custom-options.update',
        entity: 'CustomMadeOptions',
        entityId: '1',
        data: options,
      });
    });
    return this.options();
  }

  // --- Customer ------------------------------------------------------------

  async create(input: CreateRequestInput, uploads: UploadedFile[], customerId?: string) {
    const existing = await this.run('system', (tx) =>
      this.repo.findByIdempotencyKey(tx, input.idempotencyKey),
    );
    if (existing) return { created: false, ...summary(existing) };

    const { options } = await this.options();
    const priced = priceDesign(options, input);
    if (!priced) throw new OptionUnavailableError();
    if (input.logo && !uploads.some((f) => f.kind === 'LOGO')) throw new LogoRequiredError();
    const files: StoredFile[] = [];
    // One at a time: image work is memory-heavy.
    for (const f of uploads) {
      if (f.kind === 'LOGO' && !input.logo) continue;
      files.push(await prepareFile(f));
    }

    try {
      const row = await this.run('system', async (tx) => {
        const created = await this.repo.create(
          tx,
          {
            idempotencyKey: input.idempotencyKey,
            customerId: customerId ?? null,
            customerName: input.customer.name,
            customerPhone: input.customer.phone,
            customerEmail: input.customer.email ?? null,
            customerCity: input.customer.city ?? null,
            locale: input.locale,
            garment: input.garment,
            quantity: input.quantity,
            // Names as they are now: the shop may rename or drop a fabric later.
            design: {
              fabric: priced.fabric
                ? {
                    id: priced.fabric.id,
                    nameEn: priced.fabric.nameEn,
                    nameSq: priced.fabric.nameSq,
                    color: priced.fabric.color,
                    pattern: priced.fabric.pattern,
                    imageUrl: priced.fabric.imageUrl,
                  }
                : null,
              styles: input.styles,
              initials: input.initials ?? null,
              logo: input.logo ?? null,
            },
            measureMethod: input.measureMethod,
            measurements: input.measurements,
            visitOn: input.visit ? new Date(input.visit.on) : null,
            visitTime: input.visit?.time ?? null,
            people: input.people ?? Prisma.DbNull,
            notes: input.notes ?? null,
            wantedBy: input.wantedBy ? new Date(input.wantedBy) : null,
            estimateCents: priced.estimateCents,
          },
          files,
        );
        if (input.customer.email) await this.email(tx, created.id, 'RECEIVED');
        await this.email(tx, created.id, 'SHOP_NEW');
        return created;
      });
      return { created: true, ...summary(row) };
    } catch (err) {
      // Two copies of the same submit raced; the other one won.
      if (!isUniqueViolation(err)) throw err;
      const row = await this.run('system', (tx) =>
        this.repo.findByIdempotencyKey(tx, input.idempotencyKey),
      );
      if (!row) throw err;
      return { created: false, ...summary(row) };
    }
  }

  /** The private link: the piece and its progress. No contact details, no body measurements. */
  view(accessKey: string) {
    return this.run('system', async (tx) => toCustomer(await this.byKey(tx, accessKey)));
  }

  accept(accessKey: string, priceCents: number) {
    return this.run('system', async (tx) => {
      const r = await this.byKey(tx, accessKey);
      if (r.status === 'ACCEPTED' && r.priceCents === priceCents) return toCustomer(r);
      if (r.status !== 'PRICED') throw new ConflictError('There is no price to accept right now');
      if (r.priceCents !== priceCents) throw new PriceChangedError();
      await this.write(tx, r, { status: 'ACCEPTED' }, null, { status: 'ACCEPTED', priceCents });
      await this.email(tx, r.id, 'SHOP_ACCEPTED');
      return toCustomer(await this.byKey(tx, accessKey));
    });
  }

  /** Back to the tailor with a message. */
  requestChange(accessKey: string, message: string) {
    return this.run('system', async (tx) => {
      const r = await this.byKey(tx, accessKey);
      if (r.status !== 'PRICED') {
        throw new ConflictError('Please call us to change this request');
      }
      await this.write(tx, r, { status: 'NEW', changeRequest: message }, null, {
        status: 'NEW',
        note: message,
      });
      await this.email(tx, r.id, 'SHOP_CHANGE');
      return toCustomer(await this.byKey(tx, accessKey));
    });
  }

  // --- Staff ---------------------------------------------------------------

  list(actor: StaffActor, q: ListRequestsQuery) {
    return this.asStaff(actor, async (tx) => {
      const { rows, total, counts } = await this.repo.list(tx, q);
      return {
        items: rows.map(({ number, ...r }) => ({
          ...r,
          requestNumber: formatRequestNumber(number),
        })),
        total,
        page: q.page,
        totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
        counts: Object.fromEntries(CUSTOM_STATUSES.map((s) => [s, counts.get(s) ?? 0])),
      };
    });
  }

  get(actor: StaffActor, id: string) {
    return this.asStaff(actor, (tx) => this.detail(tx, id));
  }

  /** The price for the whole request. Sending a new one replaces the last. */
  setPrice(actor: StaffActor, id: string, p: SetPriceInput) {
    return this.asStaff(actor, async (tx) => {
      const r = await this.byId(tx, id, p.version);
      if (r.status !== 'NEW' && r.status !== 'PRICED') {
        throw new InvalidTransitionError('The price is already accepted');
      }
      await this.write(
        tx,
        r,
        {
          status: 'PRICED',
          priceCents: p.priceCents,
          depositCents: p.depositCents,
          shopMessage: p.message ?? null,
        },
        actor.id,
        { status: 'PRICED', priceCents: p.priceCents, note: p.message ?? null },
      );
      if (r.customerEmail) await this.email(tx, id, 'PRICED');
      return this.detail(tx, id);
    });
  }

  move(actor: StaffActor, id: string, version: number, status: CustomStatus, note?: string) {
    return this.asStaff(actor, async (tx) => {
      const r = await this.byId(tx, id, version);
      if (!nextStatuses(r.status, r.depositCents).includes(status)) {
        throw new InvalidTransitionError(`A request that is ${r.status} cannot become ${status}`);
      }
      await this.write(
        tx,
        r,
        { status, ...(status === 'DEPOSIT_PAID' ? { depositPaidAt: new Date() } : {}) },
        actor.id,
        { status, note: note ?? null },
      );
      const kind = STATUS_EMAIL[status];
      if (kind && r.customerEmail) await this.email(tx, id, kind);
      return this.detail(tx, id);
    });
  }

  /** Measurements taken in the shop, and the internal note. */
  update(actor: StaffActor, id: string, u: UpdateRequestInput) {
    return this.asStaff(actor, async (tx) => {
      const r = await this.byId(tx, id, u.version);
      await this.write(
        tx,
        r,
        {
          ...(u.measurements ? { measurements: u.measurements } : {}),
          ...(u.staffNote !== undefined ? { staffNote: u.staffNote || null } : {}),
        },
        actor.id,
        // What changed, never the body measurements themselves: the audit log is kept forever.
        {
          edited: [u.measurements && 'measurements', u.staffNote !== undefined && 'note'].filter(
            (x): x is string => !!x,
          ),
        },
      );
      return this.detail(tx, id);
    });
  }

  file(actor: StaffActor, id: string, fileId: string) {
    return this.asStaff(actor, async (tx) => {
      const f = await this.repo.findFile(tx, id, fileId);
      if (!f) throw new NotFoundError('File not found');
      return { ...f, content: Buffer.from(f.content) };
    });
  }

  /** Removes a closed request with its files and measurements. */
  remove(actor: StaffActor, id: string) {
    return this.asStaff(actor, async (tx) => {
      const r = await this.byId(tx, id);
      if (r.status !== 'DELIVERED' && r.status !== 'CANCELLED') {
        throw new ConflictError('Deliver or cancel this request before deleting it');
      }
      await this.repo.remove(tx, id);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'custom-request.delete',
        entity: 'CustomRequest',
        entityId: id,
        data: { requestNumber: formatRequestNumber(r.number) },
      });
    });
  }

  // --- Shared --------------------------------------------------------------

  private async byKey(tx: TransactionClient, accessKey: string) {
    const r = await this.repo.findByAccessKey(tx, accessKey);
    if (!r) throw new NotFoundError('Request not found');
    return r;
  }

  private async byId(tx: TransactionClient, id: string, version?: number) {
    const r = await this.repo.find(tx, id);
    if (!r) throw new NotFoundError('Request not found');
    if (version !== undefined && r.version !== version) throw new StaleEditError();
    return r;
  }

  private async write(
    tx: TransactionClient,
    r: RequestRow,
    data: Prisma.CustomRequestUncheckedUpdateManyInput,
    actorId: string | null,
    log: Prisma.InputJsonObject,
  ) {
    if (!(await this.repo.update(tx, { id: r.id, version: r.version }, data))) {
      throw new StaleEditError();
    }
    await this.audit.record(tx, {
      actorId,
      action: 'custom-request.update',
      entity: 'CustomRequest',
      entityId: r.id,
      data: log,
    });
  }

  private async detail(tx: TransactionClient, id: string) {
    const { number, ...r } = await this.byId(tx, id);
    const log = await this.repo.history(tx, id);
    const names = await this.repo.staffNames(tx, [
      ...new Set(log.map((l) => l.actorId).filter((x): x is string => !!x)),
    ]);
    return {
      ...r,
      idempotencyKey: undefined,
      requestNumber: formatRequestNumber(number),
      nextStatuses: nextStatuses(r.status, r.depositCents),
      measurementFields: GARMENT_MEASUREMENTS[r.garment as Garment] ?? [],
      history: log.map((l) => ({
        at: l.createdAt,
        actor: l.actorId ? (names.get(l.actorId) ?? null) : 'Customer',
        ...(l.data as { status?: string; note?: string; priceCents?: number; edited?: string[] }),
      })),
    };
  }
}

function summary(r: { number: number; accessKey: string; estimateCents: number | null }) {
  return {
    requestNumber: formatRequestNumber(r.number),
    accessKey: r.accessKey,
    estimateCents: r.estimateCents,
  };
}

function toCustomer(r: RequestRow) {
  return {
    requestNumber: formatRequestNumber(r.number),
    status: r.status,
    garment: r.garment,
    quantity: r.quantity,
    design: r.design,
    measureMethod: r.measureMethod,
    visitOn: r.visitOn,
    visitTime: r.visitTime,
    wantedBy: r.wantedBy,
    estimateCents: r.estimateCents,
    priceCents: r.status === 'NEW' ? null : r.priceCents,
    depositCents: r.status === 'NEW' ? null : r.depositCents,
    depositPaid: r.depositPaidAt !== null,
    shopMessage: r.status === 'NEW' ? null : r.shopMessage,
    fileCount: r.files.length,
    createdAt: r.createdAt,
  };
}
