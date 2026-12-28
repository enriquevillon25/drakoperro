import {
  SmtpEmailVerificationDelivery,
  SmtpPasswordRecoveryDelivery,
  PostgresPasswordRecovery,
} from '@drako/identity-access/infrastructure';
import { createPasswordRecovery } from '@drako/identity-access/application';
import type { SmtpVerificationConfiguration } from '@drako/identity-access/infrastructure';
import type {
  EmailVerificationCommandsV1,
  PasswordRecoveryCommandsV1,
} from '@drako/identity-access/contracts';
import type { Pool } from 'pg';
import { readFileSync } from 'node:fs';
import { createPostgresEmailVerification } from './postgres-web-authentication.js';

type Environment = Readonly<Record<string, string | undefined>>;

const smtpVariables = [
  'DRAKO_SMTP_HOST',
  'DRAKO_SMTP_PORT',
  'DRAKO_SMTP_SECURITY',
  'DRAKO_SMTP_FROM',
  'DRAKO_SMTP_USER',
  'DRAKO_SMTP_PASSWORD',
  'DRAKO_EMAIL_CODE_HMAC_KEY',
  'DRAKO_SMTP_CA_FILE',
  'DRAKO_SMTP_SERVERNAME',
] as const;

export function smtpVerificationConfigured(environment: Environment): boolean {
  return smtpVariables.some((name) => environment[name] !== undefined);
}

export function createSmtpEmailVerification(
  pool: Pool,
  environment: Environment,
): EmailVerificationCommandsV1 {
  const { configuration, key } = readSmtpConfiguration(environment);
  return createPostgresEmailVerification(
    pool,
    key,
    new SmtpEmailVerificationDelivery(configuration),
  );
}

export function createSmtpPasswordRecovery(
  pool: Pool,
  environment: Environment,
): PasswordRecoveryCommandsV1 {
  const { configuration, key } = readSmtpConfiguration(environment);
  return createPasswordRecovery({
    authority: new PostgresPasswordRecovery(pool, key),
    delivery: new SmtpPasswordRecoveryDelivery(configuration),
  });
}

function readSmtpConfiguration(
  environment: Environment,
): Readonly<{ configuration: SmtpVerificationConfiguration; key: Uint8Array }> {
  const security = required(environment, 'DRAKO_SMTP_SECURITY');
  if (security !== 'tls' && security !== 'starttls') {
    throw new Error('DRAKO_SMTP_SECURITY debe ser tls o starttls.');
  }
  const encodedKey = required(environment, 'DRAKO_EMAIL_CODE_HMAC_KEY');
  if (!/^[A-Za-z0-9_-]+$/.test(encodedKey)) {
    throw new Error('DRAKO_EMAIL_CODE_HMAC_KEY debe usar base64url sin relleno.');
  }
  const key = Buffer.from(encodedKey, 'base64url');
  if (key.byteLength < 32) throw new Error('DRAKO_EMAIL_CODE_HMAC_KEY requiere al menos 32 bytes.');

  const hasCredentials =
    environment.DRAKO_SMTP_USER !== undefined || environment.DRAKO_SMTP_PASSWORD !== undefined;
  const auth = hasCredentials
    ? {
        user: required(environment, 'DRAKO_SMTP_USER'),
        pass: required(environment, 'DRAKO_SMTP_PASSWORD'),
      }
    : undefined;
  const configuration: SmtpVerificationConfiguration = {
    host: required(environment, 'DRAKO_SMTP_HOST'),
    port: Number(required(environment, 'DRAKO_SMTP_PORT')),
    security,
    from: required(environment, 'DRAKO_SMTP_FROM'),
    ...(auth ? { auth } : {}),
    tls: {
      ...(environment.DRAKO_SMTP_CA_FILE
        ? { ca: readFileSync(environment.DRAKO_SMTP_CA_FILE, 'utf8') }
        : {}),
      ...(environment.DRAKO_SMTP_SERVERNAME
        ? { servername: environment.DRAKO_SMTP_SERVERNAME }
        : {}),
    },
  };
  return { configuration, key };
}

function required(environment: Environment, name: string): string {
  const value = environment[name];
  if (value === undefined || value.length === 0) throw new Error(`Falta configurar ${name}.`);
  return value;
}
