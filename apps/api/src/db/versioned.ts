import type { TransactionClient } from './client.js';
import { NotFoundError, StaleEditError } from '../lib/errors.js';

/** Admin-editable tables that carry a `version` column. */
export type VersionedModel = 'product' | 'productVariant' | 'category' | 'banner' | 'promotion';

type VersionedDelegate = {
  updateMany(args: {
    where: { id: string; version: number };
    data: { version: { increment: number } };
  }): Promise<{ count: number }>;
  count(args: { where: { id: string } }): Promise<number>;
};

/**
 * Optimistic lock for admin edits. Call first inside the edit's transaction:
 * it bumps the version only if it still equals the one the editor loaded.
 * The row stays locked until commit, so a concurrent save from the same copy
 * waits, then sees the new version and is refused with STALE_EDIT instead of
 * silently overwriting the first save.
 */
export async function claimVersion(
  tx: TransactionClient,
  model: VersionedModel,
  id: string,
  version: number,
): Promise<void> {
  const table = tx[model] as unknown as VersionedDelegate;
  const { count } = await table.updateMany({
    where: { id, version },
    data: { version: { increment: 1 } },
  });
  if (count === 1) return;
  if (await table.count({ where: { id } })) throw new StaleEditError();
  throw new NotFoundError('Not found');
}
