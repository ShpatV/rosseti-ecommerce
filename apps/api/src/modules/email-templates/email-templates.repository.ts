import type { PrismaClient, TransactionClient } from '../../db/client.js';
import type { CustomerEmailKind, Locale } from '../notifications/templates.js';
import type { TemplateInput } from './email-templates.schemas.js';

type Db = PrismaClient | TransactionClient;
const select = { kind: true, locale: true, subject: true, body: true } as const;

export class EmailTemplatesRepository {
  list(db: Db) {
    return db.emailTemplate.findMany({ select });
  }

  find(db: Db, kind: CustomerEmailKind, locale: Locale) {
    return db.emailTemplate.findUnique({ where: { kind_locale: { kind, locale } }, select });
  }

  save(tx: TransactionClient, kind: CustomerEmailKind, locale: Locale, data: TemplateInput) {
    return tx.emailTemplate.upsert({
      where: { kind_locale: { kind, locale } },
      create: { kind, locale, ...data },
      update: data,
      select,
    });
  }

  async remove(tx: TransactionClient, kind: CustomerEmailKind, locale: Locale) {
    await tx.emailTemplate.deleteMany({ where: { kind, locale } });
  }
}
