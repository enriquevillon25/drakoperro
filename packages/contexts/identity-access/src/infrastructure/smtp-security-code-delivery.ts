import nodemailer from 'nodemailer';
import type { SMTPSentMessageInfo, SMTPTransportOptions, Transporter } from 'nodemailer';
import type { EmailVerificationDelivery } from '../application/ports/email-verification.js';

export interface SmtpVerificationConfiguration {
  readonly host: string;
  readonly port: number;
  readonly security: 'tls' | 'starttls';
  readonly from: string;
  readonly auth?: Readonly<{ user: string; pass: string }>;
  readonly tls?: Readonly<{ ca?: string; servername?: string }>;
}

const mailbox = /^[^\s@<>,;]+@[^\s@<>,;]+$/;

export class SmtpSecurityCodeDelivery implements EmailVerificationDelivery {
  private readonly transport: Transporter<SMTPSentMessageInfo, SMTPTransportOptions>;

  constructor(
    private readonly configuration: SmtpVerificationConfiguration,
    private readonly purpose: 'email-verification' | 'password-recovery',
  ) {
    if (
      configuration.host.trim().length === 0 ||
      !Number.isInteger(configuration.port) ||
      configuration.port < 1 ||
      configuration.port > 65535 ||
      !mailbox.test(configuration.from)
    ) {
      throw new Error('La configuración SMTP requiere host, puerto y remitente válidos.');
    }
    const options: SMTPTransportOptions = {
      host: configuration.host,
      port: configuration.port,
      secure: configuration.security === 'tls',
      requireTLS: true,
      ...(configuration.auth ? { auth: configuration.auth } : {}),
      tls: { ...configuration.tls, minVersion: 'TLSv1.2', rejectUnauthorized: true },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      logger: false,
      debug: false,
    };
    this.transport = nodemailer.createTransport(options, {
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }

  async deliver({
    email,
    code,
    expiresAt,
  }: Parameters<EmailVerificationDelivery['deliver']>[0]): Promise<'accepted' | 'unavailable'> {
    const expiry = Date.parse(expiresAt);
    if (!mailbox.test(email) || !/^\d{6}$/.test(code) || !Number.isFinite(expiry)) {
      return 'unavailable';
    }
    try {
      const result = await this.transport.sendMail({
        from: { name: 'Drako', address: this.configuration.from },
        to: { address: email, name: '' },
        subject:
          this.purpose === 'password-recovery'
            ? 'Recupera tu contraseña de Drako'
            : 'Verifica tu correo en Drako',
        text:
          this.purpose === 'password-recovery'
            ? `Tu código para recuperar la contraseña de Drako es ${code}.\n\nIntroduce el código en Drako para continuar. Caduca diez minutos después de su emisión.\n`
            : `Tu código de verificación de Drako es ${code}.\n\nIntroduce el código en Drako para confirmar tu correo. Caduca diez minutos después de su emisión.\n`,
      });
      return result.accepted.length === 1 && result.rejected.length === 0
        ? 'accepted'
        : 'unavailable';
    } catch {
      return 'unavailable';
    }
  }
}
