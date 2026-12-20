/** Base class for errors that are safe to show to API clients. */
export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: string;

  toJSON(): Record<string, unknown> {
    return { code: this.code, message: this.message };
  }
}

export class InsufficientStockError extends AppError {
  readonly statusCode = 409;
  readonly code = 'OUT_OF_STOCK';

  constructor(readonly variantId: string) {
    super('This item is sold out or does not have enough stock');
    this.name = 'InsufficientStockError';
  }

  override toJSON() {
    return { ...super.toJSON(), variantId: this.variantId };
  }
}

export class UnauthorizedError extends AppError {
  readonly statusCode = 401;
  readonly code = 'UNAUTHORIZED';
  constructor(message = 'Authentication required') {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  readonly statusCode = 403;
  readonly code = 'FORBIDDEN';
  constructor(message = 'You do not have access to this resource') {
    super(message);
  }
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  readonly code = 'NOT_FOUND';
}

export class AccountLockedError extends AppError {
  readonly statusCode = 423;
  readonly code = 'ACCOUNT_LOCKED';
  constructor() {
    super('Too many failed attempts. Try again later.');
  }
}

export class InvalidTransitionError extends AppError {
  readonly statusCode = 409;
  readonly code = 'INVALID_TRANSITION';
}

export class PromotionInvalidError extends AppError {
  readonly statusCode = 422;
  readonly code = 'PROMOTION_INVALID';

  constructor(readonly reason: string) {
    super('This discount code cannot be used');
  }

  override toJSON() {
    return { ...super.toJSON(), reason: this.reason };
  }
}

export class BadRequestError extends AppError {
  readonly statusCode = 400;
  readonly code = 'BAD_REQUEST';
}

export class ConflictError extends AppError {
  readonly statusCode = 409;
  readonly code = 'CONFLICT';
}

export class PaymentMethodUnavailableError extends AppError {
  readonly statusCode = 422;
  readonly code = 'PAYMENT_METHOD_UNAVAILABLE';

  constructor() {
    super('This payment method is not available right now');
  }
}

export class InvalidResetLinkError extends AppError {
  readonly statusCode = 400;
  readonly code = 'INVALID_RESET_LINK';
  constructor() {
    super('This reset link is invalid or has expired. Ask for a new one.');
  }
}

export class InStockError extends AppError {
  readonly statusCode = 409;
  readonly code = 'IN_STOCK';
  constructor() {
    super('This size is in stock: add it to your bag.');
  }
}

export class PaymentOpenError extends AppError {
  readonly statusCode = 409;
  readonly code = 'PAYMENT_OPEN';
  constructor() {
    super('A card payment is still failed or in progress. Record it as paid, or cancel the order.');
  }
}

export class WrongPasswordError extends AppError {
  readonly statusCode = 400;
  readonly code = 'WRONG_PASSWORD';
  constructor() {
    super('Your current password is not right.');
  }
}

/** Optimistic locking: the record changed since the editor loaded it. */
export class StaleEditError extends AppError {
  readonly statusCode = 409;
  readonly code = 'STALE_EDIT';
  constructor() {
    super('Someone saved a newer version. Reload to see it, then make your change again.');
  }
}
