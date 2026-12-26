import type { PrismaClient } from '../../db/client.js';
import { BadRequestError } from '../../lib/errors.js';
import { localName } from '../../lib/localized.js';
import { JOBS, type JobPublisher } from '../../jobs/queue.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import {
  CUSTOMER_EMAIL_KINDS,
  PLACEHOLDERS,
  defaultTexts,
  renderOrderEmail,
  renderAccountEmail,
  renderBackInStockEmail,
  renderRewardEmail,
  type CustomerEmailKind,
  type EmailOrder,
  type EmailTexts,
  type Locale,
  type RenderOptions,
  type RenderedEmail,
} from '../notifications/templates.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { EmailTemplatesRepository } from './email-templates.repository.js';
import {
  unknownPlaceholders,
  type EmailLookSettings,
  type TemplateInput,
} from './email-templates.schemas.js';

const LOCALES: Locale[] = ['en', 'sq'];

/** What a send needs: the admin's words (or none = built-in), look, shop, on/off. */
export interface ResolvedEmail extends RenderOptions {
  enabled: boolean;
}

export interface EmailCustomizations {
  resolve(kind: CustomerEmailKind, locale: Locale): Promise<ResolvedEmail>;
  renderSample(
    kind: CustomerEmailKind,
    locale: Locale,
    override?: Partial<RenderOptions>,
  ): Promise<RenderedEmail>;
}

const sampleOrder = (locale: Locale): EmailOrder => ({
  id: '00000000-0000-4000-8000-000000000000',
  orderNumber: 'RKS-10001',
  locale,
  customerName: 'Arta Krasniqi',
  customerPhone: '+383 44 123 456',
  shippingAddress: 'Rr. Nëna Terezë 10',
  shippingCity: 'Prishtinë',
  paymentMethod: 'COD',
  subtotalCents: 34800,
  discountCents: 0,
  deliveryCents: 0,
  totalCents: 34800,
  promotionCode: null,
  hasAccount: true,
  items: [
    {
      productName: 'Navy Wool Suit',
      productNameSq: 'Kostum leshi blu marine',
      size: '50',
      color: 'Navy',
      quantity: 1,
      unitPriceCents: 29900,
    },
    {
      productName: 'White Oxford Shirt',
      productNameSq: 'Këmishë Oxford e bardhë',
      size: 'M',
      color: 'White',
      quantity: 1,
      unitPriceCents: 4900,
    },
  ],
});

/** The email part of the settings builder: wording, look, preview and test sends. */
export class EmailTemplatesService implements EmailCustomizations {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: EmailTemplatesRepository,
    private readonly settings: SettingsService,
    private readonly audit: AuditRepository,
    private readonly jobs: JobPublisher | null,
    private readonly shopUrl: string,
  ) {}

  async overview() {
    const [rows, look] = await Promise.all([
      this.repo.list(this.prisma),
      this.settings.emailLook(),
    ]);
    const saved = new Map(rows.map((r) => [`${r.kind}/${r.locale}`, r]));
    const templates = CUSTOMER_EMAIL_KINDS.flatMap((kind) =>
      LOCALES.map((locale) => {
        const row = saved.get(`${kind}/${locale}`);
        const t = row ?? defaultTexts(kind, locale);
        return {
          kind,
          locale,
          subject: t.subject,
          body: t.body,
          custom: !!row,
          placeholders: [...PLACEHOLDERS[kind]],
        };
      }),
    );
    return { look, templates };
  }

  async resolve(kind: CustomerEmailKind, locale: Locale): Promise<ResolvedEmail> {
    const [row, look, shop] = await Promise.all([
      this.repo.find(this.prisma, kind, locale),
      this.settings.emailLook(),
      this.settings.shop(),
    ]);
    return {
      enabled: !look.disabled.includes(kind),
      texts: row ? { subject: row.subject, body: row.body } : undefined,
      look,
      shop: shop ?? undefined,
    };
  }

  async renderSample(
    kind: CustomerEmailKind,
    locale: Locale,
    override: Partial<RenderOptions> = {},
  ): Promise<RenderedEmail> {
    const opts = { ...(await this.resolve(kind, locale)), ...override };
    if (kind === 'WELCOME' || kind === 'PASSWORD_RESET') {
      return renderAccountEmail(kind, { customerName: 'Arta Krasniqi', locale }, this.shopUrl, {
        ...opts,
        resetToken: 'sample',
      });
    }
    if (kind === 'BACK_IN_STOCK') {
      return renderBackInStockEmail(
        {
          productName: localName(locale, 'Navy Wool Suit', 'Kostum leshi blu marine'),
          slug: 'navy-wool-suit',
          size: '50',
          color: locale === 'sq' ? 'Blu e errët' : 'Navy',
          locale,
        },
        this.shopUrl,
        opts,
      );
    }
    if (kind === 'LOYALTY_REWARD') {
      return renderRewardEmail(
        {
          code: 'ROS-7KQ2MXPA',
          type: 'PERCENT',
          value: 15,
          endsAt: new Date(Date.now() + 30 * 86_400_000),
          customerName: 'Arta Krasniqi',
          locale,
        },
        this.shopUrl,
        opts,
      );
    }
    return renderOrderEmail(kind, sampleOrder(locale), this.shopUrl, opts);
  }

  preview(input: {
    kind: CustomerEmailKind;
    locale: Locale;
    subject?: string;
    body?: string;
    look?: RenderOptions['look'];
  }) {
    const base = defaultTexts(input.kind, input.locale);
    const texts: EmailTexts | undefined =
      input.subject || input.body
        ? { subject: input.subject ?? base.subject, body: input.body ?? base.body }
        : undefined;
    return this.renderSample(input.kind, input.locale, {
      ...(texts ? { texts } : {}),
      ...(input.look ? { look: input.look } : {}),
    }).then(({ subject, html }) => ({ subject, html }));
  }

  saveTemplate(actor: Actor, kind: CustomerEmailKind, locale: Locale, input: TemplateInput) {
    const unknown = unknownPlaceholders(kind, input.subject, input.body);
    if (unknown.length) {
      throw new BadRequestError(
        `Unknown placeholder ${unknown.map((p) => `{${p}}`).join(', ')}. Use ${PLACEHOLDERS[kind]
          .map((p) => `{${p}}`)
          .join(', ')}.`,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await this.repo.save(tx, kind, locale, input);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'email.template.save',
        entity: 'EmailTemplate',
        entityId: `${kind}/${locale}`,
        data: input,
      });
      return { ...row, custom: true, placeholders: [...PLACEHOLDERS[kind]] };
    });
  }

  resetTemplate(actor: Actor, kind: CustomerEmailKind, locale: Locale) {
    return this.prisma.$transaction(async (tx) => {
      await this.repo.remove(tx, kind, locale);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'email.template.reset',
        entity: 'EmailTemplate',
        entityId: `${kind}/${locale}`,
      });
    });
  }

  saveLook(actor: Actor, look: EmailLookSettings) {
    return this.settings.saveEmailLook(actor, look);
  }

  /** Queued like any email, so the API never waits on SMTP. */
  async queueTest(kind: CustomerEmailKind, locale: Locale, to: string) {
    if (!this.jobs) throw new Error('Job queue not available');
    const jobs = this.jobs;
    await this.prisma.$transaction((tx) => jobs.publish(tx, JOBS.emailTest, { kind, locale, to }));
    return { to };
  }
}
