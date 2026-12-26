import type { PrismaClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { ConflictError, InvalidTransitionError, NotFoundError } from '../../lib/errors.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { RatingSource } from '../catalog/catalog.service.js';
import { contactMatches } from '../orders/order-tracking.service.js';
import type { ReviewsRepository, ReviewStatus } from './reviews.repository.js';
import type { CreateReviewInput } from './reviews.schemas.js';

const SHOWN = 30;
const ADMIN_PAGE = 30;

/** Reviews from people who received the product; staff approve each one before it shows. */
export class ReviewsService implements RatingSource {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: ReviewsRepository,
    private readonly audit: AuditRepository,
  ) {}

  rating(productId: string) {
    return this.repo.rating(this.prisma, productId);
  }

  async list(slug: string) {
    const p = await this.repo.product(this.prisma, slug);
    if (!p) throw new NotFoundError('Product not found');
    const [rating, items] = await Promise.all([
      this.rating(p.id),
      this.repo.approved(this.prisma, p.id, SHOWN),
    ]);
    return { rating, items };
  }

  async create(slug: string, input: CreateReviewInput): Promise<void> {
    const p = await this.repo.product(this.prisma, slug);
    if (!p) throw new NotFoundError('Product not found');
    try {
      await this.prisma.$transaction(async (tx) => {
        await setRlsContext(tx, { role: 'system' });
        const order = await this.repo.order(tx, input.orderNumber, p.id);
        // One answer for a wrong number, a wrong contact and another product: nothing to probe.
        if (!order || !contactMatches(order, input.contact) || !order.items.length) {
          throw new NotFoundError('We could not find an order of this product with these details');
        }
        if (order.status !== 'DELIVERED') {
          throw new InvalidTransitionError('You can review this once it has been delivered');
        }
        await this.repo.create(tx, {
          productId: p.id,
          orderId: order.id,
          authorName: input.name,
          rating: input.rating,
          body: input.body || null,
          locale: input.locale,
        });
      });
    } catch (err) {
      if ((err as { code?: string } | null)?.code === 'P2002') {
        throw new ConflictError('You have already reviewed this product for this order');
      }
      throw err;
    }
  }

  async adminList(status: ReviewStatus, page: number) {
    const [{ items, total }, counts] = await Promise.all([
      this.repo.page(this.prisma, status, page, ADMIN_PAGE),
      this.repo.counts(this.prisma),
    ]);
    return { items, total, page, totalPages: Math.ceil(total / ADMIN_PAGE), counts };
  }

  moderate(actor: Actor, id: string, status: 'APPROVED' | 'HIDDEN') {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.repo.setStatus(tx, id, status))) throw new NotFoundError('Review not found');
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'review.moderate',
        entity: 'ProductReview',
        entityId: id,
        data: { status },
      });
      return { id, status };
    });
  }
}
