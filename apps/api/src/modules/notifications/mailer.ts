import nodemailer, { type Transporter } from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** Any SMTP provider (or Mailpit locally): SMTP_URL=smtp://user:pass@host:587. */
export class SmtpMailer implements Mailer {
  private readonly transport: Transporter;
  constructor(
    url: string,
    private readonly from: string,
  ) {
    this.transport = nodemailer.createTransport(url);
  }

  async send(m: MailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...m });
  }
}

/** No SMTP configured: note that an email would have gone out, without its contents. */
export class LogMailer implements Mailer {
  constructor(private readonly log: { info: (obj: object, msg: string) => void }) {}

  async send(m: MailMessage): Promise<void> {
    const masked = m.to.replace(/^(.).*(@.*)$/, '$1***$2');
    this.log.info({ to: masked, subject: m.subject }, 'email not sent (SMTP_URL not set)');
  }
}
